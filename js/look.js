import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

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

/* Bayangan halus (ambient occlusion) dengan GTAOPass bawaan three.js, tanpa EffectComposer: scene tetap digambar
   langsung ke kanvas seperti biasa (warna, transparansi, dan antialias tidak berubah), lalu faktor AO dikalikan di atasnya.
   Hanya mesh tidak transparan (tulangan) yang masuk ke buffer kedalaman AO. Beton, pasangan, dan zona transparan
   dikeluarkan, karena kalau ikut, permukaan kotak beton akan menutupi tulangan di dalamnya. Material normal AO memakai
   bidang potong yang sama, sehingga bagian yang dipotong slider Potong tidak ikut membayangi. */
class AOPass extends GTAOPass {
  overrideVisibility(){
    const cache=this._visibilityCache;
    this.scene.traverse(o=>{ cache.set(o,o.visible);
      if(o.isPoints||o.isLine||(o.isMesh&&o.material?.transparent)) o.visible=false; });
  }
  // Dipanggil setelah renderer.render(scene, camera) ke kanvas
  renderOnCanvas(renderer){
    const c=this.camera, g=this.gtaoMaterial.uniforms, pd=this.pdMaterial.uniforms;
    this.overrideVisibility();
    this.renderOverride(renderer,this.normalMaterial,this.normalRenderTarget,0x7777ff,1.0);
    this.restoreVisibility();
    g.cameraNear.value=c.near; g.cameraFar.value=c.far;
    g.cameraProjectionMatrix.value.copy(c.projectionMatrix); g.cameraProjectionMatrixInverse.value.copy(c.projectionMatrixInverse);
    g.cameraWorldMatrix.value.copy(c.matrixWorld);
    this.renderPass(renderer,this.gtaoMaterial,this.gtaoRenderTarget,0xffffff,1.0);
    pd.cameraProjectionMatrixInverse.value.copy(c.projectionMatrixInverse);
    this.renderPass(renderer,this.pdMaterial,this.pdRenderTarget,0xffffff,1.0);
    this.blendMaterial.uniforms.intensity.value=this.blendIntensity;
    this.blendMaterial.uniforms.tDiffuse.value=this.pdRenderTarget.texture;
    this.renderPass(renderer,this.blendMaterial,null);  // kali warna kanvas dengan faktor AO
  }
}
// Satuan scene meter (tulangan D10 sampai D25 = 0,01 sampai 0,025), jadi radius 5 cm mencakup sela sengkang dan
// tulangan memanjang yang bersentuhan tanpa membuat bayangan lebar. Ketebalan 3 cm: hanya benda yang hampir bersentuhan
// yang membayangi, sehingga batang di depan tidak menggelapkan batang jauh di belakangnya.
export function createAO(renderer,scene,camera,clips){
  const ao=new AOPass(scene,camera,1,1);
  // Hanya sisi luar: sisi dalam tulangan yang terpotong (penampang pejal, lihat steelMat) akan terbaca sebagai rongga
  // dan menjadi gelap di tengah, sehingga batang kembali terlihat seperti pipa.
  ao.normalMaterial.clippingPlanes=clips; ao.normalMaterial.side=THREE.FrontSide;
  ao.updateGtaoMaterial({radius:0.05,distanceExponent:1,thickness:0.03,distanceFallOff:1,scale:1.3,samples:16});
  ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:6,rings:2,samples:16});
  ao.blendIntensity=1;
  // Di tepi siluet batang yang tipis, permukaan hampir sejajar arah pandang dan GTAO menghasilkan garis gelap.
  // AO dipudarkan di sana, sehingga bayangan hanya jatuh di permukaan yang menghadap kamera.
  const m=ao.gtaoMaterial, fs=m.fragmentShader.replace('ao = pow(ao, scale);',
    'ao = mix(1., ao, smoothstep(0.15, 0.45, dot(viewNormal, normalize(-viewPos))));\n\t\t\tao = pow(ao, scale);');
  if(fs!==m.fragmentShader){ m.fragmentShader=fs; m.needsUpdate=true; } else console.warn('AO: pemudaran tepi tidak terpasang');
  return ao;
}
