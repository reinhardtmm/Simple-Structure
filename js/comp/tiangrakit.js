import {AREA,COL,DAGG,fmt,up5,up50,spread,turtle,rectCage,lift3D,asPerM,devLen,barisLain,LAIN_TXT,psiOf,ldc,ldhGen,ashReq,checker,KAIT_FIELD,hookOf} from '../core.js';
import {STOK,rBend,barPath,splitAlt,gaps} from './rakit.js';

/* Fondasi tiang-rakit: rakit pelat rata yang bekerja bersama tiang bor di bawahnya.
   Rujukan: SNI 8460:2017 9.4.5 dan 9.7.1 (sistem gabungan), SNI 2847:2019 13.3.4, 13.4.2, 18.13.2, dan 18.13.4 (detailing).
   Sumbu: x dan z mendatar dengan pusat rakit di 0, y = 0 di dasar rakit, tiang ke arah y negatif. */
const G8460='SNI 8460:2017 ';

// Menggeser batang anyaman ke tempat terdekat yang tidak menembus batang tegak (obs) dan tidak menempel pada batang sebelumnya.
// w = lebar tambahan di satu sisi akibat batang lewatan. n = jumlah batang yang tidak mendapat tempat.
function geser(list,obs,d,dO,w){
  const a=(d+dO)/2+2, cl=Math.max(25,d,4/3*DAGG)+d+w, u=[...new Set(obs.map(v=>Math.round(v*10)/10))], out=[]; let n=0;
  const bebas=q=>u.every(o=>q<=o-a-w+1e-6||q>=o+a-1e-6);
  const lo=list[0], hi=list.at(-1), s=list.length>1?list[1]-list[0]:0;
  list.forEach((p,i)=>{
    const prev=out.at(-1)??-Infinity;
    const c=[p,...u.filter(o=>Math.abs(o-p)<s+a+w).flatMap(o=>[o-a-w,o+a])].filter(q=>q>=lo&&q<=hi&&q>=prev+cl-1e-6&&(i===list.length-1||q<=hi-cl)&&bebas(q)).sort((x,y)=>Math.abs(x-p)-Math.abs(y-p));
    if(c.length) out.push(c[0]); else { n++; out.push(Math.max(p,prev+0.001)); }
  });
  return {pos:out,n};
}
// Jarak titik (x,z) ke garis patah di denah
function jarak(x,z,pl){
  let m=Infinity;
  for(let i=1;i<pl.length;i++){ const [a,b]=pl[i-1],[c,e]=pl[i],L=(c-a)**2+(e-b)**2,t=L?Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(e-b))/L)):0; m=Math.min(m,Math.hypot(x-a-t*(c-a),z-b-t*(e-b))); }
  return m;
}

export default {
  id:'tiangrakit', name:'Fondasi tiang-rakit', sysDependent:true, noCombo:true,
  refExtra:', serta SNI 8460:2017 untuk sistem gabungan tiang dan rakit (daya dukung, pembagian beban, dan penurunan tidak dihitung di sini)',
  defaults:{
    SRPMB:{nx:1,nz:1,Lx:5000,Lz:5000,ov:800,h:850,bc:500,nt:1,D:500,Lp:4500,embed:100,npb:8,dbp:16,dsp:10,s1:150,s2:150,db:16,sb:125,dt:16,st:125,amin:'semua',mt:'bawah',dk:16,sk:1000,nc:3,dbc:19,dsc:10,sc:150,kait:90,fc:25,fy:420,cover:75,atas:'dalam',coverT:50},
    SRPMK:{nx:1,nz:1,Lx:6000,Lz:5000,ov:1000,h:1000,bc:600,nt:1,D:600,Lp:4500,embed:100,npb:8,dbp:19,dsp:13,s1:45,s2:150,db:19,sb:150,dt:19,st:150,amin:'semua',mt:'bawah',dk:16,sk:1000,nc:3,dbc:22,dsc:13,sc:100,fc:30,fy:420,cover:75,atas:'dalam',coverT:50}
  },
  schema:[
    ['Geometri rakit',[{k:'nx',label:'Jumlah bentang arah x',unit:'bentang',min:1,max:2},{k:'nz',label:'Jumlah bentang arah z',unit:'bentang',min:1,max:2},{k:'Lx',label:'Jarak sumbu kolom arah x',unit:'mm',min:3000,max:8000,step:100},{k:'Lz',label:'Jarak sumbu kolom arah z',unit:'mm',min:3000,max:8000,step:100},{k:'ov',label:'Muka kolom tepi ke tepi rakit',unit:'mm',min:300,max:2000,step:50},{k:'h',label:'Tebal rakit h',unit:'mm',min:500,max:2500,step:50},{k:'bc',label:'Sisi kolom',unit:'mm',min:300,max:900,step:25}]],
    ['Tiang bor',[{k:'nt',label:'Tiang tambahan di antara kolom',opts:[[0,'Tidak ada'],[1,'1 per bentang'],[2,'2 per bentang']]},{k:'D',label:'Diameter tiang',unit:'mm',opts:[400,500,600,800]},{k:'Lp',label:'Panjang tiang yang ditampilkan',unit:'mm',min:3000,max:6000,step:500},{k:'embed',label:'Tiang masuk ke rakit',unit:'mm',min:50,max:200,step:5}]],
    ['Tulangan tiang',[{k:'npb',label:'Jumlah tulangan tiang',unit:'batang',min:6,max:16},{k:'dbp',label:'Diameter tulangan tiang',unit:'D',opts:[13,16,19,22,25]},{k:'dsp',label:'Diameter spiral',unit:'D',opts:[10,13]},{k:'s1',label:'Jarak spiral daerah kekang',unit:'mm',min:40,max:200,step:5,show:s=>s==='SRPMK'},{k:'s2',label:s=>s==='SRPMK'?'Jarak spiral di bawahnya':'Jarak spiral',unit:'mm',min:75,max:300,step:5}]],
    ['Anyaman rakit',[{k:'db',label:'Diameter anyaman bawah',unit:'D',opts:[13,16,19,22,25]},{k:'sb',label:'Spasi anyaman bawah',unit:'mm',min:100,max:300,step:5},{k:'dt',label:'Diameter anyaman atas',unit:'D',opts:[13,16,19,22,25]},{k:'st',label:'Spasi anyaman atas',unit:'mm',min:100,max:300,step:5},{k:'amin',label:'Tulangan minimum 8.6.1.1',opts:[['semua','Setiap muka dan arah'],['tarik','Muka tarik saja']]},{k:'mt',label:'Muka tarik menurut analisis',opts:[['bawah','Muka bawah'],['atas','Muka atas'],['keduanya','Kedua muka']],show:(s,p)=>p.amin==='tarik'},{k:'dk',label:'Diameter kursi tulangan',unit:'D',opts:[13,16,19,22]},{k:'sk',label:'Jarak kursi tulangan',unit:'mm',min:500,max:2000,step:50}]],
    ['Tulangan kolom (stek)',[{k:'nc',label:'Tulangan kolom per sisi',unit:'batang',min:2,max:7},{k:'dbc',label:'Diameter tulangan kolom',unit:'D',opts:[16,19,22,25]},{k:'dsc',label:'Diameter sengkang kolom',unit:'D',opts:[10,13]},{k:'sc',label:'Spasi sengkang kolom di dalam rakit',unit:'mm',min:75,max:300,step:5},KAIT_FIELD]],
    ['Material',[{k:'fc',label:"Mutu beton fc'",unit:'MPa',opts:[25,30,35]},{k:'fy',label:'Mutu baja fy',unit:'MPa',opts:[280,420]},{k:'cover',label:'Selimut tiang, sisi bawah, dan samping',unit:'mm',min:50,max:100,step:5},{k:'atas',label:'Kondisi sisi atas rakit',opts:[['dalam','Di dalam ruangan'],['tanah','Terkena cuaca atau tanah']]},{k:'coverT',label:'Selimut atas',unit:'mm',min:20,max:100,step:5}]]
  ],
  teori:{
    common:`<h3>Fondasi tiang-rakit</h3><p>Fondasi tiang-rakit adalah pelat beton tebal yang bekerja bersama tiang di bawahnya. Sebagian beban gedung diteruskan rakit langsung ke tanah di bawah pelat, dan sebagian lagi diteruskan tiang ke tanah yang lebih dalam. Tiang sering ditambahkan untuk mengurangi penurunan rakit.</p><h4>Bedanya dengan fondasi lain</h4><ul><li><b>Pile cap</b> menyatukan beberapa tiang di bawah satu kolom, dan umumnya seluruh beban dianggap dipikul tiang.</li><li><b>Fondasi rakit</b> hanya mengandalkan tanah di bawah pelat.</li><li><b>Tiang-rakit</b> memakai keduanya, sehingga pembagian bebannya harus dianalisis. Rakit yang dibuat untuk menggantikan tiang tidak otomatis menjadi tiang-rakit.</li></ul><h4>Syarat SNI 8460:2017 untuk sistem gabungan</h4><ul><li>Tiang yang dipakai bersifat <b>tiang friksi</b> <span class="pasal">9.4.5(a)</span>.</li><li><b>Tulangan</b> didesain untuk keadaan paling kritis dari dua kombinasi: rakit 75% dan tiang 25%, atau rakit 25% dan tiang 75% <span class="pasal">9.4.5(b)</span>.</li><li><b>Pembagian gaya</b> dihitung dengan metode numerik yang rasional <span class="pasal">9.4.5(c)</span>.</li><li><b>Penurunan</b> tidak lebih dari 15 cm, kecuali dapat dibuktikan bahwa bangunan dan lingkungannya tetap aman <span class="pasal">9.4.5(e)</span>.</li><li>Untuk perencanaan tiang, beban yang dianggap dipikul rakit <b>tidak lebih dari 25%</b> beban total, kecuali didukung analisis detail interaksi tanah, tiang, dan rakit <span class="pasal">9.7.1</span>.</li><li><b>Jarak antar pusat tiang</b> lingkaran minimal 2,5 kali diameter <span class="pasal">9.7.1.2</span>.</li></ul><h4>Bagian yang terlihat di model</h4><ul><li><b>Satu tiang di bawah setiap kolom</b>, ditambah tiang di antara kolom. Susunan ini hanya contoh. Jumlah, letak, dan panjang tiang ditentukan oleh analisis geoteknik.</li><li><b>Kepala tiang</b> masuk sedikit ke dalam rakit, dan tulangannya diteruskan lurus sepanjang ℓd <span class="pasal">Tabel 25.4.2.2</span>.</li><li><b>Anyaman bawah</b> diletakkan tepat di atas kepala tiang. Beberapa batang digeser supaya tidak menembus tulangan tiang.</li><li><b>Anyaman atas</b> disangga kursi tulangan. Di antara kolom, reaksi tiang dan tanah mendorong rakit ke atas, sehingga serat atas dapat tertarik.</li></ul>`,
    SRPMB:`<h4>Detailing umum</h4><ul><li><b>Rakit</b> mengikuti Pasal 8 tentang pelat dua arah <span class="pasal">13.3.4.1</span> tanpa metode desain langsung <span class="pasal">13.3.4.2</span>. Tulangan minimumnya mengikuti 8.6.1.1 <span class="pasal">13.3.4.4</span>.</li><li><b>Di atas tiang</b>, rakit juga berperan sebagai pile cap, sehingga model memakai tinggi efektif minimum 300 mm <span class="pasal">13.4.2.1</span>. Reaksi tiang boleh dianggap terpusat di pusat tiang <span class="pasal">13.4.2.2</span>.</li><li><b>Selimut</b> 75 mm untuk beton yang dicor langsung di atas atau di dalam tanah <span class="pasal">Tabel 20.6.1.3.1</span>.</li><li><b>Stek kolom</b> minimal 0,005 luas kolom <span class="pasal">16.3.4.1</span>.</li></ul>`,
    SRPMK:`<h4>Detailing KDS D sampai F</h4><ul><li><b>Rakit</b> tetap mengikuti Pasal 8 <span class="pasal">13.3.4.1</span>, dengan tinggi efektif minimum pile cap 300 mm di atas tiang <span class="pasal">13.4.2.1</span>.</li><li><b>Daerah kekang di kepala tiang</b> sepanjang minimal 5 kali diameter tiang dan tidak kurang dari 1,8 m di bawah dasar rakit <span class="pasal">18.13.4.3(a)</span>. Lentur tiang saat gempa sangat besar tepat di bawah pelat <span class="pasal">R18.13.4.3</span>.</li><li><b>Tiang yang menahan tarik</b> harus punya tulangan menerus, dan tulangannya disalurkan ke dalam rakit <span class="pasal">18.13.4.1</span>.</li><li><b>Tulangan kolom</b> disalurkan penuh untuk tarik di dalam rakit <span class="pasal">18.13.2.1</span>, dengan ujung kait mengarah ke pusat kolom <span class="pasal">18.13.2.2</span>.</li><li><b>Kolom dekat tepi.</b> Bila jarak muka kolom ke tepi rakit paling besar h/2, pengekangan kolom diteruskan ke dalam rakit <span class="pasal">18.13.2.3</span>.</li><li><b>Gaya angkat</b> pada kolom akibat gempa membutuhkan tulangan atas <span class="pasal">18.13.2.4</span>.</li></ul>`
  },
  build(p,sys){
    const K=sys==='SRPMK';
    const {Lx,Lz,ov,h,bc,D,Lp,embed,npb,dbp,dsp,db,dt,nc,dbc,dsc,sc,dk,sk,fc,fy,cover,coverT}=p;
    const nx=Math.round(p.nx), nz=Math.round(p.nz), nt=Math.round(p.nt), hook=hookOf(p,K);
    const X=nx*Lx+bc+2*ov, Z=nz*Lz+bc+2*ov;
    const sumbu=(n,L)=>Array.from({length:n+1},(_,i)=>(i-n/2)*L), mid=a=>a.slice(1).map((v,i)=>(v+a[i])/2);
    const cx=sumbu(nx,Lx), cz=sumbu(nz,Lz), px=sumbu(nx*(nt+1),Lx/(nt+1)), pz=sumbu(nz*(nt+1),Lz/(nt+1));
    const piles=px.flatMap(x=>pz.map(z=>[x,z])), sp=Math.min(Lx,Lz)/(nt+1);
    const bars=[], zones=[], labels=[];
    const push=(pts,d,layer,color,info,maxSeg)=>bars.push({pts,d,layer,color,info,...(maxSeg?{maxSeg}:{})});
    const onX=(pts,z)=>pts.map(([u,y])=>[u,y,z]), onZ=(pts,x)=>pts.map(([u,y])=>[x,y,u]);

    /* ---- elevasi dan batas: anyaman bawah berada di atas kepala tiang ---- */
    const rb=rBend(db), rt=rBend(dt);
    const yBx=Math.max(cover,embed+10)+db/2, yBz=yBx+db, yTx=h-coverT-dt/2, yTz=yTx-dt;
    const side=(W,d)=>W/2-cover-d/2, inset=1.3*Math.max(db,dt);
    const aB=side(X,db), bB=side(Z,db), aT=aB-inset, bT=bB-inset;
    const roomB=h-coverT-db/2-yBz-rb, roomT=yTz-cover-dt/2-rt;
    const tailB=Math.max(0,Math.min(12*db,roomB)), tailT=Math.max(0,Math.min(12*dt,roomT));
    const addB=rb*(Math.PI/2-1)+tailB, addT=rt*(Math.PI/2-1)+tailT;
    const lapXB=2*aB+2*addB>STOK, lapZB=2*bB+2*addB>STOK, lapXT=2*aT+2*addT>STOK, lapZT=2*bT+2*addT>STOK;
    const lapB=lapXB||lapZB, lapT=lapXT||lapZT, anyLap=lapB||lapT;

    /* ---- stek kolom ---- */
    const cg=rectCage({B:bc,H:bc,cover:40,ds:dsc,db:dbc,nu:nc,nv:nc,hook,allSup:K});
    const rh=rBend(dbc), th=12*dbc, reach=rh+th, yTop=h+700, lift=1.1*dbc, yHook0=yBz+db/2+dbc/2;
    const inside=(x,z)=>Math.abs(x)<=X/2-cover-dbc/2&&Math.abs(z)<=Z/2-cover-dbc/2;
    const stek=cx.flatMap(x0=>cz.map(z0=>cg.pos.map(([u,v])=>{
      const alongX=Math.abs(u)>=Math.abs(v), s0=Math.sign(alongX?u:v)||1, x=x0+u, z=z0+v; let sg=K?-s0:s0;
      if(!K&&!inside(x+(alongX?sg*reach:0),z+(alongX?0:sg*reach))) sg=-sg;
      return {x0,z0,u,v,alongX,sg,lv:(alongX?0:2)+(sg>0?0:1)};
    })));

    /* ---- tulangan tiang: diputar supaya paling jauh dari kait stek dan kait silang kolom di atasnya ---- */
    const Rb=D/2-cover-dsp-dbp/2, Rs=D/2-cover-dsp/2, clP=2*Rb*Math.sin(Math.PI/npb)-dbp;
    const garis=[...stek.flat().map(q=>({r:dbc/2,pl:[[q.u,q.v],[q.u+(q.alongX?q.sg*reach:0),q.v+(q.alongX?0:q.sg*reach)]]})),{r:dsc/2,pl:cg.hoop.map(([u,v])=>[u,v])},...cg.ties.map(t=>({r:dsc/2,pl:t.pts}))];
    let fase=0, clK=-Infinity;
    for(let i=0;i<24;i++){ const f=2*Math.PI/npb*i/24; let m=Infinity;
      for(let k=0;k<npb;k++){ const t=f+2*Math.PI*k/npb; for(const g of garis) m=Math.min(m,jarak(Rb*Math.cos(t),Rb*Math.sin(t),g.pl)-g.r-dbp/2); }
      if(m>clK+0.01){ clK=m; fase=f; } }
    const ring=Array.from({length:npb},(_,k)=>{ const t=fase+2*Math.PI*k/npb; return [Rb*Math.cos(t),Rb*Math.sin(t)]; });
    // di dalam rakit tulangan tiang tidak diikat spiral, jadi jarak bersihnya harus ≥ 2db untuk baris pertama
    const lainP=barisLain(clP,dbp,Infinity), ldp=devLen(fy,fc,dbp,1,lainP), yPileTop=embed+ldp;
    const Lc=K?up50(Math.max(5*D,1800)):0, yBot=-Lp+100;
    const iP={t:`Tulangan tiang ${npb}D${dbp}`,b:[`Diteruskan lurus ke dalam rakit sepanjang ℓd = ${fmt(ldp)} mm dari kepala tiang, supaya tiang dan rakit bekerja bersama.`],pasal:K?'Pasal 18.13.4.1':'Pasal 25.4.2'};
    const nSeg=piles.length>16?12:16;
    piles.forEach(([x,z])=>{
      ring.forEach(([u,v])=>push([[x+u,yBot,z+v],[x+u,yPileTop,z+v]],dbp,'tiang',COL.tie,iP));
      const seg=(y0,y1,pitch,col,inf)=>{ const turns=(y0-y1)/pitch;
        for(let a=0;a<turns-1e-6;a+=8){ const tn=Math.min(8,turns-a), n=Math.ceil(tn*nSeg), pts=[];
          for(let k=0;k<=n;k++){ const q=a+tn*k/n, t=2*Math.PI*q; pts.push([x+Rs*Math.cos(t),y0-q*pitch,z+Rs*Math.sin(t)]); }
          push(pts,dsp,'spiral',col,inf,n*2+8); } };
      if(K){ const yk=Math.max(-Lc,yBot);
        seg(-30,yk,p.s1,COL.conf,{t:`Spiral D${dsp} jarak ${p.s1} mm`,b:[`Daerah kekang kepala tiang sepanjang maks(5D; 1800) = ${fmt(Lc)} mm di bawah dasar rakit.`],pasal:'Pasal 18.13.4.3'});
        seg(yk,yBot,p.s2,COL.mid,{t:`Spiral D${dsp} jarak ${p.s2} mm`,b:['Di bawah daerah kekang, jarak spiral boleh lebih renggang.'],pasal:'SNI 8460:2017'});
      } else seg(-30,yBot,p.s2,COL.mid,{t:`Spiral D${dsp} jarak ${p.s2} mm`,b:['Mengekang beton tiang dan menahan geser.'],pasal:'SNI 8460:2017'});
    });

    /* ---- anyaman ---- */
    const row=(end,r,d,lap,s)=>{ const e=end-r-(lap?d:0); return spread(-e,e,s); };
    const uz=pz.flatMap(z=>ring.map(q=>z+q[1])), ux=px.flatMap(x=>ring.map(q=>x+q[0]));
    const gXB=geser(row(bB,rb,db,lapXB,p.sb),uz,db,dbp,lapXB?db:0), gZB=geser(row(aB,rb,db,lapZB,p.sb),ux,db,dbp,lapZB?db:0);
    const gXT=geser(row(bT,rt,dt,lapXT,p.st),cz.flatMap(c=>cg.pos.map(q=>c+q[1])),dt,dbc,lapXT?dt:0), gZT=geser(row(aT,rt,dt,lapZT,p.st),cx.flatMap(c=>cg.pos.map(q=>c+q[0])),dt,dbc,lapZT?dt:0);
    const posXB=gXB.pos, posZB=gZB.pos, posXT=gXT.pos, posZT=gZT.pos, nTabrak=gXB.n+gZB.n+gXT.n+gZT.n;
    const gB=[...gaps(posXB),...gaps(posZB)], gT=[...gaps(posXT),...gaps(posZT)];
    const sMaxB=Math.max(...gB), sMaxT=Math.max(...gT), clB=Math.min(...gB)-db*(lapB?2:1), clT=Math.min(...gT)-dt*(lapT?2:1);
    const psiB=psiOf(yBx-db/2), psiT=psiOf(yTz-dt/2), lainB=barisLain(clB,db,cover), lainT=barisLain(clT,dt,coverT);
    const ldB=devLen(fy,fc,db,psiB,lainB), ldT=devLen(fy,fc,dt,psiT,lainT), lsOf=ld=>up50(Math.max(1.3*ld,300)), lsB=lsOf(ldB), lsT=lsOf(ldT);
    let lapGeser=false, maxPiece=0;
    const lapAt={xB:new Set(),zB:new Set(),xT:new Set(),zT:new Set()};
    const mat=(key,pos,end,y,dir,d,r,tail,add,cands,ls,layer,color,info,place)=>pos.forEach((q,k)=>{
      splitAlt(k,-end,end,true,true,cands,ls,add,r).forEach((s,i)=>{
        if(s.c!==undefined){ lapAt[key].add(Math.round(s.c)); if(!cands.some(c=>Math.abs(c-s.c)<1)) lapGeser=true; }
        maxPiece=Math.max(maxPiece,s.u1-s.u0+(s.h0?add:0)+(s.h1?add:0));
        push(place(barPath(s.u0,s.u1,y,dir,r,tail,s.h0,s.h1),q+(i%2)*d),d,layer,color,info);
      }); });
    const lapTxt=(on,ls,where)=>on?`Total panjangnya lebih dari 12 m, jadi disambung lewatan ${fmt(ls)} mm di sekitar ${where}.`:'';
    const kaitTxt=d=>`Ujung di tepi rakit diberi kait 90° dengan perpanjangan ${fmt(d)} mm (praktik umum).`;
    const iB=(ar,lap)=>({t:`Anyaman bawah arah ${ar} D${db}-${p.sb}`,b:['Diletakkan tepat di atas kepala tiang. Menahan tarik di serat bawah, terutama di sekitar kolom.','Beberapa batang digeser supaya tidak menembus tulangan tiang.',kaitTxt(tailB),lapTxt(lap,lsB,'tengah bentang')],pasal:'Pasal 13.3.4, 8.6.1.1'});
    const iT=(ar,lap)=>({t:`Anyaman atas arah ${ar} D${dt}-${p.st}`,b:['Menahan tarik di serat atas di antara kolom, tempat reaksi tiang dan tanah mendorong rakit ke atas.',K?'Juga diperlukan bila gempa menimbulkan gaya angkat pada kolom.':'',kaitTxt(tailT),lapTxt(lap,lsT,'sumbu kolom')],pasal:K?'Pasal 13.3.4, 8.6.1.1, 18.13.2.4':'Pasal 13.3.4, 8.6.1.1'});
    mat('xB',posXB,aB,yBx,1,db,rb,tailB,addB,mid(cx),lsB,'bx',COL.matA,iB('x',lapXB),onX);
    mat('zB',posZB,bB,yBz,1,db,rb,tailB,addB,mid(cz),lsB,'bz',COL.matB,iB('z',lapZB),onZ);
    mat('xT',posXT,aT,yTx,-1,dt,rt,tailT,addT,cx,lsT,'tx',COL.webH,iT('x',lapXT),onX);
    mat('zT',posZT,bT,yTz,-1,dt,rt,tailT,addT,cz,lsT,'tz',COL.mid,iT('z',lapZT),onZ);

    /* ---- stek dan sengkang kolom ---- */
    const dekat=K&&ov<=h/2;
    const iD={t:`Stek kolom ${cg.pos.length}D${dbc}`,b:[`Kait 90° di atas anyaman bawah dengan perpanjangan ${fmt(th)} mm, ${K?'mengarah ke pusat kolom':'mengarah ke luar, kecuali bila ujungnya akan keluar dari batas selimut tepi rakit'}.`,'Kait dibuat bertingkat supaya batang yang berlawanan arah tidak saling menembus.'],pasal:K?'Pasal 18.13.2.1, 18.13.2.2':'Pasal 16.3.4, 25.4.9'};
    const iH={t:`Sengkang kolom D${dsc}-${sc}`,b:['Di dalam rakit, sengkang menjaga posisi stek saat pengecoran.',dekat?'Kolom tepi dekat dengan tepi rakit, jadi sengkang di dalam rakit juga harus memenuhi syarat pengekangan kolom.':'','Di atas rakit, sengkang mengikuti detailing kolom.'],pasal:dekat?'Pasal 18.13.2.3':'praktik'};
    const lvMax=Math.max(...stek.flat().map(q=>q.lv)), hy=[];
    for(let y=yTz-dt/2-3*dsc;y>yHook0+3*lift+rh+2*dsc;y-=sc) hy.push(y);
    const nIn=hy.length;
    for(let y=h+50;y<yTop-50;y+=sc) hy.push(y);
    stek.forEach(g=>{
      g.forEach(q=>{ const yH=yHook0+q.lv*lift, x=q.x0+q.u, z=q.z0+q.v, t=turtle(0,yTop,-Math.PI/2); t.fwd(yTop-yH-rh).turn(90,rh).fwd(th);
        push(t.pts.map(([s,y])=>q.alongX?[x+q.sg*s,y,z]:[x,y,z+q.sg*s]),dbc,'stek',COL.dowel,iD); });
      const {x0,z0}=g[0];
      hy.forEach((y,i)=>{ push(lift3D(cg.hoop,(u,v,w)=>[x0+u,y+w,z0+v],dsc*1.05),dsc,'sengkang',K&&(i>=nIn||dekat)?COL.conf:COL.mid,iH);
        cg.ties.forEach(t=>push(t.pts.map(([u,v])=>[x0+u,y+dsc*1.1,z0+v]),dsc,'sengkang',COL.tie,iH)); });
    });

    /* ---- kursi tulangan: di atas kepala tiang, kursi digeser ke samping tiang ---- */
    const yF=yBz+db/2+dk/2, yP=yTz-dt/2-dk/2, hk=yP-yF, rk=Math.min(rBend(dk),hk/2);
    const back=up50(Math.max(300,sMaxT+2*rk)), foot=up50(Math.max(150,sMaxB+rk)), half=back/2+foot;
    const iK={t:`Kursi tulangan D${dk}`,b:[`Menyangga anyaman atas setinggi ${fmt(hk)} mm di atas anyaman bawah. Jarak antar kursi sekitar ${fmt(sk)} mm, dan digeser bila bertemu tulangan tiang atau kolom.`,'Ukuran dan jaraknya hanya contoh. Tentukan dari berat tulangan dan beban pekerja.'],pasal:'praktik'};
    const kt=turtle(-half,yF,0);
    kt.fwd(foot-rk).turn(90,rk).fwd(hk-2*rk).turn(-90,rk).fwd(back-2*rk).turn(-90,rk).fwd(hk-2*rk).turn(90,rk).fwd(foot-rk);
    const kLim=Math.max(0,X/2-cover-half-150), zLim=Z/2-500, clr=bc/2+(K?0:reach)+100, rP=D/2+dk;
    const kena=(x,z)=>piles.some(q=>Math.abs(x-q[0])<half+rP&&Math.abs(z-q[1])<rP)||cx.some(c=>Math.abs(x-c)<clr+half)&&cz.some(c=>Math.abs(z-c)<clr);
    const kursi=new Set();
    spread(-kLim,kLim,sk).forEach(x=>spread(-zLim,zLim,sk).forEach(z=>{
      const c=[z,...pz.flatMap(q=>[q-rP-1,q+rP+1])].filter(q=>Math.abs(q-z)<=sk/2&&Math.abs(q)<=zLim&&!kena(x,q)).sort((a,b)=>Math.abs(a-z)-Math.abs(b-z));
      if(c.length&&!kursi.has(x+'|'+c[0])){ kursi.add(x+'|'+c[0]); push(kt.pts.map(([u,y])=>[x+u,y,c[0]]),dk,'kursi',COL.lap,iK); } }));

    /* ---- beton, zona, label ---- */
    const concrete=[{box:[-X/2-100,X/2+100,-50,0,-Z/2-100,Z/2+100],kind:'stub'},{box:[-X/2,X/2,0,h,-Z/2,Z/2]},...piles.map(([x,z])=>({cyl:{x,z,r:D/2,y0:-Lp,y1:embed}}))];
    cx.forEach(x=>cz.forEach(z=>concrete.push({box:[x-bc/2,x+bc/2,h,yTop,z-bc/2,z+bc/2]})));
    if(K) piles.forEach(([x,z])=>zones.push({box:[x-D/2-15,x+D/2+15,-Math.min(Lc,Lp),0,z-D/2-15,z+D/2+15],color:COL.conf}));
    const zone=(set,ls,alongX,y0,y1)=>set.forEach(c=>zones.push({box:alongX?[c-ls/2,c+ls/2,y0,y1,-Z/2-10,Z/2+10]:[-X/2-10,X/2+10,y0,y1,c-ls/2,c+ls/2],color:COL.lap}));
    zone(lapAt.xB,lsB,true,0,h/2); zone(lapAt.zB,lsB,false,0,h/2); zone(lapAt.xT,lsT,true,h/2,h); zone(lapAt.zT,lsT,false,h/2,h);
    const zf=pz.at(-1);
    labels.push({p:[X/2+120,h/2,Z/2],t:`rakit h = ${fmt(h)} mm`,follow:'beton'},{p:[px[0],-Lp-120,zf],t:'tiang dipotong untuk tampilan',follow:'tiang'},{p:[(px[0]+px[1])/2,-Math.min(900,Lp/2),zf+D/2],t:`${piles.length} tiang Ø${fmt(D)} mm`,follow:'tiang'});
    if(K) labels.push({p:[px.at(-1)+D/2+100,-Math.min(Lc,Lp)/2,zf],t:`daerah kekang ${fmt(Lc)} mm`,c:'conf',follow:'spiral'});
    const first=s=>[...s][0];
    if(lapAt.xB.size) labels.push({p:[first(lapAt.xB),yBx,Z/2],t:`lewatan bawah ${fmt(lsB)} mm`,c:'lap',follow:'bx'});
    else if(lapAt.zB.size) labels.push({p:[X/2,yBz,first(lapAt.zB)],t:`lewatan bawah ${fmt(lsB)} mm`,c:'lap',follow:'bz'});

    /* ---- pemeriksaan ---- */
    const dB=h-yBz, rmin=fy>=420?0.0018:0.0020, Asmin=rmin*1000*h, AsB=asPerM(db,p.sb), AsT=asPerM(dt,p.st);
    const covT=p.atas==='dalam'?20:(dt>=19?50:40), sLim=Math.min(2*h,450), cReq=d=>Math.max(25,d,4/3*DAGG);
    const Ad=cg.pos.length*AREA[dbc], Ag=bc*bc, lc=ldc(fy,fc,dbc), lh=ldhGen(fy,fc,dbc), avail=h-(yHook0+lvMax*lift-dbc/2);
    const avP=yTz-dt/2-embed, eP=ov+bc/2-D/2, rho=npb*AREA[dbp]/(Math.PI*D*D/4), ldhB=ldhGen(fy,fc,db), avE=ov-cover;
    const {C,add}=checker();
    add(null,'Cakupan pemeriksaan','hanya detailing dan jarak tiang. Pembagian beban, daya dukung, penurunan, momen, geser satu arah, dan geser pons di sekitar kolom dan tiang harus dihitung','Pasal 13.3.4, 13.4.2, 22.6');
    add(null,'Pembagian beban rakit dan tiang','tulangan didesain untuk yang paling kritis dari rakit 75% + tiang 25% dan rakit 25% + tiang 75%. Untuk perencanaan tiang, beban pada rakit paling besar 25% beban total, kecuali ada analisis detail interaksi tanah, tiang, dan rakit',G8460+'9.4.5(b), 9.7.1');
    add(null,'Jenis tiang dan penurunan','tiang bersifat tiang friksi, dan penurunan bangunan tidak lebih dari 15 cm kecuali dapat dibuktikan aman',G8460+'9.4.5(a), (e)');
    add(sp>=2.5*D,'Jarak antar pusat tiang',`paling kecil ${fmt(sp)} mm ${sp>=2.5*D?'≥':'<'} 2,5D = ${fmt(2.5*D)} mm`,G8460+'9.7.1.2');
    add(eP>=150,'Jarak muka tiang ke tepi rakit',`${fmt(eP)} mm, umumnya paling sedikit 150 mm`,'praktik');
    add(embed>=75&&embed<=150,'Kepala tiang masuk ke rakit',`${embed} mm, umumnya 75 sampai 150 mm`,'praktik');
    add(ldp<=avP,'Penyaluran tulangan tiang ke rakit',`ℓd = ${fmt(ldp)} mm, tersedia ${fmt(avP)} mm sampai anyaman atas${lainP?LAIN_TXT:''}`,K?'Pasal 18.13.4.1, Tabel 25.4.2.2':'Tabel 25.4.2.2');
    const sesak=clK<0||nTabrak>0;
    add(!sesak,'Pertemuan tulangan di kepala tiang',sesak?`${clK<0?'tulangan tiang berimpit dengan kait stek atau sengkang kolom':''}${clK<0&&nTabrak?', dan ':''}${nTabrak?`${nTabrak} batang anyaman tidak mendapat celah di antara tulangan tegak`:''}. Kurangi jumlah batang, atau atur ulang posisinya di gambar kerja`:`anyaman digeser di antara tulangan tegak. Celah terkecil tulangan tiang ke kait stek dan sengkang kolom ${fmt(clK)} mm`,'praktik');
    add(cover>=75,'Selimut tiang, sisi bawah, dan samping',`${cover} mm, syarat ≥ 75 mm (dicor langsung di atas atau di dalam tanah)`,'Tabel 20.6.1.3.1');
    add(coverT>=covT,'Selimut beton atas',`${coverT} mm, syarat ≥ ${covT} mm (${p.atas==='dalam'?'di dalam ruangan':`terkena cuaca atau tanah, D${dt}`})`,'Tabel 20.6.1.3.1');
    add(dB>=300,'Tinggi efektif tulangan bawah',`d lapisan arah z = ${fmt(dB)} mm, syarat ≥ 300 mm. Rakit dianggap juga berperan sebagai pile cap di atas tiang`,'Pasal 13.4.2.1');
    const mt=p.mt||'bawah';
    [['bawah',AsB],['atas',AsT]].forEach(([m,As])=>{
      const txt=`${fmt(As)} mm²/m, syarat ≥ ${fmt(rmin,4)}Ag = ${fmt(Asmin)} mm²/m`;
      if(p.amin!=='tarik') add(As>=Asmin,`Tulangan minimum muka ${m}, tiap arah`,`${txt}. Mode setiap muka dan arah`,'Pasal 13.3.4.4, 8.6.1.1');
      else if(mt===m||mt==='keduanya') add(As>=Asmin,`Tulangan minimum muka ${m} (muka tarik), tiap arah`,`${txt}. Mode muka tarik saja`,'Pasal 13.3.4.4, 8.6.1.1');
      else add(As>=Asmin?null:false,`Tulangan minimum muka ${m} (bukan muka tarik)`,`${fmt(As)} mm²/m, nilai pembanding ${fmt(Asmin)} mm²/m. Tidak disyaratkan 8.6.1.1 untuk muka tekan, tetapi penjelasan SNI menyarankan tulangan menerus di dekat kedua muka rakit (R13.3.4.4)`,'praktik');
    });
    add(Math.max(sMaxB,sMaxT)<=sLim+0.5,'Spasi maksimum anyaman',`bawah ${fmt(sMaxB)} mm, atas ${fmt(sMaxT)} mm, syarat ≤ min(2h; 450) = ${fmt(sLim)} mm. Termasuk pergeseran batang di dekat tulangan tiang dan stek`,'Pasal 8.7.2.2');
    add(clB>=cReq(db)-0.1&&clT>=cReq(dt)-0.1,'Spasi bersih anyaman',`bawah ${fmt(clB)} mm (syarat ≥ ${fmt(cReq(db),1)} mm), atas ${fmt(clT)} mm (syarat ≥ ${fmt(cReq(dt),1)} mm), yaitu maks(25; db; 4/3·dagg)${anyLap?', termasuk di lewatan':''}`,'Pasal 25.2.1, 25.5.1.2');
    add(roomB>=12*db&&roomT>=12*dt,'Kait standar 90° muat di dalam rakit',`perpanjangan 12db: bawah ${fmt(12*db)} mm (ruang ${fmt(Math.max(0,roomB))} mm), atas ${fmt(12*dt)} mm (ruang ${fmt(Math.max(0,roomT))} mm)`,'Tabel 25.3.1');
    add(avE>=ldhB?true:null,'Ruang penyaluran di luar kolom tepi',`dari muka kolom ke ujung kait ${fmt(avE)} mm ${avE>=ldhB?'≥':'<'} ℓdh = ${fmt(ldhB)} mm${avE>=ldhB?'':'. Tulangan bawah belum dapat mencapai fy di muka kolom, jadi bandingkan dengan gaya hasil analisis'}`,'Pasal 13.2.8, 25.4.3');
    if(anyLap){
      const ln=[lapB&&lainB?'bawah':'',lapT&&lainT?'atas':''].filter(Boolean).join(' dan ');
      add(true,'Panjang sambungan lewatan',`kelas B, maks(1,3ℓd; 300): ${[lapB?`bawah ${fmt(lsB)} mm (ψt = ${fmt(psiB,1)})`:'',lapT?`atas ${fmt(lsT)} mm (ψt = ${fmt(psiT,1)})`:''].filter(Boolean).join(', ')}${ln?`. ℓd ${ln} memakai baris Kasus-kasus lainnya karena jarak bersih < 2db atau selimut < db`:''}`,'Pasal 25.5.2.1, Tabel 25.4.2.2');
      add(null,'Letak sambungan lewatan',`${[lapB?'bawah di sekitar tengah bentang':'',lapT?'atas di sekitar sumbu kolom':''].filter(Boolean).join(', ')}. ${lapGeser?'Sebagian lewatan digeser karena tidak muat di lokasi itu. ':''}Cocokkan dengan diagram momen. Batang terpanjang ${fmt(maxPiece/1000,2)} m, dengan batas 12 m`,'praktik');
    } else add(null,'Sambungan lewatan',`tidak diperlukan. Batang terpanjang ${fmt(maxPiece/1000,2)} m, dengan batas 12 m`,'praktik');
    add(null,'Kursi tulangan',`${kursi.size} buah D${dk}, jarak sekitar ${fmt(sk)} mm. Ukuran dan jaraknya hanya contoh`,'praktik');
    add(Ad>=0.005*Ag,'Luas stek kolom',`${fmt(Ad)} mm², syarat ≥ 0,005Ag kolom = ${fmt(0.005*Ag)} mm²`,'Pasal 16.3.4.1');
    add(lc<=avail,'Panjang penyaluran tekan stek',`ℓdc = ${fmt(lc)} mm, tersedia ${fmt(avail)} mm`,'Pasal 25.4.9.2');
    add(null,'Rasio tulangan tiang',`ρ = ${fmt(rho*100,2)}%. Batas minimum mengikuti SNI 8460:2017`,'SNI 8460:2017');
    if(K){
      add(lh<=avail,'Penyaluran tarik stek dengan kait',`ℓdh = ${fmt(lh)} mm, tersedia ${fmt(avail)} mm`,'Pasal 18.13.2.1, 25.4.3');
      add(true,'Arah kait stek','ujung bebas mengarah ke pusat kolom','Pasal 18.13.2.2');
      const soOf=hx=>Math.min(150,Math.max(100,100+(350-hx)/3));
      if(dekat){
        const sLo=Math.min(bc/4,6*dbc,soOf(cg.hx)), bcc=bc-80, prov=(2+Math.min(cg.nTieU,cg.nTieV))*AREA[dsc], req=ashReq(sc,bcc,fc,fy,Ag,bcc*bcc);
        add(null,'Kolom dekat tepi rakit',`muka kolom berjarak ${fmt(ov)} mm ≤ h/2 = ${fmt(h/2)} mm. Tulangan transversal kolom diteruskan ke dalam rakit sebanyak ${nIn} lapis dan harus memenuhi tiga syarat berikut`,'Pasal 18.13.2.3');
        add(cg.hx<=350,'Jarak hx di dalam rakit',`hx = ${fmt(cg.hx)} mm, syarat ≤ 350 mm`,'Pasal 18.13.2.3, 18.7.5.2');
        add(sc<=sLo+0.5,'Spasi sengkang di dalam rakit',`${sc} mm, syarat ≤ min(b/4; 6db; so) = ${fmt(sLo)} mm`,'Pasal 18.13.2.3, 18.7.5.3');
        add(prov>=req,'Luas pengekang Ash di dalam rakit',`${fmt(prov)} mm², syarat ≥ ${fmt(req)} mm² di tiap arah. Memakai baris (a) dan (b), dengan anggapan Pu ≤ 0,3Ag fc'`,'Pasal 18.13.2.3, Tabel 18.7.5.4');
      } else add(null,'Kolom dekat tepi rakit',`muka kolom berjarak ${fmt(ov)} mm > h/2 = ${fmt(h/2)} mm, jadi syarat pengekangan di dalam rakit tidak berlaku`,'Pasal 18.13.2.3');
      add(AsT>=Asmin,'Tulangan atas minimum bila ada gaya angkat',`${fmt(AsT)} mm²/m, syarat ≥ ${fmt(Asmin)} mm²/m. Kebutuhan sebenarnya dihitung dari kombinasi beban`,'Pasal 18.13.2.4, 7.6.1.1');
      add(null,'Panjang daerah kekang tiang',`maks(5D; 1800) = ${fmt(Lc)} mm di bawah dasar rakit${Lc>Lp-100?', lebih panjang dari bagian tiang yang ditampilkan':''}. Diperpanjang bila tanah di sekitar tiang tidak mampu memberi tumpuan lateral`,'Pasal 18.13.4.3(a), (b)');
      const sMax=Math.min(D/4,6*dbp,soOf(clP+dbp)), Dc=D-2*cover, Ach=Math.PI*Dc*Dc/4, Agp=Math.PI*D*D/4, rs=4*AREA[dsp]/(Dc*p.s1), rq=Math.max(0.45*(Agp/Ach-1)*fc/fy,0.12*fc/fy);
      add(p.s1<=sMax+0.5,'Jarak spiral daerah kekang',`s = ${p.s1} mm, syarat ≤ min(D/4; 6db; so) = ${fmt(sMax)} mm`,'Pasal 18.13.4.3, 18.7.5.3');
      add(rs>=rq,'Rasio spiral ρs daerah kekang',`ρs = ${fmt(rs*100,2)}%, syarat ≥ maks(0,45(Ag/Ach − 1)fc'/fyt; 0,12fc'/fyt) = ${fmt(rq*100,2)}%. Baris (c) dan (f) Tabel 18.7.5.4 tidak berlaku untuk tiang`,'Pasal 18.13.4.3, Tabel 18.7.5.4');
    } else add(null,'Tulangan transversal tiang','mengikuti SNI 8460:2017, tidak diperiksa di sini','SNI 8460:2017');

    /* ---- gambar ---- */
    const cropX=[-X/2-150,cx[0]+0.72*Lx], cropZ=[-Z/2-150,cz[0]+0.72*Lz], zCut=pz[0], sx=Lx/(nt+1), sz=Lz/(nt+1);
    const plan=(t,sub,layers)=>({title:t,sub,n:'y',u:'x',v:'z',layers,skipStub:true,crop:[...cropX,...cropZ],maxH:430,
      dims:[{a:[-X/2,-Z/2],b:[cx[0],-Z/2],off:-14,t:fmt(ov+bc/2)},{a:[-X/2,-Z/2],b:[-X/2,cz[0]],off:-14,t:fmt(ov+bc/2)}]});
    const pot=['tiang','spiral','bx','bz','tx','tz','stek','kursi'];
    const views=[
      {title:'Denah tiang',sub:`${piles.length} tiang Ø${fmt(D)} mm, potongan mendatar di kepala tiang`,n:'y',at:embed/2,half:embed/2-5,u:'x',v:'z',layers:['tiang'],skipStub:true,maxH:420,
        dims:[{a:[px[0],-Z/2],b:[px[1],-Z/2],off:-14,t:fmt(sx)},{a:[-X/2,-Z/2],b:[X/2,-Z/2],off:-34,t:fmt(X)},{a:[-X/2,pz[0]],b:[-X/2,pz[1]],off:-14,t:fmt(sz)},{a:[-X/2,-Z/2],b:[-X/2,Z/2],off:-34,t:fmt(Z)}]},
      {title:'Potongan melalui baris tiang dan kolom',n:'z',at:zCut,half:D/2,u:'x',v:'y',layers:pot,maxH:480,
        dims:[{a:[X/2,0],b:[X/2,h],off:14,t:`h = ${fmt(h)}`},...(K&&Lc<Lp?[{a:[-X/2,-Lc],b:[-X/2,0],off:-12,t:`kekang ${fmt(Lc)}`,c:COL.conf}]:[])]},
      {title:'Detail kepala tiang di bawah kolom',sub:`tulangan tiang masuk ke rakit ℓd = ${fmt(ldp)} mm`,n:'z',at:zCut,half:D/2,u:'x',v:'y',layers:pot,crop:[-X/2-100,cx[0]+bc/2+500,-900,yTop],maxH:480,
        dims:[{a:[cx[0]+D/2,embed],b:[cx[0]+D/2,yPileTop],off:14,t:`ℓd ${fmt(ldp)}`},{a:[-X/2,0],b:[-X/2,h],off:-14,t:`h = ${fmt(h)}`}]},
      plan('Anyaman bawah di sudut rakit',`D${db}-${p.sb} dua arah, digeser di sekitar tulangan tiang`,['bx','bz','tiang']),
      plan('Anyaman atas di sudut rakit',`D${dt}-${p.st} dua arah`,['tx','tz']),
      {title:'Potongan horizontal tiang',sub:`${npb}D${dbp}, spiral D${dsp}`,n:'y',at:-600,half:(K?p.s1:p.s2)*0.55,u:'x',v:'z',layers:['tiang','spiral'],crop:[px[0]-D/2-60,px[0]+D/2+60,pz[0]-D/2-60,pz[0]+D/2+60],maxH:260}
    ];
    const derived=`ukuran rakit = <b>${fmt(X)} × ${fmt(Z)}</b> mm, volume = <b>${fmt(X*Z*h/1e9,1)}</b> m³<br>jumlah tiang = <b>${piles.length}</b>, jarak <b>${fmt(sx)}</b> × <b>${fmt(sz)}</b> mm<br>As bawah = <b>${fmt(AsB)}</b>, As atas = <b>${fmt(AsT)}</b> mm²/m per arah, As min = <b>${fmt(Asmin)}</b> mm²/m<br>d bawah arah z = <b>${fmt(dB)}</b> mm<br>ℓd tulangan tiang = <b>${fmt(up5(ldp))}</b> mm<br>ρ tiang = <b>${fmt(rho*100,2)}%</b>`;
    const layers=[{k:'tiang',label:'Tulangan tiang',color:COL.tie,ex:[0,-1800,0]},{k:'spiral',label:'Spiral tiang',color:K?COL.conf:COL.mid,ex:[0,-1800,0]},
      {k:'bx',label:'Bawah arah x',color:COL.matA,ex:[0,-300,0]},{k:'bz',label:'Bawah arah z',color:COL.matB,ex:[0,100,0]},{k:'kursi',label:'Kursi tulangan',color:COL.lap,ex:[0,600,0]},
      {k:'tz',label:'Atas arah z',color:COL.mid,ex:[0,1100,0]},{k:'tx',label:'Atas arah x',color:COL.webH,ex:[0,1500,0]},
      {k:'stek',label:'Stek kolom',color:COL.dowel,ex:[0,2600,0]},{k:'sengkang',label:'Sengkang kolom',color:COL.mid,ex:[0,2600,0]}];
    return {layers,betonEx:[-X*1.3,0,0],concrete,zones,bars,labels,views,checks:C,derived,camDir:[0.75,0.3,0.95],camK:1.08,cutAxis:'z',
      colorNote:`Tulangan tiang <b style="color:${COL.tie}">ungu</b>. Anyaman bawah <b style="color:${COL.matB}">cokelat dan oranye</b>, anyaman atas <b style="color:${COL.webH}">biru</b>.${K?` Spiral <b style="color:${COL.conf}">hijau</b> di daerah kekang kepala tiang.`:''}`};
  }
};
