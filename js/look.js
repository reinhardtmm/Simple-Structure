import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* Pencahayaan dan permukaan yang dipakai bersama oleh scene utama (app.js) dan halaman utama (home.js).
   Lingkungan studio (RoomEnvironment) dipantulkan oleh semua material standar, sehingga baja terlihat seperti logam
   dan beton tidak datar. Lampu langsung tinggal sedikit untuk arah bayangan. Tone mapping sengaja tidak dipakai supaya
   warna tulangan tetap sama dengan warna di legenda dan gambar 2D. */

// Satu lingkungan per renderer, karena teksturnya milik konteks WebGL renderer itu.
export function applyLook(renderer, scene){
  const pm=new THREE.PMREMGenerator(renderer);
  const env=pm.fromScene(new RoomEnvironment(renderer),0.04).texture; pm.dispose();
  scene.environment=env;
  scene.add(new THREE.HemisphereLight(0xffffff,0xb4b7bf,0.8));
  const a=new THREE.DirectionalLight(0xffffff,1.9); a.position.set(4,7,5); scene.add(a);
  const b=new THREE.DirectionalLight(0xffffff,0.5); b.position.set(-5,3,-4); scene.add(b);
  return env;
}

/* Sirip tulangan ulir sebagai bump map. u mengelilingi batang (0 sampai 1), v sepanjang batang dalam satuan jarak sirip
   (tubeGeo di app.js menulis v = panjang / (0,7 db)). Dua sirip memanjang di u = 0,25 dan 0,75, dan sirip melintang
   miring berlawanan arah di kedua sisinya, seperti pola sirip pada baja tulangan sirip. Mipmap meratakan sirip saat
   batang jauh, jadi tidak berkedip. */
let ribTex=null;
export function ribMap(){
  if(ribTex) return ribTex;
  const N=128, cv=document.createElement('canvas'); cv.width=cv.height=N;
  const ctx=cv.getContext('2d'), img=ctx.createImageData(N,N), d=img.data;
  const bump=(t,w)=>{ const x=Math.min(t,1-t)/w; return x>=1?0:0.5+0.5*Math.cos(Math.PI*x); };  // puncak halus selebar 2w
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    const u=x/N, v=y/N, side=u<0.5?1:-1, uu=(u%0.5)/0.5;  // posisi di antara dua sirip memanjang
    const tr=bump(((v+side*0.18*uu)%1+1)%1,0.13)*Math.sin(Math.PI*uu)**0.35;  // sirip melintang, menipis ke sirip memanjang
    const lo=Math.max(bump(((u-0.25)%1+1)%1,0.035),bump(((u-0.75)%1+1)%1,0.035));
    const h=Math.round(255*Math.max(tr,lo)), k=(y*N+x)*4;
    d[k]=d[k+1]=d[k+2]=h; d[k+3]=255;
  }
  ctx.putImageData(img,0,0);
  ribTex=new THREE.CanvasTexture(cv);
  ribTex.wrapS=ribTex.wrapT=THREE.RepeatWrapping; ribTex.anisotropy=4; ribTex.colorSpace=THREE.NoColorSpace;
  return ribTex;
}
export const RIB_PITCH=0.7;  // jarak sirip dalam kelipatan db

/* Penampang tulangan yang terpotong bidang potong. Tabung tulangan hanya berupa kulit, jadi di bidang potong bagian
   dalamnya terlihat kosong. Material dibuat dua sisi, dan sisi dalam (gl_FrontFacing salah) digambar dengan warna rata
   yang lebih gelap, sehingga potongan terlihat seperti penampang baja pejal. */
const solidCut=sh=>{ sh.fragmentShader=sh.fragmentShader.replace('#include <tonemapping_fragment>',
  'if(!gl_FrontFacing) gl_FragColor.rgb=diffuseColor.rgb*0.55;\n#include <tonemapping_fragment>'); };

// Material tulangan: logam semi kasar dengan sirip
export function steelMat(color,extra={}){
  const m=new THREE.MeshStandardMaterial({color,roughness:.45,metalness:.45,bumpMap:ribMap(),bumpScale:0.6,envMapIntensity:.45,side:THREE.DoubleSide,...extra});
  m.onBeforeCompile=solidCut; m.customProgramCacheKey=()=>'tulangan-pejal';
  return m;
}
