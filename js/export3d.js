import * as THREE from 'three';

/* Ekspor model 3D sesuai yang tampil di layar, untuk diunduh (GLB) dan dilihat dalam AR (GLB untuk Android, USDZ untuk
   iPhone dan iPad). Yang ikut: lapisan yang menyala, objek tahap yang sedang tampil, posisi urai, dan potongan dari
   slider Potong. Garis tepi beton dan label tidak ikut.

   Material layar tidak bisa dibawa apa adanya (sirip tulangan dari kanvas, shader penampang pejal, bidang potong), jadi
   setiap material diganti material PBR biasa dengan warna yang sama dengan legenda. Beton dan pasangan tetap transparan.

   Supaya berkas kecil dan ringan di ponsel, tulangan dibuat ulang dengan 8 sisi (USDZ 6 sisi) tanpa koordinat uv dan digabung per
   lapisan dan warna, dipecah per 65.535 titik sudut agar indeksnya cukup 16 bit. Tulangan yang terpotong dipotong pada
   garis sumbunya lalu dibuat ulang, sehingga ujung potongnya tertutup. Beton dipotong per segitiga dan dibiarkan
   terbuka di bidang potong, sama seperti di layar. */

// USDZ menyimpan angka sebagai teks (sekitar tiga kali GLB), jadi tulangannya cukup 6 sisi
const RADIAL=8, RADIAL_USDZ=6, MAXV=65535;
const shown=(o,root)=>{ for(let p=o;p&&p!==root.parent;p=p.parent) if(!p.visible) return false; return true; };
const hex=c=>'#'+c.getHexString();

// Memotong polyline dengan bidang-bidang potong: bagian dengan jarak ≥ 0 dipertahankan, hasilnya bisa beberapa potong.
function clipLine(P,planes){
  let parts=[P];
  for(const pl of planes){ const out=[];
    for(const L of parts){ let cur=[], db=0;
      for(let i=0;i<L.length;i++){ const a=L[i], da=pl.distanceToPoint(a);
        if(i>0&&(da>=0)!==(db>=0)){ cur.push(L[i-1].clone().lerp(a,db/(db-da))); if(da<0){ if(cur.length>1) out.push(cur); cur=[]; } }
        if(da>=0) cur.push(a); db=da; }
      if(cur.length>1) out.push(cur); }
    parts=out; }
  return parts;
}
/* Menyederhanakan garis sumbu (Ramer-Douglas-Peucker): titik yang bergeser kurang dari tol dari garis lurus dibuang.
   Lengkungan dipecah per 10° oleh turtle(); dengan tol 0,12 db, lengkung kait cukup sekitar 30° per segmen, sehingga
   berkas jauh lebih kecil tanpa beda yang terlihat. */
const _ab=new THREE.Vector3(), _ap=new THREE.Vector3();
function segDist(p,a,b){ _ab.subVectors(b,a); _ap.subVectors(p,a); const l=_ab.lengthSq(); if(l<1e-18) return _ap.length();
  const t=Math.max(0,Math.min(1,_ap.dot(_ab)/l)); return _ap.addScaledVector(_ab,-t).length(); }
function simplify(P,tol){
  if(P.length<3) return P;
  const keep=new Uint8Array(P.length); keep[0]=keep[P.length-1]=1; const st=[[0,P.length-1]];
  while(st.length){ const [i,j]=st.pop(); let m=-1, md=tol;
    for(let k=i+1;k<j;k++){ const d=segDist(P[k],P[i],P[j]); if(d>md){ md=d; m=k; } }
    if(m>0){ keep[m]=1; st.push([i,m],[m,j]); } }
  return P.filter((_,i)=>keep[i]);
}
// Memotong segitiga (posisi dan normal tanpa indeks) dengan bidang-bidang potong, cara Sutherland-Hodgman.
function clipTris(pos,nor,planes){
  if(!planes.length) return {pos,nor};
  const op=[], on=[], v=()=>({p:new THREE.Vector3(),n:new THREE.Vector3()});
  for(let t=0;t<pos.length;t+=9){
    let poly=[0,1,2].map(i=>{ const q=v(); q.p.fromArray(pos,t+i*3); q.n.fromArray(nor,t+i*3); return q; });
    for(const pl of planes){ if(poly.length<3) break;
      const d=poly.map(q=>pl.distanceToPoint(q.p)); if(d.every(x=>x>=0)) continue;
      const nx=[]; for(let i=0;i<poly.length;i++){ const j=(i+1)%poly.length, a=poly[i], b=poly[j];
        if(d[i]>=0) nx.push(a);
        if((d[i]>=0)!==(d[j]>=0)){ const k=d[i]/(d[i]-d[j]), q=v(); q.p.lerpVectors(a.p,b.p,k); q.n.lerpVectors(a.n,b.n,k).normalize(); nx.push(q); } }
      poly=nx; }
    for(let i=1;i+1<poly.length;i++) for(const q of [poly[0],poly[i],poly[i+1]]){ op.push(q.p.x,q.p.y,q.p.z); on.push(q.n.x,q.n.y,q.n.z); }
  }
  return {pos:new Float32Array(op),nor:new Float32Array(on)};
}

// Penampung geometri per material. Tulangan berindeks dan dipecah per MAXV titik sudut; beton tanpa indeks.
class Bucket{
  constructor(name,mat){ this.name=name; this.mat=mat; this.chunks=[]; this.flat=[]; this.nv=MAXV+1; }
  addIndexed(g){ const p=g.attributes.position.array, n=g.attributes.normal.array, ix=g.index.array, nv=p.length/3;
    if(this.nv+nv>MAXV){ this.chunks.push(this.cur={p:[],n:[],i:[],nv:0}); this.nv=0; }
    const c=this.cur; c.p.push(p); c.n.push(n); c.i.push({ix,base:this.nv}); c.nv+=nv; this.nv+=nv; }
  addFlat(pos,nor){ if(pos.length) this.flat.push([pos,nor]); }
  meshes(){ const cat=(arrs,T)=>{ const n=arrs.reduce((s,a)=>s+a.length,0), out=new T(n); let o=0; for(const a of arrs){ out.set(a,o); o+=a.length; } return out; };
    const res=[];
    for(const c of this.chunks){ const g=new THREE.BufferGeometry(), ix=new Uint16Array(c.i.reduce((s,q)=>s+q.ix.length,0)); let o=0;
      for(const q of c.i) for(let k=0;k<q.ix.length;k++) ix[o++]=q.ix[k]+q.base;
      g.setAttribute('position',new THREE.BufferAttribute(cat(c.p,Float32Array),3)); g.setAttribute('normal',new THREE.BufferAttribute(cat(c.n,Float32Array),3)); g.setIndex(new THREE.BufferAttribute(ix,1)); res.push(g); }
    if(this.flat.length){ const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(cat(this.flat.map(f=>f[0]),Float32Array),3)); g.setAttribute('normal',new THREE.BufferAttribute(cat(this.flat.map(f=>f[1]),Float32Array),3)); res.push(g); }
    return res.map((g,i)=>{ const m=new THREE.Mesh(g,this.mat); m.name=res.length>1?`${this.name} ${i+1}`:this.name; return m; });
  }
}

/* Menyusun salinan model untuk diekspor.
   root: grup model di scene (anak-anaknya grup lapisan), planes: bidang potong yang aktif (koordinat dunia, meter),
   tubeGeo(pts, r, sisi): pembuat tabung tulangan dari app.js, labelOf(k): nama lapisan, usdz: material satu sisi. */
export function buildExport({root,planes,tubeGeo,labelOf,name,usdz=false}){
  root.updateMatrixWorld(true);
  const buckets=new Map(), matKey=new Map(), S=0.001, off=new THREE.Vector3();
  let bars=0, cutBars=0;
  const bucket=(key,name,make)=>{ if(!buckets.has(key)) buckets.set(key,new Bucket(name,make())); return buckets.get(key); };
  const surf=(src,layer)=>{ // beton, pasangan, dan zona: warna dan transparansi saat ini
    let k=matKey.get(src); if(!k){ k=`s${matKey.size}`; matKey.set(src,k); }
    return bucket(`${layer}|${k}`,labelOf(layer),()=>new THREE.MeshStandardMaterial({name:`${src.isMeshBasicMaterial?'Zona':'Permukaan'} ${hex(src.color)}`,color:src.color.clone(),
      roughness:.95,metalness:0,transparent:src.transparent,opacity:src.isMeshBasicMaterial?Math.max(.12,src.opacity):src.opacity,depthWrite:!src.transparent,
      side:usdz?THREE.FrontSide:THREE.DoubleSide})); };
  for(const g of root.children){
    if(!g.visible) continue; const layer=g.name;
    g.traverse(o=>{
      if(!o.isMesh||!shown(o,root)) return;
      const ud=o.userData;
      if(ud.pts){ // tulangan: dibuat ulang dari garis sumbunya
        const src=ud.base||o.material, col=hex(src.color);
        off.setFromMatrixPosition(o.parent.matrixWorld);
        const P=[]; for(const p of ud.pts){ const q=new THREE.Vector3(p[0]*S,p[1]*S,p[2]*S).add(off); if(!P.length||q.distanceToSquared(P.at(-1))>1e-12) P.push(q); }
        if(P.length<2) return;
        const parts=clipLine(P,planes).filter(L=>L.length>1&&L.at(-1).distanceTo(L[0])>2e-4); if(!parts.length) return;
        bars++; if(P.some(q=>planes.some(pl=>pl.distanceToPoint(q)<0))) cutBars++;
        const b=bucket(`${layer}|${col}`,`${labelOf(layer)} ${col}`,()=>new THREE.MeshStandardMaterial({name:`Tulangan ${col}`,color:src.color.clone(),roughness:.45,metalness:.45}));
        for(const L of parts){ const tg=tubeGeo(simplify(L,0.12*ud.d*S),ud.d/2*S,usdz?RADIAL_USDZ:RADIAL); b.addIndexed(tg); tg.dispose(); }
        return;
      }
      const src=ud.mat0||o.material; if(!src?.color) return;
      let geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      if(!geo.attributes.normal) geo.computeVertexNormals();
      geo.applyMatrix4(o.matrixWorld);  // normal ikut diputar oleh applyMatrix4
      const r=clipTris(geo.attributes.position.array,geo.attributes.normal.array,planes);
      surf(src,layer).addFlat(r.pos,r.nor); geo.dispose();
    });
  }
  const inner=new THREE.Group(); let tris=0, verts=0;
  for(const b of buckets.values()) for(const m of b.meshes()){ inner.add(m); verts+=m.geometry.attributes.position.count; tris+=(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3; }
  // Model diletakkan di titik asal: tengah denah di (0, 0) dan dasar model di y = 0, supaya mudah ditempatkan di lantai dalam AR
  const bb=new THREE.Box3().setFromObject(inner), c=bb.getCenter(new THREE.Vector3());
  inner.position.set(-c.x,-bb.min.y,-c.z);
  const out=new THREE.Group(); out.name=name; out.add(inner);
  const size=bb.getSize(new THREE.Vector3());
  return {group:out,stats:{bars,cutBars,meshes:inner.children.length,tris:Math.round(tris),verts,size:[size.x,size.y,size.z]}};
}
export function disposeExport(group){ const ms=new Set(); group.traverse(o=>{ if(o.isMesh){ o.geometry.dispose(); ms.add(o.material); } }); ms.forEach(m=>m.dispose()); }

export async function toGLB(group){
  const { GLTFExporter }=await import('three/addons/exporters/GLTFExporter.js');
  return new GLTFExporter().parseAsync(group,{binary:true});
}
export async function toUSDZ(group){
  const { USDZExporter }=await import('three/addons/exporters/USDZExporter.js');
  return new USDZExporter().parse(group,{quickLookCompatible:true});
}

export const mb=n=>`${(n/1048576).toLocaleString('id-ID',{maximumFractionDigits:1})} MB`;
export function download(data,name,type){
  const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type})), a=document.createElement('a');
  a.href=url; a.download=name; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),5000);
}

/* Tampilan AR memakai komponen web <model-viewer> dari Google (gratis, dimuat dari CDN hanya saat tombol AR ditekan,
   sekitar 290 KB terkompresi; three.js miliknya terpisah dari three.js halaman ini). Android memakai WebXR di Chrome,
   iPhone dan iPad memakai AR Quick Look dengan berkas USDZ yang dibuat di sini. Scene Viewer Android tidak dipakai karena
   butuh alamat berkas publik, sedangkan model ini dibuat di browser. Di perangkat tanpa AR, dialog tetap menampilkan
   pratinjau model yang bisa diputar dan tautan unduhan. */
const MV_URL='https://cdn.jsdelivr.net/npm/@google/model-viewer@4.4.0/dist/model-viewer.min.js';
let mvLoad=null;
const loadMV=()=>mvLoad??=import(MV_URL).catch(e=>{ mvLoad=null; throw e; });
const quickLook=()=>{ const a=document.createElement('a'); return !!a.relList?.supports?.('ar'); };
const tick=()=>new Promise(r=>setTimeout(r,20));
let arSession=0;

// make(usdz) mengembalikan {group, stats} dari buildExport; base adalah nama berkas tanpa ekstensi.
// dir: arah kamera layar (dari target ke kamera), supaya pratinjau dibuka dari sudut pandang yang sama
export async function openAR({make,base,title,dir,onDone}){
  const dlg=document.getElementById('arDlg'), stage=document.getElementById('arStage'), note=document.getElementById('arNote'),
    meta=document.getElementById('arMeta'), aG=document.getElementById('arGlb'), aU=document.getElementById('arUsdz');
  const id=++arSession, urls=[];
  const url=(buf,type)=>{ const u=URL.createObjectURL(new Blob([buf],{type})); urls.push(u); return u; };
  document.getElementById('arT').textContent=`Lihat dalam AR: ${title}`;
  stage.innerHTML='<p class="ar-load">Menyiapkan model...</p>'; note.textContent=''; meta.textContent='';
  aG.removeAttribute('href'); aU.removeAttribute('href'); aG.download=base+'.glb'; aU.download=base+'.usdz';
  dlg.onclose=()=>{ arSession++; stage.innerHTML=''; urls.forEach(u=>URL.revokeObjectURL(u)); aU.onclick=null; };
  dlg.showModal();
  const mv=loadMV();
  await tick(); if(id!==arSession) return;
  let usdzURL=null;
  const T0=performance.now(), {group,stats}=make(false), glb=await toGLB(group); disposeExport(group);
  const glbURL=url(glb,'model/gltf-binary'), ms=performance.now()-T0; aG.href=glbURL;
  const ios=quickLook();
  const makeUSDZ=async()=>{ if(usdzURL) return usdzURL; const {group}=make(true), buf=await toUSDZ(group); disposeExport(group);
    if(id!==arSession) return null; usdzURL=url(buf,'model/vnd.usdz+zip'); aU.href=usdzURL; aU.dataset.bytes=buf.byteLength; return usdzURL; };
  if(ios) await makeUSDZ();
  else aU.onclick=async e=>{ if(aU.href) return; e.preventDefault(); aU.textContent='Menyiapkan...'; const u=await makeUSDZ(); aU.textContent='Unduh USDZ'; if(u) aU.click(); };
  if(id!==arSession) return;
  const [x,y,z]=stats.size.map(v=>v.toLocaleString('id-ID',{maximumFractionDigits:2}));
  meta.textContent=`${stats.bars.toLocaleString('id-ID')} batang, ukuran ${x} × ${y} × ${z} m, GLB ${mb(glb.byteLength)}.`;
  onDone?.({...stats,glbBytes:glb.byteLength,ms});
  try{ await mv; }catch(e){ if(id===arSession){ stage.innerHTML='<p class="ar-load">Pratinjau AR gagal dimuat. Periksa koneksi internet. Berkas model tetap bisa diunduh di bawah.</p>'; } return; }
  if(id!==arSession) return;
  const el=document.createElement('model-viewer');
  el.setAttribute('src',glbURL); if(usdzURL) el.setAttribute('ios-src',usdzURL);
  for(const [k,v] of Object.entries({ar:'','ar-modes':'webxr quick-look','camera-controls':'','touch-action':'pan-y','shadow-intensity':'0.6',
    'environment-image':'neutral',alt:`Model 3D ${title}`,'interaction-prompt':'none'})) el.setAttribute(k,v);
  if(dir){ const [x,y,z]=dir, l=Math.hypot(x,y,z)||1; el.setAttribute('camera-orbit',`${Math.atan2(x,z)}rad ${Math.acos(Math.max(-1,Math.min(1,y/l)))}rad auto`); }
  el.innerHTML='<button slot="ar-button" class="ar-go">Tempatkan di ruangan</button>';
  stage.innerHTML=''; stage.append(el);
  const say=()=>{ if(id!==arSession) return;
    note.textContent=el.canActivateAR
      ?'Tekan Tempatkan di ruangan, arahkan kamera ke lantai, lalu ketuk untuk menaruh model. Ukuran awalnya sama dengan ukuran sebenarnya.'
      :'Perangkat ini tidak mendukung AR. Model tetap bisa diputar di sini. Untuk AR, buka halaman ini di Chrome pada ponsel Android atau Safari pada iPhone dan iPad (tombol bagikan di atas menyalin tautannya).'; };
  el.addEventListener('load',say,{once:true}); setTimeout(say,1500);
}
