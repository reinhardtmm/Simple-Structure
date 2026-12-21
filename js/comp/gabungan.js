import tg from './tangga.js';
import {AREA,COL,MAT,BATA,BATA_OPTS,fmt,spread,linspace,turtle,hoop2D,lift3D,rectCage,checker,bataWall,bentBar,trapesium,rubble,devLen,ldc,ldhGen,ldhSeis,PU,PI,KAIT_FIELD,hookOf} from '../core.js';

/* Mode gabungan: satu portal yang menyambungkan komponen-komponen lain.
   Sumbu x sepanjang portal (kolom di x = 0 dan x = Lb), y ke atas dengan y = 0 di atas sloof (peil lantai), z melintang. */
const COV=40, CV_P=20;
const FKN={telapak:'Fondasi telapak',tiang:'Tiang bor dan pile cap',rakit:'Fondasi rakit'};
// Satu kunci boolean per komponen di navigasi. Kunci yang sama dengan id komponen supaya panel kiri bisa memetakannya langsung.
const KEYS=['batukali','telapak','rakit','tiang','sloofpraktis','sloof','balok','ringbalok','kolompraktis','kolom','hbk','pelat','pelatbukaan','tangga','bata','dinding'];
const PED='Pedoman teknis rumah tahan gempa 2006 (kutipan sekunder)', CV_R=15;
const OFF=Object.fromEntries(KEYS.map(k=>[k,false]));
const ON=k=>Object.fromEntries(k.map(x=>[x,true]));
const DIM={b:250,hb:450,Lb:4000,Hk:3600};
const PRESETS=[
  {id:'rumahbeton',t:'Rumah dengan portal beton',d:'Fondasi telapak dan batu kali, sloof, kolom, balok, pelat, serta dinding bata dengan kolom praktis.',
    set:{...OFF,...ON(['telapak','batukali','sloof','kolom','hbk','balok','pelat','bata','kolompraktis']),...DIM}},
  {id:'portal',t:'Portal beton terbuka',d:'Fondasi telapak, sloof, kolom, hubungan balok-kolom, balok, dan pelat tanpa dinding.',
    set:{...OFF,...ON(['telapak','sloof','kolom','hbk','balok','pelat']),...DIM}},
  {id:'tiang',t:'Portal di atas tiang bor',d:'Seperti portal beton, tetapi kolom berdiri di atas pile cap dan tiang bor.',
    set:{...OFF,...ON(['tiang','sloof','kolom','hbk','balok','pelat']),...DIM}},
  {id:'gedung',t:'Portal dengan dinding geser dan tangga',d:'Fondasi telapak, sloof, kolom, balok, dan pelat; satu bentang diisi dinding geser, dan tangga dua lajur naik ke pelat.',
    set:{...OFF,...ON(['telapak','sloof','kolom','hbk','balok','pelat','dinding','tangga']),...DIM}},
  {id:'rakit',t:'Portal di atas fondasi rakit',d:'Kolom, balok, pelat, dan dinding bata dengan kolom praktis berdiri di atas satu fondasi rakit, tanpa sloof dan fondasi batu kali.',
    set:{...OFF,...ON(['rakit','kolom','hbk','balok','pelat','bata','kolompraktis']),...DIM}},
  {id:'hbk',t:'Fokus hubungan balok-kolom',d:'Hanya fondasi telapak, kolom, dan balok, supaya tulangan di dalam joint mudah dilihat.',
    set:{...OFF,...ON(['telapak','kolom','hbk','balok']),...DIM}},
  {id:'rumah',t:'Rumah tembokan sederhana',d:'Fondasi batu kali, sloof praktis, dinding bata dengan pintu dan lintel, kolom praktis, dan ring balok 120 × 150 tanpa kolom struktur.',
    set:{...OFF,...ON(['batukali','sloofpraktis','bata','kolompraktis','ringbalok']),...DIM,Hk:3000}}
];
const D0={...PRESETS[0].set,Df:1100,bc:400,tp:120,bs:250,hs:350,jenis:'M-5a',ax:600,az:600,hR:600};

export default {
  id:'gabungan', name:'Mode gabungan', sysDependent:true, std:'SNI 2847:2019 dan Persyaratan PU',
  ref:'Rujukan: SNI 2847:2019 untuk elemen beton bertulang, dan persyaratan PU bangunan sederhana untuk pasangan bata, kolom praktis, sloof praktis, dan fondasi batu kali. Rujukan selain SNI 2847:2019 belum dicocokkan dengan dokumen resminya.',
  checkNote:'Mode gabungan memeriksa sambungan antar komponen. Pemeriksaan lengkap setiap komponen ada di halaman komponennya masing-masing. Batas untuk pasangan bata dan elemen praktis diambil dari persyaratan PU dan belum dicocokkan dengan dokumen resminya.',
  defaults:{SRPMB:{...D0,kait:90},SRPMK:{...D0}},
  // Aturan kombinasi untuk panel kiri. excl: menyalakan satu mematikan pasangannya. why: alasan toggle tidak bisa dipakai.
  combo:{
    keys:KEYS, presets:PRESETS,
    excl:[['telapak','tiang'],['sloofpraktis','sloof'],['bata','dinding'],['rakit','telapak'],['rakit','tiang'],['rakit','batukali'],['rakit','sloof'],['rakit','sloofpraktis']],
    why:(k,p)=>!KEYS.includes(k)?'Belum tersedia di mode gabungan'
      :k==='hbk'&&!(p.kolom&&p.balok)?'Butuh kolom struktur dan balok'
      :k==='kolompraktis'&&!p.bata?'Butuh dinding bata'
      :k==='ringbalok'&&!p.bata?'Butuh dinding bata'
      :k==='balok'&&!p.kolom&&p.ringbalok&&p.bata?'Rumah tembokan memakai ring balok'
      :k==='dinding'&&!p.kolom?'Butuh kolom struktur sebagai elemen batas'
      :k==='tangga'&&!p.pelat?'Butuh pelat lantai sebagai tujuan tangga'
      :k==='pelatbukaan'&&!p.pelat?'Butuh pelat lantai':'',
    // keterangan pengganti hint saat kombinasi menghasilkan sesuatu yang perlu diperhatikan
    warn:(k,p)=>k==='hbk'&&p.kolom&&p.balok&&!p.hbk?'Joint terbentuk tanpa sengkang':'',
    hint:{tiang:'Pengganti fondasi telapak',rakit:'Pengganti fondasi lain dan sloof',sloof:'Pengganti sloof praktis',sloofpraktis:'150 × 200, 4D10',hbk:'Sengkang di dalam joint',kolompraktis:'Disisipkan tiap ≤ 3 m',balok:'Bertumpu pada kolom struktur',ringbalok:'Pintu dengan lintel; ring bila tanpa kolom',
      dinding:'Pengganti dinding bata di bentang ini',pelatbukaan:'Di sisi depan; ukuran di panel kanan',tangga:'Dua lajur dengan bordes, naik ke pelat'}
  },
  schema:[
    ['Geometri portal',[{k:'Lb',label:'Bentang as ke as kolom',unit:'mm',min:2000,max:8000,step:100},{k:'Hk',label:(s,p)=>p.rakit?'Tinggi atas rakit ke atas pelat':'Tinggi atas sloof ke atas pelat',unit:'mm',min:2500,max:5000,step:100},{k:'Df',label:'Atas fondasi kolom di bawah atas sloof',unit:'mm',min:400,max:2500,step:50,show:(s,p)=>(p.telapak||p.tiang)&&!p.rakit},{k:'hR',label:'Tebal fondasi rakit',unit:'mm',min:400,max:1500,step:50,show:(s,p)=>p.rakit}]],
    ['Ukuran elemen',[{k:'bc',label:'Sisi kolom',unit:'mm',min:250,max:800,step:25,show:(s,p)=>p.kolom},{k:'b',label:'Lebar balok',unit:'mm',min:120,max:600,step:10,show:(s,p)=>p.balok},{k:'hb',label:'Tinggi balok',unit:'mm',min:150,max:900,step:25,show:(s,p)=>p.balok},{k:'tp',label:'Tebal pelat',unit:'mm',min:90,max:250,step:10,show:(s,p)=>p.pelat},
      {k:'ax',label:'Bukaan pelat, arah bentang',unit:'mm',min:300,max:2000,step:50,show:(s,p)=>p.pelat&&p.pelatbukaan},{k:'az',label:'Bukaan pelat, arah melintang',unit:'mm',min:300,max:1000,step:50,show:(s,p)=>p.pelat&&p.pelatbukaan},
      {k:'bs',label:'Lebar sloof',unit:'mm',min:150,max:500,step:25,show:(s,p)=>p.sloof},{k:'hs',label:'Tinggi sloof',unit:'mm',min:200,max:700,step:25,show:(s,p)=>p.sloof},{k:'jenis',label:'Jenis bata',opts:BATA_OPTS,show:(s,p)=>p.bata}]],
    ['Detail tulangan',[KAIT_FIELD]]
  ],
  teori:{
    common:`<h3>Mode gabungan</h3><p>Halaman lain memperlihatkan satu komponen. Di sini komponen-komponen itu dipasang menjadi satu portal, sehingga terlihat bagaimana tulangan dari satu elemen masuk dan terangkur ke elemen lain. Nyalakan dan matikan komponen di panel kiri untuk melihat sambungannya muncul atau hilang, atau pilih salah satu preset. Tombol Putar tahapan di bawah preset memperlihatkan urutan pelaksanaannya.</p><p>Tidak semua komponen bisa dinyalakan bersamaan. Fondasi kolom hanya satu jenis (telapak, tiang, atau rakit), dan rakit juga menggantikan sloof dan fondasi batu kali karena kolom dan dinding berdiri langsung di atasnya, sloof hanya satu jenis (praktis atau struktur), dan bentang di antara kolom diisi dinding bata atau dinding geser, tidak keduanya. Sengkang joint butuh kolom dan balok, kolom praktis serta ring balok dan lintel butuh dinding bata, bukaan pelat butuh pelat, dinding geser butuh kolom struktur sebagai elemen batasnya, dan tangga butuh pelat lantai sebagai tujuannya. Kombinasi yang tidak lazim tetap boleh dicoba; akibatnya terlihat di tab Cek.</p><ul><li><b>Fondasi ke kolom</b>: tulangan kolom diteruskan ke dalam fondasi telapak atau pile cap dan diakhiri kait 90°.</li><li><b>Fondasi rakit</b>: satu pelat tebal di bawah kedua kolom dan dinding. Muka atasnya menjadi peil lantai, sehingga tidak ada sloof. Tulangan kolom, tulangan vertikal dinding geser, dan tulangan kolom praktis dikaitkan di atas anyaman bawah rakit.</li><li><b>Sloof ke kolom</b>: tulangan sloof diangkur ke dalam kolom. Sloof di atas fondasi batu kali diikat dengan angkur.</li><li><b>Balok ke kolom</b>: tulangan balok dibengkokkan ke dalam kolom, dan joint diberi sengkang (hubungan balok-kolom).</li><li><b>Kolom di lantai teratas</b>: tulangan kolom dibengkokkan ke dalam joint.</li><li><b>Dinding bata</b>: duduk di atas sloof, diangkur ke kolom struktur, dan dibagi oleh kolom praktis bila bentang bersihnya lebih dari 3 m.</li><li><b>Ring balok dan lintel</b>: pada rumah tembokan tanpa kolom struktur, puncak dinding diikat ring balok 120 × 150 sebagai pengganti balok, dan tulangan kolom praktis dibengkokkan ke dalamnya. Pintu di panel dinding pertama diberi balok lintel yang diteruskan sampai kolom di kedua sisinya. Bila kolom struktur menyala, puncak dinding sudah diikat balok portal, jadi yang muncul hanya pintu dan lintel.</li><li><b>Dinding geser</b>: kolom di kedua ujung menjadi elemen batas. Tulangan horizontal dinding dikaitkan ke dalam inti kolom, dan tulangan vertikal dikaitkan ke sloof di bawah dan balok di atas.</li><li><b>Bukaan pelat</b>: satu bukaan di sisi depan pelat, di tengah bentang, dengan ukuran yang bisa diatur. Tulangan yang terkena bukaan dihentikan di tepinya, lalu diganti tulangan tambahan di setiap sisi dan tulangan diagonal di setiap sudut. Bukaan pada pelat yang ditumpu balok diizinkan bila dibuktikan lewat analisis (Pasal 8.5.4.1); tulangan penggantinya adalah praktik umum.</li><li><b>Tangga</b>: dua lajur dengan bordes di tengah tinggi lantai, di sisi luar pelat. Lajur atas masuk ke pelat lantai, dan tulangan di sudut dalam disilangkan seperti di halaman Tangga.</li></ul>`,
    SRPMB:`<h4>SRPMB</h4><p>Sengkang memakai kait 90° (boleh diganti 135° di panel parameter), jarak sengkang relatif seragam, dan sengkang joint mengikuti Pasal 15.4.2 dengan spasi tidak lebih dari setengah tinggi balok.</p>`,
    SRPMK:`<h4>SRPMK</h4><p>Sengkang memakai kait gempa 135°. Sengkang dirapatkan di daerah ℓo kolom dan 2h balok, diteruskan di dalam joint, dan kait tulangan kolom di fondasi diarahkan ke sumbu kolom (Pasal 18.13.2.2).</p>`
  },
  build(p0,sys){
    const K=sys==='SRPMK', hook=hookOf(p0,K);
    // aturan kombinasi juga ditegakkan di sini, supaya parameter tersimpan yang bertentangan tetap menghasilkan model yang wajar
    const p={...p0}; if(p.tiang&&p.telapak) p.tiang=false; if(p.sloof&&p.sloofpraktis) p.sloofpraktis=false;
    // rakit menggantikan fondasi kolom, fondasi batu kali, dan sloof: kolom dan dinding berdiri langsung di atasnya
    if(p.rakit) p.telapak=p.tiang=p.batukali=p.sloof=p.sloofpraktis=false;
    const fk=p.rakit?'rakit':p.telapak?'telapak':p.tiang?'tiang':'none', RK=fk==='rakit', SP=!!p.sloofpraktis, hasS=!!(p.sloof||SP);
    if(p.bata&&p.dinding) p.dinding=false;
    // ring balok dan lintel: tanpa kolom struktur, ring balok menggantikan balok sebagai pengikat puncak dinding; dengan kolom struktur hanya pintu dan lintel
    const lnOn=!!(p.ringbalok&&p.bata), ringOn=lnOn&&!p.kolom; if(ringOn) p.balok=false;
    const br=120, hr=150, dbr=10, dsr=8;
    const jOn=!!(p.hbk&&p.kolom&&p.balok), kpOn=!!(p.kolompraktis&&p.bata), dgOn=!!(p.dinding&&p.kolom), tgOn=!!(p.tangga&&p.pelat);
    const {Lb,Hk,Df,bc,b,hb,tp}=p, bt=BATA[p.jenis];
    // sloof praktis mengikuti buku saku PU: 150 × 200, 4D10, begel D8-150 kait 135°, selimut 20 mm
    const bs=SP?150:p.bs, hs=SP?200:p.hs, sCov=SP?CV_P:COV, sds=SP?8:10, dbs=SP?10:13, nS=SP?2:3;
    const dbk=16, dbb=16, ds=10, nc=3, xs=[0,Lb];
    const fx0=p.kolom?bc/2:0, fx1=p.kolom?Lb-bc/2:Lb;            // muka dalam kolom (atau as bila tanpa kolom)
    const yF=-Df, hfT=450, Bf=1400, hcap=600, capX=900, capZ=2000, Dp=400, spP=1200;
    // fondasi rakit: muka atas di peil lantai; anyaman bawah dan atas D16-150, selimut bawah 75 mm dan atas 50 mm
    const hR=p.hR, ovR=800, dbR=16, sR=150, cvR=75, cvRT=50, rh=p.kolom?bc/2:75, rx0=-rh-ovR, rx1=Lb+rh+ovR, rz=rh+ovR;
    const yFtop=fk==='none'?null:RK?0:yF, yFbot=fk==='telapak'?yF-hfT:fk==='tiang'?yF-hcap:RK?-hR:null, yRB=-hR+cvR+2*dbR;  // yRB: di atas anyaman bawah
    const yBKtop=hasS?-hs:0, hBK=600;
    const yW0=0, yW1=p.balok?Hk-hb:ringOn?Hk-hr:p.pelat?Hk-tp:Hk-150;
    const concrete=[], bars=[], labels=[], {C,add}=checker();
    // tahap pelaksanaan: setiap objek diberi kunci tahap; dipetakan ke nomor urut di akhir build
    const STL={fondasi:'fk1',sloof:'s1',kolom:'k1',kolomS:'k1',hbk:'bp1',balok:'bp1',balokS:'bp1',pelat:'bp1',pelatB:'bp1',kp:'kp',angkur:'bata',ring:'rb1',ringS:'rb1',lintel:'ln',lintelS:'ln'};
    const push=(pts,d,layer,color,info,stage)=>bars.push({pts,d,layer,color,info,stage:stage||STL[layer]});
    const cp=(stage,...items)=>concrete.push(...items.map(o=>({...o,stage})));
    const cg=rectCage({B:bc,H:bc,cover:COV,ds,db:dbk,nu:nc,nv:nc,hook,allSup:K});
    // ---------- fondasi kolom ----------
    if(fk==='telapak') xs.forEach(xc=>{
      cp('fk2',{box:[xc-Bf/2,xc+Bf/2,yFbot,yFtop,-Bf/2,Bf/2]});
      const dm=13, a=Bf/2-75-dm/2, inf={t:'Tulangan bawah fondasi telapak D13-150',b:['Anyaman dua arah, ujung dibengkokkan ke atas.'],pasal:'Pasal 13.3'};
      const up=(L,y)=>{ const t=turtle(-L,y+150,-PI/2); t.fwd(150-39).turn(90,39).fwd(2*L-78).turn(90,39).fwd(150-39); return t.pts; };
      spread(-a,a,150).forEach(z=>push(up(a,yFbot+75+dm/2).map(([u,y])=>[xc+u,y,z]),dm,'fondasi',COL.matA,inf));
      spread(-a+dm,a-dm,150).forEach(x=>push(up(a-dm,yFbot+75+dm*1.5).map(([u,y])=>[xc+x,y,u]),dm,'fondasi',COL.matB,inf));
    });
    if(fk==='tiang') xs.forEach(xc=>{
      cp('fk2',{box:[xc-capX/2,xc+capX/2,yFbot,yFtop,-capZ/2,capZ/2]});
      const dm=16, inf={t:'Tulangan bawah pile cap D16-150',b:['Pengikat tarik antar kepala tiang.'],pasal:'Pasal 13.4'};
      spread(-capZ/2+90,capZ/2-90,150).forEach(z=>push([[xc-capX/2+90,yFbot+100,z],[xc+capX/2-90,yFbot+100,z]],dm,'fondasi',COL.matA,inf));
      spread(-capX/2+90,capX/2-90,150).forEach(x=>push([[xc+x,yFbot+100+dm,-capZ/2+90],[xc+x,yFbot+100+dm,capZ/2-90]],dm,'fondasi',COL.matB,inf));
      [-spP/2,spP/2].forEach(zc=>{ const y0=yFbot-2500, y1=yFbot+75; cp('fk2',{cyl:{x:xc,z:zc,r:Dp/2,y0,y1}});
        const Rb=Dp/2-75-10-6.5, Rs=Dp/2-75-5, ld=devLen(420,30,13), iP={t:'Tulangan tiang 6D13',b:[`Diteruskan ke pile cap sepanjang ℓd = ${fmt(ld)} mm.`],pasal:K?'Pasal 18.13.4.1':'Tabel 25.4.2.2'};
        for(let i=0;i<6;i++){ const t=2*PI*i/6; push([[xc+Rb*Math.cos(t),y0+100,zc+Rb*Math.sin(t)],[xc+Rb*Math.cos(t),Math.min(yFtop-80,y1+ld),zc+Rb*Math.sin(t)]],13,'fondasi',COL.long,iP); }
        const pitch=K?75:150, turns=(y1-y0-150)/pitch, n=Math.ceil(turns*20), sp=[]; for(let k=0;k<=n;k++){ const th=2*PI*turns*k/n; sp.push([xc+Rs*Math.cos(th),y1-30-(y1-y0-150)*k/n,zc+Rs*Math.sin(th)]); }
        push(sp,10,'fondasi',K?COL.conf:COL.mid,{t:`Spiral tiang D10 jarak ${pitch} mm`,b:[K?'Daerah kekang di kepala tiang (Pasal 18.13.4.3).':'Mengekang beton tiang.'],pasal:K?'Pasal 18.13.4.3':'praktik'}); });
    });
    if(RK){
      cp('fk2',{box:[rx0,rx1,-hR,0,-rz,rz]});
      // anyaman dengan kait 90° di tepi (praktik); anyaman atas digeser sedikit bila mengenai tulangan kolom
      const r=3*dbR, leg=Math.min(12*dbR,hR-cvR-cvRT-2*dbR), xc=(rx0+rx1)/2, Lx=(rx1-rx0)/2-cvR-dbR/2, Lz=rz-cvR-dbR/2;
      const U=(L,y,dir)=>{ const t=turtle(-L,y+dir*leg,dir>0?-PI/2:PI/2); t.fwd(leg-r).turn(dir>0?90:-90,r).fwd(2*L-2*r).turn(dir>0?90:-90,r).fwd(leg-r); return t.pts; };
      const colZ=p.kolom?cg.pos.map(q=>q[1]):[], colX=p.kolom?xs.flatMap(c=>cg.pos.map(q=>c+q[0])):[], gapC=(dbR+dbk)/2+4;
      const dodge=(v,cs)=>{ const c=cs.find(c=>Math.abs(v-c)<gapC); return c===undefined?v:c+(v>=c?1:-1)*gapC; };
      const iRB={t:`Anyaman bawah fondasi rakit D${dbR}-${sR}`,b:['Dua arah, ujungnya diberi kait 90° ke atas di tepi rakit (praktik umum).','Pemeriksaan lengkap ada di halaman Fondasi rakit.'],pasal:'Pasal 13.3.4'};
      const iRT={t:`Anyaman atas fondasi rakit D${dbR}-${sR}`,b:['Dua arah, ujungnya diberi kait 90° ke bawah di tepi rakit (praktik umum).',K?'Juga menahan gaya angkat pada kolom akibat gempa (Pasal 18.13.2.4).':''],pasal:K?'Pasal 13.3.4, 18.13.2.4':'Pasal 13.3.4'};
      const y1=-hR+cvR+dbR/2, y2=y1+dbR, y3=-cvRT-dbR/2, y4=y3-dbR;
      spread(-Lz+r,Lz-r,sR).forEach(z=>push(U(Lx,y1,1).map(([u,y])=>[xc+u,y,z]),dbR,'fondasi',COL.matA,iRB));
      spread(-Lx+r+dbR,Lx-r-dbR,sR).forEach(x=>push(U(Lz-dbR,y2,1).map(([u,y])=>[xc+x,y,u]),dbR,'fondasi',COL.matB,iRB));
      spread(-Lz+r+2*dbR,Lz-r-2*dbR,sR).map(z=>dodge(z,colZ)).forEach(z=>push(U(Lx-2*dbR,y3,-1).map(([u,y])=>[xc+u,y,z]),dbR,'fondasi',COL.webH,iRT));
      spread(-Lx+r+3*dbR,Lx-r-3*dbR,sR).map(x=>dodge(xc+x,colX)).forEach(x=>push(U(Lz-3*dbR,y4,-1).map(([u,y])=>[x,y,u]),dbR,'fondasi',COL.mid,iRT));
      labels.push({p:[xc,-hR/2,rz+40],t:'fondasi rakit',stage:'fk2'});
    }
    // ---------- fondasi batu kali di bawah dinding ----------
    let bkX0=0, bkX1=0;
    if(p.batukali){
      bkX0=fk==='telapak'?Bf/2+50:fk==='tiang'?capX/2+50:-300; bkX1=Lb-bkX0;
      const a=300, B=600, wT=y=>B+(a-B)*(y-(yBKtop-hBK))/hBK;
      cp('bk',{prism:{axis:'x',pts:trapesium(a,B,yBKtop,hBK),x0:bkX0,x1:bkX1},mat:'spesi',layer:'batukali'},
        {rocks:rubble({axis:'x',a0:bkX0,a1:bkX1,y0:yBKtop-hBK,y1:yBKtop,width:wT,size:200,gap:25,seed:3}),mat:'batu',layer:'batukali',clip:{prism:{axis:'x',pts:trapesium(a,B,yBKtop,hBK),x0:bkX0,x1:bkX1}}},
        {rocks:rubble({axis:'x',a0:bkX0,a1:bkX1,y0:yBKtop-hBK-150,y1:yBKtop-hBK,width:()=>B,size:200,gap:15,tegak:true,seed:9}),mat:'aanstamping',layer:'batukali',clip:{box:[bkX0,bkX1,yBKtop-hBK-150,yBKtop-hBK,-B/2,B/2]}});
      labels.push({p:[(bkX0+bkX1)/2,yBKtop-hBK/2,B/2+40],t:'fondasi batu kali',stage:'bk'});
      if(hasS){ const iA={t:'Angkur sloof ke batu kali D10',b:['Ditanam di pasangan batu kali dan masuk ke sloof, jarak paling jauh 1 m.'],pasal:PU};
        spread(bkX0+200,bkX1-200,1000).forEach(x=>{ const t=turtle(x,yBKtop-300,PI/2); t.fwd(300+hs-sCov-sds-dbs-60).turn(-90,20).fwd(80); push(t.pts.map(([xx,y])=>[xx,y,0]),10,'angkur',COL.dowel,iA,'bk'); }); }
    }
    // ---------- kolom struktur ----------
    if(p.kolom){
      const yCB=yFtop??(hasS?-hs:0), yBarB=fk==='telapak'?yFbot+75+13*2+dbk/2:fk==='tiang'?yFbot+100+16*2+dbk/2:RK?yRB+dbk/2:yCB+50;
      const topHook=p.balok||p.pelat, yBarT=Hk-COV-ds-dbb-dbk/2, Lh=12*dbk, r=4*dbk;
      const iC={t:`Tulangan kolom ${cg.pos.length}D${dbk}`,b:[fk!=='none'?`Diteruskan ke ${{telapak:'fondasi telapak',tiang:'pile cap',rakit:'fondasi rakit di atas anyaman bawah'}[fk]} dengan kait 90° ${K?'ke arah sumbu kolom':'ke arah luar'}.`:'Tanpa fondasi kolom.',topHook?'Di lantai teratas dibengkokkan 90° ke dalam joint.':''],pasal:K?'Pasal 18.13.2.2, 18.7.4':'Pasal 10.7'};
      xs.forEach((xc,ic)=>{
        cp('k2',{box:[xc-bc/2,xc+bc/2,yCB,Hk,-bc/2,bc/2]});
        cg.pos.forEach(([u,v])=>{
          const sgn=Math.abs(u)>1?Math.sign(u):(ic===0?-1:1), dirB=fk==='none'?0:(K?-sgn:sgn), dirT=topHook?-sgn:0;
          const t=dirB?turtle(xc+u+dirB*Lh,yBarB,dirB>0?PI:0):turtle(xc+u,yBarB,PI/2);
          if(dirB) t.fwd(Lh-r).turn(dirB>0?-90:90,r);
          t.fwd(yBarT-yBarB-(dirB?r:0)-(dirT?r:0));
          if(dirT) t.turn(dirT>0?-90:90,r).fwd(Lh-r);
          push(t.pts.map(([x,y])=>[x,y,v]),dbk,'kolom',COL.long,iC);
        });
        // sengkang kolom per zona
        const Hc=(Hk-(p.balok?hb:0))-(hasS?0:yCB), lo=Math.max(bc,Hc/6,450), sLo=100, sMid=150, sJ=K?100:Math.min(150,Math.floor(hb/2/5)*5);
        const ys=[]; const lim0=yCB+50, lim1=Hk-50, jTop=Hk, jBot=Hk-(p.balok?hb:0);
        for(let y=lim0;y<=lim1;){ const inJ=p.balok&&y>jBot-25; const conf=K&&(y<(hasS?0:yCB)+lo||y>jBot-lo);
          ys.push({y,z:inJ?'joint':conf?'conf':'mid'}); y+=inJ?sJ:conf?sLo:K?sMid:Math.min(16*dbk,48*ds,bc,150); }
        const iH=z=>({t:z==='joint'?`Sengkang joint D${ds}-${sJ}`:`Sengkang kolom D${ds}`,b:[z==='joint'?(K?'Hubungan balok-kolom SRPMK: sama dengan daerah ℓo (Pasal 18.8.3.1).':'Joint SRPMB: disebar sepanjang tinggi balok dengan spasi ≤ h/2 (Pasal 15.4.2).'):z==='conf'?`Daerah ℓo = ${fmt(lo)} mm, spasi ${sLo} mm.`:'Daerah tengah kolom.'],pasal:z==='joint'?(K?'Pasal 18.8.3.1':'Pasal 15.4.2'):K?'Pasal 18.7.5':'Pasal 25.7.2'});
        ys.forEach(({y,z})=>{ if(z==='joint'&&!jOn) return; push(lift3D(cg.hoop,(u,v,w)=>[xc+u,y+w,v],ds*1.05),ds,z==='joint'?'hbk':'kolomS',z==='joint'?COL.webH:COL[z],iH(z)); cg.ties.forEach(t=>push(t.pts.map(([u,v])=>[xc+u,y+ds*1.1,v]),ds,z==='joint'?'hbk':'kolomS',COL.tie,iH(z))); });
      });
      labels.push({p:[0,Hk*0.5,bc/2+40],t:'kolom struktur',stage:'k2'});
    }
    // ---------- balok ----------
    if(p.balok){
      const x0=p.kolom?fx0:kpOn?-75:-200, x1=p.kolom?fx1:kpOn?Lb+75:Lb+200;
      cp('bp2',{box:[x0,x1,Hk-hb,Hk,-b/2,b/2]});
      const zl=b/2-COV-ds-dbb/2, yT=Hk-COV-ds-dbb/2-(p.kolom?dbk:0), yB=Hk-hb+COV+ds+dbb/2+(p.kolom?dbk:0), rb=3.5*dbb, tail=12*dbb;
      const xa=p.kolom?-bc/2+COV+ds+dbk+dbb*1.5:x0+30, xb=Lb-xa;
      const ldh=(K?ldhSeis:ldhGen)(420,30,dbb), iB={t:`Tulangan balok 3D${dbb} atas dan bawah`,b:[p.kolom?`Dibengkokkan 90° ke dalam kolom dengan ekor 12db; ℓdh perlu ${fmt(ldh)} mm.`:'Tanpa kolom penumpu.'],pasal:K?'Pasal 18.8.5':'Pasal 25.4.3'};
      linspace(-zl,zl,3).forEach(z=>{ [[yT,-1],[yB,1]].forEach(([y,sv])=>{
        if(!p.kolom){ push([[xa,y,z],[xb,y,z]],dbb,'balok',sv<0?COL.top:COL.bot,iB); return; }
        const t=turtle(xa,y+sv*tail,sv<0?PI/2:-PI/2); t.fwd(tail-rb).turn(sv<0?-90:90,rb).fwd(xb-xa-2*rb).turn(sv<0?-90:90,rb).fwd(tail-rb);
        push(t.pts.map(([x,yy])=>[x,yy,z]),dbb,'balok',sv<0?COL.top:COL.bot,iB); }); });
      const ext=K?Math.max(6*ds,75):6*ds, hp=hoop2D(b/2-COV-ds/2,hb/2-COV-ds/2,2.5*ds,hook,ext), z2=2*hb, d=hb-COV-ds-dbb/2;
      const sC=K?Math.min(100,Math.floor(Math.min(d/4,6*dbb,150)/5)*5):150, sM=K?150:Math.min(150,Math.floor(d/2/5)*5);
      const posB=[]; for(let x=x0+50;x<=x1-50;){ const c=K&&(x<x0+z2||x>x1-z2); posB.push({x,c}); x+=c?sC:sM; }
      posB.forEach(({x,c})=>push(lift3D(hp,(u,v,w)=>[x+w,Hk-hb/2+v,u],ds*1.05),ds,'balokS',c?COL.conf:COL.mid,{t:`Sengkang balok D${ds}-${c?sC:sM}`,b:[c?'Daerah 2h dari muka kolom (Pasal 18.6.4.4).':'Daerah lapangan.'],pasal:K?(c?'Pasal 18.6.4.4':'Pasal 18.6.4.6'):'Tabel 9.7.6.2.2'}));
      labels.push({p:[Lb/2,Hk+80,b/2],t:'balok',stage:'bp2'});
      if(p.kolom){ const avail=bc-COV; add(ldh<=avail,'Kait tulangan balok di dalam kolom',`ℓdh = ${fmt(ldh)} mm ≤ tersedia ${fmt(avail)} mm`,K?'Pasal 18.8.5.1':'Pasal 25.4.3.1');
        if(K) add(bc>=20*dbb,'Kolom terhadap diameter tulangan balok',`hc = ${bc} mm ≥ 20db = ${20*dbb} mm`,'Pasal 18.8.2.3');
        add(jOn,'Sengkang di dalam joint',!jOn?'joint terbentuk tanpa sengkang; nyalakan toggle Hubungan balok-kolom di kelompok Kolom pada panel kiri':K?'diteruskan dengan spasi 100 mm sepanjang tinggi balok':`disebar sepanjang tinggi balok, spasi ≤ h/2 = ${fmt(hb/2)} mm`,K?'Pasal 18.8.3.1':'Pasal 15.4.2'); }
      else add(false,'Balok tanpa kolom penumpu',p.bata?'pada rumah tembokan, puncak dinding diikat ring balok; nyalakan Ring balok dan lintel, atau kolom struktur':'nyalakan kolom struktur','praktik');
    }
    // ---------- pelat ----------
    let bko=null;
    if(p.pelat){
      const px0=-bc/2-300, px1=Lb+bc/2+300, W=1500;
      // bukaan pelat di sisi -z (tangga berada di sisi +z), di tengah bentang, paling dekat 200 mm dari muka balok, tepi pelat, dan muka kolom
      if(p.pelatbukaan){
        const zin=-(p.balok?b/2:0)-200, zout=-W+200, az=Math.min(p.az,zin-zout), ax=Math.min(p.ax,(p.kolom?fx1-fx0:Lb)-400), zc=(zin+zout)/2;
        bko={ax,az,ox:Lb/2-ax/2,x1o:Lb/2+ax/2,oz:zc-az/2,z1o:zc+az/2};
      }
      const ce=25, inX=x=>bko&&x>bko.ox-ce&&x<bko.x1o+ce, inZ=z=>bko&&z>bko.oz-ce&&z<bko.z1o+ce;
      // batang yang mengenai bukaan dihentikan di tepinya; potongan yang terlalu pendek tidak dipasang
      const cut=(a,b0,lo,hi,make)=>[[a,lo-ce],[hi+ce,b0]].forEach(([u0,u1])=>{ if(u1-u0>150) make(u0,u1); });
      if(bko) cp('bp2',{boxes:[[px0,bko.ox,Hk-tp,Hk,-W,W],[bko.x1o,px1,Hk-tp,Hk,-W,W],[bko.ox,bko.x1o,Hk-tp,Hk,-W,bko.oz],[bko.ox,bko.x1o,Hk-tp,Hk,bko.z1o,W]]});
      else cp('bp2',{box:[px0,px1,Hk-tp,Hk,-W,W]});
      const iP={t:'Tulangan pelat D10-150',b:['Tulangan bawah dua arah; tulangan atas melintang di atas balok untuk momen negatif.',bko?'Batang yang mengenai bukaan dihentikan di tepi bukaan.':''],pasal:'Pasal 8.7.2'};
      let nCX=0, nCZ=0, nCT=0;
      spread(-W+50,W-50,150).forEach(z=>{ if(inZ(z)){ nCX++; cut(px0+30,px1-30,bko.ox,bko.x1o,(u0,u1)=>push([[u0,Hk-tp+25,z],[u1,Hk-tp+25,z]],10,'pelat',COL.matA,iP)); }
        else push([[px0+30,Hk-tp+25,z],[px1-30,Hk-tp+25,z]],10,'pelat',COL.matA,iP); });
      spread(px0+50,px1-50,200).forEach(x=>{ if(inX(x)){ nCZ++; cut(-W+30,W-30,bko.oz,bko.z1o,(u0,u1)=>push([[x,Hk-tp+35,u0],[x,Hk-tp+35,u1]],10,'pelat',COL.matB,iP)); }
        else push([[x,Hk-tp+35,-W+30],[x,Hk-tp+35,W-30]],10,'pelat',COL.matB,iP); });
      spread(px0+75,px1-75,150).forEach(x=>{ if(inX(x)&&bko.z1o+ce>-1000){ nCT++; cut(-1000,1000,bko.oz,bko.z1o,(u0,u1)=>push([[x,Hk-25,u0],[x,Hk-25,u1]],10,'pelat',COL.matT,iP)); }
        else push([[x,Hk-25,-1000],[x,Hk-25,1000]],10,'pelat',COL.matT,iP); });
      labels.push({p:[Lb/2,Hk+60,W*0.7],t:'pelat lantai',stage:'bp2'});
      if(bko){
        // tulangan pengganti 3D10 per sisi, sejajar batang yang terpotong, diperpanjang ℓd melewati sudut; diagonal 2D13 di setiap sudut
        const {ax,az,ox,x1o,oz,z1o}=bko, nt=3, gap=45, e0=30, ld=devLen(420,30,10), ldd=devLen(420,30,13), yD=Hk-tp+35+5+6.5;
        const xa=Math.max(px0+30,ox-ld), xb=Math.min(px1-30,x1o+ld), za=Math.max(-W+30,oz-ld), zb=Math.min(W-30,z1o+ld);
        const iTX={t:`Tulangan pengganti arah bentang ${nt}D10 per sisi`,b:[`Menggantikan ${nCX} batang bawah yang terpotong bukaan.`,`Diperpanjang ℓd = ${fmt(ld)} mm melewati sudut bukaan.`],pasal:'praktik'};
        const iTZ={t:`Tulangan pengganti arah melintang ${nt}D10 per sisi`,b:[`Menggantikan ${nCZ} batang bawah yang terpotong bukaan.`,`Diperpanjang ℓd = ${fmt(ld)} mm melewati sudut bukaan.`],pasal:'praktik'};
        for(let i=0;i<nt;i++){ for(const z of [oz-e0-i*gap,z1o+e0+i*gap]) push([[xa,Hk-tp+25,z],[xb,Hk-tp+25,z]],10,'pelatB',COL.conf,iTX);
          for(const x of [ox-e0-i*gap,x1o+e0+i*gap]) push([[x,Hk-tp+35,za],[x,Hk-tp+35,zb]],10,'pelatB',COL.conf,iTZ); }
        const iD={t:'Tulangan diagonal sudut 2D13',b:[`Dipasang 45° di setiap sudut bukaan, di atas anyaman bawah, panjang 2ℓd = ${fmt(2*ldd)} mm.`,'Menahan retak yang menjalar dari sudut bukaan.'],pasal:'praktik'}, q=Math.SQRT1_2;
        for(const [cx,cz,sx,sz] of [[ox,oz,-1,-1],[x1o,oz,1,-1],[ox,z1o,-1,1],[x1o,z1o,1,1]]) for(const o of [60,115]){
          const mx=cx+sx*q*o, mz=cz+sz*q*o, ux=sx*q, uz=-sz*q; let t0=-ldd, t1=ldd;
          const lim=(m,u,lo,hi)=>{ const a=(lo-m)/u, c=(hi-m)/u; t0=Math.max(t0,Math.min(a,c)); t1=Math.min(t1,Math.max(a,c)); };
          lim(mx,ux,px0+20,px1-20); lim(mz,uz,-W+20,W-20);
          if(t1-t0>200) push([[mx+ux*t0,yD,mz+uz*t0],[mx+ux*t1,yD,mz+uz*t1]],13,'pelatB',COL.tie,iD); }
        labels.push({p:[Lb/2,Hk+70,(oz+z1o)/2],t:`bukaan ${fmt(ax)} × ${fmt(az)}`,follow:null,stage:'bp2'});
        add(null,'Dasar izin bukaan',`bukaan ${fmt(ax)} × ${fmt(az)} mm: kekuatan dan kemampuan layan, termasuk lendutan, harus ditunjukkan lewat analisis`,'Pasal 8.5.4.1');
        if(!p.balok) add(null,'Bukaan pada pelat tanpa balok','ukuran dan letak bukaan juga dibatasi aturan pelat tanpa balok','Pasal 8.5.4.2');
        add(2*nt>=nCX&&2*nt>=nCZ,'Tulangan pengganti di tepi bukaan',`${nt} batang per sisi (${2*nt} per arah) ≥ batang bawah yang terpotong: ${nCX} arah bentang, ${nCZ} arah melintang`,'praktik');
        const ex=Math.min(ox-xa,xb-x1o,oz-za,zb-z1o); add(ex>=ld-0.5,'Perpanjangan tulangan pengganti',`${fmt(ex)} mm ${ex>=ld-0.5?'≥':'<'} ℓd = ${fmt(ld)} mm dari sudut bukaan; ℓd dari Tabel 25.4.2.2`,'praktik');
        if(nCT) add(null,'Tulangan atas yang terpotong',`${nCT} batang tulangan atas dihentikan di tepi bukaan`,'praktik');
        if(ax<p.ax||az<p.az) add(null,'Ukuran bukaan dibatasi',`bukaan diperkecil menjadi ${fmt(ax)} × ${fmt(az)} mm supaya berjarak ≥ 200 mm dari balok, tepi pelat, dan kolom`,'praktik');
      }
      if(!p.balok) add(null,'Pelat tanpa balok','pelat langsung bertumpu pada kolom; tebal minimum dan geser pons diperiksa terpisah','praktik');
    }
    // ---------- sloof ----------
    if(hasS){
      const x0=p.kolom?fx0:-300, x1=p.kolom?fx1:Lb+300;
      cp('s2',{box:[x0,x1,-hs,0,-bs/2,bs/2]});
      const zl=bs/2-sCov-sds-dbs/2, yT=-sCov-sds-dbs/2-(p.kolom?dbk:0), yB=-hs+sCov+sds+dbs/2+(p.kolom?dbk:0), rb=3*dbs, tail=12*dbs;
      const xa=p.kolom?-bc/2+COV+ds+dbk+dbs*1.5:x0+30, xb=Lb-xa;
      const iS=SP?{t:'Tulangan sloof praktis 4D10',b:['Ukuran minimum 150 × 200 mm menurut buku saku PU.',p.kolom?'Diangkur ke dalam kolom dengan kait 90°.':'Menerus di bawah dinding dan mengikat kolom praktis.'],pasal:PU}
        :{t:`Tulangan sloof ${2*nS}D${dbs}, ${nS} atas dan ${nS} bawah`,b:[p.kolom?'Diangkur ke dalam kolom dengan kait 90°.':'Sloof tanpa kolom struktur.',K?'Menerus dan disalurkan di setiap diskontinuitas (Pasal 18.13.3.1).':''],pasal:K?'Pasal 18.13.3.1':'Pasal 25.4.3'};
      linspace(-zl,zl,nS).forEach(z=>[[yT,-1],[yB,1]].forEach(([y,sv])=>{
        if(!p.kolom){ push([[xa,y,z],[xb,y,z]],dbs,'sloof',COL.bot,iS); return; }
        const t=turtle(xa,y+sv*tail,sv<0?PI/2:-PI/2); t.fwd(tail-rb).turn(sv<0?-90:90,rb).fwd(xb-xa-2*rb).turn(sv<0?-90:90,rb).fwd(tail-rb);
        push(t.pts.map(([x,yy])=>[x,yy,z]),dbs,'sloof',COL.bot,iS); }));
      const sS=SP?150:K?Math.min(150,Math.floor(Math.min(bs,hs)/2/5)*5):150, sHook=SP?135:hook, ext=SP?50:K?Math.max(6*sds,75):6*sds, hp=hoop2D(bs/2-sCov-sds/2,hs/2-sCov-sds/2,2.5*sds,sHook,ext);
      const iSS=SP?{t:'Begel sloof praktis D8-150',b:['Kait 135° dengan panjang ekor ≥ 50 mm.'],pasal:PU}:{t:`Sengkang sloof D${sds}-${sS}`,b:[K?'Sengkang pengekang tertutup, spasi ≤ min(b/2; 300) (Pasal 18.13.3.2).':'Sengkang sloof.'],pasal:K?'Pasal 18.13.3.2':'Tabel 9.7.6.2.2'};
      spread(x0+50,x1-50,sS).forEach(x=>push(lift3D(hp,(u,v,w)=>[x+w,-hs/2+v,u],sds*1.05),sds,'sloof',COL.mid,iSS));
      labels.push({p:[Lb*0.3,-hs-40,bs/2],t:SP?'sloof praktis':'sloof',stage:'s2'});
      if(SP&&p.kolom) add(K?false:null,'Sloof praktis pada kolom struktur',K?'SRPMK memerlukan sloof struktur (Pasal 18.13.3); ganti ke sloof struktur':'sloof praktis hanya untuk dinding; pada portal beton sebaiknya dipakai sloof struktur',K?'Pasal 18.13.3.2':'praktik');
      if(K&&p.kolom&&!SP){ const Lc=Lb-bc, dmin=Math.min(Lc/20,450); add(Math.min(bs,hs)>=dmin,'Dimensi sloof',`${Math.min(bs,hs)} mm ≥ min(ℓ bersih/20; 450) = ${fmt(dmin)} mm`,'Pasal 18.13.3.2'); }
      if(p.batukali) add(300>=bs,'Sloof di atas batu kali',`lebar atas batu kali 300 mm ${300>=bs?'≥':'<'} lebar sloof ${bs} mm`,'praktik');
    }
    // ---------- dinding bata dan kolom praktis ----------
    let door=null;
    if(p.bata){
      const bk=150, span=fx1-fx0;
      // pos: as, lebar, apakah kolom praktis. Tanpa kolom praktis, dinding hanya dibatasi kolom struktur (atau berdiri bebas, w = 0).
      let posts=p.kolom?[{x:fx0-bc/2,w:bc,kp:false}]:[];
      const nIn=kpOn?Math.max(0,Math.ceil(span/3000)-1):0;
      if(p.kolom){ for(let i=1;i<=nIn;i++) posts.push({x:fx0+span*i/(nIn+1),w:bk,kp:true}); posts.push({x:fx1+bc/2,w:bc,kp:false}); }
      else if(kpOn){ const n=Math.max(1,Math.ceil(Lb/3000)); for(let i=0;i<=n;i++) posts.push({x:Lb*i/n,w:bk,kp:true}); }
      else posts=[{x:0,w:0,kp:false},{x:Lb,w:0,kp:false}];
      let T=0, nCourse=0, wInfo=null; const areas=[];
      const wall=(a0,a1,y0,y1,t0,t1,st)=>{ if(a1-a0<60||y1-y0<bt.t+10) return; const w=bataWall({axis:'x',a0,a1,y0,y1,c:0,bt,joint:10,tooth0:t0,tooth1:t1});
        cp(st,{box:w.mortar,mat:'spesi',layer:'bata'},{boxes:w.boxes,mat:bt.ringan?'ringan':'bata',layer:'bata'}); };
      for(let i=0;i<posts.length-1;i++){
        const P0=posts[i], P1=posts[i+1], a0=P0.x+P0.w/2, a1=P1.x-P1.w/2, t0=P0.kp&&!bt.ringan?50:0, t1=P1.kp&&!bt.ringan?50:0;
        const w=bataWall({axis:'x',a0,a1,y0:yW0,y1:yW1,c:0,bt,joint:10,tooth0:t0,tooth1:t1});
        T=w.thick; nCourse=w.n; wInfo=w; areas.push((a1-a0)*(yW1-yW0)/1e6);
        // pintu dengan lintel di panel pertama; pasangan disusun di sekeliling bukaan
        const hl=150, wo=Math.min(900,a1-a0-400), ho=Math.min(2100,yW1-yW0-hl-2*w.ch);
        if(i===0&&lnOn&&wo>=600&&ho>=1800){
          const xo=(a0+a1)/2-wo/2, x1o=xo+wo, toCol=P0.w>0&&P1.w>0, xl0=toCol?a0:Math.max(a0,xo-200), xl1=toCol?a1:Math.min(a1,x1o+200);
          door={P0,P1,a0,a1,xo,x1o,wo,ho,hl,toCol,xl0,xl1};
          wall(a0,xo,yW0,ho,t0,0,'bata'); wall(x1o,a1,yW0,ho,0,t1,'bata');
          if(!toCol){ wall(a0,xl0,ho,ho+hl,t0,0,'bata'); wall(xl1,a1,ho,ho+hl,0,t1,'bata'); }
          wall(a0,a1,ho+hl,yW1,t0,t1,'bata2');
        }
        else cp('bata',{box:w.mortar,mat:'spesi',layer:'bata'},{boxes:w.boxes,mat:bt.ringan?'ringan':'bata',layer:'bata'});
      }
      // kolom praktis
      const topB=p.balok||ringOn, topN=p.balok?'balok':'ring balok';
      const botB=hasS||RK, botN=hasS?'sloof':'fondasi rakit';
      const iK={t:'Kolom praktis 4D10, sengkang D8-150',b:['Dicor setelah pasangan bata, mengunci gigi bata.',botB&&topB?`Tulangannya dibengkokkan ke ${botN} dan ${topN} sepanjang 400 mm.`:''],pasal:PU};
      const a=bk/2-CV_P-8-5, yB=hasS?-hs+sCov+sds+dbs/2+dbs:RK?yRB+5:yW0+40, yT=p.balok?Hk-hb+COV+ds+dbb+dbb:ringOn?Hk-CV_R-dsr-dbr/2-dbr*1.2:yW1-40;
      const hkp=hoop2D(bk/2-CV_P-4,bk/2-CV_P-4,16,135,50), kpBarStage=hasS?'s1':RK?'fk1':'kp';
      posts.filter(q=>q.kp).forEach(q=>{ cp('kp',{box:[q.x-bk/2,q.x+bk/2,yW0,yW1,-bk/2,bk/2]});
        // kolom praktis di ujung dinding membengkokkan semua tulangannya ke arah dinding, supaya tidak mencuat dari ujung sloof dan ring
        const endDir=q.x<=posts[0].x+1&&q.x<fx0+1?1:q.x>=posts.at(-1).x-1&&q.x>fx1-1?-1:0;
        for(const u of [-a,a]) for(const z of [-a,a]){ const dir=endDir||(u<0?-1:1), dy=endDir&&u*dir<0?11:0;
          push((botB&&topB?bentBar(q.x+u,yB+dy,yT-dy,dir,400,30):[[q.x+u,yB],[q.x+u,yT]]).map(([x,y])=>[x,y,z]),10,'kp',COL.long,iK,kpBarStage); }
        spread(yW0+50,yW1-50,150).forEach(y=>push(lift3D(hkp,(u,v,w)=>[q.x+u,y+w,v],8.4),8,'kp',COL.mid,iK,kpBarStage)); });
      if(kpOn){ const miss=[!botB&&'sloof',!topB&&'ring balok'].filter(Boolean);
        add(!miss.length,'Angkur tulangan kolom praktis',miss.length?`tidak ada ${miss.join(' dan ')}, sehingga tulangan kolom praktis tidak terangkur ≥ 40d atau 400 mm di ujung itu`:`dibengkokkan 400 mm ke dalam ${botN} dan ${topN} (≥ 40d dan ≥ 400 mm)`,PU); }
      // angkur dari setiap tiang ke dinding di sebelahnya, tiap 6 lapis
      const iA={t:'Angkur dinding D10, panjang 400 mm',b:['Dipasang di siar datar setiap 6 lapis bata.'],pasal:PU};
      const yA=[]; for(let k=5;k<nCourse;k+=6) yA.push(wInfo.courseY(k)+bt.t+5);
      posts.forEach((q,i)=>[[i>0,-1],[i<posts.length-1,1]].forEach(([ok,dir])=>{ if(!ok||!q.w) return; const xs0=q.x-dir*(q.w/2-50);
        yA.forEach(y=>{ if(door&&door.toCol&&(q===door.P0&&dir>0||q===door.P1&&dir<0)&&y>door.ho-60&&y<door.ho+door.hl+bt.t) return; const t=turtle(xs0,y-60,PI/2); t.fwd(40).turn(dir>0?-90:90,20).fwd(400+q.w/2-70); push(t.pts.map(([x,yy])=>[x,yy,0]),10,'angkur',COL.dowel,iA); }); }));
      labels.push({p:[Lb/2,yW1*0.45,T/2+30],t:'dinding bata',stage:'bata'},...posts.filter(q=>q.kp).slice(0,1).map(q=>({p:[q.x,yW1*0.7,bk/2+30],t:'kolom praktis',c:'lap',stage:'kp'})));
      const amax=Math.max(...areas), lmax=Math.max(...posts.slice(1).map((q,i)=>q.x-q.w/2-(posts[i].x+posts[i].w/2)));
      add(amax<=9,'Luas bidang dinding per panel',`terbesar ${fmt(amax,2)} m² ≤ 9 m², ${areas.length} panel`,PU);
      add(lmax<=3000,'Jarak antar kolom pada dinding',`terbesar ${fmt(lmax)} mm ≤ 3.000 mm; ${kpOn?`${posts.filter(q=>q.kp).length} kolom praktis disisipkan otomatis`:'kolom praktis dimatikan'}`,PU);
      if(!p.kolom&&!kpOn) add(false,'Dinding tanpa kolom pengikat','dinding berdiri bebas; nyalakan kolom praktis atau kolom struktur',PU);
      const sup=[hasS?bs:null,p.balok?b:null].filter(v=>v!==null);
      if(sup.length) add(Math.min(...sup)>=T,'Dudukan dinding',`tebal dinding ${fmt(T)} mm ≤ lebar ${hasS?`sloof ${bs} mm`:''}${hasS&&p.balok?' dan ':''}${p.balok?`balok ${b} mm`:''}`,'praktik');
      if(RK) add(true,'Dudukan dinding','dinding bata berdiri langsung di atas fondasi rakit, tanpa sloof','praktik');
      else if(!hasS&&!p.batukali) add(false,'Dinding tanpa dudukan','nyalakan sloof, fondasi batu kali, atau fondasi rakit di bawah dinding','praktik');
      if(yA.length&&posts.some(q=>q.w)) add(true,'Angkur dinding ke kolom',`D10 panjang 400 mm tiap 6 lapis, ${yA.length} lapis angkur per sisi kolom`,PU);
      // ---------- pintu dan balok lintel ----------
      if(lnOn&&door){
        const {P0,P1,a0,a1,xo,x1o,wo,ho,hl,toCol,xl0,xl1}=door, dbl=10, dsl=8, r=3*dbl, ext=Math.max(50,6*dsl), keK=P0.kp&&P1.kp?'kolom praktis':P0.kp||P1.kp?'kolom struktur dan kolom praktis':'kolom struktur';
        cp('ln',{box:[xl0,xl1,ho,ho+hl,-T/2,T/2]});
        const zl=Math.max(T/2-CV_R-dsl-dbl/2,dbl/2+6), yl=hl/2-CV_R-dsl-dbl/2, yL=ho+hl/2;
        // panjang di dalam kolom: di kolom praktis sampai sisi seberang, di kolom struktur berhenti di depan tulangan kolom
        const inOf=P=>P.kp?P.w-CV_P-dsl:P.w-COV-ds-dbk-dbl/2-5, inL=toCol?inOf(P0):0, inR=toCol?inOf(P1):0, tl=Math.max(400-inL,12*dbl), tr=Math.max(400-inR,12*dbl);
        const iLn={t:`Tulangan lintel 4D${dbl}`,b:[toCol?`Diteruskan sampai ${keK} dan dibengkokkan di dalamnya.`:'Lurus, menumpu 200 mm di atas pasangan bata di setiap sisi pintu.'],pasal:toCol?PED:'praktik'};
        for(const z of [-zl,zl]) for(const sg of [1,-1]){ const y=yL+sg*yl;
          if(toCol){ const t=turtle(a0-inL,y-sg*(tl+r),sg*PI/2); t.fwd(tl).turn(-90*sg,r).fwd(a1-a0+inL+inR-2*r).turn(-90*sg,r).fwd(tr); push(t.pts.map(([x,yv])=>[x,yv,z]),dbl,'lintel',COL.bot,iLn); }
          else push([[xl0+20,y,z],[xl1-20,y,z]],dbl,'lintel',COL.bot,iLn); }
        const hpL=hoop2D(zl+dbl/2+dsl/2,hl/2-CV_R-dsl/2,Math.min(2*dsl,zl),135,ext), iLS={t:`Begel lintel D${dsl}-150`,b:['Kait 135°, seperti begel ring balok.'],pasal:'praktik'};
        spread(xl0+50,xl1-50,150).forEach(x=>push(lift3D(hpL,(u,v,w)=>[x+w,yL+v,u],dsl*1.05),dsl,'lintelS',COL.conf,iLS));
        labels.push({p:[(xo+x1o)/2,ho+hl+60,T/2+20],t:'lintel',c:'conf',stage:'ln'},{p:[(xo+x1o)/2,ho*0.5,0],t:`pintu ${fmt(wo)} × ${fmt(ho)}`,follow:null,stage:'bata'});
        add(toCol?true:null,'Ujung balok lintel',toCol?`diteruskan sampai ${keK} di kedua sisi pintu dan tulangannya diangkur di dalam kolom`:'hanya menumpu di pasangan bata; pedoman meminta ujung lintel menyatu dengan kolom terdekat',PED);
        add(null,'Ukuran dan tulangan lintel',`${fmt(T)} × ${hl} mm, 4D${dbl}, begel D${dsl}-150. Persyaratan PU yang dirujuk tidak memuat ukuran lintel; ini praktik umum`,'praktik');
      }
      else if(lnOn) add(null,'Pintu dan lintel','panel dinding pertama terlalu sempit atau terlalu rendah untuk pintu 900 × 2100, sehingga pintu dan lintel tidak dipasang','praktik');
      // ---------- ring balok (rumah tembokan tanpa kolom struktur) ----------
      if(ringOn){
        const x0=-bk/2, x1=Lb+bk/2, yR=Hk-hr/2, as=br/2-CV_R-dsr-dbr/2, yy=hr/2-CV_R-dsr-dbr/2, ext=Math.max(50,6*dsr);
        cp('rb2',{box:[x0,x1,Hk-hr,Hk,-br/2,br/2]});
        const iR={t:`Tulangan ring balok 4D${dbr}`,b:['Menerus di atas dinding dan melewati kolom praktis.',kpOn?'Tulangan kolom praktis dibengkokkan 400 mm ke dalamnya.':''],pasal:PU};
        for(const z of [-as,as]) for(const y of [yR-yy,yR+yy]) push([[x0+20,y,z],[x1-20,y,z]],dbr,'ring',COL.top,iR);
        const hpR=hoop2D(br/2-CV_R-dsr/2,hr/2-CV_R-dsr/2,2*dsr,135,ext), iRS={t:`Begel ring balok D${dsr}-150`,b:[`Kait 135° dengan panjang ${fmt(ext)} mm, paling sedikit 5 cm.`],pasal:PU};
        spread(x0+50,x1-50,150).forEach(x=>push(lift3D(hpR,(u,v,w)=>[x+w,yR+v,u],dsr*1.05),dsr,'ringS',COL.mid,iRS));
        labels.push({p:[Lb/2,Hk+70,br/2],t:`ring balok ${br} × ${hr}`,stage:'rb2'});
        add(true,'Kait begel ring balok',`135° dengan panjang ${fmt(ext)} mm ≥ 50 mm`,PU);
        add(br<=T+60,'Lebar ring terhadap tebal dinding',`ring ${br} mm di atas dinding setebal ${fmt(T)} mm (belum termasuk plester)`,'praktik');
        add(null,'Ukuran ring balok',`${br} × ${hr}, 4D${dbr}, begel D${dsr}-150; diperiksa lengkap di halaman Ring balok dan lintel`,'praktik');
      }
    }
    let tgView=null;
    // ---------- dinding geser di bentang antar kolom ----------
    // Kolom di kedua ujung berperan sebagai elemen batas. Ukuran dan tulangan dibuat tetap supaya memenuhi rasio minimum.
    if(dgOn){
      const tw=K?250:200, curt=K?2:1, dbv=10, dbh=10, sv=K?200:250, sh=K?200:150, cv=K?25:20;
      const yTop=p.balok?Hk-hb:Hk-tp, yBotC=0;
      cp('k2',{box:[fx0,fx1,yBotC,yTop,-tw/2,tw/2]});
      // tulangan vertikal di dalam sengkang sloof dan balok; tulangan horizontal di sisi luarnya
      let zv=curt===2?tw/2-cv-dbh-dbv/2:0;
      if(curt===2){ if(hasS) zv=Math.min(zv,bs/2-sCov-sds-dbv/2-1); if(p.balok) zv=Math.min(zv,b/2-COV-ds-dbv/2-1); }
      const zh=curt===2?zv+(dbv+dbh)/2+1:dbk/2+dbh/2+2, zvs=curt===2?[-zv,zv]:[zh-(dbv+dbh)/2-1], zhs=curt===2?[-zh,zh]:[zh];
      const yb=hasS?-hs+sCov+sds+dbs+dbv/2:RK?yRB+dbv/2:yBotC+50, yt=p.balok?Hk-COV-ds-dbb-dbb-dbv/2:yTop+tp-25-dbv;
      const Lh=12*dbv, r=3*dbv, botH=hasS||RK, topH=true;
      const iV={t:`Tulangan vertikal dinding D${dbv}-${sv}${curt===2?', dua lapis':''}`,b:[hasS?'Bawahnya dikaitkan 90° di dalam sloof.':RK?'Bawahnya dikaitkan 90° di atas anyaman bawah fondasi rakit.':'Tidak ada sloof di bawah dinding.',p.balok?'Atasnya dikaitkan 90° di dalam balok.':'Atasnya dikaitkan 90° di dalam pelat.'],pasal:K?'Pasal 18.10.2.1':'Pasal 11.6.1'};
      const iHz={t:`Tulangan horizontal dinding D${dbh}-${sh}${curt===2?', dua lapis':''}`,b:['Menahan geser. Kedua ujungnya dikaitkan 90° di dalam inti kolom yang menjadi elemen batas.'],pasal:K?'Pasal 18.10.6.4(h)':'Pasal 11.6.1'};
      spread(fx0+sv/2,fx1-sv/2,sv).forEach((x,i)=>zvs.forEach(zc=>{ const dir=i%2?1:-1;
        const t=botH?turtle(x+dir*Lh,yb,dir>0?PI:0):turtle(x,yb,PI/2); if(botH) t.fwd(Lh-r).turn(dir>0?-90:90,r);
        t.fwd(yt-yb-(botH?r:0)-(topH?r:0)); if(topH) t.turn(dir>0?-90:90,r).fwd(Lh-r);
        push(t.pts.map(([xx,y])=>[xx,y,zc]),dbv,'dgV',COL.matA,iV,RK?'fk1':'k1'); }));
      const xa=-bc/2+COV+ds+dbk+dbh, xb=Lb-xa, Lhh=12*dbh, rh=3*dbh;
      spread(yBotC+60,yTop-60,sh).forEach(y=>zhs.forEach(zc=>{ const sg=zc>=0?1:-1;
        const t=turtle(xa,zc-sg*Lhh,sg>0?PI/2:-PI/2); t.fwd(Lhh-rh).turn(sg>0?-90:90,rh).fwd(xb-xa-2*rh).turn(sg>0?-90:90,rh).fwd(Lhh-rh);
        push(t.pts.map(([x,z])=>[x,y,z]),dbh,'dgH',COL.webH,iHz,'k1'); }));
      labels.push({p:[Lb/2,yTop*0.5,tw/2+30],t:'dinding geser',stage:'k2'});
      const Av=AREA[dbv]*curt, Ah=AREA[dbh]*curt, rl=Av/(tw*sv), rt=Ah/(tw*sh);
      if(K){ add(rl>=0.0025&&rt>=0.0025,'Rasio tulangan badan dinding',`ρℓ = ${fmt(rl*100,3)}%, ρt = ${fmt(rt*100,3)}% ≥ 0,25%`,'Pasal 18.10.2.1');
        add(sv<=450&&sh<=450,'Spasi tulangan dinding',`vertikal ${sv}, horizontal ${sh} mm ≤ 450 mm`,'Pasal 18.10.2.1');
        add(true,'Jumlah lapis tulangan dinding','dua lapis','Pasal 18.10.2.2');
        add(true,'Angkur tulangan horizontal dinding','dikaitkan 90° di dalam inti kolom yang menjadi elemen batas','Pasal 18.10.6.4(h)');
        add(null,'Kolom sebagai elemen batas','kebutuhan dan detail elemen batas diperiksa di halaman Dinding geser; di sini kolom struktur dipakai sebagai elemen batas','Pasal 18.10.6.2'); }
      else { add(rl>=0.0012&&rt>=0.0020,'Rasio tulangan badan dinding',`ρℓ = ${fmt(rl*100,3)}% ≥ 0,12%, ρt = ${fmt(rt*100,3)}% ≥ 0,20%`,'Pasal 11.6.1');
        const sm=Math.min(3*tw,450); add(sv<=sm&&sh<=sm,'Spasi tulangan dinding',`vertikal ${sv}, horizontal ${sh} mm ≤ min(3h; 450) = ${fmt(sm)} mm`,'Pasal 11.7.2.1, 11.7.3.1');
        add(true,'Jumlah lapis tulangan dinding',`tebal ${tw} mm, satu lapis cukup karena tebal ≤ 250 mm`,'Pasal 11.7.2.3'); }
      if(hasS){ const avail=hs-sCov-sds-dbs, lh=ldhGen(420,30,dbv); add(lh<=avail,'Kait tulangan vertikal dinding di sloof',`ℓdh = ${fmt(lh)} mm ≤ tersedia ${fmt(avail)} mm`,'Pasal 25.4.3.1');
        add(bs>=tw,'Dudukan dinding geser',`lebar sloof ${bs} mm ${bs>=tw?'≥':'<'} tebal dinding ${tw} mm`,'praktik'); }
      else if(RK){ const avail=hR-cvR-2*dbR, lh=ldhGen(420,30,dbv); add(lh<=avail,'Kait tulangan vertikal dinding di rakit',`ℓdh = ${fmt(lh)} mm ≤ tersedia ${fmt(avail)} mm`,'Pasal 25.4.3.1'); }
      else add(false,'Dinding geser tanpa dudukan','nyalakan sloof struktur atau fondasi rakit di bawah dinding geser','praktik');
      add(bc>=tw,'Kolom elemen batas lebih tebal dari dinding',`sisi kolom ${bc} mm ≥ tebal dinding ${tw} mm`,'praktik');
    }
    // ---------- tangga dua lajur dengan bordes di sisi luar pelat ----------
    // Dibangun dengan tangga.build() untuk setiap lajur, lalu dipindahkan: arah naik tangga menjadi sumbu z gabungan.
    if(tgOn){
      const W=1500, gap=100, span=fx1-fx0, wd=Math.max(800,Math.min(1200,Math.floor((span-200-gap)/2/50)*50)), H2=Hk/2, tt=170;
      const base={...tg.defaults.ALL,H:H2,wd,t:tt,tump:'1'}, m1=tg.build({...base,Lb:1200}), m2=tg.build({...base,Lb:800});
      const n=Math.max(2,Math.round(H2/base.R)), Lr=(n-1)*base.T, xF=Lr+1200;
      const X1=fx0+100, X2=X1+wd+gap;
      const f1=([x,y,z])=>[X1+z,y,W+x], f2=([x,y,z])=>[X2+z,y+H2,W+Lr-x];
      const kb=200, hbb=450, bbb=250, bx0=X1-150, bx1=X2+wd+150, zb0=W+xF;
      const mapC=(c,lane)=>({prism:{axis:'x',pts:c.prism.pts.map(([x,y])=>lane===1?[W+x,y]:[W+Lr-x,y+H2]),x0:(lane===1?X1:X2)+c.prism.z0,x1:(lane===1?X1:X2)+c.prism.z1}});
      cp('tg2',...m1.concrete.filter(c=>c.prism).map(c=>({...mapC(c,1),layer:'tanggaB'})),...m2.concrete.filter(c=>c.prism).map(c=>({...mapC(c,2),layer:'tanggaB'})),
        {box:[X1+wd,X2+wd,H2-tt,H2,W+Lr,W+xF],layer:'tanggaB'},                                          // bordes: celah antar lajur dan seluruh lebar lajur kedua
        {box:[bx0,bx1,H2-hbb,H2,zb0,zb0+bbb],layer:'tanggaB'});                                         // balok bordes
      // Bordes ditumpu balok bordes, dan balok bordes ditumpu dua kolom tangga di atas fondasi setempat.
      // Lantai dasar di bawah ruang tangga menjadi pijakan kaki tangga, supaya tangga tidak tampak melayang.
      const yLt=-120, kxs=[bx0+kb/2,bx1-kb/2], kzc=zb0+bbb/2, yFt=-450, hFt=300, BFt=700;
      const zL0=RK?Math.max(W-800,rz):W-800;   // di atas rakit, lantai dasar dimulai di tepi rakit
      cp('tgL',{box:[bx0,bx1,yLt,0,zL0,zb0+bbb+150],layer:'tanggaB'});
      kxs.forEach(x=>cp('tgK2',{box:[x-BFt/2,x+BFt/2,yFt-hFt,yFt,kzc-BFt/2,kzc+BFt/2],layer:'tanggaB'},{box:[x-kb/2,x+kb/2,yFt,H2-hbb,kzc-kb/2,kzc+kb/2],layer:'tanggaB'}));
      const iL={t:'Tulangan lantai dasar D8-200',b:['Satu lapis di tengah tebal pelat lantai kerja di bawah ruang tangga. Pelat ini menumpu kaki tangga.'],pasal:'praktik'};
      spread(zL0+40,zb0+bbb+150-40,200).forEach(z=>push([[bx0+40,yLt/2,z],[bx1-40,yLt/2,z]],8,'tanggaL',COL.matA,iL,'tgL'));
      spread(bx0+40,bx1-40,200).forEach(x=>push([[x,yLt/2+8,zL0+40],[x,yLt/2+8,zb0+bbb+150-40]],8,'tanggaL',COL.matB,iL,'tgL'));
      const iK={t:'Kolom tangga 200 × 200, 4D13, sengkang D8-150',b:['Menumpu balok bordes. Tulangannya dikaitkan ke fondasi setempat di bawah dan ke dalam balok bordes di atas.'],pasal:'praktik'};
      const iKJ={t:'Sengkang joint kolom tangga D8-150',b:['Sengkang kolom diteruskan di dalam pertemuan dengan balok bordes, supaya joint tidak dibiarkan tanpa tulangan transversal.'],pasal:K?'Pasal 18.8.3.1':'Pasal 15.4.2'};
      const ak=kb/2-25-8-6.5, hk=hoop2D(kb/2-25-4,kb/2-25-4,16,hook,hook===135?75:50);
      kxs.forEach(x=>{ for(const u of [-ak,ak]) for(const v of [-ak,ak]){ const dir=u<0?-1:1, t=turtle(x+u+dir*150,yFt-hFt+75,dir>0?PI:0); t.fwd(150-39).turn(dir>0?-90:90,39).fwd(H2-40-(yFt-hFt+75)-2*39).turn(x<(bx0+bx1)/2?-90:90,39).fwd(150-39);
          push(t.pts.map(([xx,y])=>[xx,y,kzc+v]),13,'tanggaK',COL.long,iK,'tgK1'); }
        spread(yFt+50,H2-hbb-50,150).forEach(y=>push(lift3D(hk,(u,v,w)=>[x+u,y+w,kzc+v],8.4),8,'tanggaK',COL.mid,iK,'tgK1'));
        // di dalam joint dengan balok bordes, di bawah lengkung kait tulangan kolom
        spread(H2-hbb+50,H2-110,150).forEach(y=>push(lift3D(hk,(u,v,w)=>[x+u,y+w,kzc+v],8.4),8,'tanggaK',COL.webH,iKJ,'tg1')); });
      const iBb={t:'Balok bordes 250 × 450, 2D13 atas dan bawah, sengkang D8-150',b:['Menumpu bordes dan menyalurkan bebannya ke kolom tangga.'],pasal:'praktik'};
      const zbl=bbb/2-30-8-6.5; [H2-30-8-6.5-13,H2-hbb+30+8+6.5+13].forEach(y=>[-zbl,zbl].forEach(dz=>push([[bx0+30,y,kzc+dz],[bx1-30,y,kzc+dz]],13,'tanggaK',COL.top,iBb,'tg1')));
      const hbbH=hoop2D(bbb/2-30-4,hbb/2-30-4,16,hook,hook===135?75:50);
      spread(bx0+kb+50,bx1-kb-50,150).forEach(x=>push(lift3D(hbbH,(u,v,w)=>[x+w,H2-hbb/2+v,kzc+u],8.4),8,'tanggaK',COL.mid,iBb,'tg1'));
      [[m1,f1],[m2,f2]].forEach(([m,f],li)=>m.bars.forEach(bb=>push(bb.pts.map(f),bb.d,bb.layer==='bagi'?'tanggaD':'tangga',bb.color,{...bb.info,t:`Tangga lajur ${li+1}: ${bb.info.t}`},'tg1')));
      // tulangan bordes di bagian antara kedua lajur
      const iBd={t:'Tulangan bordes D10-200',b:['Menyambung bordes kedua lajur, atas dan bawah.'],pasal:'Pasal 24.4.3'};
      spread(W+Lr+50,W+xF-50,200).forEach(z=>[H2-tt+30,H2-30].forEach(y=>push([[X1+60,y,z],[X2+wd-60,y,z]],10,'tanggaD',COL.dist,iBd,'tg1')));
      labels.push({p:[X1+wd/2,H2*0.5,W+Lr*0.5],t:'tangga',stage:'tg2'},{p:[X1+wd,H2+60,W+Lr+600],t:'bordes',stage:'tg2'});
      m1.checks.filter(c=>c.ok!==null).forEach(c=>add(c.ok,`Tangga: ${c.t[0].toLowerCase()+c.t.slice(1)}`,c.d,c.p));
      add(span>=2*800+gap+200,'Ruang tangga di antara kolom',`lebar lajur ${fmt(wd)} mm, dua lajur dan celah ${gap} mm di bentang bersih ${fmt(span)} mm`,'praktik');
      add(true,'Tumpuan bordes',`balok bordes ${bbb} × ${hbb} ditumpu dua kolom tangga ${kb} × ${kb} di atas fondasi setempat; sengkang kolom diteruskan di dalam joint`,'praktik');
      const zs=spread(50,wd-50,base.sm), zm=zs[Math.floor(zs.length/2)];
      tgView={title:'Potongan tangga lajur pertama',sub:`naik ${n} × ${fmt(H2/n,1)} / ${base.T} mm sampai bordes, tulangan disilangkan di sudut dalam`,n:'x',at:X1+zm+base.dbm*0.6,half:base.dbm*1.5,u:'z',v:'y',maxH:440};
    }
    // ---------- pemeriksaan sambungan fondasi ----------
    if(p.kolom&&fk!=='none'){
      const avail=(fk==='telapak'?hfT-75-26:fk==='tiang'?hcap-100-32:hR-cvR-2*dbR)-dbk, lc=ldc(420,30,dbk);
      add(lc<=avail,'Penyaluran tekan tulangan kolom di fondasi',`ℓdc = ${fmt(lc)} mm ≤ tersedia ${fmt(avail)} mm`,'Pasal 25.4.9.2');
      if(K){ const lh=ldhGen(420,30,dbk); add(lh<=avail,'Penyaluran tarik dengan kait di fondasi',`ℓdh = ${fmt(lh)} mm ≤ tersedia ${fmt(avail)} mm`,'Pasal 18.13.2.1, 25.4.3'); add(true,'Arah kait tulangan kolom','ujung bebas kait mengarah ke sumbu kolom','Pasal 18.13.2.2'); }
      if(RK){ add(null,'Tulangan transversal kolom di dalam rakit',ovR<=hR/2?`tepi rakit ${ovR} mm dari muka kolom ≤ h/2, sehingga sengkang kolom harus diteruskan ke dalam rakit`:`tepi rakit ${ovR} mm dari muka kolom > h/2 = ${fmt(hR/2)} mm, sehingga syarat ini tidak berlaku`,'Pasal 18.13.2.3');
        if(K) add(true,'Tulangan atas rakit','anyaman atas menerus di atas kolom untuk menahan gaya angkat akibat gempa','Pasal 18.13.2.4'); }
      else add(Df>=hs+100,'Kedalaman fondasi kolom',`atas fondasi ${fmt(Df)} mm di bawah atas sloof, sloof setinggi ${hs} mm`,'praktik');
    }
    if(p.kolom&&fk==='none') add(false,'Kolom struktur tanpa fondasi kolom',p.batukali?'kolom struktur tidak boleh bertumpu pada fondasi batu kali; pilih fondasi telapak, tiang, atau rakit':'pilih fondasi telapak, tiang, atau rakit','praktik');
    add(null,'Pemeriksaan lengkap','setiap komponen diperiksa lengkap di halamannya masing-masing; di sini yang diperiksa adalah sambungannya','praktik');
    // ---------- gambar ----------
    // tangga berada di luar bidang portal, jadi disembunyikan dari tampak depan dan potongan portal; ia punya potongan sendiri
    const noTg=['tanggaB','tangga','tanggaD','tanggaK','tanggaL'];
    const views=[
      {title:'Tampak depan portal',sub:`bentang ${fmt(Lb)} mm, tinggi ${fmt(Hk)} mm`,n:'z',u:'x',v:'y',skipMat:['spesi'],skipLayer:noTg,layers:['kolom','balok','sloof','fondasi','kp','angkur','hbk','dgV','dgH','ring','ringS','lintel','lintelS'],maxH:520,
        dims:[{a:[0,Hk+150],b:[Lb,Hk+150],off:8,t:`${fmt(Lb)}`}]},
      {title:'Potongan melintang di tengah bentang',n:'x',at:Lb/2+7,half:80,u:'z',v:'y',maxH:520,skipLayer:noTg},
      ...(p.kolom?[{title:'Potongan melintang di as kolom',n:'x',at:0,half:60,u:'z',v:'y',maxH:520,skipLayer:noTg}]:[]),
      ...(bko?[{title:'Denah tulangan pelat di sekitar bukaan',sub:`bukaan ${fmt(bko.ax)} × ${fmt(bko.az)} mm, tulangan pengganti 3D10 per sisi dan diagonal 2D13 di setiap sudut`,n:'y',at:Hk-tp/2,half:tp/2,u:'x',v:'z',layers:['pelat','pelatB'],maxH:440,
        crop:[Math.max(-bc/2-300,bko.ox-1000),Math.min(Lb+bc/2+300,bko.x1o+1000),-1500,p.balok?b/2+300:300],
        dims:[{a:[bko.ox,bko.oz],b:[bko.x1o,bko.oz],off:-12,t:`${fmt(bko.ax)}`,c:COL.conf},{a:[bko.x1o,bko.oz],b:[bko.x1o,bko.z1o],off:14,t:`${fmt(bko.az)}`,c:COL.conf}]}]:[]),
      ...(tgView?[tgView]:[])
    ];
    const comps=[FKN[fk],p.batukali&&'batu kali',hasS&&(SP?'sloof praktis':'sloof struktur'),p.kolom&&'kolom struktur',jOn&&'sengkang joint',p.balok&&'balok',ringOn&&'ring balok',door&&'pintu dan lintel',p.pelat&&'pelat',bko&&'bukaan pelat',tgOn&&'tangga',p.bata&&'dinding bata',kpOn&&'kolom praktis',dgOn&&'dinding geser'].filter(Boolean);
    const derived=`komponen aktif = <b>${comps.length}</b>: ${comps.join(', ')}<br>bentang bersih antar kolom = <b>${fmt(fx1-fx0)}</b> mm<br>tinggi dinding = <b>${fmt(yW1-yW0)}</b> mm<br>jumlah batang dan sengkang = <b>${bars.length}</b>`;
    const layers=[{k:'fondasi',label:RK?'Tulangan fondasi rakit':'Tulangan fondasi kolom',color:COL.matA,ex:[0,-700,0]},{k:'batukali',label:'Fondasi batu kali',color:MAT.batu,block:true,ex:[0,-900,0]},
      {k:'sloof',label:'Tulangan sloof',color:COL.bot,ex:[0,-350,0]},{k:'kolom',label:'Tulangan kolom',color:COL.long,ex:[0,0,0]},{k:'kolomS',label:'Sengkang kolom',color:COL.conf,ex:[0,0,0]},
      {k:'hbk',label:'Sengkang joint (HBK)',color:COL.webH,ex:[0,0,0]},{k:'balok',label:'Tulangan balok',color:COL.top,ex:[0,450,0]},{k:'balokS',label:'Sengkang balok',color:COL.mid,ex:[0,450,0]},
      {k:'pelat',label:'Tulangan pelat',color:COL.matT,ex:[0,900,0]},{k:'pelatB',label:'Tulangan tepi bukaan pelat',color:COL.conf,ex:[0,1100,0]},{k:'bata',label:'Dinding bata',color:bt.ringan?MAT.ringan:MAT.bata,block:true,ex:[0,0,-1200]},
      {k:'kp',label:'Kolom praktis',color:COL.long,ex:[0,0,-1200]},{k:'ring',label:'Tulangan ring balok',color:COL.top,ex:[0,450,0]},{k:'ringS',label:'Begel ring balok',color:COL.mid,ex:[0,450,0]},
      {k:'lintel',label:'Tulangan lintel',color:COL.bot,ex:[0,0,600]},{k:'lintelS',label:'Begel lintel',color:COL.conf,ex:[0,0,600]},{k:'angkur',label:'Angkur',color:COL.dowel,ex:[0,0,600]},
      {k:'dgV',label:'Tulangan vertikal dinding geser',color:COL.matA,ex:[0,0,-1200]},{k:'dgH',label:'Tulangan horizontal dinding geser',color:COL.webH,ex:[0,0,-1200]},
      {k:'tanggaB',label:'Beton tangga',color:'#c9c4b8',block:true,ex:[0,0,1500]},{k:'tangga',label:'Tulangan utama tangga',color:COL.matA,ex:[0,0,1500]},{k:'tanggaD',label:'Tulangan bagi tangga',color:COL.dist,ex:[0,0,1500]},
      {k:'tanggaK',label:'Kolom dan balok bordes',color:COL.long,ex:[0,0,1500]},{k:'tanggaL',label:'Tulangan lantai dasar',color:COL.matA,ex:[0,-400,1500]}];
    // ---------- urutan pelaksanaan ----------
    // Urutan dan teksnya menyesuaikan komponen yang menyala. Tanpa kolom struktur (rumah tembokan), ring balok dicor
    // setelah dinding bata dan kolom praktis, bukan sebelum dinding seperti pada portal beton.
    const BPn=p.balok?`Balok${p.pelat?' dan pelat':''}`:'Pelat', BKt=bko?' Bekisting bukaan pelat dipasang; tulangan pelat yang mengenainya dihentikan di tepi bukaan, lalu tulangan pengganti dan diagonal sudut dipasang.':'';
    const ORDER=[
      RK?['fk1','Fondasi rakit: pembesian',`Tanah digali dan lantai kerja dicor. Anyaman bawah dipasang di atas beton decking dan anyaman atas ditopang kursi tulangan.${p.kolom?' Stek kolom diikat dengan kait di atas anyaman bawah.':''}${dgOn?' Tulangan vertikal dinding geser ikut didirikan dari rakit.':''}${kpOn?' Tulangan kolom praktis juga didirikan sekarang, karena ujung bawahnya terkunci di dalam rakit.':''}`]
        :['fk1','Fondasi kolom: pembesian','Tanah digali dan lantai kerja dicor. Anyaman tulangan fondasi dipasang di atas beton decking; stek kolom diikat di atasnya dengan kait masuk ke fondasi.'],
      RK?['fk2','Fondasi rakit: pengecoran','Rakit dicor dalam satu tahap bila memungkinkan, lalu dirawat. Muka atasnya menjadi peil lantai, tempat kolom dan dinding berdiri.']:['fk2',fk==='tiang'?'Tiang bor dan pile cap: pengecoran':'Fondasi kolom: pengecoran',fk==='tiang'?'Tiang bor dicor lebih dulu. Kepala tiang dibobok sampai tulangannya terlihat, lalu pile cap dicor menyatu dengan tulangan tiang.':'Fondasi telapak dicor sampai elevasi rencana. Bekisting dibongkar setelah beton cukup kuat, lalu galian diurug kembali.'],
      ['bk','Fondasi batu kali',`${fk==='none'?'Tanah digali mengikuti as dinding. Pasir':'Di antara fondasi kolom, pasir'} urug dihampar, aanstamping dipasang berdiri, lalu batu kali disusun dengan spesi.${hasS?' Angkur sloof ditanam di bagian atas pasangan.':''}`],
      ['s1',SP?'Sloof praktis: pembesian':'Sloof: pembesian',SP?`Tulangan sloof praktis 4D10 dengan begel D8-150 dirangkai di atas fondasi${p.batukali?' batu kali dan diikat ke angkur':''}.${kpOn?' Tulangan kolom praktis didirikan sekarang dan diikat ke sloof, karena nantinya terkunci di dalam sloof.':''}`
        :`Tulangan sloof dirangkai di atas fondasi.${p.kolom?' Ujungnya dibengkokkan ke daerah kolom dan diikat ke stek kolom.':''}${kpOn?' Tulangan kolom praktis ikut didirikan dan diikat ke sloof.':''}`],
      ['s2',SP?'Sloof praktis: pengecoran':'Sloof: pengecoran','Bekisting sloof dipasang dan sloof dicor. Permukaan atas sloof menjadi peil lantai.'],
      ['k1',dgOn?'Kolom dan dinding geser: pembesian':'Kolom: pembesian',`Tulangan kolom disambung dari stek. Sengkang dipasang dengan jarak lebih rapat di ujung atas dan bawah kolom.${dgOn?(RK?' Tulangan horizontal dinding geser dirangkai pada tulangan vertikal yang sudah berdiri sejak tahap rakit, dan kedua ujungnya dikaitkan ke dalam inti kolom.':' Tulangan dinding geser dirangkai di antara kolom: tulangan vertikal dikaitkan ke sloof, tulangan horizontal dikaitkan ke dalam inti kolom.'):''}`],
      ['k2',dgOn?'Kolom dan dinding geser: pengecoran':'Kolom: pengecoran',`${dgOn?'Bekisting kolom dan dinding dipasang, lalu keduanya dicor bersamaan sampai di bawah balok. ':'Bekisting kolom dipasang dan kolom dicor bertahap. '}Pengecoran berhenti di bawah balok; joint dicor bersama balok dan pelat.`],
      ['bp1',`${BPn}: pembesian`,p.kolom?`Perancah dan bekisting balok${p.pelat?' serta pelat':''} dipasang. ${jOn?'Sengkang joint dipasang lebih dulu, lalu tulangan balok dimasukkan menembus joint':'Tulangan balok dimasukkan dan dibengkokkan ke dalam kolom'}${p.pelat?', dan terakhir tulangan pelat dirangkai.':'.'}${BKt}`
        :p.balok?`Bekisting balok dipasang di atas dinding bata dan tulangan balok dirangkai.${p.pelat?' Tulangan pelat dirangkai sesudahnya.':''}${BKt}`:`Bekisting pelat dipasang${ringOn?' di atas ring balok':''} dan tulangan pelat dirangkai.${BKt}`],
      ['bp2',`${BPn}: pengecoran`,p.kolom?`${jOn?(p.balok&&p.pelat?'Balok, pelat, dan joint':`${BPn} dan joint`):BPn} dicor bersamaan dalam satu tahap, lalu dirawat beberapa hari sebelum perancah dibongkar.`:`${BPn} dicor, lalu dirawat beberapa hari sebelum perancah dibongkar.`],
      ['tgK1','Kolom tangga: pembesian','Fondasi setempat untuk kolom tangga digali dan dicor. Tulangan kolom tangga didirikan dari fondasi itu dan dipasangi sengkang.'],
      ['tgK2','Kolom tangga: pengecoran','Kolom tangga dicor sampai di bawah balok bordes.'],
      ['tgL','Lantai dasar ruang tangga','Tanah dipadatkan, lalu pelat lantai kerja dengan satu lapis tulangan D8-200 dicor sebagai pijakan kaki tangga.'],
      ['tg1','Tangga: pembesian','Bekisting lajur tangga, bordes, dan balok bordes dipasang. Di sudut dalam, tulangan tidak dibengkokkan mengikuti sudut tetapi disilangkan dan diangkur ke sisi seberang; tulangan atas lajur kedua masuk ke pelat lantai.'],
      ['tg2','Tangga: pengecoran','Tangga, bordes, dan balok bordes dicor dari kaki ke bordes, lalu lajur kedua sampai pelat. Anak tangga dibentuk dengan papan bekisting tegak.'],
      ['bata','Pasangan dinding bata',`Bata dipasang lapis demi lapis di atas ${hasS?'sloof':RK?'fondasi rakit':'fondasi'}. ${kpOn?'Ujung pasangan dibuat bergigi di posisi kolom praktis, dan angkur':'Angkur'} dipasang di siar datar setiap 6 lapis.${door?' Kusen pintu dipasang, dan pasangan di sampingnya berhenti setinggi atas kusen.':''}`],
      ['ln','Balok lintel',`Bekisting lintel dipasang di atas kusen pintu. Tulangan lintel ${door?.toCol?'diteruskan dan dibengkokkan ke dalam daerah kolom di kedua sisi':'diletakkan menumpu di pasangan bata'}, lalu lintel dicor.`],
      ['bata2','Pasangan bata di atas lintel',`Pasangan bata dilanjutkan di atas lintel sampai ${ringOn?'bawah ring balok':p.balok?'bawah balok':'ketinggian rencana'}.`],
      ['kp','Kolom praktis: pengecoran',`${hasS?'Tulangan kolom praktis sudah berdiri sejak tahap sloof. ':RK?'Tulangan kolom praktis sudah berdiri sejak tahap rakit. ':'Tulangan kolom praktis didirikan. '}Setelah bata terpasang, bekisting dipasang dan kolom praktis dicor menempel pada gigi bata.`],
      ['rb1','Ring balok: pembesian','Bekisting ring balok dipasang di atas dinding bata. Tulangan ring 4D10 dengan begel D8-150 dirangkai dan diikat ke ujung tulangan kolom praktis yang dibengkokkan.'],
      ['rb2','Ring balok: pengecoran','Ring balok dicor dan mengikat semua kolom praktis serta puncak dinding menjadi satu kesatuan.']
    ];
    if(!p.kolom){ const mv=ORDER.filter(([k])=>k==='bp1'||k==='bp2'); mv.forEach(e=>ORDER.splice(ORDER.indexOf(e),1)); ORDER.push(...mv);
      const t=ORDER.filter(([k])=>/^tg/.test(k)); t.forEach(e=>ORDER.splice(ORDER.indexOf(e),1)); ORDER.push(...t); }
    const present=new Set([...concrete,...bars,...labels].map(o=>o.stage).filter(Boolean));
    const stages=ORDER.filter(([k])=>present.has(k)), sIdx=Object.fromEntries(stages.map(([k],i)=>[k,i]));
    [...concrete,...bars,...labels].forEach(o=>{ if(o.stage) o.stage=sIdx[o.stage]; });
    return {layers,betonEx:[0,0,1800],stages:stages.map(([,t,d])=>({t,d})),concrete,zones:[],bars,labels,views,checks:C,derived,camDir:[0.55,0.35,0.95],camK:1.08,cutAxis:'x',
      colorNote:`Sengkang: <b style="color:${COL.conf}">hijau</b> daerah kekang, <b style="color:${COL.mid}">biru</b> daerah biasa, <b style="color:${COL.webH}">biru terang</b> di dalam joint.`};
  }
};
