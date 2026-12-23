import {AREA,COL,DAGG,fmt,up5,up50,spread,turtle,rectCage,lift3D,asPerM,devLen,psiOf,ldc,ldhGen,ashReq,checker,KAIT_FIELD,hookOf} from '../core.js';

/* Fondasi rakit pelat rata: satu pelat setebal h yang memikul banyak kolom.
   Rujukan SNI 2847:2019 Pasal 13.3.4 (ikut Pasal 8) dan 18.13.2 untuk KDS D sampai F.
   Sumbu: x dan z mendatar dengan pusat rakit di 0, y = 0 di dasar rakit. */
export const STOK=12000;                          // panjang batang tulangan yang umum dijual
export const rBend=d=>(d<=25?3.5:4.5)*d;          // jari-jari garis sumbu bengkokan, Tabel 25.3.1

// Batang di bidang (u,y) dari u0 ke u1. Ujung berkait dibengkokkan 90° ke arah dir (1 ke atas, -1 ke bawah).
export function barPath(u0,u1,y,dir,r,tail,h0,h1){
  const t=h0?turtle(u0,y+dir*(r+tail),-dir*Math.PI/2):turtle(u0,y,0);
  if(h0) t.fwd(tail).turn(dir*90,r);
  t.fwd((h1?u1-r:u1)-t.pos[0]);
  if(h1) t.turn(dir*90,r).fwd(tail);
  return t.pts;
}
// Membagi batang yang lebih panjang dari STOK. Lewatan dipilih dari titik cands yang paling jauh tetapi masih terjangkau.
// Keluaran: [{u0,u1,h0,h1}], dengan potongan yang berurutan saling menimpa sepanjang ls.
function splitBar(u0,u1,h0,h1,cands,ls,hookAdd,r){
  const out=[]; let s=u0, add=h0?hookAdd:0;
  while((u1-s)+add+(h1?hookAdd:0)>STOK&&out.length<9){
    const ok=cands.filter(c=>c-ls/2>s+r&&c+ls/2<u1-r&&c+ls/2-s+add<=STOK);
    const c=ok.length?Math.max(...ok):Math.min(s+STOK-add,u1-r)-ls/2;
    out.push({u0:s,u1:c+ls/2,h0:h0&&!out.length,h1:false,c}); s=c-ls/2; add=0;
  }
  out.push({u0:s,u1,h0:h0&&!out.length,h1});
  return out;
}
// Batang bernomor ganjil dibagi dari sisi kanan, sehingga lewatannya berselang bila tersedia lebih dari satu titik.
export function splitAlt(k,u0,u1,h0,h1,cands,...rest){
  if(k%2===0) return splitBar(u0,u1,h0,h1,cands,...rest);
  return splitBar(-u1,-u0,h1,h0,cands.map(c=>-c),...rest).map(q=>({u0:-q.u1,u1:-q.u0,h0:q.h1,h1:q.h0,c:q.c===undefined?undefined:-q.c}));
}
// Menggeser batang atas secukupnya supaya tidak menembus stek kolom. w = lebar tambahan akibat lewatan.
function dodge(list,obs,d,dO,w){
  return list.map(p=>{
    for(let i=0;i<3;i++){
      const o=obs.find(q=>p+d/2+w>q-dO/2-1&&p-d/2<q+dO/2+1); if(o===undefined) break;
      const left=o-dO/2-2-w-d/2, right=o+dO/2+2+d/2; p=p-left<right-p?left:right;
    }
    return p; }).sort((a,b)=>a-b);
}
export const gaps=a=>a.slice(1).map((v,i)=>v-a[i]);

export default {
  id:'rakit', name:'Fondasi rakit', sysDependent:true,
  refExtra:', serta SNI 8460:2017 untuk perancangan geoteknik (daya dukung dan penurunan tanah tidak dihitung di sini)',
  defaults:{
    SRPMB:{nx:2,nz:2,Lx:5000,Lz:5000,ov:800,h:600,bc:450,db:16,sb:150,dt:16,st:150,amin:'semua',mt:'bawah',tb:false,nc:4,dbc:19,dsc:10,sc:150,kait:90,dk:13,sk:1000,fc:25,fy:420,cover:75,atas:'tanah',coverT:50},
    SRPMK:{nx:2,nz:2,Lx:6000,Lz:5000,ov:1000,h:800,bc:600,db:19,sb:150,dt:19,st:150,amin:'semua',mt:'bawah',tb:false,nc:4,dbc:22,dsc:13,sc:100,dk:16,sk:1000,fc:30,fy:420,cover:75,atas:'tanah',coverT:50}
  },
  schema:[
    ['Geometri rakit',[{k:'nx',label:'Jumlah bentang arah x',unit:'bentang',min:1,max:2},{k:'nz',label:'Jumlah bentang arah z',unit:'bentang',min:1,max:2},{k:'Lx',label:'Jarak sumbu kolom arah x',unit:'mm',min:3000,max:8000,step:100},{k:'Lz',label:'Jarak sumbu kolom arah z',unit:'mm',min:3000,max:8000,step:100},{k:'ov',label:'Muka kolom tepi ke tepi rakit',unit:'mm',min:300,max:2000,step:50},{k:'h',label:'Tebal rakit h',unit:'mm',min:300,max:2000,step:50},{k:'bc',label:'Sisi kolom',unit:'mm',min:300,max:900,step:25}]],
    ['Anyaman rakit',[{k:'db',label:'Diameter anyaman bawah',unit:'D',opts:[13,16,19,22,25]},{k:'sb',label:'Spasi anyaman bawah',unit:'mm',min:100,max:450,step:5},{k:'dt',label:'Diameter anyaman atas',unit:'D',opts:[13,16,19,22,25]},{k:'st',label:'Spasi anyaman atas',unit:'mm',min:100,max:450,step:5},{k:'amin',label:'Tulangan minimum 8.6.1.1',opts:[['semua','Setiap muka dan arah'],['tarik','Muka tarik saja']]},{k:'mt',label:'Muka tarik menurut analisis',opts:[['bawah','Muka bawah'],['atas','Muka atas'],['keduanya','Kedua muka']],show:(s,p)=>p.amin==='tarik'},{k:'tb',label:'Tulangan tambahan bawah di lajur kolom',type:'bool'}]],
    ['Kursi tulangan',[{k:'dk',label:'Diameter kursi tulangan',unit:'D',opts:[13,16,19,22]},{k:'sk',label:'Jarak kursi tulangan',unit:'mm',min:500,max:2000,step:50}]],
    ['Tulangan kolom (stek)',[{k:'nc',label:'Tulangan kolom per sisi',unit:'batang',min:2,max:7},{k:'dbc',label:'Diameter tulangan kolom',unit:'D',opts:[16,19,22,25]},{k:'dsc',label:'Diameter sengkang kolom',unit:'D',opts:[10,13]},{k:'sc',label:'Spasi sengkang kolom di dalam rakit',unit:'mm',min:75,max:300,step:5},KAIT_FIELD]],
    ['Material',[{k:'fc',label:"Mutu beton fc'",unit:'MPa',opts:[25,30,35]},{k:'fy',label:'Mutu baja fy',unit:'MPa',opts:[280,420]},{k:'cover',label:'Selimut bawah dan samping',unit:'mm',min:40,max:100,step:5},{k:'atas',label:'Kondisi sisi atas rakit',opts:[['tanah','Terkena cuaca atau tanah'],['dalam','Di dalam ruangan']]},{k:'coverT',label:'Selimut atas',unit:'mm',min:20,max:100,step:5}]]
  ],
  teori:{
    common:`<h3>Fondasi rakit</h3><p>Fondasi rakit adalah satu pelat beton tebal yang memikul banyak kolom sekaligus. Fondasi ini dapat dipilih bila luas telapak setempat yang dibutuhkan terlalu besar, atau bila perbedaan penurunan antar kolom perlu dikurangi. Model ini memakai pelat rata dengan tebal seragam.</p><h4>Cara kerjanya</h4><p>Bayangkan pelat lantai yang dibalik. Kolom menekan dari atas, sedangkan tanah mendorong dari bawah. Bila tekanan tanah ke atas yang menentukan:</p><ul><li><b>Di bawah kolom</b> serat bawah tertarik, sehingga <b>anyaman bawah</b> menjadi tulangan utama.</li><li><b>Di tengah bentang</b> serat atas tertarik, sehingga <b>anyaman atas</b> menjadi tulangan utama.</li></ul><p>Letak ini berlawanan dengan pelat lantai biasa. Sebaran momen yang sebenarnya bergantung pada beban, tanah, dan kekakuan rakit.</p><h4>Bagian yang terlihat di model</h4><ul><li><b>Dua anyaman menerus</b>, masing-masing terdiri dari lapisan arah x dan arah z. Penjelasan SNI menyarankan perencana mempertimbangkan tulangan menerus di setiap arah dekat kedua muka rakit, untuk mengontrol retak akibat suhu dan mencegah retak akibat geser pons <span class="pasal">R13.3.4.4</span>. Panjang pemutusan untuk pelat biasa di Gambar 8.7.4.1.3a mungkin tidak cukup untuk rakit <span class="pasal">R8.7.4.1.3</span>.</li><li><b>Kait 90° di tepi rakit.</b> Di tepi tanpa balok atau dinding, tulangan boleh diangkur di dalam pelat <span class="pasal">8.7.4.1.2</span>. SNI tidak menetapkan bentuk ujungnya, jadi pemilihan kait 90° adalah praktik umum.</li><li><b>Kursi tulangan</b> (kaki ayam) menyangga anyaman atas. Tulangan tidak boleh bergeser melebihi toleransi saat pengecoran <span class="pasal">26.6.2.2</span>. Ukuran dan jarak kursi ditentukan dari berat tulangan dan beban pekerja, sehingga nilai di model hanya contoh.</li><li><b>Stek kolom</b> diteruskan ke dalam rakit dan diletakkan di atas anyaman bawah.</li><li><b>Lantai kerja</b> setebal 50 mm menjadi alas yang rata untuk memasang tulangan. Tebal ini adalah praktik pelaksanaan.</li></ul><div class="box"><b>Yang tidak dihitung:</b> daya dukung dan penurunan tanah, sebaran tekanan tanah, kebutuhan tulangan lentur, geser satu arah, dan geser pons. Tebal rakit biasanya sangat dipengaruhi geser pons di sekitar kolom, jadi hasil "lolos" di tab Cek belum berarti rakitnya aman.</div>`,
    SRPMB:`<h4>Detailing umum</h4><ul><li>Rakit didesain dan didetail menurut Pasal 13 dan Pasal 8 tentang pelat dua arah <span class="pasal">13.3.4.1</span>. Metode desain langsung di 8.10 tidak boleh dipakai <span class="pasal">13.3.4.2</span>.</li><li><b>Tekanan tanah</b> harus sesuai dengan sifat tanah dan struktur <span class="pasal">13.3.4.3</span>.</li><li><b>Tulangan minimum</b> mengikuti 8.6.1.1: 0,0018Ag untuk fy = 420 MPa atau 0,0020Ag untuk fy = 280 MPa, dipasang di dekat muka tarik <span class="pasal">13.3.4.4</span>. Penjelasan SNI meminta tulangan lentur minimum diletakkan sedekat mungkin dengan muka tarik <span class="pasal">R8.6.1.1</span>. Model menyediakan dua mode di parameter <b>Tulangan minimum 8.6.1.1</b>. <b>Setiap muka dan arah</b> (bawaan) mensyaratkan nilai penuh di kedua muka, karena kedua muka rakit dapat tertarik di lokasi yang berbeda dan penjelasan SNI menyarankan tulangan menerus di dekat kedua muka <span class="pasal">R13.3.4.4</span>. <b>Muka tarik saja</b> mengikuti bunyi 8.6.1.1: nilai penuh hanya disyaratkan di muka yang tertarik menurut hasil analisis, dan muka lainnya cukup diberi catatan. SNI tidak menuliskan pembagian antar muka secara khusus untuk rakit.</li><li><b>Spasi maksimum</b> min(2h; 450 mm) di penampang kritis. Model memakainya di seluruh rakit <span class="pasal">8.7.2.2</span>.</li><li><b>Selimut</b> 75 mm untuk sisi yang dicor langsung di atas tanah. Sisi atas yang terkena cuaca atau tanah: 50 mm untuk D19 ke atas, 40 mm untuk D16 ke bawah. Di dalam ruangan: 20 mm <span class="pasal">Tabel 20.6.1.3.1</span>.</li><li><b>Tinggi efektif</b> tulangan bawah minimal 150 mm <span class="pasal">13.3.1.2</span>.</li><li><b>Sambungan lewatan</b> dipakai bila batang lebih panjang dari 12 m, dengan panjang kelas B, yaitu maks(1,3ℓd; 300 mm) <span class="pasal">Tabel 25.5.2.1</span>. Rumus ℓd yang lebih pendek hanya dipakai bila jarak bersih batang paling sedikit 2db dan selimutnya paling sedikit db, karena rakit tidak punya sengkang di sepanjang ℓd. Selain itu, model memakai baris Kasus-kasus lainnya <span class="pasal">Tabel 25.4.2.2</span>. Faktor ψt = 1,3 dipakai bila ada lebih dari 300 mm beton segar di bawah tulangan, sehingga biasanya hanya berlaku untuk anyaman atas. Tabel 25.4.2.4 tercetak 30 mm. Angka itu dianggap salah cetak karena 18.8.5.3 dan edisi sebelumnya, SNI 2847:2013 Pasal 12.2.4(a), memakai 300 mm. Ralat resmi BSN tidak ditemukan <span class="pasal">Tabel 25.4.2.4</span>. Sebaiknya lewatan jauh dari daerah tarik tinggi <span class="pasal">R25.5.2.1</span>. Karena itu, lewatan bawah diletakkan di sekitar tengah bentang dan lewatan atas di sekitar sumbu kolom. Posisi akhirnya mengikuti hasil analisis.</li><li><b>Stek kolom</b> minimal 0,005Ag kolom <span class="pasal">16.3.4.1</span>, dan panjang penyaluran tekannya harus muat di dalam rakit <span class="pasal">25.4.9</span>. Arah kaitnya tidak diatur khusus untuk KDS B. Model mengarahkannya ke luar, kecuali bila ujungnya akan keluar dari batas selimut tepi rakit.</li></ul>`,
    SRPMK:`<h4>Detailing KDS D sampai F</h4><ul><li>Semua syarat umum rakit tetap berlaku: ikut Pasal 8 tanpa metode desain langsung <span class="pasal">13.3.4.1, 13.3.4.2</span>, dan tulangan minimum menurut 8.6.1.1 <span class="pasal">13.3.4.4</span>. Penjelasan SNI meminta tulangan lentur minimum diletakkan sedekat mungkin dengan muka tarik <span class="pasal">R8.6.1.1</span>. Model menyediakan dua mode di parameter <b>Tulangan minimum 8.6.1.1</b>. <b>Setiap muka dan arah</b> (bawaan) mensyaratkan nilai penuh di kedua muka, karena kedua muka rakit dapat tertarik di lokasi yang berbeda dan penjelasan SNI menyarankan tulangan menerus di dekat kedua muka <span class="pasal">R13.3.4.4</span>. <b>Muka tarik saja</b> mengikuti bunyi 8.6.1.1: nilai penuh hanya disyaratkan di muka yang tertarik menurut hasil analisis, dan muka lainnya cukup diberi catatan. SNI tidak menuliskan pembagian antar muka secara khusus untuk rakit.</li><li><b>Tulangan kolom</b> yang menahan gempa harus menerus ke dalam rakit dan disalurkan penuh untuk tarik di bidang kontak <span class="pasal">18.13.2.1</span>.</li><li><b>Kait stek</b> kolom yang dianggap terjepit dibengkokkan 90° di dekat dasar rakit, dengan ujung bebas mengarah ke pusat kolom <span class="pasal">18.13.2.2</span>.</li><li><b>Kolom dekat tepi.</b> Bila jarak muka kolom ke tepi rakit paling besar h/2, tulangan transversal menurut 18.7.5.2 sampai 18.7.5.4 harus diteruskan ke dalam rakit <span class="pasal">18.13.2.3</span>.</li><li><b>Gaya angkat.</b> Bila gempa menimbulkan gaya angkat pada kolom, sisi atas rakit harus diberi tulangan lentur yang cukup untuk menahan gaya tersebut dan tidak kurang dari tulangan minimum <span class="pasal">18.13.2.4</span>.</li><li><b>Rakit dengan balok</b> tidak dimodelkan. Balok pada rakit yang menerima lentur dari kolom sistem pemikul gempa harus memenuhi 18.6 <span class="pasal">18.13.3.3</span>.</li><li><b>Sambungan lewatan</b> anyaman memakai kelas B <span class="pasal">Tabel 25.5.2.1</span>. Rumus ℓd yang lebih pendek hanya dipakai bila jarak bersih batang paling sedikit 2db dan selimutnya paling sedikit db, karena rakit tidak punya sengkang di sepanjang ℓd. Selain itu, model memakai baris Kasus-kasus lainnya <span class="pasal">Tabel 25.4.2.2</span>. Faktor ψt = 1,3 dipakai bila ada lebih dari 300 mm beton segar di bawah tulangan, sehingga biasanya hanya berlaku untuk anyaman atas. Tabel 25.4.2.4 tercetak 30 mm. Angka itu dianggap salah cetak karena 18.8.5.3 dan edisi sebelumnya, SNI 2847:2013 Pasal 12.2.4(a), memakai 300 mm. Ralat resmi BSN tidak ditemukan <span class="pasal">Tabel 25.4.2.4</span>. Lewatan bawah diletakkan di sekitar tengah bentang dan lewatan atas di sekitar sumbu kolom. Posisi akhirnya mengikuti hasil analisis.</li></ul><div class="box">Ubah jarak muka kolom ke tepi rakit menjadi 400 mm atau kurang (h/2 pada nilai awal), lalu buka tab Cek. Syarat pengekangan kolom di dalam rakit akan muncul.</div>`
  },
  build(p,sys){
    const K=sys==='SRPMK';
    const {Lx,Lz,ov,h,bc,db,dt,nc,dbc,dsc,sc,dk,sk,fc,fy,cover,coverT}=p;
    const nx=Math.round(p.nx), nz=Math.round(p.nz), hook=hookOf(p,K);
    const X=nx*Lx+bc+2*ov, Z=nz*Lz+bc+2*ov;
    const cx=Array.from({length:nx+1},(_,i)=>(i-nx/2)*Lx), cz=Array.from({length:nz+1},(_,i)=>(i-nz/2)*Lz);
    const mid=a=>a.slice(1).map((v,i)=>(v+a[i])/2);

    /* ---- elevasi dan batas ---- */
    const rb=rBend(db), rt=rBend(dt);
    const yBx=cover+db/2, yBz=yBx+db, yTx=h-coverT-dt/2, yTz=yTx-dt;
    // ujung anyaman atas dimundurkan sedikit, supaya kaitnya berdampingan dengan kait anyaman bawah
    const side=(W,d)=>W/2-cover-d/2, inset=1.3*Math.max(db,dt);
    const aB=side(X,db), bB=side(Z,db), aT=aB-inset, bT=bB-inset;
    const roomB=h-coverT-db/2-yBz-rb, roomT=yTz-cover-dt/2-rt;
    const tailB=Math.max(0,Math.min(12*db,roomB)), tailT=Math.max(0,Math.min(12*dt,roomT));
    const addB=rb*(Math.PI/2-1)+tailB, addT=rt*(Math.PI/2-1)+tailT;

    const lapXB=2*aB+2*addB>STOK, lapZB=2*bB+2*addB>STOK, lapXT=2*aT+2*addT>STOK, lapZT=2*bT+2*addT>STOK;

    /* ---- stek kolom ---- */
    const cg=rectCage({B:bc,H:bc,cover:40,ds:dsc,db:dbc,nu:nc,nv:nc,hook,allSup:K});
    const rh=rBend(dbc), th=12*dbc, yTop=h+700, lift=1.1*dbc, yHook0=cover+2*db+dbc/2;

    const bars=[], zones=[], labels=[];
    const push=(pts,d,layer,color,info)=>bars.push({pts,d,layer,color,info});
    const onX=(pts,z)=>pts.map(([u,y])=>[u,y,z]), onZ=(pts,x)=>pts.map(([u,y])=>[x,y,u]);

    /* ---- anyaman ---- */
    // Batang tepi dipasang di dalam bengkokan batang arah tegak lurusnya, dengan ruang untuk batang lewatan yang bergeser satu diameter.
    const row=(end,r,d,lap,s)=>{ const e=end-r-(lap?d:0); return spread(-e,e,s); };
    const posXB=row(bB,rb,db,lapXB,p.sb), posZB=row(aB,rb,db,lapZB,p.sb);
    const posXT=dodge(row(bT,rt,dt,lapXT,p.st),cz.flatMap(c=>cg.pos.map(q=>c+q[1])),dt,dbc,lapXT?dt:0);
    const posZT=dodge(row(aT,rt,dt,lapZT,p.st),cx.flatMap(c=>cg.pos.map(q=>c+q[0])),dt,dbc,lapZT?dt:0);
    /* ---- penyaluran dan lewatan ---- */
    // Rakit tidak punya sengkang di sepanjang ℓd, jadi baris pertama Tabel 25.4.2.2 hanya berlaku bila jarak bersih ≥ 2db dan selimut ≥ db.
    const psiB=psiOf(cover), psiT=psiOf(yTz-dt/2);
    const gMin=(a,b)=>Math.min(...gaps(a),...gaps(b)), gmB=gMin(posXB,posZB), gmT=gMin(posXT,posZT);
    const rapat=(c,d)=>c<2*d-0.1, lsOf=ld=>up50(Math.max(1.3*ld,300));
    const ldE=devLen(fy,fc,db,psiB,rapat(gmB/2-db,db)||cover<db);   // tulangan tambahan di antara anyaman bawah
    const ext=L=>up50(Math.max(0.3*(L-bc),ldE));
    let lainB=rapat(gmB-db*(lapXB||lapZB?2:1),db)||cover<db;
    const lainT=rapat(gmT-dt*(lapXT||lapZT?2:1),dt)||coverT<dt;
    // bila tulangan tambahan mencapai daerah lewatan, jarak bersih di lewatan menjadi lebih kecil
    if(p.tb&&!lainB&&rapat(gmB/2-2*db,db)){ const l0=lsOf(devLen(fy,fc,db,psiB)); lainB=[[lapXB,Lx],[lapZB,Lz]].some(([on,L])=>on&&bc/2+ext(L)>L/2-l0/2); }
    const ldB=devLen(fy,fc,db,psiB,lainB), ldT=devLen(fy,fc,dt,psiT,lainT), lsB=lsOf(ldB), lsT=lsOf(ldT);
    let lapGeser=false;  // ada lewatan yang tidak muat di titik yang diinginkan
    const lapAt={xB:new Set(),zB:new Set(),xT:new Set(),zT:new Set()};
    let maxPiece=0;
    const mat=(key,pos,end,y,dir,d,r,tail,add,cands,ls,layer,color,info,place)=>pos.forEach((q,k)=>{
      splitAlt(k,-end,end,true,true,cands,ls,add,r).forEach((s,i)=>{
        if(s.c!==undefined){ lapAt[key].add(Math.round(s.c)); if(!cands.some(c=>Math.abs(c-s.c)<1)) lapGeser=true; }
        maxPiece=Math.max(maxPiece,s.u1-s.u0+(s.h0?add:0)+(s.h1?add:0));
        push(place(barPath(s.u0,s.u1,y,dir,r,tail,s.h0,s.h1),q+(i%2)*d),d,layer,color,info);
      });
    });
    const lapTxt=(on,ls,where)=>on?`Total panjangnya lebih dari 12 m, jadi disambung lewatan ${fmt(ls)} mm di sekitar ${where}.`:'';
    const kaitTxt=d=>`Ujung di tepi rakit diberi kait 90° dengan perpanjangan ${fmt(d)} mm (praktik umum).`;
    const iB=(ar,lap)=>({t:`Anyaman bawah arah ${ar} D${db}-${p.sb}`,b:['Menahan momen di bawah kolom, tempat serat bawah tertarik akibat tekanan tanah ke atas.',kaitTxt(tailB),lapTxt(lap,lsB,'tengah bentang')],pasal:'Pasal 13.3.4, 8.6.1.1'});
    const iT=(ar,lap)=>({t:`Anyaman atas arah ${ar} D${dt}-${p.st}`,b:['Menahan momen di tengah bentang, tempat serat atas tertarik akibat tekanan tanah ke atas.',K?'Juga diperlukan bila gempa menimbulkan gaya angkat pada kolom.':'',kaitTxt(tailT),lapTxt(lap,lsT,'sumbu kolom')],pasal:K?'Pasal 13.3.4, 8.6.1.1, 18.13.2.4':'Pasal 13.3.4, 8.6.1.1'});
    mat('xB',posXB,aB,yBx,1,db,rb,tailB,addB,mid(cx),lsB,'bx',COL.matA,iB('x',lapXB),onX);
    mat('zB',posZB,bB,yBz,1,db,rb,tailB,addB,mid(cz),lsB,'bz',COL.matB,iB('z',lapZB),onZ);
    mat('xT',posXT,aT,yTx,-1,dt,rt,tailT,addT,cx,lsT,'tx',COL.webH,iT('x',lapXT),onX);
    mat('zT',posZT,bT,yTz,-1,dt,rt,tailT,addT,cz,lsT,'tz',COL.mid,iT('z',lapZT),onZ);

    /* ---- tulangan tambahan bawah di lajur kolom ---- */
    const wl=0.25*Math.min(Lx,Lz);
    if(p.tb){
      const iE=L=>({t:`Tulangan tambahan bawah D${db}`,b:['Dipasang di antara anyaman bawah, di dalam lajur kolom, karena momen di bawah kolom paling besar.',`Panjang dari muka kolom maks(0,3ℓn; ℓd) = ${fmt(ext(L))} mm adalah contoh. Jumlah dan panjangnya harus ditentukan dari hasil analisis.`],pasal:'praktik'});
      const extra=(pos,cPerp,cAlong,L,end,y,layer,place)=>{
        const e=bc/2+ext(L), iv=[];
        cAlong.forEach(c=>{ let a=c-e,b=c+e; if(a<-end+2*rb) a=-end; if(b>end-2*rb) b=end;
          const l=iv.at(-1); if(l&&a<=l[1]+lsB) l[1]=b; else iv.push([a,b]); });
        mid(pos).filter(q=>cPerp.some(c=>Math.abs(q-c)<=wl)).forEach((q,k)=>iv.forEach(([a,b])=>
          splitAlt(k,a,b,a===-end,b===end,mid(cAlong),lsB,addB,rb).forEach((s,i)=>{
            maxPiece=Math.max(maxPiece,s.u1-s.u0+(s.h0?addB:0)+(s.h1?addB:0));
            push(place(barPath(s.u0,s.u1,y,1,rb,tailB,s.h0,s.h1),q+(i%2)*db),db,layer,COL.top,iE(L)); })));
      };
      extra(posXB,cz,cx,Lx,aB,yBx,'tambah',onX);
      extra(posZB,cx,cz,Lz,bB,yBz,'tambah',onZ);
    }

    /* ---- stek dan sengkang kolom ---- */
    const iD={t:`Stek kolom ${cg.pos.length}D${dbc}`,b:[`Kait 90° di dekat dasar rakit dengan perpanjangan ${fmt(th)} mm, ${K?'mengarah ke pusat kolom':'mengarah ke luar, kecuali bila ujungnya akan keluar dari batas selimut tepi rakit'}.`,'Kait dibuat bertingkat supaya batang yang berlawanan arah tidak saling menembus.'],pasal:K?'Pasal 18.13.2.1, 18.13.2.2':'Pasal 16.3.4, 25.4.9'};
    const iH={t:`Sengkang kolom D${dsc}-${sc}`,b:['Di dalam rakit, sengkang menjaga posisi stek saat pengecoran.',K&&ov<=h/2?'Kolom tepi dekat dengan tepi rakit, jadi sengkang di dalam rakit juga harus memenuhi syarat pengekangan kolom.':'','Di atas rakit, sengkang mengikuti detailing kolom.'],pasal:K&&ov<=h/2?'Pasal 18.13.2.3':'praktik'};
    let lvMax=0;
    const inside=(x,z)=>Math.abs(x)<=X/2-cover-dbc/2&&Math.abs(z)<=Z/2-cover-dbc/2;
    const reach=rh+th;
    const hy=[], yLow=yHook0+3*lift+rh+2*dsc;
    for(let y=yTz-dt/2-3*dsc;y>yLow;y-=sc) hy.push(y);
    const nIn=hy.length;
    for(let y=h+50;y<yTop-50;y+=sc) hy.push(y);
    cx.forEach(x0=>cz.forEach(z0=>{
      cg.pos.forEach(([u,v])=>{
        const alongX=Math.abs(u)>=Math.abs(v), s0=Math.sign(alongX?u:v)||1;
        let sg=K?-s0:s0;
        const x=x0+u, z=z0+v;
        if(!K&&!inside(x+(alongX?sg*reach:0),z+(alongX?0:sg*reach))) sg=-sg;
        const lv=(alongX?0:2)+(sg>0?0:1), yH=yHook0+lv*lift; lvMax=Math.max(lvMax,lv);
        const t=turtle(0,yTop,-Math.PI/2); t.fwd(yTop-yH-rh).turn(90,rh).fwd(th);
        push(t.pts.map(([s,y])=>alongX?[x+sg*s,y,z]:[x,y,z+sg*s]),dbc,'stek',COL.dowel,iD);
      });
      hy.forEach((y,i)=>{
        const col=K?(i>=nIn||ov<=h/2?COL.conf:COL.mid):COL.mid;
        push(lift3D(cg.hoop,(u,v,w)=>[x0+u,y+w,z0+v],dsc*1.05),dsc,'sengkang',col,iH);
        cg.ties.forEach(t=>push(t.pts.map(([u,v])=>[x0+u,y+dsc*1.1,z0+v]),dsc,'sengkang',COL.tie,iH));
      });
    }));

    /* ---- kursi tulangan: kaki di atas anyaman bawah arah z, punggung menyangga anyaman atas arah z ---- */
    const yF=yBz+db/2+dk/2, yP=yTz-dt/2-dk/2, hk=yP-yF, rk=Math.min(rBend(dk),hk/2);
    const back=up50(Math.max(300,Math.max(...gaps(posZT))+2*rk)), foot=up50(Math.max(150,Math.max(...gaps(posZB))+rk));
    const half=back/2+foot;
    const iK={t:`Kursi tulangan D${dk}`,b:[`Menyangga anyaman atas setinggi ${fmt(hk)} mm di atas anyaman bawah. Jarak antar kursi paling besar ${fmt(sk)} mm, kecuali di sekitar kolom.`,'Ukuran dan jaraknya hanya contoh. Tentukan dari berat tulangan dan beban pekerja.'],pasal:'praktik'};
    const kt=turtle(-half,yF,0);
    kt.fwd(foot-rk).turn(90,rk).fwd(hk-2*rk).turn(-90,rk).fwd(back-2*rk).turn(-90,rk).fwd(hk-2*rk).turn(90,rk).fwd(foot-rk);
    const kLim=W=>Math.max(0,W/2-cover-half-150), clr=bc/2+(K?0:reach)+100;
    let nK=0;
    spread(-kLim(X),kLim(X),sk).forEach(x=>spread(-(Z/2-500),Z/2-500,sk).forEach(z=>{
      if(cx.some(c=>Math.abs(x-c)<clr+half)&&cz.some(c=>Math.abs(z-c)<clr)&&cx.some(c=>cz.some(d=>Math.abs(x-c)<clr+half&&Math.abs(z-d)<clr))) return;
      nK++; push(kt.pts.map(([u,y])=>[x+u,y,z]),dk,'kursi',COL.lap,iK);
    }));

    /* ---- beton, zona lewatan, label ---- */
    const concrete=[{box:[-X/2-100,X/2+100,-50,0,-Z/2-100,Z/2+100],kind:'stub'},{box:[-X/2,X/2,0,h,-Z/2,Z/2]}];
    cx.forEach(x=>cz.forEach(z=>concrete.push({box:[x-bc/2,x+bc/2,h,yTop,z-bc/2,z+bc/2]})));
    const zone=(set,ls,alongX,y0,y1)=>set.forEach(c=>zones.push({box:alongX?[c-ls/2,c+ls/2,y0,y1,-Z/2-10,Z/2+10]:[-X/2-10,X/2+10,y0,y1,c-ls/2,c+ls/2],color:COL.lap}));
    zone(lapAt.xB,lsB,true,0,h/2); zone(lapAt.zB,lsB,false,0,h/2); zone(lapAt.xT,lsT,true,h/2,h); zone(lapAt.zT,lsT,false,h/2,h);
    labels.push({p:[0,-90,Z/2+100],t:'lantai kerja',follow:'beton'},{p:[X/2+120,h/2,Z/2],t:`h = ${fmt(h)} mm`,follow:'beton'},
      {p:[(cx[0]+cx[1])/2,yTop+80,cz[0]],t:`Lx = ${fmt(Lx)} mm`,follow:'stek'},{p:[cx.at(-1),yTop+80,(cz[0]+cz[1])/2],t:`Lz = ${fmt(Lz)} mm`,follow:'stek'});
    const first=s=>[...s][0];
    if(lapAt.xB.size) labels.push({p:[first(lapAt.xB),yBx,Z/2],t:`lewatan bawah ${fmt(lsB)} mm`,c:'lap',follow:'bx'});
    if(lapAt.xT.size) labels.push({p:[first(lapAt.xT),yTx,Z/2],t:`lewatan atas ${fmt(lsT)} mm`,c:'lap',follow:'tx'});
    if(!lapAt.xB.size&&lapAt.zB.size) labels.push({p:[X/2,yBz,first(lapAt.zB)],t:`lewatan bawah ${fmt(lsB)} mm`,c:'lap',follow:'bz'});
    if(!lapAt.xT.size&&lapAt.zT.size) labels.push({p:[X/2,yTz,first(lapAt.zT)],t:`lewatan atas ${fmt(lsT)} mm`,c:'lap',follow:'tz'});

    /* ---- pemeriksaan ---- */
    const anyLap=lapXB||lapZB||lapXT||lapZT;
    const dB=h-yBz, rmin=fy>=420?0.0018:0.0020, Asmin=rmin*1000*h;
    const AsB=asPerM(db,p.sb), AsT=asPerM(dt,p.st);
    const covT=p.atas==='dalam'?20:(dt>=19?50:40);
    const sLim=Math.min(2*h,450);
    // spasi sebenarnya dipakai, termasuk pergeseran batang atas di sekitar stek kolom
    const gB=[...gaps(posXB),...gaps(posZB)], gT=[...gaps(posXT),...gaps(posZT)];
    const sMaxB=Math.max(...gB), sMaxT=Math.max(...gT);
    const lapB=lapXB||lapZB, lapT=lapXT||lapZT;
    const clB=Math.min(...gB)/(p.tb?2:1)-db*(lapB?2:1), clT=Math.min(...gT)-dt*(lapT?2:1), cReq=d=>Math.max(25,d,4/3*DAGG);
    const Ad=cg.pos.length*AREA[dbc], Ag=bc*bc;
    const lc=ldc(fy,fc,dbc), lh=ldhGen(fy,fc,dbc), avail=h-(yHook0+lvMax*lift-dbc/2);
    const ldhB=ldhGen(fy,fc,db), avE=ov-cover;
    const {C,add}=checker();
    add(null,'Cakupan pemeriksaan','hanya detailing. Sebaran tekanan tanah, momen, geser satu arah, dan geser pons harus dihitung. Metode desain langsung (8.10) tidak boleh dipakai untuk rakit','Pasal 13.3.4.1 sampai 13.3.4.3, 22.6');
    add(cover>=75,'Selimut beton bawah dan samping',`${cover} mm ≥ 75 mm (dicor langsung di atas atau menempel pada tanah)`,'Tabel 20.6.1.3.1');
    add(coverT>=covT,'Selimut beton atas',`${coverT} mm ≥ ${covT} mm (${p.atas==='dalam'?'di dalam ruangan':`terkena cuaca atau tanah, D${dt}`})`,'Tabel 20.6.1.3.1');
    add(dB>=150,'Tinggi efektif tulangan bawah',`d lapisan arah z = ${fmt(dB)} mm ≥ 150 mm`,'Pasal 13.3.1.2');
    const tarik=p.amin==='tarik', mt=p.mt||'bawah';
    [['bawah',AsB],['atas',AsT]].forEach(([m,As])=>{
      const txt=`${fmt(As)} mm²/m ≥ ${fmt(rmin,4)}Ag = ${fmt(Asmin)} mm²/m`;
      if(!tarik) add(As>=Asmin,`Tulangan minimum muka ${m}, tiap arah`,`${txt}. Mode setiap muka dan arah: nilai penuh disyaratkan di kedua muka`,'Pasal 13.3.4.4, 8.6.1.1');
      else if(mt===m||mt==='keduanya') add(As>=Asmin,`Tulangan minimum muka ${m} (muka tarik), tiap arah`,`${txt}. Mode muka tarik saja: muka ini tertarik menurut hasil analisis`,'Pasal 13.3.4.4, 8.6.1.1');
      else add(As>=Asmin?null:false,`Tulangan minimum muka ${m} (bukan muka tarik)`,As>=Asmin?`${fmt(As)} mm²/m ≥ ${fmt(Asmin)} mm²/m, walaupun tidak disyaratkan 8.6.1.1 untuk muka tekan`:`${fmt(As)} mm²/m < ${fmt(Asmin)} mm²/m. Tidak disyaratkan 8.6.1.1 karena muka ini tidak tertarik, tetapi penjelasan SNI menyarankan tulangan menerus di dekat kedua muka rakit (R13.3.4.4). Pastikan analisis memang tidak menunjukkan tarik di muka ini, termasuk akibat beban tidak merata`,As>=Asmin?'Pasal 8.6.1.1':'praktik');
    });
    add(Math.max(sMaxB,sMaxT)<=sLim+0.5,'Spasi maksimum anyaman',`bawah ${fmt(sMaxB)} mm, atas ${fmt(sMaxT)} mm ≤ min(2h; 450) = ${fmt(sLim)} mm. Spasi terpasang, termasuk pergeseran batang atas di dekat stek`,'Pasal 8.7.2.2');
    add(clB>=cReq(db)&&clT>=cReq(dt),'Spasi bersih anyaman',`bawah ${fmt(clB)} mm ≥ ${fmt(cReq(db),1)} mm, atas ${fmt(clT)} mm ≥ ${fmt(cReq(dt),1)} mm, yaitu maks(25; db; 4/3·dagg)${anyLap?', termasuk di lewatan':''}`,'Pasal 25.2.1, 25.5.1.2');
    add(null,'Tulangan menerus di kedua muka',tarik?'anyaman atas dan bawah tetap dipasang menerus di setiap arah. Penjelasan SNI menyarankan hal ini untuk dipertimbangkan, terutama untuk mengontrol retak akibat suhu':'anyaman atas dan bawah menerus di setiap arah, sesuai hal yang disarankan untuk dipertimbangkan di penjelasan SNI','Penjelasan SNI 2847:2019 R13.3.4.4 dan R8.7.4.1.3');
    add(null,'Pengangkuran di tepi rakit','tulangan boleh diangkur di dalam pelat pada tepi tanpa balok atau dinding. Pemilihan kait 90° adalah praktik umum','Pasal 8.7.4.1.2');
    add(roomB>=12*db&&roomT>=12*dt,'Kait standar 90° muat di dalam rakit',`perpanjangan 12db: bawah ${fmt(12*db)} mm (ruang ${fmt(Math.max(0,roomB))} mm), atas ${fmt(12*dt)} mm (ruang ${fmt(Math.max(0,roomT))} mm)`,'Tabel 25.3.1');
    add(avE>=ldhB?true:null,'Ruang penyaluran di luar kolom tepi',avE>=ldhB?`dari muka kolom ke ujung kait ${fmt(avE)} mm ≥ ℓdh = ${fmt(ldhB)} mm`:`dari muka kolom ke ujung kait ${fmt(avE)} mm < ℓdh = ${fmt(ldhB)} mm. Tulangan bawah belum dapat mencapai fy di muka kolom, jadi bandingkan dengan gaya hasil analisis`,'Pasal 13.2.8, 25.4.3');
    if(anyLap){
      add(true,'Panjang sambungan lewatan',`kelas B, maks(1,3ℓd; 300): ${[lapB?`bawah ${fmt(lsB)} mm (ψt = ${fmt(psiB,1)})`:'',lapT?`atas ${fmt(lsT)} mm (ψt = ${fmt(psiT,1)})`:''].filter(Boolean).join(', ')}. ${lapB&&lainB||lapT&&lainT?`ℓd ${[lapB&&lainB?'bawah':'',lapT&&lainT?'atas':''].filter(Boolean).join(' dan ')} memakai baris Kasus-kasus lainnya karena jarak bersih < 2db atau selimut < db. `:''}Batas ψt memakai 300 mm, bukan 30 mm yang tercetak di tabel (lihat tab Penjelasan)`,'Tabel 25.5.2.1, Tabel 25.4.2.2, Tabel 25.4.2.4');
      add(null,'Letak sambungan lewatan',`${[lapB?'bawah di sekitar tengah bentang':'',lapT?'atas di sekitar sumbu kolom':''].filter(Boolean).join(', ')}. ${lapGeser?'Sebagian lewatan digeser karena tidak muat di lokasi itu. ':''}Cocokkan dengan diagram momen. Batang terpanjang ${fmt(maxPiece/1000,2)} m, dengan batas 12 m`,'praktik');
    } else add(null,'Sambungan lewatan',`tidak diperlukan. Batang terpanjang ${fmt(maxPiece/1000,2)} m, dengan batas 12 m`,'praktik');
    add(null,'Kursi tulangan',`${nK} buah D${dk}, jarak paling besar ${fmt(sk)} mm kecuali di sekitar kolom. Tulangan tidak boleh bergeser melebihi toleransi saat pengecoran (Pasal 26.6.2.2), tetapi ukuran dan jarak kursi adalah contoh`,'praktik');
    if(p.tb) add(null,'Tulangan tambahan bawah',`di lajur kolom selebar 0,25 × bentang terpendek = ${fmt(wl)} mm ke setiap sisi sumbu kolom (Pasal 8.4.1.5). Panjang dari muka kolom ${fmt(ext(Lx))} mm (x) dan ${fmt(ext(Lz))} mm (z) hanya contoh`,'praktik');
    add(Ad>=0.005*Ag,'Luas stek kolom',`${fmt(Ad)} mm² ≥ 0,005Ag kolom = ${fmt(0.005*Ag)} mm²`,'Pasal 16.3.4.1');
    add(lc<=avail,'Panjang penyaluran tekan stek',`ℓdc = ${fmt(lc)} mm ≤ tersedia ${fmt(avail)} mm`,'Pasal 25.4.9.2');
    if(K){
      add(lh<=avail,'Penyaluran tarik stek dengan kait',`ℓdh = ${fmt(lh)} mm ≤ tersedia ${fmt(avail)} mm`,'Pasal 18.13.2.1, 25.4.3');
      add(true,'Arah kait stek','ujung bebas mengarah ke pusat kolom','Pasal 18.13.2.2');
      if(ov<=h/2){
        const hx=cg.hx, so=Math.min(150,Math.max(100,100+(350-hx)/3)), sLo=Math.min(bc/4,6*dbc,so);
        const bcc=bc-80, prov=(2+Math.min(cg.nTieU,cg.nTieV))*AREA[dsc], req=ashReq(sc,bcc,fc,fy,Ag,bcc*bcc);
        add(null,'Kolom dekat tepi rakit',`muka kolom berjarak ${fmt(ov)} mm ≤ h/2 = ${fmt(h/2)} mm. Tulangan transversal kolom diteruskan ke dalam rakit sebanyak ${nIn} lapis dan harus memenuhi tiga syarat berikut`,'Pasal 18.13.2.3');
        add(hx<=350,'Jarak hx di dalam rakit',`hx = ${fmt(hx)} mm ≤ 350 mm`,'Pasal 18.13.2.3, 18.7.5.2');
        add(sc<=sLo+0.5,'Spasi sengkang di dalam rakit',`${sc} mm ≤ min(b/4; 6db; so) = ${fmt(sLo)} mm`,'Pasal 18.13.2.3, 18.7.5.3');
        add(prov>=req,'Luas pengekang Ash di dalam rakit',`${fmt(prov)} mm² ≥ ${fmt(req)} mm² di tiap arah. Memakai baris (a) dan (b), dengan anggapan Pu ≤ 0,3Ag fc'`,'Pasal 18.13.2.3, Tabel 18.7.5.4');
      } else add(null,'Kolom dekat tepi rakit',`muka kolom berjarak ${fmt(ov)} mm > h/2 = ${fmt(h/2)} mm, jadi syarat pengekangan di dalam rakit tidak berlaku`,'Pasal 18.13.2.3');
      add(AsT>=Asmin,'Tulangan atas minimum bila ada gaya angkat',`${fmt(AsT)} mm²/m ≥ ${fmt(Asmin)} mm²/m. Kebutuhan sebenarnya dihitung dari kombinasi beban`,'Pasal 18.13.2.4, 7.6.1.1');
    }

    /* ---- gambar ---- */
    const cropX=[-X/2-150,cx[0]+0.72*Lx], cropZ=[-Z/2-150,cz[0]+0.72*Lz];
    const jz=Math.floor(nz/2), zCut=cz[jz]+cg.vs[0], cutHalf=Math.max(sMaxB,sMaxT)/2+5;
    const det=[-X/2-150,Math.min(cx[0]+bc/2+1300,cx[0]+Lx-bc/2)];
    const plan=(t,sub,layers)=>({title:t,sub,n:'y',u:'x',v:'z',layers,skipStub:true,crop:[...cropX,...cropZ],maxH:430,
      dims:[{a:[-X/2,-Z/2],b:[cx[0],-Z/2],off:-14,t:fmt(ov+bc/2)},{a:[-X/2,-Z/2],b:[-X/2,cz[0]],off:-14,t:fmt(ov+bc/2)}]});
    const views=[
      {title:'Denah kolom dan rakit',sub:`tebal ${fmt(h)} mm, kolom ${fmt(bc)} × ${fmt(bc)} mm`,n:'y',u:'x',v:'z',layers:['stek'],skipStub:true,maxH:400,
        dims:[{a:[cx[0],-Z/2],b:[cx[1],-Z/2],off:-14,t:`Lx = ${fmt(Lx)}`},{a:[-X/2,-Z/2],b:[X/2,-Z/2],off:-34,t:fmt(X)},{a:[-X/2,cz[0]],b:[-X/2,cz[1]],off:-14,t:`Lz = ${fmt(Lz)}`},{a:[-X/2,-Z/2],b:[-X/2,Z/2],off:-34,t:fmt(Z)}]},
      plan('Anyaman bawah di sudut rakit',`D${db}-${p.sb} dua arah${p.tb?', dengan tulangan tambahan di lajur kolom':''}`,['bx','bz','tambah']),
      plan('Anyaman atas di sudut rakit',`D${dt}-${p.st} dua arah`,['tx','tz']),
      {title:'Potongan sejajar arah x',sub:'melalui baris tulangan kolom',n:'z',at:zCut,half:cutHalf,u:'x',v:'y',layers:['bx','bz','tx','tz','tambah','stek','kursi'],maxH:220,
        dims:[{a:[cx[0],0],b:[cx[1],0],off:-18,t:`Lx = ${fmt(Lx)}`}]},
      {title:'Detail kolom tepi',sub:'bagian tepi dari potongan di atas',n:'z',at:zCut,half:cutHalf,u:'x',v:'y',crop:[...det,-80,yTop],maxH:420,
        dims:[{a:[-X/2,0],b:[cx[0]-bc/2,0],off:-22,t:fmt(ov)},{a:[-X/2,0],b:[-X/2,h],off:-14,t:`h = ${fmt(h)}`}]}
    ];
    const derived=`ukuran rakit = <b>${fmt(X)} × ${fmt(Z)}</b> mm, volume = <b>${fmt(X*Z*h/1e9,1)}</b> m³<br>As bawah = <b>${fmt(AsB)}</b>, As atas = <b>${fmt(AsT)}</b> mm²/m per arah<br>As min ${tarik?`muka tarik (${mt==='keduanya'?'kedua muka':'muka '+mt})`:'per muka'} = <b>${fmt(Asmin)}</b> mm²/m<br>d bawah arah z = <b>${fmt(dB)}</b> mm<br>ℓd bawah = <b>${fmt(up5(ldB))}</b> mm (ψt = ${fmt(psiB,1)}), ℓd atas = <b>${fmt(up5(ldT))}</b> mm (ψt = ${fmt(psiT,1)})<br>${anyLap?`lewatan bawah = <b>${lapB?fmt(lsB)+' mm':'tidak ada'}</b>, atas = <b>${lapT?fmt(lsT)+' mm':'tidak ada'}</b><br>`:''}batang terpanjang = <b>${fmt(maxPiece/1000,2)}</b> m<br>stek: ℓdc = <b>${fmt(lc)}</b> mm, ℓdh = <b>${fmt(lh)}</b> mm, tersedia = <b>${fmt(avail)}</b> mm<br>kursi tulangan = <b>${nK}</b> buah`;
    const layers=[{k:'bx',label:'Bawah arah x',color:COL.matA,ex:[0,-900,0]},{k:'bz',label:'Bawah arah z',color:COL.matB,ex:[0,-450,0]},
      {k:'tambah',label:'Tambahan bawah',color:COL.top,ex:[0,-650,0]},{k:'kursi',label:'Kursi tulangan',color:COL.lap,ex:[0,300,0]},
      {k:'tz',label:'Atas arah z',color:COL.mid,ex:[0,900,0]},{k:'tx',label:'Atas arah x',color:COL.webH,ex:[0,1350,0]},
      {k:'stek',label:'Stek kolom',color:COL.dowel,ex:[0,2300,0]},{k:'sengkang',label:'Sengkang kolom',color:COL.mid,ex:[0,2300,0]}];
    return {layers,betonEx:[0,-2600,0],concrete,zones,bars,labels,views,checks:C,derived,camDir:[0.7,0.55,0.95],camK:1.04,cutAxis:'z',
      colorNote:`Anyaman bawah <b style="color:${COL.matB}">cokelat dan oranye</b>, anyaman atas <b style="color:${COL.webH}">biru</b>.`};
  }
};
