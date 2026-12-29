import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView, velocity, packNormalToRGB, unpackRGBToNormal, sample, vec4, float, screenUV, length, smoothstep, saturation } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { $, $$, h, sleep, type, toast, ICON } from '/assets/lab.js';

const Q = new URLSearchParams(location.search);
const LITE = Q.has('lite');
const FOTO = +(Q.get('foto') || 0);
if (FOTO) document.body.classList.add('foto');

// ---------- renderizador ----------
const cvs = $('#c');
const r = new THREE.WebGPURenderer({ canvas: cvs, antialias: LITE });
r.setPixelRatio(Math.min(devicePixelRatio, LITE ? 1 : 1.5));
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
await r.init();
document.body.dataset.motor = r.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';

const cena = new THREE.Scene();
cena.background = new THREE.Color(0x17110d);
cena.fog = new THREE.Fog(0x17110d, 7, 16);
const pm = new THREE.PMREMGenerator(r);
cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
cena.environmentIntensity = 0.55;
const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
const ctl = new OrbitControls(cam, cvs);
ctl.enableDamping = true; ctl.minDistance = 2.2; ctl.maxDistance = 14; ctl.maxPolarAngle = Math.PI * 0.49;

let rng = 11;
const rnd = () => { rng = (rng * 16807) % 2147483647; return (rng - 1) / 2147483646; };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- luz de estúdio ----------
const chave = new THREE.SpotLight(0xffe2c4, 70, 30, 0.42, 0.55, 1.6);
chave.position.set(-3.2, 6.5, 3.4); chave.castShadow = true; chave.shadow.mapSize.set(2048, 2048);
chave.shadow.bias = -0.0002; chave.shadow.normalBias = 0.02; chave.shadow.radius = 3;
chave.target.position.set(0, 0.4, 0); cena.add(chave, chave.target);
const recorte = new THREE.SpotLight(0x9cc4ff, 38, 30, 0.5, 0.6, 1.6);
recorte.position.set(3.5, 3.6, -4.2); recorte.target.position.set(0, 0.5, 0); cena.add(recorte, recorte.target);
const preench = new THREE.HemisphereLight(0xfff1e0, 0x2a1a10, 0.35); cena.add(preench);

// ---------- texturas desenhadas ----------
function tela(S, f, srgb = true) { const c = document.createElement('canvas'); c.width = c.height = S; f(c.getContext('2d'), S); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const TX = {
  tabua: tela(1024, (g, S) => {
    g.fillStyle = '#8a5a34'; g.fillRect(0, 0, S, S);
    for (let k = 0; k < 220; k++) { const y = rnd() * S, l = 30 + rnd() * 22; g.strokeStyle = `hsla(26,45%,${l}%,${0.15 + rnd() * 0.3})`; g.lineWidth = 0.8 + rnd() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= S; x += 64) g.lineTo(x, y + Math.sin(x / 140 + k) * 6 + (rnd() - 0.5) * 3); g.stroke(); }
    for (let i = 0; i < 6; i++) { const x = rnd() * S, y = rnd() * S; const gr = g.createRadialGradient(x, y, 2, x, y, 26); gr.addColorStop(0, 'rgba(50,25,10,.55)'); gr.addColorStop(1, 'rgba(50,25,10,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 40, 14, 0, 0, 7); g.fill(); }
  }),
  mesa: tela(1024, (g, S) => {
    const n = 6, hh = S / n;
    for (let i = 0; i < n; i++) {
      const l = 18 + rnd() * 6; g.fillStyle = `hsl(24,35%,${l}%)`; g.fillRect(0, i * hh, S, hh);
      for (let k = 0; k < 60; k++) { const y = i * hh + rnd() * hh; g.strokeStyle = `hsla(24,40%,${l - 6 - rnd() * 6}%,.35)`; g.lineWidth = 0.6 + rnd() * 1.6; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= S; x += 80) g.lineTo(x, y + (rnd() - 0.5) * 5); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, i * hh, S, 3);
    }
  }),
  pao: tela(512, (g, S) => {
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, '#a4521c'); gr.addColorStop(0.35, '#bb6a2c'); gr.addColorStop(0.7, '#d48d43'); gr.addColorStop(0.86, '#e8b673'); gr.addColorStop(0.94, '#f2d49e'); gr.addColorStop(1, '#f3dcae');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,230,190' : '90,40,10'},${rnd() * 0.12})`; g.fillRect(rnd() * S, rnd() * S, 2, 2); }
  }),
  paoBase: tela(512, (g, S) => {
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, '#8f4a1a'); gr.addColorStop(0.5, '#c27c3a'); gr.addColorStop(0.82, '#e7c48c'); gr.addColorStop(1, '#f3e2bd');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,235,200' : '110,60,20'},${rnd() * 0.14})`; g.fillRect(rnd() * S, rnd() * S, 2, 2); }
  }),
  carne: tela(512, (g, S) => {
    g.fillStyle = '#4a2716'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 26000; i++) { const l = 8 + rnd() * 30; g.fillStyle = `hsla(${18 + rnd() * 10},${40 + rnd() * 25}%,${l}%,.55)`; const s = 1 + rnd() * 4; g.fillRect(rnd() * S, rnd() * S, s, s); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(20,8,3,${0.2 + rnd() * 0.4})`; g.beginPath(); g.ellipse(rnd() * S, rnd() * S, 2 + rnd() * 9, 2 + rnd() * 6, rnd() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(200,120,70,${rnd() * 0.25})`; g.fillRect(rnd() * S, rnd() * S, 2, 1); }
  }),
  carneN: tela(256, (g, S) => { g.fillStyle = '#8080ff'; g.fillRect(0, 0, S, S); for (let i = 0; i < 5000; i++) { const v = 100 + rnd() * 110 | 0; g.fillStyle = `rgba(${v},${255 - v},255,.6)`; const s = 1 + rnd() * 3; g.fillRect(rnd() * S, rnd() * S, s, s); } }, false),
  alface: tela(512, (g, S) => {
    g.fillStyle = '#6aa832'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `hsla(${85 + rnd() * 20},${50 + rnd() * 20}%,${38 + rnd() * 28}%,.35)`; g.fillRect(rnd() * S, rnd() * S, 3, 3); }
    g.strokeStyle = 'rgba(230,250,200,.55)'; for (let k = 0; k < 24; k++) { g.lineWidth = 1 + rnd() * 3; g.beginPath(); const a = (k / 24) * Math.PI * 2; g.moveTo(S / 2, S / 2); g.quadraticCurveTo(S / 2 + Math.cos(a + 0.3) * S * 0.3, S / 2 + Math.sin(a + 0.3) * S * 0.3, S / 2 + Math.cos(a) * S * 0.7, S / 2 + Math.sin(a) * S * 0.7); g.stroke(); }
  }),
  tomate: tela(256, (g, S) => {
    g.fillStyle = '#c81e1e'; g.fillRect(0, 0, S, S);
    const c = S / 2; g.fillStyle = '#e8483b'; g.beginPath(); g.arc(c, c, S * 0.44, 0, 7); g.fill();
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; g.fillStyle = '#f26b4f'; g.beginPath(); g.ellipse(c + Math.cos(a) * S * 0.22, c + Math.sin(a) * S * 0.22, S * 0.13, S * 0.09, a, 0, 7); g.fill(); for (let s = 0; s < 6; s++) { g.fillStyle = '#f7d36b'; g.beginPath(); g.ellipse(c + Math.cos(a) * S * (0.16 + s * 0.02), c + Math.sin(a) * S * (0.16 + s * 0.02) + (s % 2 ? 4 : -4), 3, 2, a, 0, 7); g.fill(); } }
    g.fillStyle = '#b8160f'; g.beginPath(); g.arc(c, c, S * 0.07, 0, 7); g.fill();
  }),
  papel: tela(512, (g, S) => { const n = 8, q = S / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? '#f5efe6' : '#c4321f'; g.fillRect(i * q, j * q, q, q); } for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.05})`; g.fillRect(rnd() * S, rnd() * S, 2, 2); } }),
  frita: tela(128, (g, S) => { const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#c9822d'); gr.addColorStop(0.3, '#f1c35a'); gr.addColorStop(0.7, '#f6d77a'); gr.addColorStop(1, '#d99a3a'); g.fillStyle = gr; g.fillRect(0, 0, S, S); for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(140,70,10,${rnd() * 0.3})`; g.fillRect(rnd() * S, rnd() * S, 2, 2); } }),
};
TX.tabua.repeat.set(1, 1); TX.mesa.repeat.set(5, 3);

const M = {
  tabua: new THREE.MeshStandardMaterial({ map: TX.tabua, roughness: 0.62 }),
  mesa: new THREE.MeshStandardMaterial({ map: TX.mesa, roughness: 0.45, metalness: 0 }),
  pao: new THREE.MeshPhysicalMaterial({ map: TX.pao, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35 }),
  paoBase: new THREE.MeshStandardMaterial({ map: TX.paoBase, roughness: 0.75 }),
  miolo: new THREE.MeshStandardMaterial({ color: 0xf1dcae, roughness: 0.95 }),
  carne: new THREE.MeshStandardMaterial({ map: TX.carne, normalMap: TX.carneN, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.7 }),
  queijo: new THREE.MeshPhysicalMaterial({ color: 0xf7a21b, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.25, side: THREE.DoubleSide, sheen: 0.3, sheenColor: new THREE.Color(0xffd27a) }),
  alface: new THREE.MeshPhysicalMaterial({ map: TX.alface, roughness: 0.42, side: THREE.DoubleSide, color: 0xd8e8c8, sheen: 0.4, sheenColor: new THREE.Color(0xc8f08a) }),
  tomate: new THREE.MeshPhysicalMaterial({ map: TX.tomate, roughness: 0.25, clearcoat: 0.7 }),
  tomateLado: new THREE.MeshPhysicalMaterial({ color: 0xb3150f, roughness: 0.3, clearcoat: 0.6 }),
  gergelim: new THREE.MeshStandardMaterial({ color: 0xf6ebcf, roughness: 0.55 }),
  papel: new THREE.MeshStandardMaterial({ map: TX.papel, roughness: 0.85, side: THREE.DoubleSide }),
  frita: new THREE.MeshStandardMaterial({ map: TX.frita, roughness: 0.6 }),
  molho: new THREE.MeshPhysicalMaterial({ color: 0xf3e6c4, roughness: 0.18, clearcoat: 1 }),
  potinho: new THREE.MeshStandardMaterial({ color: 0x1f1f22, roughness: 0.35, metalness: 0.2 }),
  vidro: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transmission: 0.92, thickness: 0.2, ior: 1.45, transparent: true }),
  refri: new THREE.MeshPhysicalMaterial({ color: 0x3a1206, roughness: 0.1, transmission: 0.35, thickness: 1, transparent: true, opacity: 0.92 }),
  guardanapo: new THREE.MeshStandardMaterial({ color: 0xece6dc, roughness: 0.95 }),
  metal: new THREE.MeshStandardMaterial({ color: 0xd8d8dc, roughness: 0.22, metalness: 1 }),
  chao: new THREE.MeshStandardMaterial({ color: 0x1a120d, roughness: 0.95 }),
};

function sombra(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }
const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

// ---------- o prato (1 unidade = 10 cm) ----------
const PRATO = new THREE.Group(); cena.add(PRATO);
const HB = new THREE.Group(); HB.position.set(-0.35, 0.12, 0.05); PRATO.add(HB);

// tábua
const tabua = new THREE.Mesh(new RoundedBoxGeometry(3.4, 0.12, 2.1, 5, 0.05), M.tabua); tabua.position.y = 0.06; PRATO.add(tabua);

// pão de baixo
function paoBaixo() {
  const pts = [[0, 0], [0.5, 0], [0.58, 0.02], [0.62, 0.07], [0.63, 0.13], [0.61, 0.19], [0.56, 0.215], [0, 0.215]];
  const m = new THREE.Mesh(lathe(pts), M.paoBase);
  return m;
}
HB.add(paoBaixo());

// carne irregular
function carne(y, rr = 0.68) {
  const g = new THREE.CylinderGeometry(rr, rr * 0.98, 0.16, 96, 6, false);
  const p = g.attributes.position, v = new THREE.Vector3();
  const fase = rnd() * 10;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x), d = Math.hypot(v.x, v.z);
    const n = Math.sin(a * 5 + fase) * 0.012 + Math.sin(a * 11 + fase * 2) * 0.008 + Math.sin(a * 31 + fase) * 0.005 + Math.sin(a * 53) * 0.003;
    if (d > 0.01) { const k = (d + n * (d / rr)) / d; v.x *= k; v.z *= k; }
    if (Math.abs(v.y) > 0.07) v.y += Math.sin(v.x * 23 + fase) * Math.cos(v.z * 19) * 0.01;
    if (d > rr * 0.9) v.y *= 0.82 + 0.1 * Math.sin(a * 5 + fase);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M.carne); m.position.y = y + 0.08; m.rotation.y = rnd() * 6;
  return m;
}
// queijo derretendo
function queijo(y, lado = 1.2) {
  const g = new THREE.PlaneGeometry(lado, lado, 48, 48); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = Math.hypot(v.x, v.z);
    if (d > 0.6) { const e = d - 0.6; v.y -= e * 1.25 + e * e * 2.5; const k = (0.6 + e * 0.35) / d; v.x *= k; v.z *= k; }
    v.y += Math.sin(v.x * 9) * Math.sin(v.z * 7) * 0.006;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M.queijo); m.position.y = y + 0.012; m.rotation.y = 0.35 + rnd();
  return m;
}
function tomate(x, z, y) {
  const grp = new THREE.Group();
  const lado = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.05, 64, 1, true), M.tomateLado);
  const topo = new THREE.Mesh(new THREE.CircleGeometry(0.29, 64), M.tomate); topo.rotation.x = -Math.PI / 2; topo.position.y = 0.025;
  grp.add(lado, topo); grp.position.set(x, y + 0.025, z); grp.rotation.set((rnd() - 0.5) * 0.12, rnd() * 6, (rnd() - 0.5) * 0.12);
  return grp;
}
function alface(y) {
  const g = new THREE.RingGeometry(0.02, 0.8, 160, 10); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x), d = Math.hypot(v.x, v.z);
    const borda = Math.max(0, (d - 0.5) / 0.3);
    const rr = d * (1 + 0.06 * Math.sin(a * 11) + 0.04 * Math.sin(a * 23 + 1));
    v.x = Math.cos(a) * rr; v.z = Math.sin(a) * rr;
    v.y = borda * borda * (0.04 * Math.sin(a * 9) + 0.03 * Math.sin(a * 17 + 2) - 0.08) + Math.sin(d * 30) * 0.004;
    p.setXYZ(i, v.x, v.y, v.z); uv.setXY(i, 0.5 + v.x / 1.7, 0.5 + v.z / 1.7);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M.alface); m.position.y = y + 0.02;
  return m;
}
function paoCima(y) {
  const grp = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 28; i++) { const t = i / 28, a = t * Math.PI / 2; pts.push([0.66 * Math.cos(a) * (1 - 0.04 * Math.sin(t * Math.PI)), 0.05 + 0.33 * Math.sin(a) ** 0.8]); }
  pts.unshift([0.6, 0]); pts.unshift([0, 0]);
  pts.reverse();
  const dom = new THREE.Mesh(lathe(pts.map(([x, yy]) => [x, yy])), M.pao);
  grp.add(dom);
  const base = new THREE.Mesh(new THREE.CircleGeometry(0.6, 64), M.miolo); base.rotation.x = Math.PI / 2; base.position.y = 0.001; grp.add(base);
  // gergelim
  const sg = new THREE.SphereGeometry(1, 10, 6); sg.scale(0.024, 0.009, 0.013);
  const N = 120, inst = new THREE.InstancedMesh(sg, M.gergelim, N);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), up = new THREE.Vector3(0, 1, 0), nn = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const t = 0.25 + rnd() * 0.72, a = rnd() * Math.PI * 2;
    const ang = t * Math.PI / 2;
    const rr = 0.66 * Math.cos(ang) * (1 - 0.04 * Math.sin(t * Math.PI)), yy = 0.05 + 0.33 * Math.sin(ang) ** 0.8;
    const pos = new THREE.Vector3(Math.cos(a) * rr, yy + 0.004, Math.sin(a) * rr);
    nn.set(Math.cos(a) * Math.sin(ang) * 0.8, Math.cos(ang) + 0.2, Math.sin(a) * Math.sin(ang) * 0.8).normalize();
    q.setFromUnitVectors(up, nn); e.set(0, rnd() * 6, 0); q.multiply(new THREE.Quaternion().setFromEuler(e));
    mtx.compose(pos, q, new THREE.Vector3(1, 1, 1)); inst.setMatrixAt(i, mtx);
  }
  grp.add(inst);
  grp.position.y = y; grp.rotation.set(0.04, 0, -0.03);
  return grp;
}
let yy = 0.215;
HB.add(carne(yy)); yy += 0.16;
HB.add(queijo(yy)); yy += 0.02;
HB.add(carne(yy, 0.66)); yy += 0.16;
HB.add(queijo(yy, 1.15)); yy += 0.02;
HB.add(tomate(-0.22, 0.12, yy), tomate(0.24, -0.08, yy)); yy += 0.05;
HB.add(alface(yy)); yy += 0.04;
const tampa = paoCima(yy); HB.add(tampa);
sombra(HB);

// fritas no cone de papel
const FR = new THREE.Group(); FR.position.set(1.08, 0.12, -0.25); PRATO.add(FR);
const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.62, 64, 1, true), M.papel); cone.position.y = 0.31; FR.add(cone);
const fundo = new THREE.Mesh(new THREE.CircleGeometry(0.3, 48), M.papel); fundo.rotation.x = -Math.PI / 2; fundo.position.y = 0.005; FR.add(fundo);
{
  const N = 110, g = new THREE.BoxGeometry(0.036, 1, 0.036), inst = new THREE.InstancedMesh(g, M.frita, N);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.3, L = 0.5 + rnd() * 0.28;
    e.set((rnd() - 0.5) * 0.5 + Math.sin(a) * d * 0.8, rnd() * 3, (rnd() - 0.5) * 0.5 - Math.cos(a) * d * 0.8);
    q.setFromEuler(e);
    mtx.compose(new THREE.Vector3(Math.cos(a) * d, 0.3 + L / 2 - 0.05 + rnd() * 0.12, Math.sin(a) * d), q, new THREE.Vector3(1, L, 1));
    inst.setMatrixAt(i, mtx);
  }
  FR.add(inst);
}
sombra(FR);
// potinho de maionese
const POT = new THREE.Group(); POT.position.set(0.95, 0.12, 0.6); PRATO.add(POT);
POT.add(new THREE.Mesh(lathe([[0, 0], [0.2, 0], [0.24, 0.03], [0.26, 0.16], [0.24, 0.16], [0.22, 0.04], [0, 0.04]], 64), M.potinho));
const maio = new THREE.Mesh(new THREE.SphereGeometry(0.22, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.molho); maio.scale.y = 0.35; maio.position.y = 0.11; POT.add(maio);
sombra(POT);
// palito com bandeirinha
{
  const pal = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.25, 8), new THREE.MeshStandardMaterial({ color: 0xd9b98a, roughness: 0.8 }));
  pal.position.set(-0.35, 0.12 + 0.55, 0.05); PRATO.add(pal);
  const bc = document.createElement('canvas'); bc.width = 256; bc.height = 128; const g = bc.getContext('2d');
  g.fillStyle = '#9a3412'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; g.font = '700 38px Geist, sans-serif'; g.textAlign = 'center'; g.fillText('Brasa & Pão', 128, 78);
  const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace;
  const band = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshStandardMaterial({ map: bt, side: THREE.DoubleSide, roughness: 0.7 }));
  band.position.set(-0.35 + 0.17, 0.12 + 1.08, 0.05); band.rotation.y = -0.5; PRATO.add(band);
  sombra(pal); sombra(band);
}
sombra(tabua);

// chão de estúdio
const chao = new THREE.Mesh(new THREE.CircleGeometry(30, 64), M.chao); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; cena.add(chao);

// ---------- mesa do cliente (modo realidade aumentada) ----------
const MESA = new THREE.Group(); MESA.visible = false; cena.add(MESA);
{
  const tampo = new THREE.Mesh(new THREE.BoxGeometry(40, 0.3, 26), M.mesa); tampo.position.y = -0.15; tampo.receiveShadow = true; MESA.add(tampo);
  const copo = new THREE.Group(); copo.position.set(-2.4, 0, -1.6);
  copo.add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 1.35, 64, 1, true), M.vidro));
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 1.05, 48), M.refri); liq.position.y = -0.12; copo.add(liq);
  copo.position.y = 0.68; sombra(copo); MESA.add(copo);
  const guard = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.03, 1.6, 2, 0.01), M.guardanapo); guard.position.set(2.5, 0.015, 0.6); guard.rotation.y = 0.15; guard.receiveShadow = true; MESA.add(guard);
  const garfo = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.03, 1.5, 2, 0.01), M.metal); garfo.position.set(2.35, 0.05, 0.6); garfo.rotation.y = 0.15; sombra(garfo); MESA.add(garfo);
  const faca = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.03, 1.6, 2, 0.01), M.metal); faca.position.set(2.7, 0.05, 0.62); faca.rotation.y = 0.15; sombra(faca); MESA.add(faca);
}
const quente = new THREE.PointLight(0xffb070, 0, 12, 1.6); quente.position.set(1.5, 3.5, 2.5); cena.add(quente);

// ---------- nuvem de pontos (reconstrução) ----------
const ALVO = [], CORES = [];
function amostra(obj, n) {
  obj.updateWorldMatrix(true, true);
  const lista = []; obj.traverse((m) => { if (m.isMesh) lista.push(m); });
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), mi = new THREE.Matrix4(), cor = new THREE.Color();
  const corDe = (mat) => { const k = mat.map ? { [TX.pao.uuid]: 0xc27a35, [TX.paoBase.uuid]: 0xd8a868, [TX.carne.uuid]: 0x4a2716, [TX.alface.uuid]: 0x8cc63f, [TX.tomate.uuid]: 0xe0402f, [TX.tabua.uuid]: 0x9a6a40, [TX.papel.uuid]: 0xd86a55, [TX.frita.uuid]: 0xf0c45a }[mat.map.uuid] : null; return cor.set(k ?? mat.color.getHex()); };
  const peso = (m) => (m.isInstancedMesh ? m.count * 0.035 : 1);
  const tot = lista.reduce((s, m) => s + peso(m), 0);
  for (const m of lista) {
    const g = m.geometry, pos = g.attributes.position, idx = g.index;
    const tri = idx ? idx.count / 3 : pos.count / 3;
    const k = Math.max(20, Math.round((n * peso(m)) / tot));
    corDe(m.material);
    for (let i = 0; i < k; i++) {
      const t = (rnd() * tri) | 0;
      const ia = idx ? idx.getX(t * 3) : t * 3, ib = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, ic = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      a.fromBufferAttribute(pos, ia); b.fromBufferAttribute(pos, ib); c.fromBufferAttribute(pos, ic);
      let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
      v.copy(a).addScaledVector(b.sub(a), u).addScaledVector(c.sub(a), w);
      if (m.isInstancedMesh) { m.getMatrixAt((rnd() * m.count) | 0, mi); v.applyMatrix4(mi); }
      v.applyMatrix4(m.matrixWorld);
      ALVO.push(v.x, v.y, v.z);
      const j = 0.85 + rnd() * 0.3; CORES.push(cor.r * j, cor.g * j, cor.b * j);
    }
  }
}
amostra(PRATO, 9000);
const NP = ALVO.length / 3;
const ptGeo = new THREE.IcosahedronGeometry(1, 0);
const PONTOS = new THREE.InstancedMesh(ptGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), NP);
const INI = new Float32Array(NP * 3), ATR = new Float32Array(NP);
{
  const col = new THREE.Color();
  for (let i = 0; i < NP; i++) {
    const a = rnd() * Math.PI * 2, el = Math.acos(2 * rnd() - 1), d = 2.5 + rnd() * 2.5;
    INI[i * 3] = Math.cos(a) * Math.sin(el) * d; INI[i * 3 + 1] = 0.8 + Math.cos(el) * d * 0.6; INI[i * 3 + 2] = Math.sin(a) * Math.sin(el) * d;
    ATR[i] = rnd() * 0.45;
    col.setRGB(CORES[i * 3], CORES[i * 3 + 1], CORES[i * 3 + 2]); PONTOS.setColorAt(i, col);
  }
}
PONTOS.visible = false; PONTOS.frustumCulled = false; cena.add(PONTOS);
const mt = new THREE.Matrix4(), pv = new THREE.Vector3(), qi = new THREE.Quaternion(), sv = new THREE.Vector3();
function nuvem(k, tam = 0.011) {
  for (let i = 0; i < NP; i++) {
    const kk = THREE.MathUtils.clamp((k - ATR[i]) / 0.55, 0, 1), e = ease(kk);
    pv.set(INI[i * 3] + (ALVO[i * 3] - INI[i * 3]) * e, INI[i * 3 + 1] + (ALVO[i * 3 + 1] - INI[i * 3 + 1]) * e, INI[i * 3 + 2] + (ALVO[i * 3 + 2] - INI[i * 3 + 2]) * e);
    const s = tam * (0.6 + 0.4 * e); sv.set(s, s, s);
    mt.compose(pv, qi, sv); PONTOS.setMatrixAt(i, mt);
  }
  PONTOS.instanceMatrix.needsUpdate = true;
}

// opacidade do prato (aparece depois da nuvem)
const MATS = []; PRATO.traverse((m) => { if (m.isMesh && m !== tabua && !MATS.includes(m.material)) MATS.push(m.material); });
const CONTEUDO = PRATO.children.filter((o) => o !== tabua);
function mostra(v) { CONTEUDO.forEach((o) => (o.visible = v)); }
function opacidade(o) {
  MATS.forEach((m) => { const t = o < 1; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = o; m.depthWrite = o > 0.5; });
}

// ---------- pós-processamento ----------
let pipe = null;
if (!LITE) {
  pipe = new THREE.RenderPipeline(r);
  const sp = pass(cena, cam);
  sp.setMRT(mrt({ output, normal: packNormalToRGB(normalView), velocity }));
  const cor = sp.getTextureNode('output'), nrm = sp.getTextureNode('normal'), dep = sp.getTextureNode('depth'), vel = sp.getTextureNode('velocity');
  const aoP = ao(dep, sample((uv) => unpackRGBToNormal(nrm.sample(uv))), cam);
  aoP.resolutionScale = 0.5; aoP.radius.value = 0.25; aoP.thickness.value = 0.6; aoP.distanceExponent.value = 1.3; aoP.scale.value = 1.4;
  const aa = traa(vec4(cor.rgb.mul(aoP.getTextureNode().r), cor.a), dep, vel, cam);
  window.__bloom = bloom(aa, 0.18, 0.35, 0.85);
  const vin = smoothstep(float(0.95), float(0.25), length(screenUV.sub(0.5))).mul(0.4).add(0.6);
  pipe.outputNode = vec4(saturation(aa.add(window.__bloom).rgb, 1.1).mul(vin), 1);
}

// ---------- câmera ----------
let voo = null, girando = true;
function voar(pos, alvo, ms = 1600) { return new Promise((res) => { voo = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...alvo), ini: performance.now(), ms, res }; }); }
function tam() { const w = innerWidth, hh = innerHeight; r.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); }
addEventListener('resize', tam); tam();
// o palco fica entre o painel do dono e o celular: desloca o centro da imagem
function centro() { const w = innerWidth, hh = innerHeight; cam.setViewOffset(w, hh, FOTO ? 0 : 24, 0, w, hh); }
centro(); addEventListener('resize', centro);
const VISTAS = {
  estudio: [[-2.6, 2.4, 5.2], [0.15, 0.55, 0]],
  mesa: [[-0.6, 3.6, 5.6], [0.2, 0.3, 0]],
  foto1: [[-0.4, 1.4, 4.4], [-0.1, 0.55, 0]],
  foto2: [[4.2, 1.6, 1.2], [0.2, 0.5, 0]],
  foto3: [[-2.2, 4.4, 2.4], [0.1, 0.35, 0]],
};

// ---------- laço ----------
let ult = performance.now(), anima = null, mesaT = 0;
function quadro() {
  const agora = performance.now(), dt = Math.min(0.05, (agora - ult) / 1000); ult = agora;
  if (voo) { const k = Math.min(1, (agora - voo.ini) / voo.ms), e = ease(k); cam.position.lerpVectors(voo.p0, voo.p1, e); ctl.target.lerpVectors(voo.t0, voo.t1, e); if (k === 1) { const f = voo.res; voo = null; f(); } }
  if (anima) anima(agora);
  if (girando && !voo) { const p = cam.position.clone().sub(ctl.target); p.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.18); cam.position.copy(ctl.target).add(p); }
  if (MESA.visible && !voo) { mesaT += dt; cam.position.x += Math.sin(mesaT * 0.9) * 0.0016; cam.position.y += Math.sin(mesaT * 1.3) * 0.0012; }
  ctl.update();
  if (pipe) pipe.render(); else r.render(cena, cam);
}
cvs.addEventListener('pointerdown', () => (girando = false));

// ---------- fluxo da demo ----------
const bt = $('#btGerar');
bt.innerHTML = `${ICON.spark}Gerar 3D e descrição com IA`;
function passo(txt) { const el = h(`<li class="ps-i"><span class="spin"></span><span>${txt}</span><b></b></li>`); $('#passos').append(el); return { ok(n = '') { el.querySelector('.spin').outerHTML = `<i>${ICON.check}</i>`; el.querySelector('b').textContent = n; } }; }
async function anim(ms, f) { return new Promise((res) => { const t0 = performance.now(); anima = (agora) => { const k = Math.min(1, (agora - t0) / ms); f(k); if (k === 1) { anima = null; res(); } }; }); }

async function gerar() {
  bt.disabled = true; bt.classList.remove('pulsa'); bt.innerHTML = '<span class="spin"></span>A IA está montando o prato';
  $('#passos').hidden = false; $('#fotos').classList.add('lendo');
  $('#hud').hidden = false;
  opacidade(0); mostra(false); girando = true;
  let p = passo('Separando o prato do fundo nas 3 fotos'); await sleep(1300); p.ok('3/3');
  $('#fotos').classList.remove('lendo');
  p = passo('Encontrando os pontos do prato'); PONTOS.visible = true; $('#hudT').textContent = 'a IA está achando os pontos do prato';
  await anim(2600, (k) => nuvem(k)); p.ok(NP.toLocaleString('pt-BR'));
  p = passo('Montando a malha 3D'); $('#hudT').textContent = 'a IA está montando a malha'; mostra(true);
  await anim(1500, (k) => { opacidade(k * 0.55); nuvem(1, 0.011 * (1 - k * 0.5)); }); p.ok('184 mil faces');
  p = passo('Pintando a textura com a cor real'); $('#hudT').textContent = 'a IA está pintando a textura';
  await anim(1300, (k) => { opacidade(0.55 + k * 0.45); nuvem(1, 0.0055 * (1 - k)); }); PONTOS.visible = false; opacidade(1); p.ok('4K');
  p = passo('Escrevendo a descrição que dá fome'); $('#hudT').textContent = 'a IA está escrevendo a descrição';
  await sleep(600);
  const card = h(`<div class="pr novo"><div class="vis"><img src="media/foto1.jpg" alt=""><span class="t3">3D</span><span class="ia3">gerado pela IA</span></div><div class="tx"><b>Smash duplo da casa</b><small id="desc"></small><div class="lin"><i>R$ 38,90</i><button class="btn pri" id="btMesa">${ICON.camera}Ver na mesa</button></div><div class="up2" id="up2" hidden></div></div></div>`);
  $('#mlist').prepend(card); $('#mlist').scrollTop = 0;
  await type($('#desc'), 'Dois smash de costela selados na chapa até virar crosta, cheddar escorrendo pela borda, tomate, alface e brioche na manteiga. Vem com fritas rústicas e maionese de alho da casa.', 12);
  p.ok('');
  const up = $('#up2'); up.hidden = false; await type(up, 'Sugestão da IA: combo com refrigerante por R$ 46,90 (+R$ 8,00 no ticket).', 10);
  $('#hud').hidden = true;
  $('.dono').append(h(`<div class="res"><div class="ia-nota"><div class="ia-h"><span class="ia-tag">IA</span><b>No cardápio das 18 mesas</b></div><p>O prato já aparece em 3D para quem lê o QR da mesa. Nas casas que usam isso, o prato com 3D é o mais pedido da categoria. Toque em <b>Ver na mesa</b> no celular para ver como o cliente enxerga.</p></div></div>`));
  bt.innerHTML = `${ICON.check}Publicado no cardápio`;
  $('#vistas').hidden = false;
  $('#btMesa').onclick = () => vista('mesa');
  toast('Smash duplo publicado em 3D no cardápio', ICON.check);
}

async function vista(v) {
  $$('#vistas button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  const m = v === 'mesa';
  MESA.visible = m; chao.visible = !m; tabua.visible = !m;
  PRATO.position.y = m ? -0.12 : 0;
  $('#ar').hidden = !m;
  cena.background.set(m ? 0x0f0a07 : 0x17110d);
  quente.intensity = m ? 26 : 0;
  chave.intensity = m ? 55 : 70;
  girando = !m;
  await voar(...VISTAS[v], 1600);
  if (m) toast('Assim o cliente vê o prato pela câmera do celular, em cima da mesa', ICON.camera);
}
$$('#vistas button').forEach((b) => (b.onclick = () => vista(b.dataset.v)));

// início: só a tábua vazia, o prato aparece quando a IA monta
if (FOTO) {
  const v = VISTAS[`foto${FOTO}`]; cam.position.set(...v[0]); ctl.target.set(...v[1]); girando = false;
} else {
  cam.position.set(...VISTAS.estudio[0]); ctl.target.set(...VISTAS.estudio[1]);
  opacidade(0); mostra(false);
  bt.classList.add('pulsa');
  bt.onclick = gerar;
}
r.setAnimationLoop(quadro);
window.__lab = { gerar, vista, cam, ctl, THREE, PRATO };
