import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView, velocity, packNormalToRGB, unpackRGBToNormal, sample, vec4 } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { WaterMesh } from 'three/addons/objects/WaterMesh.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { $, $$, h, sleep, brl, type, toast, ICON } from '/assets/lab.js';

const Q = new URLSearchParams(location.search);
const LITE = Q.has('lite');
const D = await (await fetch('media/mapa.json')).json();

// ---------- renderizador (WebGPU, cai sozinho para WebGL2) ----------
const cvs = $('#c');
const r = new THREE.WebGPURenderer({ canvas: cvs, antialias: LITE });
r.setPixelRatio(Math.min(devicePixelRatio, LITE ? 1 : 1.5));
r.toneMapping = THREE.ACESFilmicToneMapping;
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFShadowMap;
await r.init();
document.body.dataset.motor = r.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';

const cena = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(40, 1, 0.3, 20000);
const ctl = new OrbitControls(cam, cvs);
ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * 0.46; ctl.minDistance = 10; ctl.maxDistance = 1500;

let rng = 11;
const rnd = () => { rng = (rng * 16807) % 2147483647; return (rng - 1) / 2147483646; };
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const bx = (w, hh, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, hh, d).translate(x, y + hh / 2, z);
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- céu, sol, neblina ----------
const ceu = new SkyMesh();
ceu.scale.setScalar(9000);
cena.add(ceu);
const sol = new THREE.DirectionalLight(0xffffff, 3);
sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096);
sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.4;
cena.add(sol, sol.target);
const hemi = new THREE.HemisphereLight(0xdfeeff, 0x4a5a32, 1);
cena.add(hemi);
cena.fog = new THREE.Fog(0xcfdde8, 900, 4200);

// estrelas (só de noite)
const estrelas = (() => {
  const n = 1800, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, e = 0.08 + rnd() * 1.4; p.set([Math.cos(a) * Math.cos(e) * 8000, Math.sin(e) * 8000, Math.sin(a) * Math.cos(e) * 8000], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const s = new THREE.Points(g, m); cena.add(s); return s;
})();

// ---------- chão: o desenho do loteamento ----------
const T = D.tex;
const TW = T.x1 - T.x0, TD = T.z1 - T.z0;
const ldr = new THREE.TextureLoader();
const chaoTex = await ldr.loadAsync('media/chao.jpg');
chaoTex.colorSpace = THREE.SRGBColorSpace; chaoTex.anisotropy = 8;
const chao = new THREE.Mesh(new THREE.PlaneGeometry(TW, TD), mat(0xffffff, { map: chaoTex, roughness: 0.96 }));
chao.rotation.x = -Math.PI / 2; chao.position.set((T.x0 + T.x1) / 2, 0, (T.z0 + T.z1) / 2); chao.receiveShadow = true;
cena.add(chao);
const gramaTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#5c803e'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${40 + rnd() * 60},${90 + rnd() * 60},${30 + rnd() * 30},.32)`; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(220, 220); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const fora = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), mat(0xffffff, { map: gramaTex, roughness: 1 }));
fora.rotation.x = -Math.PI / 2; fora.position.y = -0.08; fora.receiveShadow = true; cena.add(fora);

// ---------- lagos com espelho d'água ----------
const normaisAgua = await ldr.loadAsync('media/waternormals.jpg');
normaisAgua.wrapS = normaisAgua.wrapT = THREE.RepeatWrapping;
const AGUAS = [];
function agua(poly, y = 0.12) {
  const s = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(s, 8);
  const w = new WaterMesh(g, { waterNormals: normaisAgua, sunDirection: new THREE.Vector3(0.6, 0.7, 0.2), sunColor: 0xffffff, waterColor: 0x0f3a4f, distortionScale: 2.2, size: 3, resolutionScale: LITE ? 0.25 : 0.5 });
  w.rotation.x = -Math.PI / 2; w.position.y = y; cena.add(w); AGUAS.push(w); return w;
}
agua(D.lago);
D.espelhos.forEach((p) => p.length > 2 && agua(p, 0.1));
const lagoC = D.lago.reduce((a, [x, z]) => [a[0] + x / D.lago.length, a[1] + z / D.lago.length], [0, 0]);

// chafariz no meio do lago
const GOTAS = 420;
const gotas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 6, 4), new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.85 }), GOTAS);
const gotaV = [];
for (let i = 0; i < GOTAS; i++) { const a = rnd() * Math.PI * 2, s = 0.6 + rnd() * 1.4; gotaV.push({ vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 11 + rnd() * 3, t0: rnd() * 2.4 }); }
cena.add(gotas);
const bico = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 0.5, 24), mat(0xd8d2c4));
bico.position.set(lagoC[0], 0.2, lagoC[1]); cena.add(bico);

// ---------- rodovia com trânsito ----------
const [ra, rb] = D.rod;
const rodL = Math.hypot(rb[0] - ra[0], rb[1] - ra[1]), rodAng = Math.atan2(rb[0] - ra[0], rb[1] - ra[1]);
const rodC = [(ra[0] + rb[0]) / 2, (ra[1] + rb[1]) / 2];
const rodovia = new THREE.Mesh(new THREE.PlaneGeometry(18, rodL + 2000), mat(0x3a3d42, { roughness: 0.95 }));
rodovia.rotation.set(-Math.PI / 2, 0, rodAng); rodovia.position.set(rodC[0], 0.03, rodC[1]); rodovia.receiveShadow = true; cena.add(rodovia);
const faixaG = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.25, 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf4f1e6 }), 400);
{
  const o = new THREE.Object3D(); let k = 0;
  for (let s = -(rodL + 2000) / 2; s < (rodL + 2000) / 2 && k < 400; s += 10) {
    o.position.set(rodC[0] + Math.sin(rodAng) * s, 0.06, rodC[1] + Math.cos(rodAng) * s); o.rotation.y = rodAng; o.updateMatrix(); faixaG.setMatrixAt(k++, o.matrix);
  }
  faixaG.count = k; cena.add(faixaG);
}

// ---------- muro do condomínio ----------
{
  const gs = [];
  for (let i = 0; i < D.muro.length; i++) {
    const [x1, z1] = D.muro[i], [x2, z2] = D.muro[(i + 1) % D.muro.length];
    const L = Math.hypot(x2 - x1, z2 - z1); if (L < 1) continue;
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    if (Math.hypot(mx - D.pt.portaria[0], mz - D.pt.portaria[1]) < 70 && L < 160) continue; // vão da portaria
    gs.push(new THREE.BoxGeometry(L + 0.4, 2.6, 0.35).translate(0, 1.3, 0).rotateY(Math.atan2(z2 - z1, x2 - x1) * -1).translate((x1 + x2) / 2, 0, (z1 + z2) / 2));
  }
  const muro = new THREE.Mesh(mergeGeometries(gs), mat(0xd9d3c7, { roughness: 0.9 }));
  muro.castShadow = muro.receiveShadow = true; cena.add(muro);
}

// ---------- árvores (mata do mapa + entorno) ----------
const ARV = D.arv.map((a) => a.slice());
const GRADE = {}, ESCONDIDAS = new Map();
{
  const dentro = (x, z) => x > T.x0 && x < T.x1 && z > T.z0 && z < T.z1;
  let n = 0;
  while (n < 2600) {
    const x = (rnd() - 0.5) * 4200, z = (rnd() - 0.5) * 3200;
    if (dentro(x, z)) continue;
    const dRod = Math.abs((x - ra[0]) * Math.cos(rodAng) - (z - ra[1]) * Math.sin(rodAng));
    if (dRod < 22) continue;
    const ag = Math.sin(x * 0.004) + Math.cos(z * 0.005) + Math.sin((x + z) * 0.002);
    if (ag < 0.3 && rnd() > 0.15) continue;
    ARV.push([x, z, 0.9 + rnd() * 0.9, 1]); n++;
  }
}
const copaG = (() => { const g = new THREE.IcosahedronGeometry(1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + rnd() * 0.32; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.85, p.getZ(i) * k); } g.computeVertexNormals(); return g; })();
const copas = new THREE.InstancedMesh(copaG, mat(0xffffff, { flatShading: true, roughness: 0.9 }), ARV.length);
const troncos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.32, 1, 5).translate(0, 0.5, 0), mat(0x5d4330), ARV.length);
{
  const o = new THREE.Object3D(), c = new THREE.Color();
  ARV.forEach(([x, z, s, mata], i) => {
    const R = (mata ? 3.4 : 2.8) * s, H = (mata ? 5 : 3.2) * s;
    o.position.set(x, 0, z); o.rotation.set(0, 0, 0); o.scale.set(s, H, s); o.updateMatrix(); troncos.setMatrixAt(i, o.matrix);
    o.position.set(x, H + R * 0.55, z); o.rotation.y = rnd() * 6; o.scale.set(R, R * (0.85 + rnd() * 0.35), R); o.updateMatrix(); copas.setMatrixAt(i, o.matrix);
    c.setHSL(0.22 + rnd() * 0.09, 0.38 + rnd() * 0.2, mata ? 0.16 + rnd() * 0.1 : 0.22 + rnd() * 0.12);
    if (!mata && rnd() < 0.12) c.setHSL(0.83 + rnd() * 0.05, 0.45, 0.45); // quaresmeiras floridas
    copas.setColorAt(i, c);
  });
  copas.castShadow = troncos.castShadow = true; copas.receiveShadow = true;
  ARV.forEach(([x, z], i) => { const k = `${Math.floor(x / 20)},${Math.floor(z / 20)}`; (GRADE[k] || (GRADE[k] = [])).push(i); });
  cena.add(copas, troncos);
}

// ---------- lotes da planilha ----------
const LOTES = D.lotes.map((l, i) => ({ ...l, i, x: l.c[0], z: l.c[1], fx: Math.sin(l.r), fz: Math.cos(l.r), area: Math.round(l.w * l.d) }));
const leste = (l) => Math.abs((((l.r * 180) / Math.PI - 90 + 540) % 360) - 180);
// a pergunta da demo: perto do lago, frente para o nascente, até R$ 180 mil
const TOP = LOTES.filter((l) => l.area >= 260 && l.lago < 260 && leste(l) < 40).sort((a, b) => a.lago - b.lago).slice(0, 3);
TOP.forEach((l, k) => { l.st = 'livre'; l.casa = -1; l.preco = [168000, 159000, 176000][k]; });
const COR = { livre: new THREE.Color('#22c55e'), reservado: new THREE.Color('#f59e0b'), vendido: new THREE.Color('#cbd5e1') };
const loteM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, transparent: true, opacity: 0.55, depthWrite: false }), LOTES.length);
const oL = new THREE.Object3D();
function poeLote(l, y = 0, hh = 0.14) {
  const oculto = l.st === 'vendido' && l.casa >= 0 && !y;
  oL.position.set(l.x, 0.05 + y + hh / 2, l.z); oL.rotation.set(0, l.r, 0); oL.scale.set(oculto ? 0.001 : l.w - 1, oculto ? 0.001 : hh, oculto ? 0.001 : l.d - 1); oL.updateMatrix();
  loteM.setMatrixAt(l.i, oL.matrix);
}
const corBase = (l) => COR[l.st];
LOTES.forEach((l) => { poeLote(l); loteM.setColorAt(l.i, corBase(l)); });
loteM.renderOrder = 2; cena.add(loteM);
function contar() { const c = { livre: 0, reservado: 0, vendido: 0 }; LOTES.forEach((l) => c[l.st]++); $('#nL').textContent = c.livre; $('#nR').textContent = c.reservado; $('#nV').textContent = c.vendido; }
contar();

// ---------- casas (instanciadas, por modelo) ----------
const MAT = {
  parede: mat(0xffffff, { roughness: 0.8 }),
  madeira: mat(0x8a5a3a, { roughness: 0.55 }),
  vidro: new THREE.MeshStandardMaterial({ color: 0x4a6878, roughness: 0.08, metalness: 0.35, emissive: 0xffc47a, emissiveIntensity: 0 }),
  laje: mat(0xa9adb0, { roughness: 0.85 }),
  base: mat(0xbdb6a8, { roughness: 0.9 }),
  telha: mat(0x9a4f35, { roughness: 0.75 }),
  piscina: new THREE.MeshStandardMaterial({ color: 0x3fc1e0, roughness: 0.1, metalness: 0.1, emissive: 0x0a6f8f, emissiveIntensity: 0.25 }),
  deck: mat(0xd8cfbf, { roughness: 0.8 }),
  sebe: mat(0x3f6b2c, { roughness: 1 }),
};
const MODELOS = [
  // 0: térrea moderna, laje e madeira
  () => ({
    base: [bx(10.8, 0.25, 13.6, 0, 0, -11.8)],
    parede: [bx(10, 3.1, 12.4, 0, 0.25, -12.2)],
    madeira: [bx(3.4, 3.1, 0.3, -3.2, 0.25, -5.85), bx(4.6, 0.25, 5, 2.4, 3.0, -3.2)],
    vidro: [bx(6, 2.5, 0.12, 1.6, 0.45, -5.95), bx(0.12, 1.4, 3.2, 5.02, 1.4, -10)],
    laje: [bx(11.4, 0.35, 13.6, 0, 3.35, -12.2)],
    sebe: [bx(3.5, 1, 0.7, -3.8, 0, -0.8)],
  }),
  // 1: sobrado com caixa de madeira em cima
  () => ({
    base: [bx(9.8, 0.25, 12, 0, 0, -11.2)],
    parede: [bx(9, 3, 11, 0, 0.25, -11.5)],
    madeira: [bx(9.8, 3, 8.6, 0.4, 3.25, -10.6)],
    vidro: [bx(5.2, 2.3, 0.12, 1.4, 0.45, -5.95), bx(7.2, 1.8, 0.12, 0.4, 4.0, -6.27)],
    laje: [bx(10.6, 0.3, 9.4, 0.4, 6.25, -10.6)],
    sebe: [bx(3, 1, 0.7, -3.6, 0, -0.8)],
  }),
  // 2: térrea com telhado cerâmico
  () => ({
    base: [bx(10.8, 0.25, 13, 0, 0, -11.5)],
    parede: [bx(10, 2.9, 12, 0, 0.25, -11.5)],
    madeira: [bx(1.2, 2.3, 0.14, 0, 0.25, -5.48)],
    vidro: [bx(2.4, 1.4, 0.14, -2.8, 1.2, -5.48), bx(2.4, 1.4, 0.14, 2.8, 1.2, -5.48)],
    telha: [new THREE.ConeGeometry(8.6, 2.6, 4, 1).rotateY(Math.PI / 4).scale(11.2 / 12.16, 1, 13 / 12.16).translate(0, 3.15 + 1.3, -11.5)],
    sebe: [bx(9, 0.9, 0.7, 0, 0, -0.8)],
  }),
  // 3: sobrado branco com brise
  () => {
    const brise = []; for (let i = 0; i < 12; i++) brise.push(bx(0.14, 2.8, 0.3, -5.2 + i * 0.5, 3.35, -5.7));
    return {
      base: [bx(11.6, 0.25, 10.6, 0, 0, -10.5)],
      parede: [bx(11, 3.1, 10, 0, 0.25, -10.5), bx(6.4, 3, 9.6, -2.3, 3.35, -10.7)],
      madeira: brise,
      vidro: [bx(4.4, 2.5, 0.12, 2.9, 0.45, -5.45), bx(5.6, 2.2, 0.12, -2.3, 3.75, -5.95)],
      laje: [bx(11.6, 0.3, 10.6, 0, 3.35, -10.5), bx(7, 0.3, 10.2, -2.3, 6.35, -10.7)],
      sebe: [bx(3, 1, 0.7, 4, 0, -0.8)],
    };
  },
];
const PISCINA = { piscina: [bx(3.4, 0.06, 7, 2.2, 0.22, -24)], deck: [bx(5.6, 0.22, 9.2, 2.2, 0, -24)] };
const CASAS_POR = [[], [], [], []], COM_PISCINA = [];
LOTES.forEach((l) => { if (l.casa >= 0) { CASAS_POR[l.casa].push(l); if (l.d >= 29) COM_PISCINA.push(l); } });
const JANELAS = [MAT.vidro];
const oC = new THREE.Object3D();
function matrizFrente(l) { oC.position.set(l.x + (l.fx * l.d) / 2, 0.06, l.z + (l.fz * l.d) / 2); oC.rotation.set(0, l.r, 0); oC.scale.set(1, 1, 1); oC.updateMatrix(); return oC.matrix; }
const PAREDES = [0xffffff, 0xf3efe6, 0xe7e7e3, 0xefe6d6, 0xdcd6cc];
function instanciar(partes, lista) {
  if (!lista.length) return;
  Object.entries(partes).forEach(([m, gs]) => {
    const im = new THREE.InstancedMesh(mergeGeometries(gs), MAT[m], lista.length);
    lista.forEach((l, k) => { im.setMatrixAt(k, matrizFrente(l)); if (m === 'parede') im.setColorAt(k, new THREE.Color(PAREDES[(l.i * 7) % PAREDES.length])); });
    im.castShadow = m !== 'piscina'; im.receiveShadow = true; cena.add(im);
  });
}
MODELOS.forEach((f, t) => instanciar(f(), CASAS_POR[t]));
instanciar(PISCINA, COM_PISCINA);

// ---------- postes ----------
const POSTES = [];
LOTES.forEach((l) => {
  if (l.i % 2) return;
  const x = l.x + l.fx * (l.d / 2 + 2.4), z = l.z + l.fz * (l.d / 2 + 2.4);
  if (POSTES.some((p) => Math.hypot(p[0] - x, p[1] - z) < 26)) return;
  POSTES.push([x, z, l.r]);
});
const poste = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 6.5, 6).translate(0, 3.25, 0), mat(0x3d4249), POSTES.length);
const lampM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd08a, emissiveIntensity: 0 });
const lampada = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.18, 1.2), lampM, POSTES.length);
const brilhoTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,150,.85)'); gr.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const brilhoM = new THREE.MeshBasicMaterial({ map: brilhoTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
const brilho = new THREE.InstancedMesh(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), brilhoM, POSTES.length);
{
  const o = new THREE.Object3D();
  POSTES.forEach(([x, z, rr], i) => {
    o.position.set(x, 0, z); o.rotation.set(0, rr, 0); o.updateMatrix(); poste.setMatrixAt(i, o.matrix);
    o.position.set(x + Math.sin(rr) * 0.6, 6.5, z + Math.cos(rr) * 0.6); o.updateMatrix(); lampada.setMatrixAt(i, o.matrix);
    o.position.set(x + Math.sin(rr) * 2.5, 0.12, z + Math.cos(rr) * 2.5); o.updateMatrix(); brilho.setMatrixAt(i, o.matrix);
  });
  poste.castShadow = true; cena.add(poste, lampada, brilho);
}

// ---------- área de lazer ----------
const P = D.pt;
function texto(txt, w, hh, cor = '#f8fafc', fundo = null, peso = 700) {
  const c = document.createElement('canvas'); c.width = w * 40; c.height = hh * 40; const g = c.getContext('2d');
  if (fundo) { g.fillStyle = fundo; g.fillRect(0, 0, c.width, c.height); }
  g.fillStyle = cor; g.font = `${peso} ${c.height * 0.5}px Geist, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.letterSpacing = `${c.height * 0.08}px`; g.fillText(txt, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6 }));
}
function grupo(x, z, ry = 0) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; cena.add(g); return g; }
function malha(geo, m, g) { const ms = new THREE.Mesh(geo, m); ms.castShadow = ms.receiveShadow = true; g.add(ms); return ms; }
const pedra = mat(0x8c8273, { roughness: 0.95 });
// portaria
const angPort = Math.atan2(P.praca[0] - P.portaria[0], P.praca[1] - P.portaria[1]);
{
  const g = grupo(P.portaria[0], P.portaria[1], angPort);
  malha(bx(9, 4.2, 6, -11, 0, 0), pedra, g); malha(bx(9, 4.2, 6, 11, 0, 0), pedra, g);
  malha(bx(32, 0.5, 9, 0, 4.2, 0), MAT.laje, g);
  malha(bx(4.2, 2.8, 4.2, 0, 0, 0), MAT.parede, g);
  malha(bx(4.3, 1.4, 4.3, 0, 1.1, 0), MAT.vidro, g);
  malha(bx(0.6, 1.1, 0.6, -2.6, 0, -3), MAT.laje, g); malha(bx(0.6, 1.1, 0.6, 2.6, 0, -3), MAT.laje, g);
  const listra = mat(0xffffff, { emissive: 0xff2222, emissiveIntensity: 0.15 });
  const c1 = malha(bx(5.2, 0.14, 0.14, -2.6 - 2.6, 1, -3), listra, g); const c2 = malha(bx(5.2, 0.14, 0.14, 2.6 + 2.6, 1, -3), listra, g);
  c1.userData.cancela = c2.userData.cancela = true;
  const nome = texto('RESERVA DAS PAINEIRAS', 16, 1.3, '#f5efe4'); nome.position.set(0, 4.45, -4.56); nome.rotation.y = Math.PI; g.add(nome);
  for (let i = -3; i <= 3; i++) if (i) { const pa = palmeira(); pa.position.set(i * 5.5, 0, -12); g.add(pa); }
}
function palmeira() {
  const g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 9, 7).translate(0, 4.5, 0), mat(0x9c8f7b)); tr.castShadow = true; g.add(tr);
  const fm = mat(0x4f7d2e, { side: THREE.DoubleSide, roughness: 0.9 });
  for (let i = 0; i < 9; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 4.6).translate(0, 2.3, 0), fm); f.position.y = 9; f.rotation.set(-1.0 - rnd() * 0.3, (i / 9) * Math.PI * 2, 0, 'YXZ'); f.castShadow = true; g.add(f); }
  return g;
}
// clube
{
  const g = grupo(P.clube[0], P.clube[1], angPort + Math.PI);
  malha(bx(40, 0.4, 22, 0, 0, 0), MAT.deck, g);
  malha(bx(34, 4.6, 16, 0, 0.4, 1), MAT.parede, g);
  malha(bx(28, 0.2, 0.2, 0, 0.4, -7.1), MAT.laje, g);
  malha(bx(30, 3.2, 0.14, 0, 0.8, -7.05), MAT.vidro, g);
  malha(bx(22, 3.6, 12, -4, 5, 2), MAT.madeira, g);
  malha(bx(18, 2.6, 0.14, -4, 5.5, -4.05), MAT.vidro, g);
  malha(bx(38, 0.45, 20, 0, 5, 1), MAT.laje, g);
  malha(bx(26, 0.4, 14, -4, 8.6, 2), MAT.laje, g);
  const nome = texto('CLUBE', 5, 0.9, '#334155'); nome.position.set(10, 3.2, -7.2); nome.rotation.y = Math.PI; g.add(nome);
}
// piscina
{
  const g = grupo(P.piscina[0], P.piscina[1], angPort);
  malha(bx(40, 0.25, 26, 0, 0, 0), MAT.deck, g);
  malha(bx(25, 0.08, 12, 0, 0.25, 0), MAT.piscina, g);
  malha(bx(8, 0.08, 6, 16, 0.25, -5), MAT.piscina, g);
  for (let i = 0; i < 8; i++) { const e = malha(new RoundedBoxGeometry(0.8, 0.35, 2, 2, 0.1).translate(-14 + i * 4, 0.45, 10), mat(0xf8fafc), g); e.rotation.x = 0; }
  for (let i = 0; i < 4; i++) { const gs = grupo(0, 0); g.add(gs); gs.position.set(-12 + i * 8, 0, 9); malha(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6).translate(0, 1.3, 0), mat(0x6b7280), gs); malha(new THREE.ConeGeometry(1.7, 0.8, 8).translate(0, 2.8, 0), mat(i % 2 ? 0xf1f5f9 : 0x0f766e), gs); }
}
// quadra de areia e tênis
{
  const g = grupo(P.quadra[0], P.quadra[1], angPort);
  malha(bx(20, 0.1, 36, -12, 0, 0), mat(0xd9c49a, { roughness: 1 }), g);
  malha(bx(18, 0.1, 34, 12, 0, 0), mat(0x2f6f73, { roughness: 0.9 }), g);
  const lin = mat(0xffffff);
  [[-12, 0, 20, 0.12], [12, 0, 18, 0.12]].forEach(([x, , w, t]) => malha(bx(w - 2, 0.03, t, x, 0.1, 0), lin, g));
  malha(bx(0.08, 1, 18, -12, 0.1, 0).rotateY(Math.PI / 2), mat(0x111827, { transparent: true, opacity: 0.6 }), g);
  malha(bx(17, 1, 0.06, 12, 0.1, 0), mat(0x111827, { transparent: true, opacity: 0.7 }), g);
  const tela = mat(0x14532d, { transparent: true, opacity: 0.18, depthWrite: false });
  malha(bx(42, 4, 0.05, 0, 0, -18.5), tela, g); malha(bx(42, 4, 0.05, 0, 0, 18.5), tela, g);
}
// gourmet com pergolado
{
  const g = grupo(P.gourmet[0], P.gourmet[1], angPort);
  malha(bx(18, 0.25, 12, 0, 0, 0), MAT.deck, g);
  for (const x of [-8, 8]) for (const z of [-5, 5]) malha(bx(0.35, 3.2, 0.35, x, 0.25, z), MAT.madeira, g);
  for (let i = 0; i < 14; i++) malha(bx(0.18, 0.3, 11.5, -7.8 + i * 1.2, 3.45, 0), MAT.madeira, g);
  malha(bx(6, 1, 1.2, 0, 0.25, 4), MAT.laje, g);
  for (let i = 0; i < 3; i++) malha(new THREE.CylinderGeometry(0.8, 0.8, 0.08, 18).translate(-5 + i * 5, 1, -1.5), MAT.madeira, g);
}
// praça com playground
{
  const g = grupo(P.praca[0], P.praca[1], angPort);
  malha(new THREE.CylinderGeometry(14, 14, 0.2, 40), MAT.deck, g);
  malha(new THREE.CylinderGeometry(4, 4.2, 0.6, 32), pedra, g);
  const cores = [0xef4444, 0xf59e0b, 0x3b82f6, 0x10b981];
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; malha(bx(1.6, 2.2 + i * 0.4, 1.6, Math.cos(a) * 9, 0.2, Math.sin(a) * 9), mat(cores[i], { roughness: 0.5 }), g); }
}

// ---------- carro (dirigir pelo condomínio) ----------
const carro = new THREE.Group();
{
  const pint = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.28, metalness: 0.55 });
  const escuro = new THREE.MeshStandardMaterial({ color: 0x0b1015, roughness: 0.1, metalness: 0.6 });
  const pneu = mat(0x111111, { roughness: 0.9 });
  const add = (g, m, sombra = true) => { const ms = new THREE.Mesh(g, m); ms.castShadow = sombra; carro.add(ms); return ms; };
  add(new RoundedBoxGeometry(1.95, 0.62, 4.5, 3, 0.22).translate(0, 0.72, 0), pint);
  add(new RoundedBoxGeometry(1.7, 0.56, 2.3, 3, 0.2).translate(0, 1.25, -0.25), escuro);
  add(new RoundedBoxGeometry(1.74, 0.08, 2.0, 2, 0.04).translate(0, 1.55, -0.3), pint);
  const roda = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 18).rotateZ(Math.PI / 2);
  carro.userData.rodas = [[-0.92, 1.45], [0.92, 1.45], [-0.92, -1.4], [0.92, -1.4]].map(([x, z]) => { const w = add(roda.clone().translate(0, 0, 0), pneu); w.position.set(x, 0.36, z); return w; });
  const farolM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 0.6 });
  const lanternaM = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xff1a1a, emissiveIntensity: 0.5 });
  [-0.62, 0.62].forEach((x) => { add(bx(0.42, 0.14, 0.06, x, 0.78, 2.24), farolM, false); add(bx(0.46, 0.12, 0.06, x, 0.82, -2.26), lanternaM, false); });
  carro.userData.farol = farolM; carro.userData.lanterna = lanternaM;
  const spot = new THREE.SpotLight(0xfff1d0, 0, 60, 0.5, 0.5, 1.2); spot.position.set(0, 0.9, 2.2); spot.target.position.set(0, 0, 14); carro.add(spot, spot.target); carro.userData.spot = spot;
}
carro.visible = false; cena.add(carro);
// trânsito da rodovia
const TRANSITO = [];
{
  const cores = [0xf8fafc, 0x111827, 0x64748b, 0x1d4ed8, 0xdc2626, 0xd1d5db];
  for (let i = 0; i < 22; i++) {
    const g = new THREE.Group(); const sent = i % 2 ? 1 : -1;
    const b = new THREE.Mesh(new RoundedBoxGeometry(1.9, 1.2, 4.3, 2, 0.25).translate(0, 0.75, 0), new THREE.MeshStandardMaterial({ color: cores[i % cores.length], roughness: 0.3, metalness: 0.4 })); b.castShadow = true; g.add(b);
    const fm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: sent > 0 ? 0xfff2d6 : 0xff2020, emissiveIntensity: 0.4 });
    g.add(new THREE.Mesh(bx(1.6, 0.14, 0.08, 0, 0.8, 2.18), fm)); g.userData.fm = fm;
    cena.add(g); TRANSITO.push({ g, s: rnd() * (rodL + 1400) - (rodL + 1400) / 2, v: (22 + rnd() * 9) * sent, lado: sent * 4.2 });
  }
}

// ---------- pós-processamento: GTAO + TRAA + bloom ----------
let pipe = null;
if (!LITE) {
  pipe = new THREE.RenderPipeline(r);
  const sp = pass(cena, cam);
  sp.setMRT(mrt({ output, normal: packNormalToRGB(normalView), velocity }));
  const cor = sp.getTextureNode('output'), nrm = sp.getTextureNode('normal'), dep = sp.getTextureNode('depth'), vel = sp.getTextureNode('velocity');
  const aoP = ao(dep, sample((uv) => unpackRGBToNormal(nrm.sample(uv))), cam);
  aoP.resolutionScale = 0.5; aoP.radius.value = 1.6; aoP.thickness.value = 2; aoP.distanceExponent.value = 1.3; aoP.scale.value = 1.15;
  const comAo = vec4(cor.rgb.mul(aoP.getTextureNode().r), cor.a);
  const aa = traa(comAo, dep, vel, cam);
  window.__bloom = bloom(aa, 0.35, 0.45, 0.92);
  pipe.outputNode = aa.add(window.__bloom);
}

let hover = null, sel = null, casaNova = null, dentro = false, dirigindo = false, luzSala = null;
// ---------- dia / fim de tarde / noite ----------
const MODOS = {
  dia: { el: 50, az: 125, sI: 3.8, sC: '#fff6e8', hI: 1.5, exp: 0.9, fog: '#cfe0ee', tur: 2.2, ray: 1.2, noite: 0 },
  tarde: { el: 11, az: 252, sI: 3.4, sC: '#ffb46e', hI: 1.0, exp: 0.95, fog: '#e9c2a0', tur: 5, ray: 2.2, noite: 0.35 },
  noite: { el: -6, az: 250, sI: 0.45, sC: '#8fa8ff', hI: 0.25, exp: 1.15, fog: '#0c1528', tur: 1, ray: 0.4, noite: 1 },
};
let modo = 'tarde';
const solDir = new THREE.Vector3();
function aplicar(mk) {
  const M = MODOS[mk]; modo = mk;
  const phi = THREE.MathUtils.degToRad(90 - M.el), th = THREE.MathUtils.degToRad(M.az);
  solDir.setFromSphericalCoords(1, phi, th);
  ceu.sunPosition.value.copy(solDir); ceu.mieCoefficient.value = 0.005 * M.tur / 2; ceu.rayleigh.value = M.ray;
  ceu.cloudCoverage.value = mk === 'noite' ? 0.15 : 0.35;
  sol.color.set(M.sC); sol.intensity = M.sI; hemi.intensity = M.hI;
  if (mk === 'noite') { solDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(40), THREE.MathUtils.degToRad(200)); hemi.color.set('#5b6c9c'); }
  else hemi.color.set('#dfeeff');
  r.toneMappingExposure = M.exp; cena.fog.color.set(M.fog);
  estrelas.material.opacity = M.noite > 0.9 ? 0.9 : 0;
  lampM.emissiveIntensity = M.noite > 0.9 ? 6 : M.noite > 0 ? 1.5 : 0;
  brilhoM.opacity = M.noite > 0.9 ? 0.32 : M.noite > 0 ? 0.06 : 0;
  JANELAS.forEach((m) => (m.emissiveIntensity = M.noite > 0.9 ? 1.4 : M.noite > 0 ? 0.25 : 0));
  AGUAS.forEach((w) => { w.sunDirection.value.copy(solDir); w.sunColor.value.set(M.sC); });
  const n = M.noite > 0.9;
  carro.userData.farol.emissiveIntensity = n ? 5 : 0.6; carro.userData.lanterna.emissiveIntensity = n ? 3 : 0.5; carro.userData.spot.intensity = n ? 140 : 0;
  TRANSITO.forEach((c) => (c.g.userData.fm.emissiveIntensity = n ? 6 : 0.4));
  if (luzSala) luzSala.intensity = n ? 40 : M.noite > 0 ? 18 : 8;
  if (window.__bloom) window.__bloom.strength.value = n ? 0.9 : M.noite > 0 ? 0.45 : 0.25;
  $$('#hora button').forEach((b) => b.classList.toggle('on', b.dataset.m === mk));
  refletir();
}
// sem mapa de ambiente: o PMREM do céu estourou a luz no backend WebGL2
function refletir() {}
$$('#hora button').forEach((b) => (b.onclick = () => aplicar(b.dataset.m)));

// ---------- câmera ----------
let voo = null;
function voar(pos, alvo, ms = 1600) {
  return new Promise((res) => { voo = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...alvo), ini: performance.now(), ms, res }; });
}
function tam() { const w = innerWidth, hh = innerHeight; r.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); }
addEventListener('resize', tam); tam();

// rótulos das áreas comuns
const ROT = [['Portaria', P.portaria], ['Clube', P.clube], ['Piscina', P.piscina], ['Quadras', P.quadra], ['Espaço gourmet', P.gourmet], ['Lago', lagoC], ['Praça', P.praca]].map(([t, [x, z]]) => {
  const el = h(`<div class="rot">${t}</div>`); $('#rots').append(el); return { el, v: new THREE.Vector3(x, 8, z) };
});
const MARCAS = [];
function marcar(lotes) {
  $('#marcas').innerHTML = ''; MARCAS.length = 0;
  lotes.forEach((l, k) => { const el = h(`<div class="marca${k === 0 ? ' um' : ''}"><b>${l.cod}</b><span>${brl(l.preco).replace(',00', '')}</span></div>`); el.onclick = () => abrirLote(l); $('#marcas').append(el); MARCAS.push({ el, v: new THREE.Vector3(l.x, 3, l.z) }); });
}
const tmp = new THREE.Vector3();
function projeta(v, el, minH = 0) {
  tmp.copy(v).project(cam);
  const vis = tmp.z < 1 && Math.abs(tmp.x) < 0.92 && tmp.y < 0.85 && tmp.y > -1 && cam.position.y > minH;
  el.style.display = vis ? '' : 'none';
  if (vis) el.style.transform = `translate(${((tmp.x + 1) / 2) * innerWidth}px, ${((1 - tmp.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
}

// ---------- laço ----------
let ultimo = performance.now();
const sombraAlvo = new THREE.Vector3();
const cC = new THREE.Color();
function quadro() {
  const agora = performance.now(), dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
  const t = agora / 1000;
  if (voo) {
    const k = Math.min(1, (agora - voo.ini) / voo.ms), e = ease(k);
    cam.position.lerpVectors(voo.p0, voo.p1, e); ctl.target.lerpVectors(voo.t0, voo.t1, e);
    if (k === 1) { const f = voo.res; voo = null; f(); }
  }
  if (dirigindo) dirigir(dt); else ctl.update();
  // sombra acompanha a câmera
  const foco = dirigindo ? carro.position : ctl.target;
  const dist = cam.position.distanceTo(foco), meia = THREE.MathUtils.clamp(dist * 0.75, 70, 760);
  sombraAlvo.copy(foco);
  const sc = sol.shadow.camera; sc.left = sc.bottom = -meia; sc.right = sc.top = meia; sc.near = 1; sc.far = meia * 4 + 600; sc.updateProjectionMatrix();
  sol.target.position.copy(sombraAlvo); sol.position.copy(sombraAlvo).addScaledVector(solDir.y > 0.05 ? solDir : tmp.set(0.3, 0.8, 0.2).normalize(), meia * 2 + 200);
  // lotes piscando (resposta da IA) e selecionado
  LOTES.forEach((l) => {
    if (!l.pisca && l !== sel && l !== hover && !l.mudou) return;
    if (l.pisca) { poeLote(l, 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 5)), 0.3); cC.copy(COR.livre).multiplyScalar(1 + 0.6 * (0.5 + 0.5 * Math.sin(t * 5))); loteM.setColorAt(l.i, cC); }
    else if (l === sel) { if (casaNova) poeLote(l, 0.001, 0.1); else poeLote(l, 0.15, 0.3); loteM.setColorAt(l.i, cC.set('#2dd4bf')); }
    else if (l === hover) { poeLote(l, 0.05, 0.2); loteM.setColorAt(l.i, cC.copy(corBase(l)).lerp(new THREE.Color('#ffffff'), 0.45)); }
    else { poeLote(l); loteM.setColorAt(l.i, corBase(l)); l.mudou = false; }
    if (l.pisca || l === sel || l === hover) l.mudou = true;
  });
  loteM.instanceMatrix.needsUpdate = true; if (loteM.instanceColor) loteM.instanceColor.needsUpdate = true;
  // chafariz
  const o = oL;
  gotaV.forEach((g, i) => {
    const tt = ((t + g.t0) % 2.4);
    o.position.set(lagoC[0] + g.vx * tt, 0.4 + g.vy * tt - 4.9 * tt * tt, lagoC[1] + g.vz * tt);
    o.rotation.set(0, 0, 0); o.scale.setScalar(o.position.y < 0 ? 0.001 : 1); o.updateMatrix(); gotas.setMatrixAt(i, o.matrix);
  });
  gotas.instanceMatrix.needsUpdate = true;
  // trânsito
  const half = (rodL + 1400) / 2;
  TRANSITO.forEach((c) => {
    c.s += c.v * dt; if (c.s > half) c.s = -half; if (c.s < -half) c.s = half;
    const px = -Math.cos(rodAng) * c.lado, pz = Math.sin(rodAng) * c.lado;
    c.g.position.set(rodC[0] + Math.sin(rodAng) * c.s + px, 0, rodC[1] + Math.cos(rodAng) * c.s + pz);
    c.g.rotation.y = rodAng + (c.v < 0 ? Math.PI : 0);
  });
  if (casaNova && casaNova.userData.k < 1) { casaNova.userData.k = Math.min(1, casaNova.userData.k + dt * 1.4); casaNova.scale.set(1, Math.max(0.001, ease(casaNova.userData.k)), 1); }
  ROT.forEach((o2) => projeta(o2.v, o2.el, 160));
  MARCAS.forEach((m) => projeta(m.v, m.el));
  if (pipe) pipe.render(); else r.render(cena, cam);
}
cam.position.set(-900, 1150, -1300); ctl.target.set(0, 0, 0);
aplicar(Q.get('modo') || 'dia');
r.setAnimationLoop(quadro);

// ---------- clique nos lotes ----------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
function pick(e) {
  const b = cvs.getBoundingClientRect();
  mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
  ray.setFromCamera(mouse, cam);
  const hit = ray.intersectObject(loteM, false)[0];
  return hit ? LOTES[hit.instanceId] : null;
}
cvs.addEventListener('pointermove', (e) => { if (dentro || dirigindo) return; hover = pick(e); cvs.classList.toggle('mao', !!hover); });
let down = null;
cvs.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
cvs.addEventListener('pointerup', (e) => {
  if (dentro || dirigindo || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
  const l = pick(e); if (l) abrirLote(l);
});

// ---------- IA corretora ----------
const btIa = $('#btIa');
btIa.innerHTML = `${ICON.spark}Perguntar para a IA`;
btIa.classList.add('pulsa');
async function passo(txt, res, ms = 650) {
  const el = h(`<div class="ps-i"><span class="spin"></span><span>${txt}</span><b></b></div>`);
  $('#passos').append(el); await sleep(ms);
  el.querySelector('.spin').replaceWith(h(`<i>${ICON.check}</i>`)); el.querySelector('b').textContent = res;
}
const mil = (v) => brl(v).replace(',00', '');
btIa.onclick = async () => {
  btIa.disabled = true; btIa.classList.remove('pulsa'); btIa.innerHTML = '<span class="spin"></span>A IA está procurando';
  $('#passos').innerHTML = ''; $('#resp').hidden = true; $('#marcas').innerHTML = ''; MARCAS.length = 0;
  $('#dica').classList.add('fora');
  voar([lagoC[0] - 380, 520, lagoC[1] - 520], [lagoC[0], 0, lagoC[1]], 2200);
  const livres = LOTES.filter((l) => l.st === 'livre');
  await passo('Lendo a planilha de vendas', `${LOTES.length} lotes · ${livres.length} livres`);
  const ate = livres.filter((l) => l.preco <= 180000);
  await passo('Separando os livres até R$ 180 mil', `${ate.length} lotes`);
  await passo('Medindo cada lote até o lago', 'pelo mapa oficial');
  await passo('Vendo quais têm a frente para o nascente', 'sol da manhã na sala');
  await passo('Conferindo se a casa de 3 quartos cabe', 'recuo de 5 m');
  TOP.forEach((l) => (l.pisca = true)); marcar(TOP);
  voar([TOP[0].x - 160, 190, TOP[0].z - 210], [TOP[0].x, 0, TOP[0].z], 2000);
  const R = $('#resp'); R.hidden = false;
  R.innerHTML = `<div class="ia-nota"><div class="ia-h"><span class="ia-tag">IA</span><b>3 lotes servem para você</b></div><p id="iaTxt"></p></div><div class="cands">${TOP.map((l, i) => `<button class="cand${i === 0 ? ' top1' : ''}" data-i="${l.i}"><span class="cod">${l.cod}</span><span>${l.area} m² · ${l.lago} m do lago<small>${i === 0 ? 'melhor opção' : 'frente para o nascente'}</small></span><b class="pr">${mil(l.preco)}</b></button>`).join('')}</div>`;
  $$('.cand').forEach((b) => (b.onclick = () => abrirLote(LOTES[+b.dataset.i])));
  await type($('#iaTxt'), `O melhor é o ${TOP[0].cod}: ${mil(TOP[0].preco)}, ${TOP[0].area} m², a ${TOP[0].lago} m do lago e com a frente para o nascente, então a sala pega o sol da manhã. A térrea de 3 quartos cabe com 5 m de recuo e ainda sobra quintal para piscina.`, 11);
  btIa.disabled = false; btIa.innerHTML = `${ICON.reset}Perguntar de novo`;
};

function lotePos(l) { return [l.x + l.fx * 46 + l.fz * 18, 30, l.z + l.fz * 46 - l.fx * 18]; }
async function abrirLote(l) {
  if (dentro || dirigindo) return;
  LOTES.forEach((x) => (x.pisca = false)); $('#marcas').innerHTML = ''; MARCAS.length = 0;
  sel = l; $('#dica').classList.add('fora');
  voar(lotePos(l), [l.x, 2, l.z], 1500);
  const PL = $('#lote'); PL.hidden = false;
  const livre = l.st === 'livre';
  const parcela = Math.round((l.preco * 0.8) / 120 / 10) * 10;
  PL.innerHTML = `<div class="lt-h"><h2>Lote ${l.cod}</h2><span class="badge ${livre ? 'ok' : l.st === 'reservado' ? 'warn' : ''}">${l.st}</span><span class="sp"></span><b class="num" style="font-size:18px">${mil(l.preco)}</b></div>
    <div class="lt-k"><div><span>Área</span><b>${l.area} m²</b></div><div><span>Frente</span><b>${l.w.toFixed(1).replace('.', ',')} m</b></div><div><span>Até o lago</span><b>${l.lago} m</b></div></div>
    <div class="kv"><span>Entrada de 20% + 120x</span><b>${brl(parcela)} por mês</b></div>
    ${livre ? `<div class="up">Escolha a casa · a IA confere se cabe</div><div class="mods"><button class="mod" data-t="0"><b>Térrea 3 quartos</b><small>128 m² · laje e madeira</small><span class="ok">cabe com 5 m de recuo</span></button><button class="mod" data-t="1"><b>Sobrado 4 quartos</b><small>196 m² · varanda em cima</small><span class="ok">cabe com 5 m de recuo</span></button></div><div class="bts" id="bts" hidden><button class="btn lg" id="btEntrar">Entrar na sala</button><button class="btn pri lg" id="btRes">${ICON.whats}Reservar por 48 h</button></div>` : `<div class="muted">Esse lote já tem dono. Os livres estão em verde.</div>`}`;
  PL.scrollIntoView({ behavior: 'smooth', block: 'end' });
  $$('.mod').forEach((b) => (b.onclick = () => construir(l, +b.dataset.t, b)));
}

// casa detalhada, com sala por dentro
function casaDetalhe(tipo) {
  const g = new THREE.Group();
  const add = (geo, m) => malha(geo, m, g);
  const pm = mat(0xf6f3ee, { roughness: 0.8 });
  const vid = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.32, emissive: 0xffc47a, emissiveIntensity: 0 });
  JANELAS.push(vid);
  const tel = new THREE.Group(); g.add(tel); g.userData.telhado = tel;
  add(bx(11, 0.3, 14, 0, 0, -12), MAT.base);
  const W = 10.4, Dd = 13, zc = -12.3, H = 3.2;
  add(bx(W, H, 0.2, 0, 0.3, zc - Dd / 2 + 0.1), pm);
  add(bx(0.2, H, Dd, -W / 2 + 0.1, 0.3, zc), pm); add(bx(0.2, H, Dd, W / 2 - 0.1, 0.3, zc), pm);
  add(bx(3, H, 0.3, -W / 2 + 1.5, 0.3, zc + Dd / 2 - 0.15), MAT.madeira);
  add(bx(W - 3, 0.5, 0.2, 1.5, 0.3 + H - 0.5, zc + Dd / 2 - 0.1), pm);
  add(bx(W - 3, H - 0.5, 0.06, 1.5, 0.3, zc + Dd / 2 - 0.1), vid);
  add(bx(0.06, 1.6, 3.6, W / 2 + 0.01, 1.3, zc - 1), vid);
  const laje = malha(bx(W + 1.4, 0.35, Dd + 1.2, 0, 0.3 + H, zc), MAT.laje, tel);
  if (tipo === 1) { malha(bx(W + 0.4, 3, 9, 0.2, 0.65 + H, zc + 0.6), MAT.madeira, tel); malha(bx(7.5, 1.8, 0.1, 0.2, 1.4 + H, zc + 5.15), MAT.vidro, tel); malha(bx(W + 1.2, 0.3, 9.8, 0.2, 3.65 + H, zc + 0.6), MAT.laje, tel); }
  laje.castShadow = true;
  // sala
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, Dd - 0.4), mat(0xb08a62, { roughness: 0.5 }));
  piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0.31, zc); piso.receiveShadow = true; g.add(piso);
  const forro = new THREE.Mesh(new THREE.PlaneGeometry(W, Dd), mat(0xfafafa)); forro.rotation.x = Math.PI / 2; forro.position.set(0, 0.3 + H - 0.02, zc); g.add(forro);
  const sof = mat(0x56656d, { roughness: 0.95 }), zs = zc + 2.2;
  add(new RoundedBoxGeometry(3.4, 0.45, 1, 3, 0.12).translate(0.6, 0.55, zs - 1.6), sof);
  add(new RoundedBoxGeometry(3.4, 0.55, 0.26, 3, 0.1).translate(0.6, 0.95, zs - 2.05), sof);
  add(new RoundedBoxGeometry(1, 0.45, 1.9, 3, 0.12).translate(-1.4, 0.55, zs - 0.6), sof);
  add(new THREE.PlaneGeometry(3.8, 2.8).rotateX(-Math.PI / 2).translate(0.6, 0.32, zs), mat(0xd9d2c5));
  add(new RoundedBoxGeometry(1.3, 0.35, 0.75, 2, 0.05).translate(0.6, 0.5, zs), mat(0x6e4b33, { roughness: 0.5 }));
  add(bx(2.8, 0.95, 0.95, -1.6, 0.3, zc - 4), mat(0xe7e2d8));
  add(bx(2.9, 0.06, 1.05, -1.6, 1.25, zc - 4), mat(0x2d2d2d, { roughness: 0.3 }));
  [-2.3, -0.9].forEach((x) => add(new THREE.SphereGeometry(0.16, 16, 12).translate(x, 2.7, zc - 4), new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 2 })));
  add(new THREE.CylinderGeometry(0.26, 0.2, 0.55, 16).translate(-4.4, 0.57, zc + 5.6), mat(0xd4cfc6));
  add(new THREE.IcosahedronGeometry(0.65, 1).translate(-4.4, 1.35, zc + 5.6), mat(0x3f7d3a, { flatShading: true }));
  luzSala = new THREE.PointLight(0xffd7a8, 0, 14, 1.6); luzSala.position.set(0, 2.6, zc); g.add(luzSala);
  // piscina no fundo
  add(bx(3.6, 0.06, 7, 2.2, 0.24, -25), MAT.piscina); add(bx(5.8, 0.22, 9.2, 2.2, 0.02, -25), MAT.deck);
  Object.assign(g.userData, { zc, Dd });
  return g;
}
function construir(l, tipo, bt) {
  $$('.mod').forEach((b) => b.classList.toggle('on', b === bt));
  if (casaNova) casaNova.removeFromParent();
  const g = casaDetalhe(tipo);
  g.position.set(l.x + (l.fx * l.d) / 2, 0.06, l.z + (l.fz * l.d) / 2); g.rotation.y = l.r;
  Object.assign(g.userData, { k: 0, tipo });
  g.scale.y = 0.001; cena.add(g); casaNova = g;
  aplicar(modo);
  $('#bts').hidden = false;
  $('#btEntrar').disabled = tipo !== 0;
  $('#btEntrar').onclick = () => entrar(l);
  $('#btRes').onclick = () => reservar(l, tipo);
}
async function entrar(l) {
  dentro = true;
  const g = casaNova; g.userData.k = 1; g.scale.set(1, 1, 1); g.updateMatrixWorld();
  const { zc, Dd } = g.userData;
  const pW = new THREE.Vector3(-0.4, 1.6, zc - Dd / 2 + 1.8).applyMatrix4(g.matrixWorld);
  const aW = new THREE.Vector3(1.2, 1.25, 8).applyMatrix4(g.matrixWorld);
  const foraP = new THREE.Vector3(2, 7, 24).applyMatrix4(g.matrixWorld);
  ctl.maxPolarAngle = Math.PI * 0.62;
  await voar(foraP.toArray(), new THREE.Vector3(0, 1.5, zc).applyMatrix4(g.matrixWorld).toArray(), 1100);
  g.userData.telhado.visible = false; ctl.minDistance = 0.1; ctl.maxPolarAngle = Math.PI * 0.62;
  await voar(pW.toArray(), aW.toArray(), 1800);
  g.userData.telhado.visible = true; ctl.enabled = false;
  $('#dentro').hidden = false;
  type($('#dTxt'), `Sala de 34 m² com a frente para o nascente. Daqui você vê a rua arborizada e o lago a ${l.lago} m.`, 14);
}
$('#btSair').onclick = async () => {
  $('#dentro').hidden = true; ctl.enabled = true; ctl.minDistance = 10; ctl.maxPolarAngle = Math.PI * 0.46;
  await voar(lotePos(sel), [sel.x, 2, sel.z], 1500);
  dentro = false;
};
async function reservar(l, tipo) {
  l.st = 'reservado'; l.mudou = true; contar();
  $('.lt-h .badge').className = 'badge warn'; $('.lt-h .badge').textContent = 'reservado';
  $('#btRes').disabled = true; $('#btRes').innerHTML = `${ICON.check}Reservado até ${new Date(Date.now() + 2 * 864e5).toLocaleDateString('pt-BR')}`;
  $('.zap')?.replaceWith();
  const z = h(`<div class="zap"><div class="zap-h"><span class="av">RP</span><div><b>Para: Camila (cliente)</b><small>corretora com IA · Reserva das Paineiras</small></div></div><div class="zap-b"><div class="msg"><span class="ia">ESCRITO PELA IA</span><span id="zm"></span><time>agora</time></div></div></div>`);
  $('.app').append(z);
  toast(`Lote ${l.cod} reservado na planilha de vendas`, ICON.check);
  await type($('#zm'), `Camila, reservei o lote ${l.cod} no seu nome por 48 horas. É o de ${mil(l.preco)}, ${l.area} m², com a frente para o nascente e a ${l.lago} m do lago. Mandei o vídeo da ${tipo === 0 ? 'térrea de 3 quartos' : 'casa'} dentro do terreno. Quer visitar o estande amanhã às 10h?`, 9);
}

// ---------- modo carro (estilo videogame) ----------
const teclas = {};
addEventListener('keydown', (e) => { if (!dirigindo) return; teclas[e.code] = true; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); if (e.code === 'Escape') sairCarro(); });
addEventListener('keyup', (e) => (teclas[e.code] = false));
const C = { x: 0, z: 0, a: 0, v: 0, s: 0 };
const camAlvo = new THREE.Vector3(), olhar = new THREE.Vector3();
const mini = $('#mini'), mctx = mini.getContext('2d');
const miniImg = new Image(); miniImg.src = 'media/minimapa.png';
function dirigir(dt) {
  const fr = teclas.KeyW || teclas.ArrowUp, re = teclas.KeyS || teclas.ArrowDown;
  const es = teclas.KeyA || teclas.ArrowLeft, di = teclas.KeyD || teclas.ArrowRight;
  const acc = (fr ? 1 : 0) - (re ? 1 : 0);
  if (acc > 0) C.v += (C.v < 0 ? 30 : 11) * dt; else if (acc < 0) C.v -= (C.v > 0 ? 30 : 7) * dt;
  else C.v *= 1 - dt * 1.2;
  if (teclas.Space) C.v *= 1 - dt * 4;
  C.v = THREE.MathUtils.clamp(C.v, -8, 27);
  C.s = lerp(C.s, (es ? 1 : 0) - (di ? 1 : 0), 1 - Math.exp(-dt * 8));
  C.a += (C.v / 2.7) * Math.tan(C.s * 0.52) * dt;
  C.x = THREE.MathUtils.clamp(C.x + Math.sin(C.a) * C.v * dt, T.x0 - 300, T.x1 + 300);
  C.z = THREE.MathUtils.clamp(C.z + Math.cos(C.a) * C.v * dt, T.z0 - 300, T.z1 + 300);
  carro.position.set(C.x, 0.02, C.z); carro.rotation.set(0, C.a, -C.s * Math.min(1, Math.abs(C.v) / 20) * 0.05);
  carro.userData.rodas.forEach((w, i) => { w.rotation.x += (C.v * dt) / 0.36; if (i < 2) w.rotation.y = C.s * 0.45; w.rotation.order = 'YXZ'; });
  camAlvo.set(C.x - Math.sin(C.a) * 11, 4.6 + Math.abs(C.v) * 0.04, C.z - Math.cos(C.a) * 11);
  cam.position.lerp(camAlvo, 1 - Math.exp(-dt * 5));
  olhar.set(C.x + Math.sin(C.a) * 6, 1.3, C.z + Math.cos(C.a) * 6);
  cam.lookAt(olhar);
  $('#vel').textContent = Math.round(Math.abs(C.v) * 3.6);
  // copa na frente da câmera some (volta quando a câmera passa)
  const gx = Math.floor(cam.position.x / 20), gz = Math.floor(cam.position.z / 20), agoraEsc = new Set();
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) (GRADE[`${gx + a},${gz + b}`] || []).forEach((i) => {
    const [x, z] = ARV[i];
    const dc = Math.hypot(x - cam.position.x, z - cam.position.z), dl = Math.hypot(x - (cam.position.x + carro.position.x) / 2, z - (cam.position.z + carro.position.z) / 2);
    if (dc < 9 || dl < 6) agoraEsc.add(i);
  });
  let mudouC = false;
  agoraEsc.forEach((i) => { if (!ESCONDIDAS.has(i)) { mudouC = true; const m4 = new THREE.Matrix4(); copas.getMatrixAt(i, m4); ESCONDIDAS.set(i, m4); copas.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); } });
  ESCONDIDAS.forEach((m4, i) => { if (!agoraEsc.has(i)) { mudouC = true; copas.setMatrixAt(i, m4); ESCONDIDAS.delete(i); } });
  if (mudouC) copas.instanceMatrix.needsUpdate = true;
  // minimapa girando com o carro
  const W = mini.width, kx = miniImg.width / TW;
  mctx.clearRect(0, 0, W, W); mctx.save();
  mctx.beginPath(); mctx.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2); mctx.clip();
  mctx.fillStyle = '#4b6b37'; mctx.fillRect(0, 0, W, W);
  mctx.translate(W / 2, W / 2); mctx.rotate(-Math.PI / 2 - Math.atan2(Math.cos(C.a), Math.sin(C.a)));
  const z0 = 1.7;
  mctx.scale(z0, z0);
  if (miniImg.complete) mctx.drawImage(miniImg, -(C.x - T.x0) * kx, -(C.z - T.z0) * kx);
  TOP.forEach((l) => { if (l.st !== 'livre') return; mctx.fillStyle = '#22c55e'; mctx.beginPath(); mctx.arc((l.x - C.x) * kx, (l.z - C.z) * kx, 4, 0, Math.PI * 2); mctx.fill(); });
  mctx.restore();
  mctx.fillStyle = '#fff'; mctx.strokeStyle = '#0f172a'; mctx.lineWidth = 2;
  mctx.beginPath(); mctx.moveTo(W / 2, W / 2 - 9); mctx.lineTo(W / 2 + 7, W / 2 + 7); mctx.lineTo(W / 2, W / 2 + 3); mctx.lineTo(W / 2 - 7, W / 2 + 7); mctx.closePath(); mctx.fill(); mctx.stroke();
}
function entrarCarro() {
  dirigindo = true; ctl.enabled = false; voo = null;
  const ent = 34;
  C.x = P.portaria[0] + Math.sin(angPort) * ent; C.z = P.portaria[1] + Math.cos(angPort) * ent; C.a = angPort; C.v = 0; C.s = 0;
  carro.visible = true; carro.position.set(C.x, 0, C.z);
  cam.position.set(C.x - Math.sin(C.a) * 30, 14, C.z - Math.cos(C.a) * 30);
  document.body.classList.add('dirigindo');
  $('#painel').hidden = true; $('#hud').hidden = false; $('#dica').classList.add('fora');
}
function sairCarro() {
  dirigindo = false; carro.visible = false; ctl.enabled = true;
  ctl.target.set(C.x, 0, C.z);
  document.body.classList.remove('dirigindo');
  $('#painel').hidden = false; $('#hud').hidden = true;
}
$('#btCarro').onclick = () => (dirigindo ? sairCarro() : entrarCarro());
$('#btSairCarro').onclick = sairCarro;
window.__lab = { entrarCarro, sairCarro, teclas, abrirLote, LOTES, TOP, aplicar, C };

// abertura: desce do céu sobre o mapa
await sleep(400);
await voar([lagoC[0] - 520, 640, lagoC[1] - 760], [lagoC[0] + 60, 0, lagoC[1] - 60], 3600);
