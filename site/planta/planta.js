import * as THREE from 'three/webgpu';
import { pass, mrt, output, normalView, velocity, packNormalToRGB, unpackRGBToNormal, sample, vec4, float, screenUV, length, smoothstep, saturation } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { $, $$, h, sleep, brl, type, toast, ICON } from '/assets/lab.js';

const Q = new URLSearchParams(location.search);
const LITE = Q.has('lite');
const VEL = +(Q.get('vel') || 1);

// ---------- renderizador ----------
const cvs = $('#c');
const r = new THREE.WebGPURenderer({ canvas: cvs, antialias: LITE });
r.setPixelRatio(Math.min(devicePixelRatio, LITE ? 1 : 1.5));
r.toneMapping = THREE.ACESFilmicToneMapping;
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
await r.init();
document.body.dataset.motor = r.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';

const cena = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 2000);
const ctl = new OrbitControls(cam, cvs);
ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * 0.47; ctl.minDistance = 4; ctl.maxDistance = 90;

let rng = 7;
const rnd = () => { rng = (rng * 16807) % 2147483647; return (rng - 1) / 2147483646; };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const quica = (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; };

// ---------- luz: HDRI + sol ----------
const hdr = await new HDRLoader().loadAsync('/loteamento/media/kloofendal_48d_partly_cloudy_puresky.hdr');
hdr.mapping = THREE.EquirectangularReflectionMapping;
cena.environment = hdr; cena.background = hdr; cena.backgroundBlurriness = 0.05;
const sol = new THREE.DirectionalLight(0xfff1dc, 4.6);
sol.position.set(-14, 22, -10); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03; sol.shadow.radius = 2.2;
Object.assign(sol.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 });
sol.target.position.set(0, 0, 0.5);
cena.add(sol, sol.target);
const hemi = new THREE.HemisphereLight(0xe8f0ff, 0x6a6150, 0.25); cena.add(hemi);

// ---------- texturas desenhadas ----------
function tela(S, f) { const c = document.createElement('canvas'); c.width = c.height = S; f(c.getContext('2d'), S); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const TX = {
  madeira: tela(1024, (g, S) => {
    const n = 8, hh = S / n;
    for (let i = 0; i < n; i++) {
      let x = -rnd() * 300;
      while (x < S) {
        const w = 260 + rnd() * 260, l = 52 + rnd() * 12, sat = 32 + rnd() * 10;
        g.fillStyle = `hsl(30,${sat}%,${l}%)`; g.fillRect(x, i * hh, w, hh);
        for (let k = 0; k < 26; k++) { g.strokeStyle = `hsla(28,40%,${l - 12 - rnd() * 10}%,.25)`; g.lineWidth = 0.6 + rnd(); g.beginPath(); const y = i * hh + rnd() * hh; g.moveTo(x, y); g.bezierCurveTo(x + w * 0.3, y + (rnd() - 0.5) * 8, x + w * 0.7, y + (rnd() - 0.5) * 8, x + w, y); g.stroke(); }
        g.fillStyle = 'rgba(40,25,10,.35)'; g.fillRect(x, i * hh, 2, hh);
        x += w;
      }
      g.fillStyle = 'rgba(40,25,10,.3)'; g.fillRect(0, i * hh, S, 2);
    }
  }),
  porc: tela(512, (g, S) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const l = 88 + rnd() * 3; g.fillStyle = `hsl(36,10%,${l}%)`; g.fillRect(i * S / 2, j * S / 2, S / 2, S / 2);
      for (let k = 0; k < 7; k++) { g.strokeStyle = `hsla(30,8%,${l - 14}%,.18)`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); let x = i * S / 2 + rnd() * S / 2, y = j * S / 2; g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (rnd() - 0.4) * 50; y += S / 12; g.lineTo(x, y); } g.stroke(); }
    }
    g.fillStyle = 'rgba(120,110,100,.45)'; g.fillRect(0, 0, S, 2); g.fillRect(0, S / 2, S, 2); g.fillRect(0, 0, 2, S); g.fillRect(S / 2, 0, 2, S);
  }),
  conc: tela(512, (g, S) => { g.fillStyle = '#b9b5ae'; g.fillRect(0, 0, S, S); for (let i = 0; i < 16000; i++) { const v = 150 + rnd() * 70 | 0; g.fillStyle = `rgba(${v},${v - 3},${v - 8},.3)`; g.fillRect(rnd() * S, rnd() * S, 2, 2); } g.fillStyle = 'rgba(90,85,80,.35)'; g.fillRect(0, 0, S, 3); g.fillRect(0, 0, 3, S); }),
  grama: tela(512, (g, S) => { g.fillStyle = '#5f8a3c'; g.fillRect(0, 0, S, S); for (let i = 0; i < 26000; i++) { g.fillStyle = `hsla(${85 + rnd() * 30},${40 + rnd() * 20}%,${26 + rnd() * 22}%,.55)`; g.fillRect(rnd() * S, rnd() * S, 1.5, 3 + rnd() * 3); } }),
  marmore: tela(512, (g, S) => { g.fillStyle = '#f2f0ec'; g.fillRect(0, 0, S, S); for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(120,115,110,${0.08 + rnd() * 0.2})`; g.lineWidth = 0.6 + rnd() * 2.4; g.beginPath(); let x = rnd() * S, y = 0; g.moveTo(x, y); while (y < S) { x += (rnd() - 0.5) * 60; y += 20 + rnd() * 30; g.lineTo(x, y); } g.stroke(); } }),
  pedra: tela(512, (g, S) => { let y = 0; while (y < S) { const hh = 14 + rnd() * 22; let x = -rnd() * 60; while (x < S) { const w = 40 + rnd() * 120, l = 46 + rnd() * 22; g.fillStyle = `hsl(${28 + rnd() * 12},${10 + rnd() * 10}%,${l}%)`; g.fillRect(x + 1, y + 1, w - 2, hh - 2); x += w; } y += hh; } }),
  asfalto: tela(512, (g, S) => { g.fillStyle = '#3b3e43'; g.fillRect(0, 0, S, S); for (let i = 0; i < 30000; i++) { const v = 40 + rnd() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v + 4},.5)`; g.fillRect(rnd() * S, rnd() * S, 1.5, 1.5); } }),
};
TX.reboco = tela(512, (g, S) => { g.fillStyle = '#f4f1ec'; g.fillRect(0, 0, S, S); for (let i = 0; i < 40000; i++) { const v = 225 + rnd() * 30 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 6},.35)`; g.fillRect(rnd() * S, rnd() * S, 1.4, 1.4); } });
TX.canjiquinha = tela(512, (g, S) => { g.fillStyle = '#4a4036'; g.fillRect(0, 0, S, S); let x = 0; while (x < S) { const w = 6 + rnd() * 16; let y = -rnd() * 40; while (y < S) { const hh = 30 + rnd() * 70, l = 52 + rnd() * 26; g.fillStyle = `hsl(${30 + rnd() * 14},${12 + rnd() * 14}%,${l}%)`; g.fillRect(x + 1, y + 1, w - 2, hh - 2); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 1, y + 1, 1.5, hh - 2); y += hh; } x += w; } });
TX.deck = TX.madeira;
const uvMundo = (geo, tile) => { const p = geo.attributes.position, u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / tile, p.getY(i) / tile); return geo; };

// ---------- materiais ----------
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
const M = {
  parede: std(0xf6f3ee, { map: TX.reboco, roughness: 0.92 }),
  pedraF: std(0xffffff, { map: TX.canjiquinha, roughness: 0.85 }),
  grafite: std(0x34373c, { roughness: 0.55, metalness: 0.15 }),
  madeiraPiso: std(0xffffff, { map: TX.madeira, roughness: 0.55 }),
  porc: std(0xffffff, { map: TX.porc, roughness: 0.25 }),
  conc: std(0xffffff, { map: TX.conc, roughness: 0.9 }),
  deck: std(0xc9a37e, { map: TX.deck, roughness: 0.7 }),
  grama: std(0x93a07f, { map: TX.grama, roughness: 1 }),
  pedra: std(0xffffff, { map: TX.pedra, roughness: 0.9 }),
  asfalto: std(0xffffff, { map: TX.asfalto, roughness: 0.95 }),
  calcada: std(0xc9c4bb, { map: TX.conc, roughness: 0.9 }),
  laje: std(0xe9e6df, { roughness: 0.9 }),
  madeira: std(0x7a5236, { roughness: 0.5 }),
  madeiraClara: std(0xc9a47c, { roughness: 0.55 }),
  laca: std(0xf2efe9, { roughness: 0.35 }),
  lacaVerde: std(0x6b7d63, { roughness: 0.4 }),
  preto: std(0x1c1c1e, { roughness: 0.4, metalness: 0.4 }),
  metal: std(0xc0c3c7, { roughness: 0.25, metalness: 0.9 }),
  tecido: std(0xd5cec1, { roughness: 1 }),
  tecidoAzul: std(0x384656, { roughness: 1 }),
  tecidoCaramelo: std(0xb59674, { roughness: 1 }),
  couro: std(0x8a5a3b, { roughness: 0.55 }),
  lencol: std(0xfaf8f4, { roughness: 1 }),
  manta: std(0x8f9d84, { roughness: 1 }),
  mantaAzul: std(0x6d8aa6, { roughness: 1 }),
  tapete: std(0xe6ded0, { roughness: 1 }),
  tapete2: std(0x9d8f7c, { roughness: 1 }),
  tapete3: std(0xc9b8d8, { roughness: 1 }),
  marmore: std(0xffffff, { map: TX.marmore, roughness: 0.18 }),
  granito: std(0x232325, { roughness: 0.2, metalness: 0.1 }),
  louca: std(0xffffff, { roughness: 0.12 }),
  vidro: new THREE.MeshPhysicalMaterial({ color: 0xd7e7ee, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false }),
  esquadria: std(0x2a2d31, { roughness: 0.35, metalness: 0.6 }),
  telaTv: std(0x0b0d10, { roughness: 0.15, metalness: 0.3, emissive: 0x1d3a5f, emissiveIntensity: 0 }),
  luz: new THREE.MeshStandardMaterial({ color: 0xfff3dc, emissive: 0xffd9a3, emissiveIntensity: 0.4 }),
  agua: new THREE.MeshPhysicalMaterial({ color: 0x2fb6d8, roughness: 0.04, transparent: true, opacity: 0.82, emissive: 0x0a5f7a, emissiveIntensity: 0.15 }),
  azulejo: std(0x9fd6e6, { roughness: 0.3 }),
  muro: std(0xd9d3c8, { roughness: 0.95 }),
  tijolo: std(0x8c4a32, { roughness: 0.9 }),
  pneu: std(0x141414, { roughness: 0.92 }),
};
M.vidro.envMapIntensity = 1.6;

// ---------- auxiliares de malha ----------
function caixa(g, w, hh, d, m, x = 0, y = 0, z = 0, raio = 0) {
  const geo = raio ? new RoundedBoxGeometry(w, hh, d, 3, Math.min(raio, w / 2, hh / 2, d / 2)) : new THREE.BoxGeometry(w, hh, d);
  const ms = new THREE.Mesh(geo, m); ms.position.set(x, y + hh / 2, z); ms.castShadow = ms.receiveShadow = true; g.add(ms); return ms;
}
function cil(g, rt, rb, hh, m, x = 0, y = 0, z = 0, seg = 24) { const ms = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, hh, seg), m); ms.position.set(x, y + hh / 2, z); ms.castShadow = ms.receiveShadow = true; g.add(ms); return ms; }
const W = (x, z) => [4.5 - x, z - 7]; // planta (x, z) → mundo

// ---------- folhagem (cachos de folhas com transparência) ----------
const folhaTex = tela(512, (g, S) => {
  g.clearRect(0, 0, S, S);
  g.fillStyle = '#6e6e6e'; g.fillRect(S * 0.8, 0, S * 0.2, S * 0.2);
  const cx = S * 0.375, cy = S * 0.625, R = S * 0.36;
  for (let i = 0; i < 900; i++) {
    const a = rnd() * Math.PI * 2, d = Math.pow(rnd(), 0.7) * R, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.92;
    const L = 52 + (1 - d / R) * 30 + rnd() * 16, hue = 70 + rnd() * 50;
    g.save(); g.translate(x, y); g.rotate(rnd() * Math.PI * 2); g.fillStyle = `hsl(${hue},${18 + rnd() * 16}%,${L}%)`;
    g.beginPath(); g.ellipse(0, 0, 9 + rnd() * 7, 3.6 + rnd() * 2.2, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
});
folhaTex.wrapS = folhaTex.wrapT = THREE.ClampToEdgeWrapping;
const copaGeo = (() => {
  const partes = [], o = new THREE.Object3D(), N = 40, v = new THREE.Vector3();
  const fim = (gg, miolo) => { const p = gg.attributes.position, n = gg.attributes.normal, cor = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = miolo ? 0.42 : 0.5 + 0.5 * THREE.MathUtils.clamp((v.y + 1.1) / 2.2, 0, 1); cor.set([k, k, k], i * 3); v.normalize(); n.setXYZ(i, v.x, v.y * 0.8 + 0.2, v.z); } gg.setAttribute('color', new THREE.BufferAttribute(cor, 3)); return gg; };
  const m = new THREE.IcosahedronGeometry(0.7, 2), mu = m.attributes.uv; for (let i = 0; i < mu.count; i++) mu.setXY(i, 0.86 + rnd() * 0.1, 0.86 + rnd() * 0.1); partes.push(fim(m, true));
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) / N) * 1.75, rr = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, dir = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr).normalize();
    const q = new THREE.PlaneGeometry(1.15, 1.15).toNonIndexed(), qu = q.attributes.uv; for (let j = 0; j < qu.count; j++) qu.setXY(j, qu.getX(j) * 0.75, qu.getY(j) * 0.75);
    o.position.copy(dir).multiplyScalar(0.6 + rnd() * 0.16); o.lookAt(dir.clone().multiplyScalar(3)); o.rotateZ(rnd() * 6.28); o.updateMatrix(); q.applyMatrix4(o.matrix); partes.push(fim(q, false));
  }
  return mergeGeometries(partes);
})();
const folhaM = (cor) => new THREE.MeshStandardMaterial({ color: cor, map: folhaTex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.8 });
const FOLHA = { arvore: folhaM(0x4f7d33), vaso: folhaM(0x3f7a3a), florida: folhaM(0xd27bb8) };
function arvore(x, z, s = 1, m = FOLHA.arvore) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  cil(g, 0.12 * s, 0.2 * s, 2.6 * s, M.madeira, 0, 0, 0, 10);
  [[0, 3.6, 0, 1.9], [0.9, 3.1, 0.4, 1.3], [-0.8, 3.2, -0.3, 1.4], [0.2, 4.3, -0.6, 1.2]].forEach(([a, b, c, k]) => { const cp = new THREE.Mesh(copaGeo, m); cp.position.set(a * s, b * s, c * s); cp.scale.setScalar(k * s); cp.rotation.y = rnd() * 6; cp.castShadow = true; g.add(cp); });
  cena.add(g); return g;
}

// ---------- terreno, rua e vizinhança ----------
{
  const grama = new THREE.Mesh(uvMundo(new THREE.PlaneGeometry(240, 240), 3), M.grama); grama.rotation.x = -Math.PI / 2; grama.position.y = -0.02; grama.receiveShadow = true; cena.add(grama);
  const rua = new THREE.Mesh(uvMundo(new THREE.PlaneGeometry(240, 8), 4), M.asfalto); rua.rotation.x = -Math.PI / 2; rua.position.set(0, 0.0, -18.5); rua.receiveShadow = true; cena.add(rua);
  const g = new THREE.Group(); cena.add(g);
  caixa(g, 240, 0.16, 2.2, M.calcada, 0, 0, -13.4); caixa(g, 240, 0.18, 0.18, M.laje, 0, 0, -14.5);
  for (let x = -110; x < 110; x += 6) caixa(g, 2.6, 0.012, 0.14, M.lencol, x, 0.005, -18.5);
  // acesso da garagem e caminho da porta
  const [gx] = W(2.6, 0), [px] = W(6.7, 0);
  caixa(g, 5.2, 0.04, 5, M.conc, gx, 0, -9.5);
  for (let i = 0; i < 6; i++) caixa(g, 1.0, 0.05, 0.5, M.pedra, px, 0, -11.6 + i * 0.85);
  // muros laterais e do fundo
  const [mxE] = W(-1.5, 0), [mxD] = W(10.5, 0);
  caixa(g, 0.18, 1.9, 22, M.muro, mxE, 0, 2); caixa(g, 0.18, 1.9, 22, M.muro, mxD, 0, 2); caixa(g, 12.2, 1.9, 0.18, M.muro, 0, 0, 13);
  // vizinhos
  [[-14.5, 0x1c1917], [14.5, 0x334155]].forEach(([vx, cj], k) => {
    const v = new THREE.Group(); v.position.set(vx, 0, 2); cena.add(v);
    caixa(v, 8.6, 3, 12, M.parede, 0, 0, 0); caixa(v, 8.6, 2.9, 9, M.parede, k ? -0.5 : 0.5, 3, 0.8); caixa(v, 9.2, 0.25, 12.6, M.laje, 0, 2.95, 0); caixa(v, 9.0, 0.3, 9.6, M.laje, k ? -0.5 : 0.5, 5.9, 0.8);
    const vd = std(cj, { roughness: 0.1, metalness: 0.4 });
    caixa(v, 3.4, 2.1, 0.05, vd, k ? -2.2 : 2.2, 0.4, -6.02); caixa(v, 5.4, 1.6, 0.05, vd, 0, 3.8, -3.72);
    caixa(v, 5, 0.04, 5, M.conc, k ? 1.6 : -1.6, -2, -8.5);
    for (let i = 0; i < 9; i++) caixa(v, 0.08, 2.6, 0.12, M.madeira, (k ? -3.9 : 2.2) + i * 0.2, 3.15, -3.75);
    caixa(v, 3.2, 2.3, 0.06, M.grafite, k ? 1.6 : -1.6, 0, -6.03);
    arvore(vx + (k ? 3 : -3), -9.5, 0.9);
  });
  arvore(W(10.2, -6.4)[0], W(10.2, -6.4)[1], 0.72, FOLHA.florida);
  arvore(W(-0.6, 19.2)[0], W(-0.6, 19.2)[1], 1.0);
  arvore(-21, 6, 1.2); arvore(22, 9, 1.1); arvore(-28, -10, 1.0); arvore(27, -10, 1.15);
  for (let i = 0; i < 7; i++) { const [bx, bz] = W(0.3 + i * 0.75, -0.4); const b = new THREE.Mesh(copaGeo, FOLHA.vaso); b.position.set(bx, 0.42, bz - 0.3); b.scale.set(0.5, 0.42, 0.5); b.castShadow = true; }
}

// ---------- a casa (modelo único: gera a planta 2D e o 3D) ----------
const H = 2.85, LAJE = 0.18, Y2 = H + LAJE;
const PISOS = [
  {
    nome: 'Térreo', y: 0,
    comodos: [
      { n: 'Garagem', x: 0, z: 0, w: 5.2, d: 5.4, p: 'conc' },
      { n: 'Hall', x: 5.2, z: 0, w: 3.8, d: 3.2, p: 'porc' },
      { n: 'Lavabo', x: 5.2, z: 3.2, w: 1.8, d: 2.2, p: 'porc' },
      { n: 'Escada', x: 7, z: 3.2, w: 2, d: 4.2, p: 'porc', esc: true },
      { n: 'Circulação', x: 5.2, z: 5.4, w: 1.8, d: 2, p: 'porc', sem: true },
      { n: 'Estar', x: 0, z: 5.4, w: 5.2, d: 4.2, p: 'madeiraPiso' },
      { n: 'Jantar', x: 0, z: 9.6, w: 5.2, d: 4.4, p: 'madeiraPiso' },
      { n: 'Cozinha', x: 5.2, z: 7.4, w: 3.8, d: 3.8, p: 'porc' },
      { n: 'Serviço', x: 5.2, z: 11.2, w: 3.8, d: 2.8, p: 'porc' },
    ],
    aberturas: [
      { e: 'z', v: 0, a: 0.15, b: 5.05, t: 'vao' },
      { e: 'z', v: 0, a: 6.15, b: 7.2, t: 'porta', s: 1 },
      { e: 'z', v: 0, a: 7.6, b: 8.7, t: 'janela' },
      { e: 'x', v: 5.2, a: 1.1, b: 1.9, t: 'porta', s: -1 },
      { e: 'z', v: 5.4, a: 5.5, b: 6.3, t: 'porta', s: -1 },
      { e: 'z', v: 3.2, a: 7.05, b: 8.95, t: 'vao' },
      { e: 'x', v: 5.2, a: 5.45, b: 11.15, t: 'vao' },
      { e: 'z', v: 7.4, a: 5.25, b: 6.95, t: 'vao' },
      { e: 'z', v: 9.6, a: 0.1, b: 5.1, t: 'vao' },
      { e: 'z', v: 11.2, a: 7.5, b: 8.3, t: 'porta', s: 1 },
      { e: 'x', v: 0, a: 6.0, b: 8.6, t: 'janela' },
      { e: 'x', v: 0, a: 10.4, b: 12.4, t: 'janela' },
      { e: 'z', v: 14, a: 0.4, b: 4.8, t: 'vidro' },
      { e: 'x', v: 9, a: 8.1, b: 9.9, t: 'janela' },
      { e: 'z', v: 14, a: 6.0, b: 7.3, t: 'janela' },
      { e: 'x', v: 9, a: 12.2, b: 13.05, t: 'porta', s: -1 },
    ],
  },
  {
    nome: 'Superior', y: Y2,
    comodos: [
      { n: 'Suíte', x: 0, z: 0, w: 5.2, d: 4.6, p: 'madeiraPiso' },
      { n: 'Varanda', x: 0, z: -1.4, w: 5.2, d: 1.4, p: 'deck', fora: true },
      { n: 'Closet', x: 0, z: 4.6, w: 2.2, d: 2.2, p: 'madeiraPiso' },
      { n: 'Banho suíte', x: 2.2, z: 4.6, w: 3, d: 2.2, p: 'porc' },
      { n: 'Quarto 2', x: 0, z: 6.8, w: 5.2, d: 3.6, p: 'madeiraPiso' },
      { n: 'Quarto 3', x: 0, z: 10.4, w: 5.2, d: 3.6, p: 'madeiraPiso' },
      { n: 'Sala íntima', x: 5.2, z: 0, w: 3.8, d: 3.2, p: 'madeiraPiso' },
      { n: 'Circulação', x: 5.2, z: 3.2, w: 1.8, d: 4.2, p: 'madeiraPiso', sem: true },
      { n: 'Escada', x: 7, z: 3.2, w: 2, d: 4.2, p: 'vazio', esc: true },
      { n: 'Circulação', x: 5.2, z: 7.4, w: 3.8, d: 1.4, p: 'madeiraPiso', sem: true },
      { n: 'Circulação', x: 5.2, z: 8.8, w: 1.8, d: 2.4, p: 'madeiraPiso', sem: true },
      { n: 'Banho', x: 7, z: 8.8, w: 2, d: 2.4, p: 'porc' },
      { n: 'Escritório', x: 5.2, z: 11.2, w: 3.8, d: 2.8, p: 'madeiraPiso' },
    ],
    aberturas: [
      { e: 'z', v: 0, a: 0.5, b: 4.7, t: 'vidro' },
      { e: 'x', v: 0, a: 1.5, b: 3.2, t: 'janela' },
      { e: 'x', v: 5.2, a: 3.55, b: 4.4, t: 'porta', s: -1 },
      { e: 'z', v: 4.6, a: 0.5, b: 1.7, t: 'vao' },
      { e: 'x', v: 2.2, a: 5.5, b: 6.3, t: 'porta', s: 1 },
      { e: 'x', v: 0, a: 5.0, b: 6.4, t: 'alta' },
      { e: 'x', v: 5.2, a: 7.55, b: 8.4, t: 'porta', s: -1 },
      { e: 'x', v: 0, a: 7.6, b: 9.6, t: 'janela' },
      { e: 'x', v: 5.2, a: 10.45, b: 11.15, t: 'porta', s: -1 },
      { e: 'z', v: 14, a: 1.0, b: 4.0, t: 'janela' },
      { e: 'x', v: 0, a: 11.6, b: 13.2, t: 'janela' },
      { e: 'z', v: 3.2, a: 5.25, b: 6.95, t: 'vao' },
      { e: 'z', v: 0, a: 5.9, b: 8.4, t: 'janela' },
      { e: 'x', v: 7, a: 3.2, b: 7.4, t: 'guarda' },
      { e: 'z', v: 3.2, a: 7.0, b: 9.0, t: 'guarda' },
      { e: 'z', v: 7.4, a: 5.25, b: 8.95, t: 'vao' },
      { e: 'x', v: 9, a: 4.2, b: 6.6, t: 'janela' },
      { e: 'z', v: 8.8, a: 5.25, b: 6.95, t: 'vao' },
      { e: 'x', v: 7, a: 9.4, b: 10.2, t: 'porta', s: 1 },
      { e: 'x', v: 9, a: 9.4, b: 10.6, t: 'alta' },
      { e: 'z', v: 11.2, a: 5.6, b: 6.45, t: 'porta', s: 1 },
      { e: 'z', v: 14, a: 6.0, b: 8.4, t: 'janela' },
    ],
  },
];
const fx = (v) => +v.toFixed(2);
function paredesDe(p) {
  const L = {};
  const add = (k, a, b) => (L[k] = L[k] || []).push([fx(a), fx(b)]);
  p.comodos.forEach((c) => { if (c.fora) return; add(`z|${fx(c.z)}`, c.x, c.x + c.w); add(`z|${fx(c.z + c.d)}`, c.x, c.x + c.w); add(`x|${fx(c.x)}`, c.z, c.z + c.d); add(`x|${fx(c.x + c.w)}`, c.z, c.z + c.d); });
  const res = [];
  for (const k in L) {
    const [e, vs] = k.split('|'), v = +vs;
    const m = []; L[k].sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { if (m.length && a <= m[m.length - 1][1] + 0.001) m[m.length - 1][1] = Math.max(m[m.length - 1][1], b); else m.push([a, b]); });
    const ext = e === 'z' ? v === 0 || v === 14 : v === 0 || v === 9;
    m.forEach(([a, b]) => {
      const ab = p.aberturas.filter((o) => o.e === e && Math.abs(o.v - v) < 0.01 && o.b > a && o.a < b).sort((o1, o2) => o1.a - o2.a);
      let cur = a;
      ab.forEach((o) => { const oa = Math.max(o.a, a), ob = Math.min(o.b, b); if (oa > cur + 0.01) res.push({ e, v, a: cur, b: oa, ext, t: 'cheia' }); res.push({ e, v, a: oa, b: ob, ext, t: o.t, o }); cur = ob; });
      if (cur < b - 0.01) res.push({ e, v, a: cur, b, ext, t: 'cheia' });
    });
  }
  return res;
}

// ---------- móveis (frente para +z local, origem no piso, no centro) ----------
function carroG(cor) {
  const g = new THREE.Group();
  const pint = new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.3, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.05 });
  const vid = new THREE.MeshPhysicalMaterial({ color: 0x0a1015, roughness: 0.04, metalness: 0.4 });
  const lado = (sh, larg, bev) => new THREE.ExtrudeGeometry(sh, { depth: larg, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 16 }).translate(0, 0, -larg / 2).rotateY(-Math.PI / 2);
  const add = (geo, m) => { const ms = new THREE.Mesh(geo, m); ms.castShadow = ms.receiveShadow = true; g.add(ms); return ms; };
  const c = new THREE.Shape();
  c.moveTo(-2.3, 0.3); c.lineTo(-1.88, 0.3); c.lineTo(-1.88, 0.38); c.absarc(-1.42, 0.38, 0.46, Math.PI, 0, true); c.lineTo(-0.96, 0.3); c.lineTo(0.98, 0.3); c.lineTo(0.98, 0.38); c.absarc(1.44, 0.38, 0.46, Math.PI, 0, true);
  c.lineTo(1.9, 0.3); c.lineTo(2.22, 0.32); c.quadraticCurveTo(2.38, 0.46, 2.34, 0.66); c.lineTo(2.2, 0.82); c.quadraticCurveTo(1.7, 0.94, 0.96, 0.98); c.lineTo(-1.42, 1.0); c.quadraticCurveTo(-2.12, 1.0, -2.3, 0.86); c.lineTo(-2.36, 0.5); c.closePath();
  add(lado(c, 1.72, 0.07), pint);
  const v = new THREE.Shape(); v.moveTo(0.98, 0.97); v.quadraticCurveTo(0.55, 1.2, 0.18, 1.43); v.lineTo(-0.98, 1.45); v.quadraticCurveTo(-1.38, 1.22, -1.66, 0.99); v.closePath();
  add(lado(v, 1.48, 0.06), vid);
  const t = new THREE.Shape(); t.moveTo(0.12, 1.43); t.lineTo(-0.94, 1.45); t.lineTo(-0.9, 1.5); t.lineTo(0.1, 1.48); t.closePath(); add(lado(t, 1.5, 0.05), pint);
  [[-0.9, 1.44], [0.9, 1.44], [-0.9, -1.42], [0.9, -1.42]].forEach(([x, z]) => { const p = add(new THREE.CylinderGeometry(0.36, 0.36, 0.27, 28).rotateZ(Math.PI / 2), M.pneu); p.position.set(x, 0.36, z); const a = add(new THREE.CylinderGeometry(0.23, 0.23, 0.28, 20).rotateZ(Math.PI / 2), M.metal); a.position.set(x, 0.36, z); });
  [-0.64, 0.64].forEach((x) => add(new RoundedBoxGeometry(0.44, 0.12, 0.1, 2, 0.04).translate(x, 0.74, 2.27), M.luz));
  return g;
}
function plantaG(hh = 1.2) {
  const g = new THREE.Group();
  cil(g, 0.24, 0.19, 0.45, std(0xd8d2c7, { roughness: 0.6 }), 0, 0, 0, 20);
  cil(g, 0.025, 0.03, hh * 0.5, M.madeira, 0, 0.4, 0, 6);
  const k = hh * 0.42; [[0, hh * 0.78, 0, 1], [0.12, hh * 0.62, 0.08, 0.75], [-0.1, hh * 0.92, -0.06, 0.7]].forEach(([x, y, z, s]) => { const cp = new THREE.Mesh(copaGeo, FOLHA.vaso); cp.position.set(x, y, z); cp.scale.setScalar(k * s); cp.rotation.y = rnd() * 6; cp.castShadow = true; g.add(cp); });
  return g;
}
const MOV = {
  carro: (o) => carroG(o.cor),
  planta: (o) => plantaG(o.h || 1.2),
  tapete: (o) => { const g = new THREE.Group(); caixa(g, o.w, 0.015, o.d, M[o.cor || 'tapete'], 0, 0.005, 0, 0.005); return g; },
  sofa: (o) => {
    const g = new THREE.Group(), w = o.w || 2.6;
    caixa(g, w, 0.12, 0.95, M.preto, 0, 0.05, 0); caixa(g, w, 0.28, 0.95, M.tecido, 0, 0.14, 0, 0.06);
    for (let i = 0; i < 3; i++) caixa(g, (w - 0.3) / 3 - 0.02, 0.16, 0.66, M.tecido, -w / 2 + 0.15 + ((w - 0.3) / 3) * (i + 0.5), 0.42, 0.1, 0.07);
    caixa(g, w, 0.45, 0.24, M.tecido, 0, 0.38, -0.36, 0.08); caixa(g, 0.16, 0.26, 0.95, M.tecido, -w / 2 + 0.08, 0.42, 0, 0.06); caixa(g, 0.16, 0.26, 0.95, M.tecido, w / 2 - 0.08, 0.42, 0, 0.06);
    [-w / 2 + 0.5, w / 2 - 0.5].forEach((x, i) => { const al = caixa(g, 0.44, 0.4, 0.14, i ? M.tecidoCaramelo : M.tecidoAzul, x, 0.56, -0.18, 0.06); al.rotation.x = -0.25; });
    return g;
  },
  poltrona: () => { const g = new THREE.Group(); caixa(g, 0.78, 0.24, 0.78, M.couro, 0, 0.2, 0, 0.06); caixa(g, 0.78, 0.5, 0.14, M.couro, 0, 0.34, -0.32, 0.06); caixa(g, 0.1, 0.24, 0.7, M.couro, -0.36, 0.42, 0, 0.04); caixa(g, 0.1, 0.24, 0.7, M.couro, 0.36, 0.42, 0, 0.04); [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]].forEach(([x, z]) => cil(g, 0.02, 0.015, 0.2, M.madeira, x, 0, z, 8)); return g; },
  mesaCentro: () => { const g = new THREE.Group(); cil(g, 0.48, 0.48, 0.05, M.marmore, -0.18, 0.34, 0, 40); cil(g, 0.08, 0.12, 0.34, M.preto, -0.18, 0, 0, 16); cil(g, 0.3, 0.3, 0.04, M.madeira, 0.42, 0.26, 0.12, 32); cil(g, 0.06, 0.08, 0.26, M.preto, 0.42, 0, 0.12, 12); caixa(g, 0.24, 0.05, 0.18, M.tecidoAzul, -0.2, 0.39, 0.05); cil(g, 0.05, 0.04, 0.14, M.louca, -0.4, 0.39, -0.1, 14); return g; },
  rack: (o) => { const g = new THREE.Group(), w = o.w || 2.4; caixa(g, w, 0.42, 0.42, M.madeira, 0, 0.12, 0, 0.02); caixa(g, w - 0.04, 0.1, 0.38, M.preto, 0, 0, 0); caixa(g, 1.45, 0.84, 0.05, M.preto, 0, 1.05, -0.12, 0.015); caixa(g, 1.4, 0.79, 0.01, M.telaTv, 0, 1.075, -0.09); caixa(g, 0.9, 0.06, 0.08, M.preto, 0, 0.56, 0.05); return g; },
  luminaria: () => { const g = new THREE.Group(); cil(g, 0.15, 0.15, 0.03, M.preto, 0, 0, 0, 20); cil(g, 0.015, 0.015, 1.45, M.preto, 0, 0, 0, 8); cil(g, 0.12, 0.2, 0.26, M.lencol, 0, 1.45, 0, 24); const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), M.luz); b.position.y = 1.5; g.add(b); return g; },
  mesaJantar: (o) => {
    const g = new THREE.Group(), w = o.w || 2.2, d = o.d || 1.0;
    caixa(g, w, 0.05, d, o.ext ? M.madeiraClara : M.madeira, 0, 0.72, 0, 0.02);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => caixa(g, 0.06, 0.72, 0.06, M.preto, a * (w / 2 - 0.15), 0, b * (d / 2 - 0.12)));
    const cad = (x, z, ry) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; caixa(c, 0.46, 0.06, 0.46, o.ext ? M.tecidoCaramelo : M.tecido, 0, 0.44, 0, 0.03); caixa(c, 0.46, 0.46, 0.05, M.madeira, 0, 0.5, -0.22, 0.02); [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([a, b]) => cil(c, 0.018, 0.015, 0.44, M.preto, a, 0, b, 6)); c.traverse((m) => { m.castShadow = true; }); g.add(c); };
    const n = o.n || 6, por = (n - 2) / 2;
    for (let i = 0; i < por; i++) { const x = -w / 2 + (w / por) * (i + 0.5); cad(x, -d / 2 - 0.2, 0); cad(x, d / 2 + 0.2, Math.PI); }
    cad(-w / 2 - 0.22, 0, Math.PI / 2); cad(w / 2 + 0.22, 0, -Math.PI / 2);
    cil(g, 0.12, 0.08, 0.16, M.louca, 0, 0.77, 0, 20); const fl = new THREE.Mesh(copaGeo, FOLHA.florida); fl.position.set(0, 1.0, 0); fl.scale.setScalar(0.2); g.add(fl);
    return g;
  },
  pendente: (o) => { const g = new THREE.Group(); [-0.6, 0, 0.6].forEach((x) => { cil(g, 0.004, 0.004, 1.0, M.preto, x, (o.y || 1.75) + 0.2, 0, 4); const c = cil(g, 0.06, 0.16, 0.2, M.preto, x, o.y || 1.75, 0, 20); c.castShadow = false; const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), M.luz); b.position.set(x, (o.y || 1.75) + 0.02, 0); g.add(b); }); return g; },
  buffet: (o) => { const g = new THREE.Group(), w = o.w || 1.8; caixa(g, w, 0.75, 0.45, M.lacaVerde, 0, 0.1, 0, 0.02); caixa(g, w, 0.03, 0.47, M.madeira, 0, 0.85, 0); for (let i = 0; i < 4; i++) caixa(g, 0.012, 0.5, 0.01, M.metal, -w / 2 + (w / 4) * (i + 0.5), 0.3, 0.23); cil(g, 0.08, 0.06, 0.3, M.louca, -0.5, 0.88, 0, 16); return g; },
  bancada: (o) => {
    const g = new THREE.Group(), w = o.w || 3;
    caixa(g, w, 0.82, 0.6, o.gourmet ? M.preto : M.laca, 0, 0.08, -0.02, 0.01); caixa(g, w, 0.08, 0.6, M.preto, 0, 0, -0.04);
    caixa(g, w + 0.04, 0.04, 0.64, o.gourmet ? M.granito : M.marmore, 0, 0.9, 0);
    for (let i = 0; i < Math.round(w / 0.6); i++) caixa(g, 0.01, 0.6, 0.01, M.preto, -w / 2 + 0.6 * (i + 1), 0.2, 0.29);
    if (o.cuba !== false) { caixa(g, 0.6, 0.02, 0.4, M.metal, w * 0.2, 0.93, 0); cil(g, 0.015, 0.015, 0.32, M.metal, w * 0.2, 0.94, -0.25, 10); }
    if (!o.gourmet) { caixa(g, 0.7, 0.012, 0.5, M.granito, -w * 0.2, 0.94, 0.02); caixa(g, w, 0.7, 0.35, M.laca, 0, 1.55, -0.12, 0.01); caixa(g, w, 0.02, 0.33, M.luz, 0, 1.53, -0.12); }
    return g;
  },
  ilha: (o) => { const g = new THREE.Group(), w = o.w || 2.2; caixa(g, w, 0.84, 0.8, M.madeira, 0, 0.06, 0, 0.01); caixa(g, w + 0.3, 0.05, 1.0, M.marmore, 0, 0.9, 0, 0.01); caixa(g, 0.08, 0.06, 0.8, M.preto, 0, 0, 0); [-0.4, 0.4].forEach((x) => { cil(g, 0.12, 0.12, 0.1, M.louca, x, 0.95, 0.1, 20); }); return g; },
  banqueta: () => { const g = new THREE.Group(); cil(g, 0.2, 0.2, 0.06, M.couro, 0, 0.72, 0, 24); cil(g, 0.018, 0.018, 0.72, M.preto, 0, 0, 0, 8); cil(g, 0.2, 0.2, 0.012, M.preto, 0, 0.25, 0, 24); cil(g, 0.18, 0.2, 0.02, M.preto, 0, 0, 0, 24); return g; },
  geladeira: () => { const g = new THREE.Group(); caixa(g, 0.9, 1.9, 0.7, M.metal, 0, 0, 0, 0.03); caixa(g, 0.012, 1.7, 0.02, M.preto, 0, 0.1, 0.36); [-0.06, 0.06].forEach((x) => caixa(g, 0.02, 0.6, 0.04, M.preto, x, 0.9, 0.37)); return g; },
  lavadora: () => { const g = new THREE.Group(); caixa(g, 0.62, 0.86, 0.6, M.louca, 0, 0, 0, 0.03); cil(g, 0.2, 0.2, 0.03, M.esquadria, 0, 0.42, 0.3, 28).rotation.x = Math.PI / 2; caixa(g, 0.5, 0.06, 0.02, M.preto, 0, 0.74, 0.3); return g; },
  tanque: () => { const g = new THREE.Group(); caixa(g, 0.6, 0.85, 0.55, M.louca, 0, 0, 0, 0.03); caixa(g, 0.46, 0.03, 0.36, M.metal, 0, 0.84, 0.04); return g; },
  armario: (o) => { const g = new THREE.Group(), w = o.w || 2, hh = o.h || 2.3, d = o.d || 0.6; caixa(g, w, hh, d, M.laca, 0, 0, 0, 0.01); const n = Math.max(2, Math.round(w / 0.55)); for (let i = 1; i < n; i++) caixa(g, 0.008, hh - 0.1, 0.01, M.esquadria, -w / 2 + (w / n) * i, 0.05, d / 2); for (let i = 0; i < n; i++) caixa(g, 0.02, 0.5, 0.02, M.metal, -w / 2 + (w / n) * (i + 0.5) + (i % 2 ? -0.08 : 0.08), hh * 0.45, d / 2 + 0.015); return g; },
  aparador: (o) => { const g = new THREE.Group(), w = o.w || 1.4; caixa(g, w, 0.04, 0.38, M.madeira, 0, 0.8, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => caixa(g, 0.03, 0.8, 0.03, M.preto, a * (w / 2 - 0.04), 0, b * 0.15)); caixa(g, 0.7, 0.9, 0.03, M.metal, 0, 1.1, -0.17); cil(g, 0.07, 0.05, 0.26, M.louca, 0.45, 0.84, 0, 16); return g; },
  vaso: () => { const g = new THREE.Group(); caixa(g, 0.38, 0.4, 0.5, M.louca, 0, 0, 0.02, 0.15); caixa(g, 0.38, 0.34, 0.18, M.louca, 0, 0.36, -0.2, 0.06); caixa(g, 0.4, 0.03, 0.52, M.louca, 0, 0.4, 0.02, 0.012); return g; },
  cuba: (o) => { const g = new THREE.Group(), w = o.w || 0.9; caixa(g, w, 0.5, 0.48, M.madeira, 0, 0.35, 0, 0.01); caixa(g, w, 0.04, 0.5, M.marmore, 0, 0.85, 0); const n = o.dupla ? 2 : 1; for (let i = 0; i < n; i++) { const x = n === 1 ? 0 : (i ? 0.5 : -0.5); cil(g, 0.18, 0.15, 0.08, M.louca, x, 0.89, 0.02, 24); cil(g, 0.012, 0.012, 0.22, M.metal, x, 0.89, -0.18, 8); } caixa(g, w * 0.9, 0.8, 0.02, M.metal, 0, 1.15, -0.24); return g; },
  box: (o) => { const g = new THREE.Group(), w = o.w || 1, d = o.d || 1.1; caixa(g, w, 0.04, d, M.marmore, 0, 0, 0); caixa(g, w, 2.0, 0.012, M.vidro, 0, 0.04, d / 2); caixa(g, 0.012, 2.0, d, M.vidro, w / 2, 0.04, 0); cil(g, 0.12, 0.12, 0.01, M.metal, 0, 2.05, 0, 20); return g; },
  cama: (o) => {
    const g = new THREE.Group(), w = o.w || 1.6, l = o.l || 2;
    caixa(g, w, 0.28, l, M.tecido, 0, 0.06, 0, 0.03); caixa(g, w - 0.04, 0.24, l - 0.06, M.lencol, 0, 0.32, 0.02, 0.08);
    caixa(g, w + 0.06, 0.06, l * 0.45, M[o.manta || 'manta'], 0, 0.52, l * 0.24, 0.03);
    caixa(g, w + 0.2, 1.1, 0.1, M.tecidoCaramelo, 0, 0, -l / 2 - 0.05, 0.04);
    const np = w > 1.2 ? 2 : 1; for (let i = 0; i < np; i++) { const x = np === 1 ? 0 : (i ? w / 4 : -w / 4); const tr = caixa(g, w / np - 0.1, 0.16, 0.36, M.lencol, x, 0.54, -l / 2 + 0.28, 0.07); tr.rotation.x = -0.35; }
    if (w > 1.2) caixa(g, 0.42, 0.14, 0.12, M.tecidoAzul, 0, 0.6, -l / 2 + 0.5, 0.05);
    return g;
  },
  criado: () => { const g = new THREE.Group(); caixa(g, 0.5, 0.48, 0.4, M.madeira, 0, 0.05, 0, 0.015); cil(g, 0.08, 0.1, 0.06, M.metal, 0, 0.53, 0, 16); cil(g, 0.012, 0.012, 0.3, M.metal, 0, 0.58, 0, 6); cil(g, 0.1, 0.15, 0.2, M.lencol, 0, 0.82, 0, 24); return g; },
  banco: (o) => { const g = new THREE.Group(), w = o.w || 1.4; caixa(g, w, 0.12, 0.42, M.tecidoCaramelo, 0, 0.34, 0, 0.04); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => cil(g, 0.02, 0.02, 0.34, M.metal, a * (w / 2 - 0.08), 0, b * 0.14, 8)); return g; },
  mesinha: () => { const g = new THREE.Group(); cil(g, 0.28, 0.28, 0.03, M.madeiraClara, 0, 0.45, 0, 28); cil(g, 0.02, 0.02, 0.45, M.preto, 0, 0, 0, 8); cil(g, 0.18, 0.2, 0.02, M.preto, 0, 0, 0, 20); return g; },
  puff: () => { const g = new THREE.Group(); cil(g, 0.3, 0.3, 0.42, M.tecidoAzul, 0, 0, 0, 28); return g; },
  escrivaninha: (o) => { const g = new THREE.Group(), w = o.w || 1.4; caixa(g, w, 0.04, 0.62, M.madeiraClara, 0, 0.74, 0); caixa(g, 0.04, 0.74, 0.6, M.laca, -w / 2 + 0.02, 0, 0); caixa(g, 0.42, 0.6, 0.6, M.laca, w / 2 - 0.21, 0.1, 0); caixa(g, 0.6, 0.36, 0.03, M.preto, -0.1, 0.92, -0.2); cil(g, 0.02, 0.02, 0.14, M.preto, -0.1, 0.78, -0.22, 8); caixa(g, 0.4, 0.015, 0.14, M.metal, -0.1, 0.78, 0.05); return g; },
  cadeira: () => { const g = new THREE.Group(); caixa(g, 0.5, 0.08, 0.48, M.tecidoAzul, 0, 0.44, 0, 0.03); caixa(g, 0.46, 0.5, 0.06, M.tecidoAzul, 0, 0.55, -0.22, 0.03); cil(g, 0.025, 0.025, 0.42, M.preto, 0, 0.04, 0, 8); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; caixa(g, 0.03, 0.03, 0.28, M.preto, Math.sin(a) * 0.14, 0.03, Math.cos(a) * 0.14).rotation.y = a; } return g; },
  estante: (o) => { const g = new THREE.Group(), w = o.w || 1.8, hh = o.h || 2; caixa(g, w, hh, 0.04, M.madeira, 0, 0, -0.16); for (let i = 0; i < 5; i++) caixa(g, w, 0.03, 0.34, M.madeira, 0, i * (hh / 4.5), 0); [-w / 2, w / 2].forEach((x) => caixa(g, 0.03, hh, 0.34, M.madeira, x, 0, 0)); const C = [M.tecidoAzul, M.tecidoCaramelo, M.lacaVerde, M.couro, M.lencol]; for (let s = 0; s < 4; s++) { let x = -w / 2 + 0.06; while (x < w / 2 - 0.2) { const lw = 0.03 + rnd() * 0.04, lh = 0.2 + rnd() * 0.12; caixa(g, lw, lh, 0.22, C[(rnd() * 5) | 0], x + lw / 2, s * (hh / 4.5) + 0.03, 0); x += lw + 0.005; if (rnd() < 0.08) x += 0.2; } } return g; },
  churrasqueira: () => { const g = new THREE.Group(); caixa(g, 1.0, 0.9, 0.7, M.tijolo, 0, 0, -0.05); caixa(g, 1.04, 0.04, 0.74, M.granito, 0, 0.9, -0.05); caixa(g, 0.9, 0.6, 0.6, M.preto, 0, 0.94, -0.1); caixa(g, 0.5, 1.4, 0.4, M.tijolo, 0, 1.54, -0.18); caixa(g, 0.7, 0.16, 0.08, M.metal, 0, 1.1, 0.22); return g; },
  espreguicadeira: () => { const g = new THREE.Group(); caixa(g, 0.68, 0.08, 1.4, M.madeiraClara, 0, 0.26, 0.25, 0.02); const enc = caixa(g, 0.68, 0.08, 0.62, M.madeiraClara, 0, 0.3, -0.6, 0.02); enc.rotation.x = -0.65; enc.position.y = 0.46; caixa(g, 0.64, 0.06, 1.3, M.lencol, 0, 0.34, 0.25, 0.03); [[-0.28, -0.4], [0.28, -0.4], [-0.28, 0.85], [0.28, 0.85]].forEach(([x, z]) => caixa(g, 0.05, 0.26, 0.05, M.madeiraClara, x, 0, z)); return g; },
};
// pegada na planta 2D
const PEGADA = { carro: [1.86, 4.6], sofa: [2.6, 0.95], poltrona: [0.8, 0.8], mesaCentro: [1.3, 0.9], rack: [2.4, 0.42], luminaria: [0.3, 0.3], mesaJantar: [2.2, 1.0], buffet: [1.8, 0.45], bancada: [3, 0.62], ilha: [2.5, 1.0], banqueta: [0.4, 0.4], geladeira: [0.9, 0.7], lavadora: [0.62, 0.6], tanque: [0.6, 0.55], armario: [2, 0.6], aparador: [1.4, 0.38], vaso: [0.4, 0.62], cuba: [0.9, 0.5], box: [1, 1.1], cama: [1.6, 2.1], criado: [0.5, 0.4], banco: [1.4, 0.42], mesinha: [0.56, 0.56], puff: [0.6, 0.6], escrivaninha: [1.4, 0.62], cadeira: [0.5, 0.5], estante: [1.8, 0.34], churrasqueira: [1.0, 0.75], espreguicadeira: [0.7, 1.9], planta: [0.5, 0.5], tapete: [1, 1], pendente: [0, 0] };
const F = (t, x, z, r = 0, o = {}) => ({ t, x, z, r, o });
const MOVEIS = [
  [
    F('carro', 1.35, 2.75, 0, { cor: 0x1f2937 }), F('carro', 3.85, 2.75, 0, { cor: 0x7f1d1d }),
    F('tapete', 7.1, 1.6, 0, { w: 1.5, d: 2.0, cor: 'tapete2' }), F('aparador', 8.75, 1.5, 270), F('planta', 8.55, 2.8, 0, { h: 1.4 }),
    F('vaso', 6.65, 3.55, 180), F('cuba', 5.7, 3.48, 180, { w: 0.8 }),
    F('tapete', 2.6, 7.7, 0, { w: 3.2, d: 2.4 }), F('sofa', 2.6, 9.0, 0, { w: 2.8 }), F('poltrona', 0.75, 7.3, 90), F('mesaCentro', 2.6, 7.6), F('rack', 2.6, 5.66, 180, { w: 2.6 }), F('planta', 4.78, 5.85, 0, { h: 1.6 }), F('luminaria', 0.45, 8.95),
    F('mesaJantar', 2.6, 11.9, 0, { w: 2.2, d: 1.0, n: 6 }), F('pendente', 2.6, 11.9, 0, { y: 1.8 }), F('buffet', 0.3, 11.9, 90, { w: 1.8 }), F('planta', 4.75, 13.55, 0, { h: 1.2 }),
    F('bancada', 8.67, 9.3, 270, { w: 3.6 }), F('geladeira', 8.6, 7.8, 270), F('ilha', 6.55, 9.3, 90, { w: 2.2 }), F('banqueta', 5.72, 8.6, 90), F('banqueta', 5.72, 9.3, 90), F('banqueta', 5.72, 10.0, 90),
    F('lavadora', 8.6, 13.65, 0), F('tanque', 7.75, 13.68, 0), F('armario', 6.25, 13.68, 0, { w: 1.6, h: 2.1, d: 0.6 }),
    F('mesaJantar', 4.2, 15.8, 0, { w: 2.0, d: 0.95, n: 6, ext: true }), F('churrasqueira', 8.5, 16.85, 270), F('bancada', 8.65, 15.2, 270, { w: 1.8, gourmet: true }),
    F('espreguicadeira', 7.3, 18.85, 0), F('espreguicadeira', 8.55, 18.85, 0), F('planta', 0.25, 17.2, 0, { h: 1.3 }),
  ],
  [
    F('tapete', 2.6, 3.0, 0, { w: 2.8, d: 2.2 }), F('cama', 2.6, 3.52, 0, { w: 1.93, l: 2.03 }), F('criado', 1.22, 4.3, 0), F('criado', 3.98, 4.3, 0), F('banco', 2.6, 2.15, 0, { w: 1.6 }), F('poltrona', 4.45, 0.85, 0), F('planta', 0.45, 0.45, 0, { h: 1.3 }),
    F('poltrona', 1.15, -0.72, 0), F('poltrona', 2.45, -0.72, 0), F('mesinha', 1.8, -0.6), F('planta', 4.75, -0.8, 0, { h: 1.0 }),
    F('armario', 0.3, 5.7, 90, { w: 2.2, h: 2.4, d: 0.55 }), F('armario', 1.37, 6.5, 0, { w: 1.6, h: 2.4, d: 0.55 }), F('puff', 1.35, 5.35),
    F('cuba', 3.7, 4.86, 180, { w: 2.2, dupla: true }), F('box', 4.62, 6.18, 0, { w: 1.1, d: 1.2 }), F('vaso', 2.75, 6.45, 0),
    F('cama', 2.3, 9.34, 0, { w: 1.58, l: 1.98, manta: 'mantaAzul' }), F('criado', 1.2, 10.05, 0), F('criado', 3.4, 10.05, 0), F('armario', 2.2, 7.1, 180, { w: 2.6, h: 2.3, d: 0.6 }), F('escrivaninha', 0.33, 8.0, 90, { w: 1.2 }), F('cadeira', 0.9, 8.0, 270),
    F('cama', 1.15, 13.0, 0, { w: 0.9, l: 1.9, manta: 'mantaAzul' }), F('cama', 3.95, 13.0, 0, { w: 0.9, l: 1.9 }), F('criado', 2.55, 13.72, 0), F('armario', 1.4, 10.7, 180, { w: 2.4, h: 2.3, d: 0.6 }), F('tapete', 2.55, 12.1, 0, { w: 1.8, d: 1.4, cor: 'tapete3' }),
    F('sofa', 6.0, 1.6, 90, { w: 2.2 }), F('rack', 8.77, 1.6, 270, { w: 1.8 }), F('tapete', 7.4, 1.6, 0, { w: 2.0, d: 2.4, cor: 'tapete2' }),
    F('cuba', 8.72, 9.4, 270, { w: 0.9 }), F('vaso', 8.62, 10.65, 270), F('box', 7.55, 10.62, 0, { w: 1.0, d: 1.1 }),
    F('escrivaninha', 7.1, 13.66, 0, { w: 1.6 }), F('cadeira', 7.1, 13.0, 180), F('estante', 8.8, 12.6, 270, { w: 2.0, h: 2.0 }), F('poltrona', 5.85, 11.95, 90), F('planta', 5.5, 13.65, 0, { h: 1.0 }),
  ],
];

// ---------- montagem 3D (com animação de obra) ----------
const ANIM = []; // { o, t0, dur, tipo, y }
const GRUPO = [new THREE.Group(), new THREE.Group()], TELHADO = new THREE.Group(), FORA = new THREE.Group();
cena.add(GRUPO[0], GRUPO[1], TELHADO, FORA);
GRUPO[1].position.y = Y2;
const LUZES = [];
function pedaco(geo, m, x, y, z, pai) { const ms = new THREE.Mesh(geo, m); ms.position.set(x, y, z); ms.castShadow = ms.receiveShadow = true; pai.add(ms); return ms; }
function construirPiso(pi, t0) {
  const p = PISOS[pi], G = GRUPO[pi]; let t = t0;
  // pisos dos cômodos
  p.comodos.forEach((c) => {
    if (c.p === 'vazio') return;
    const geo = uvMundo(new THREE.PlaneGeometry(c.w, c.d), c.p === 'porc' ? 1.8 : c.p === 'madeiraPiso' || c.p === 'deck' ? 2.4 : 1.6).rotateX(-Math.PI / 2);
    const [wx, wz] = W(c.x + c.w / 2, c.z + c.d / 2);
    const ms = pedaco(geo, M[c.p], wx, 0.012, wz, G); ms.castShadow = false; ms.scale.set(0.001, 1, 0.001);
    ANIM.push({ o: ms, t0: t, dur: 0.5, tipo: 'abre' }); t += 0.04;
  });
  // paredes, portas e janelas
  const PAR = paredesDe(p);
  PAR.forEach((pw, k) => {
    const th = pw.ext ? 0.2 : 0.12, len = pw.b - pw.a, mid = (pw.a + pw.b) / 2;
    const g = new THREE.Group(); G.add(g);
    const [wx, wz] = pw.e === 'z' ? W(mid, pw.v) : W(pw.v, mid);
    g.position.set(wx, 0, wz); if (pw.e === 'x') g.rotation.y = Math.PI / 2;
    const pedra = pi === 0 && pw.ext && pw.e === 'z' && pw.v === 0 && pw.a >= 5.1;
    const parte = (y0, y1, ext = 0) => { const geo = new THREE.BoxGeometry(len + ext, y1 - y0, th).translate(0, (y1 - y0) / 2, 0); if (pedra) { const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (len + ext) / 1.4, u.getY(i) * (y1 - y0) / 1.4); } return pedaco(geo, pedra ? M.pedraF : M.parede, 0, y0, 0, g); };
    const vidro = (y0, y1, nM) => { pedaco(new THREE.BoxGeometry(len - 0.06, y1 - y0, 0.02).translate(0, (y1 - y0) / 2, 0), M.vidro, 0, y0, 0, g).castShadow = false; [y0, y1 - 0.05].forEach((yy) => pedaco(new THREE.BoxGeometry(len, 0.05, th * 0.6), M.esquadria, 0, yy + 0.025, 0, g)); for (let i = 0; i <= nM; i++) pedaco(new THREE.BoxGeometry(0.05, y1 - y0, th * 0.6).translate(0, (y1 - y0) / 2, 0), M.esquadria, -len / 2 + (len * i) / nM, y0, 0, g); };
    if (pw.t === 'cheia') parte(0, H, th);
    else if (pw.t === 'janela') { parte(0, 1.0); parte(2.2, H); vidro(1.0, 2.2, Math.max(2, Math.round(len / 1.1))); pedaco(new THREE.BoxGeometry(len + 0.08, 0.03, th + 0.08), M.marmore, 0, 1.0, 0, g); }
    else if (pw.t === 'alta') { parte(0, 1.6); parte(2.2, H); vidro(1.6, 2.2, 2); }
    else if (pw.t === 'vidro') { parte(2.4, H); vidro(0, 2.4, 4); }
    else if (pw.t === 'porta') {
      parte(2.12, H);
      const fol = new THREE.Group(); g.add(fol); const s = pw.o.s || 1;
      fol.position.set(-len / 2 + 0.03, 0, 0); fol.rotation.y = s * Math.PI * 0.42;
      pedaco(new THREE.BoxGeometry(len - 0.06, 2.1, 0.04).translate((len - 0.06) / 2, 1.05, 0), pw.ext ? M.madeira : M.laca, 0, 0, 0, fol);
      pedaco(new THREE.BoxGeometry(0.02, 0.02, 0.14), M.metal, len - 0.16, 1.02, 0, fol);
      [-len / 2, len / 2].forEach((x) => pedaco(new THREE.BoxGeometry(0.04, 2.12, th + 0.02).translate(0, 1.06, 0), M.laca, x, 0, 0, g));
    } else if (pw.t === 'guarda') { pedaco(new THREE.BoxGeometry(len, 1.05, 0.02).translate(0, 0.525, 0), M.vidro, 0, 0, 0, g).castShadow = false; pedaco(new THREE.BoxGeometry(len, 0.04, 0.06), M.esquadria, 0, 1.07, 0, g); }
    g.scale.y = 0.001;
    ANIM.push({ o: g, t0: t + (k % 40) * 0.025, dur: 0.6, tipo: 'sobe' });
  });
  t += Math.min(40, PAR.length) * 0.025 + 0.4;
  // escada
  if (pi === 0) {
    const g = new THREE.Group(); G.add(g); const n = 16, rise = Y2 / n, tread = 4.2 / n;
    for (let i = 0; i < n; i++) { const [wx, wz] = W(8, 3.2 + tread * (i + 0.5)); const d = pedaco(new THREE.BoxGeometry(1.9, 0.05, tread + 0.02), M.madeira, wx, rise * (i + 1) - 0.025, wz, g); }
    const [ex, ez] = W(8, 5.3); const viga = pedaco(new THREE.BoxGeometry(0.3, 0.2, 4.6), M.preto, ex, 1.45, ez, g); viga.rotation.x = -Math.atan2(Y2, 4.2);
    g.scale.y = 0.001; ANIM.push({ o: g, t0: t - 0.3, dur: 0.8, tipo: 'sobe' });
  }
  // móveis
  MOVEIS[pi].forEach((f, k) => {
    const mk = MOV[f.t]; if (!mk) return;
    const o = mk(f.o); const [wx, wz] = W(f.x, f.z);
    o.position.set(wx, 0, wz); o.rotation.y = Math.PI + (f.r * Math.PI) / 180;
    o.traverse((m) => { if (m.isMesh) { m.castShadow = m.castShadow !== false; m.receiveShadow = true; } });
    G.add(o); o.visible = false;
    ANIM.push({ o, t0: t + k * 0.07, dur: 0.75, tipo: 'cai', y: 0 });
  });
  t += MOVEIS[pi].length * 0.07 + 0.5;
  return t;
}
function construirLaje(t) {
  const G = GRUPO[1];
  const lj = [[0, 0, 7, 14], [7, 0, 2, 3.2], [7, 7.4, 2, 6.6], [0, -1.4, 5.2, 1.4], [8.9, 3.2, 0.1, 4.2]];
  lj.forEach(([x, z, w, d]) => { const [wx, wz] = W(x + w / 2, z + d / 2); const ms = pedaco(new THREE.BoxGeometry(w + (z < 0 ? 0 : 0.2), LAJE, d + 0.02).translate(0, -LAJE / 2, 0), M.laje, wx, 0, wz, G); ms.scale.set(0.001, 1, 0.001); ANIM.push({ o: ms, t0: t, dur: 0.6, tipo: 'abre' }); });
  // guarda-corpo da varanda
  const g = new THREE.Group(); G.add(g); const [vx, vz] = W(2.6, -1.4);
  pedaco(new THREE.BoxGeometry(5.2, 1.05, 0.02).translate(0, 0.525, 0), M.vidro, vx, 0, vz, g).castShadow = false; pedaco(new THREE.BoxGeometry(5.24, 0.05, 0.07), M.esquadria, vx, 1.07, vz, g);
  [[0, -0.7], [5.2, -0.7]].forEach(([x, z]) => { const [a, b] = W(x, z); pedaco(new THREE.BoxGeometry(0.02, 1.05, 1.4).translate(0, 0.525, 0), M.vidro, a, 0, b, g).castShadow = false; });
  g.scale.y = 0.001; ANIM.push({ o: g, t0: t + 0.5, dur: 0.5, tipo: 'sobe' });
  return t + 0.6;
}
function construirTelhado(t) {
  const G = TELHADO; G.position.y = Y2 + H;
  const [cx, cz] = W(4.5, 7);
  const lj = pedaco(new THREE.BoxGeometry(9.5, 0.2, 14.5).translate(0, 0.1, 0), M.laje, cx, 0, cz, G);
  [[9.5, 0.14, -7.18, 0], [9.5, 0.14, 7.18, 0], [14.5, 0.14, 4.68, 1], [14.5, 0.14, -4.68, 1]].forEach(([len, th, off, rot]) => { const pb = pedaco(new THREE.BoxGeometry(len, 0.7, th).translate(0, 0.55, 0), M.parede, rot ? cx + off : cx, 0, rot ? cz : cz + off, G); if (rot) pb.rotation.y = Math.PI / 2; });
  const [tx, tz] = W(7.6, 9); cil(G, 0.75, 0.65, 1.1, std(0xe9ecee, { roughness: 0.5 }), tx, 0.2, tz, 24);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const [sx, sz] = W(1 + i * 1.08, 7.5 + j * 1.9); const pl = pedaco(new THREE.BoxGeometry(1.0, 0.05, 1.65), std(0x15233d, { roughness: 0.16, metalness: 0.65 }), sx, 0.55, sz, G); pl.rotation.x = -0.2; }
  // brise de madeira na fachada da sala íntima e marquise da porta
  for (let i = 0; i < 11; i++) { const [bx2, bz2] = W(5.45 + i * 0.32, -0.16); pedaco(new THREE.BoxGeometry(0.06, 2.6, 0.14).translate(0, 1.3, 0), M.madeira, bx2, -H + 0.1, bz2, G); }
  const [mx, mz] = W(7.1, -0.7); pedaco(new THREE.BoxGeometry(3.9, 0.14, 1.4), M.laje, mx, -H - Y2 + 2.6, mz, G);
  // moldura grafite em volta da suíte com varanda
  { const [a, b] = W(2.6, -0.75); pedaco(new THREE.BoxGeometry(5.9, 0.36, 2.0).translate(0, 0.18, 0), M.grafite, a, 0.02, b, G); }
  [-0.17, 5.37].forEach((x) => { const [a, b] = W(x, -0.75); pedaco(new THREE.BoxGeometry(0.34, H + LAJE + 0.38, 2.0), M.grafite, a, 0.2 - (H + LAJE + 0.38) / 2, b, G); });
  { const [a, b] = W(2.6, -0.75); pedaco(new THREE.BoxGeometry(5.9, 0.3, 2.0), M.grafite, a, -H - LAJE - 0.15, b, G); }
  // rufos escuros em cima das platibandas
  [[9.6, -7.25, 0], [9.6, 7.25, 0], [14.6, 4.75, 1], [14.6, -4.75, 1]].forEach(([len, off, rot]) => { const rf = pedaco(new THREE.BoxGeometry(len, 0.04, 0.24), M.grafite, rot ? cx + off : cx, 0.9, rot ? cz : cz + off, G); if (rot) rf.rotation.y = Math.PI / 2; });
  G.scale.y = 0.001; ANIM.push({ o: G, t0: t, dur: 0.8, tipo: 'sobe' });
  return t + 0.9;
}
function construirFora(t) {
  const G = FORA;
  const [dx, dz] = W(4.5, 15.8); const deck = pedaco(uvMundo(new THREE.PlaneGeometry(9.2, 3.8), 2.4).rotateX(-Math.PI / 2), M.deck, dx, 0.02, dz, G); deck.castShadow = false;
  // pergolado
  const pg = new THREE.Group(); G.add(pg);
  [0.15, 4.5, 8.85].forEach((x) => { const [a, b] = W(x, 17.45); pedaco(new THREE.BoxGeometry(0.16, 2.75, 0.16).translate(0, 1.375, 0), M.madeira, a, 0, b, pg); });
  { const [a, b] = W(4.5, 17.45); pedaco(new THREE.BoxGeometry(9.2, 0.24, 0.12), M.madeira, a, 2.75, b, pg); }
  for (let i = 0; i < 14; i++) { const [a, b] = W(0.15 + i * 0.67, 15.7); pedaco(new THREE.BoxGeometry(0.08, 0.2, 3.6), M.madeira, a, 2.95, b, pg); }
  { const [a, b] = W(4.5, 15.7); pedaco(new THREE.BoxGeometry(9.3, 0.02, 3.7), M.vidro, a, 3.07, b, pg).castShadow = false; }
  pg.scale.y = 0.001; ANIM.push({ o: pg, t0: t, dur: 0.7, tipo: 'sobe' });
  // piscina
  const [px, pz] = W(3.5, 18.8);
  const borda = pedaco(new THREE.BoxGeometry(6.6, 0.06, 2.4), M.pedra, px, 0.0, pz, G);
  const fundo = pedaco(new THREE.BoxGeometry(6.0, 0.02, 1.8), M.azulejo, px, 0.04, pz, G);
  const ag = pedaco(new THREE.BoxGeometry(6.0, 0.02, 1.8), M.agua, px, 0.07, pz, G); ag.castShadow = false;
  [borda, fundo, ag].forEach((o, k) => { o.scale.set(0.001, 1, 0.001); ANIM.push({ o, t0: t + 0.2 + k * 0.1, dur: 0.5, tipo: 'abre' }); });
  return t + 0.8;
}
// luzes da noite (uma por ambiente)
[[0, 2.6, 7.6, 'Estar'], [0, 2.6, 11.9, 'Jantar'], [0, 7.1, 9.3, 'Cozinha'], [0, 7.1, 1.6, 'Hall'], [0, 2.6, 2.7, 'Garagem'], [1, 2.6, 2.6, 'Suíte'], [1, 2.6, 8.6, 'Quarto 2'], [1, 2.6, 12.2, 'Quarto 3'], [1, 7.1, 12.6, 'Escritório'], [1, 7.1, 1.6, 'Sala íntima'], [1, 6.2, 6, 'Circ'], [2, 4.5, 15.8, 'Gourmet']].forEach(([pi, x, z]) => {
  const l = new THREE.PointLight(0xffcf96, 0, 7.5, 1.4); const [wx, wz] = W(x, z); l.position.set(wx, 2.45, wz); (pi === 2 ? FORA : GRUPO[pi]).add(l); LUZES.push({ l, pi });
});
const UPL = [[5.6, -0.7], [8.6, -0.7], [2.6, -1.9]].map(([x, z]) => { const l = new THREE.SpotLight(0xffc98a, 0, 9, 0.5, 0.7, 1.2); const [a, b] = W(x, z); l.position.set(a, 0.15, b); l.target.position.set(a, 5, b + 0.6); cena.add(l, l.target); return l; });
const luzPiscina = new THREE.PointLight(0x4fd4ff, 0, 6, 1.5); { const [a, b] = W(3.5, 18.8); luzPiscina.position.set(a, 0.3, b); } FORA.add(luzPiscina);

// ---------- pós-processamento ----------
let pipe = null;
if (!LITE) {
  pipe = new THREE.RenderPipeline(r);
  const sp = pass(cena, cam);
  sp.setMRT(mrt({ output, normal: packNormalToRGB(normalView), velocity }));
  const cor = sp.getTextureNode('output'), nrm = sp.getTextureNode('normal'), dep = sp.getTextureNode('depth'), vel = sp.getTextureNode('velocity');
  const aoP = ao(dep, sample((uv) => unpackRGBToNormal(nrm.sample(uv))), cam);
  aoP.resolutionScale = 0.5; aoP.radius.value = 0.6; aoP.thickness.value = 1; aoP.distanceExponent.value = 1.2; aoP.scale.value = 1.25;
  const aa = traa(vec4(cor.rgb.mul(aoP.getTextureNode().r), cor.a), dep, vel, cam);
  window.__bloom = bloom(aa, 0.22, 0.4, 0.9);
  const vin = smoothstep(float(1.0), float(0.32), length(screenUV.sub(0.5))).mul(0.25).add(0.75);
  pipe.outputNode = vec4(saturation(aa.add(window.__bloom).rgb, 1.08).mul(vin), 1);
}

// ---------- dia / noite ----------
let modo = 'dia', ja3d = false;
function aplicar(mk) {
  modo = mk; const n = mk === 'noite';
  sol.intensity = n ? 0.25 : 5.2; sol.color.set(n ? '#8ea6ff' : '#fff1dc');
  hemi.intensity = n ? 0.12 : 0.16;
  cena.environmentIntensity = n ? 0.05 : 0.5; cena.backgroundIntensity = n ? 0.03 : 0.9;
  r.toneMappingExposure = n ? 1.25 : 0.72;
  LUZES.forEach(({ l }) => (l.intensity = n ? 9 : 0)); luzPiscina.intensity = n ? 14 : 0; UPL.forEach((l) => (l.intensity = n && ja3d ? 40 : 0));
  M.luz.emissiveIntensity = n ? 4 : 0.4; M.telaTv.emissiveIntensity = n ? 0.9 : 0;
  if (window.__bloom) window.__bloom.strength.value = n ? 0.6 : 0.22;
  $$('#hora button').forEach((b) => b.classList.toggle('on', b.dataset.m === mk));
}
$$('#hora button').forEach((b) => (b.onclick = () => aplicar(b.dataset.m)));

// ---------- câmera ----------
let voo = null;
function voar(pos, alvo, ms = 1600) { return new Promise((res) => { voo = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...alvo), ini: performance.now(), ms, res }; }); }
function tam() { const w = innerWidth, hh = innerHeight; r.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); }
addEventListener('resize', tam); tam();
const VISTAS = { lote: [[-17, 15, -27], [0, 0, 1]], casa: [[-15, 10.5, -19], [0, 2.6, 0.5]], p0: [[-7.5, 17, -12.5], [0, 0, 0.8]], p1: [[-7.5, 19.5, -12], [0, 3, 0.8]] };

// rótulos dos cômodos
const ROT = [];
PISOS.forEach((p, pi) => p.comodos.forEach((c) => { if (c.sem || c.p === 'vazio') return; const el = h(`<div class="rot">${c.n}<small>${(c.w * c.d).toFixed(1).replace('.', ',')} m²</small></div>`); el.style.opacity = 0; $('#rots').append(el); const [wx, wz] = W(c.x + c.w / 2, c.z + c.d / 2); ROT.push({ el, pi, v: new THREE.Vector3(wx, p.y + 0.15, wz) }); }));
let pavAtual = 2, montado = false;
const tmp = new THREE.Vector3();
function rotulos() {
  ROT.forEach((o) => {
    const vis = montado && pavAtual < 2 && o.pi === pavAtual;
    if (!vis) { o.el.style.opacity = 0; return; }
    tmp.copy(o.v).project(cam);
    o.el.style.opacity = tmp.z < 1 ? 1 : 0;
    o.el.style.transform = `translate(${((tmp.x + 1) / 2) * innerWidth}px, ${((1 - tmp.y) / 2) * innerHeight}px) translate(-50%, -50%)`;
  });
}
function mostrarPav(p) {
  pavAtual = p;
  GRUPO[1].visible = p >= 1; TELHADO.visible = p >= 2;
  $$('#pav button').forEach((b) => b.classList.toggle('on', +b.dataset.p === p));
  const v = p === 0 ? VISTAS.p0 : p === 1 ? VISTAS.p1 : VISTAS.casa; voar(v[0], v[1], 1400);
}
$$('#pav button').forEach((b) => (b.onclick = () => mostrarPav(+b.dataset.p)));

// ---------- laço ----------
let relogio = 0, ultimo = performance.now(), girando = false;
function quadro() {
  const agora = performance.now(), dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
  if (voo) { const k = Math.min(1, (agora - voo.ini) / voo.ms), e = ease(k); cam.position.lerpVectors(voo.p0, voo.p1, e); ctl.target.lerpVectors(voo.t0, voo.t1, e); if (k === 1) { const f = voo.res; voo = null; f(); } }
  if (!ANIM.length) quadro.ant = 0;
  if (ANIM.length) {
    relogio += Math.min(0.2, (agora - (quadro.ant || agora)) / 1000) * VEL; quadro.ant = agora;
    for (let i = ANIM.length - 1; i >= 0; i--) {
      const a = ANIM[i], k = THREE.MathUtils.clamp((relogio - a.t0) / a.dur, 0, 1);
      if (relogio < a.t0) continue;
      if (a.tipo === 'sobe') a.o.scale.y = Math.max(0.001, ease(k));
      else if (a.tipo === 'abre') a.o.scale.set(Math.max(0.001, ease(k)), 1, Math.max(0.001, ease(k)));
      else if (a.tipo === 'cai') { a.o.visible = true; a.o.position.y = a.y + (1 - quica(k)) * 2.2; }
      if (k >= 1) ANIM.splice(i, 1);
    }
  }
  if (girando && !voo) { const ang = dt * 0.12; const p = cam.position.clone().sub(ctl.target); p.applyAxisAngle(new THREE.Vector3(0, 1, 0), ang); cam.position.copy(ctl.target).add(p); }
  ctl.update();
  rotulos();
  if (pipe) pipe.render(); else r.render(cena, cam);
}
cam.position.set(...VISTAS.lote[0]); ctl.target.set(...VISTAS.lote[1]);
aplicar(Q.get('modo') || 'dia');
r.setAnimationLoop(quadro);
cvs.addEventListener('pointerdown', () => (girando = false));

// ---------- planta 2D (SVG) ----------
const S = 29, ORIG = [[70, 72], [500, 72]];
const SX = (pi, x) => ORIG[pi][0] + x * S, SY = (pi, z) => ORIG[pi][1] + (14 - z) * S;
const svgNS = 'http://www.w3.org/2000/svg';
function el(tag, at, pai, atraso) { const e = document.createElementNS(svgNS, tag); for (const k in at) e.setAttribute(k, at[k]); if (atraso != null) e.style.animationDelay = `${atraso}s`; pai.append(e); return e; }
const COR_PISO = { madeiraPiso: '#efe3d0', porc: '#f2f0eb', conc: '#e7e5e4', deck: '#e9dcc6', vazio: '#fbfaf7' };
const AREA_TOTAL = 9 * 14 * 2 - 8.4;
function desenharPlanta() {
  const svg = $('#svg'); svg.innerHTML = '';
  PISOS.forEach((p, pi) => {
    const g = el('g', {}, svg), base = pi * 1.6;
    // pisos e nomes
    p.comodos.forEach((c, k) => el('rect', { class: 'piso', x: SX(pi, c.x), y: SY(pi, c.z + c.d), width: c.w * S, height: c.d * S, fill: COR_PISO[c.p] }, g, base + 0.02 * k));
    // escada
    p.comodos.filter((c) => c.esc).forEach((c) => { for (let i = 0; i <= 16; i++) { const z = c.z + (c.d / 16) * i; el('line', { class: 'porta', x1: SX(pi, c.x + 0.05), x2: SX(pi, c.x + c.w - 0.05), y1: SY(pi, z), y2: SY(pi, z) }, g, base + 0.3); } el('path', { class: 'cota', d: `M${SX(pi, c.x + c.w / 2)} ${SY(pi, c.z + 0.3)} V${SY(pi, c.z + c.d - 0.4)} m-4 6 l4 -6 l4 6` }, g, base + 0.4); });
    // móveis
    MOVEIS[pi].forEach((f, k) => {
      const pe = PEGADA[f.t]; if (!pe || !pe[0] || f.z > 14.2) return;
      let w = pe[0], d = pe[1];
      if (f.o.w && f.t !== 'cama') w = f.o.w; if (f.o.d && f.t === 'tapete') d = f.o.d; if (f.t === 'cama') { w = f.o.w; d = (f.o.l || 2) + 0.1; } if (f.t === 'mesaJantar') { w = (f.o.w || 2.2) + 0.9; d = (f.o.d || 1) + 0.9; }
      const cx = SX(pi, f.x), cy = SY(pi, f.z), gg = el('g', { transform: `translate(${cx} ${cy}) rotate(${-f.r})` }, g);
      if (f.t === 'tapete') { el('rect', { class: 'movel', x: (-w / 2) * S, y: (-d / 2) * S, width: w * S, height: d * S, rx: 2, 'stroke-dasharray': '2 2', fill: 'none' }, gg, base + 0.8 + k * 0.03); return; }
      if (f.t === 'planta') { el('circle', { class: 'movel', r: 0.28 * S, fill: '#dcebd2', stroke: '#7c9a69' }, gg, base + 0.8 + k * 0.03); return; }
      if (f.t === 'mesaJantar') { const tw = (f.o.w || 2.2) * S, td = (f.o.d || 1) * S; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) el('rect', { class: 'movel esc', x: -tw / 2 + tw * (i ? 0.62 : 0.15), y: (j ? td / 2 + 4 : -td / 2 - 15), width: 12, height: 11, rx: 2 }, gg, base + 0.8 + k * 0.03); el('rect', { class: 'movel', x: -tw / 2, y: -td / 2, width: tw, height: td, rx: 3 }, gg, base + 0.8 + k * 0.03); return; }
      el('rect', { class: 'movel', x: (-w / 2) * S, y: (-d / 2) * S, width: w * S, height: d * S, rx: f.t === 'carro' ? 9 : f.t === 'vaso' ? 6 : 2.5 }, gg, base + 0.8 + k * 0.03);
      if (f.t === 'cama') { el('rect', { class: 'movel esc', x: (-w / 2) * S, y: (d / 2) * S - 5, width: w * S, height: 5 }, gg, base + 0.85 + k * 0.03); const np = w > 1.2 ? 2 : 1; for (let i = 0; i < np; i++) el('rect', { class: 'movel', x: (-w / 2 + (w / np) * i + 0.08) * S, y: (d / 2 - 0.5) * S, width: (w / np - 0.16) * S, height: 0.34 * S, rx: 4 }, gg, base + 0.9 + k * 0.03); el('line', { class: 'porta', x1: (-w / 2) * S, x2: (w / 2) * S, y1: (-d / 2 + d * 0.45) * S, y2: (-d / 2 + d * 0.45) * S }, gg, base + 0.9); }
      if (f.t === 'sofa') el('rect', { class: 'movel esc', x: (-w / 2) * S, y: (d / 2 - 0.25) * S, width: w * S, height: 0.25 * S }, gg, base + 0.85 + k * 0.03);
      if (f.t === 'carro') { el('rect', { class: 'movel esc', x: -0.7 * S, y: -0.9 * S, width: 1.4 * S, height: 1.9 * S, rx: 6 }, gg, base + 0.85 + k * 0.03); }
      if (f.t === 'box') el('line', { class: 'porta', x1: (-w / 2) * S, y1: (-d / 2) * S, x2: (w / 2) * S, y2: (d / 2) * S }, gg, base + 0.85);
    });
    // paredes e aberturas
    paredesDe(p).forEach((pw, k) => {
      const th = (pw.ext ? 0.2 : 0.12) * S, dl = base + 0.12 + k * 0.012;
      const rect = (a, b, cls = 'par') => { if (pw.e === 'z') el('rect', { class: cls, x: SX(pi, a), y: SY(pi, pw.v) - th / 2, width: (b - a) * S, height: th }, g, dl); else el('rect', { class: cls, x: SX(pi, pw.v) - th / 2, y: SY(pi, b), width: th, height: (b - a) * S }, g, dl); };
      if (pw.t === 'cheia') { const ex = (pw.ext ? 0.1 : 0.06); rect(pw.a - ex, pw.b + ex); }
      else if (pw.t === 'janela' || pw.t === 'alta' || pw.t === 'vidro') { rect(pw.a, pw.b, 'jan'); if (pw.e === 'z') el('line', { class: 'porta', x1: SX(pi, pw.a), x2: SX(pi, pw.b), y1: SY(pi, pw.v), y2: SY(pi, pw.v) }, g, dl); else el('line', { class: 'porta', y1: SY(pi, pw.a), y2: SY(pi, pw.b), x1: SX(pi, pw.v), x2: SX(pi, pw.v) }, g, dl); }
      else if (pw.t === 'guarda') { if (pw.e === 'z') el('line', { class: 'porta', 'stroke-dasharray': '3 2', x1: SX(pi, pw.a), x2: SX(pi, pw.b), y1: SY(pi, pw.v), y2: SY(pi, pw.v) }, g, dl); else el('line', { class: 'porta', 'stroke-dasharray': '3 2', y1: SY(pi, pw.a), y2: SY(pi, pw.b), x1: SX(pi, pw.v), x2: SX(pi, pw.v) }, g, dl); }
      else if (pw.t === 'porta') {
        const L = (pw.b - pw.a) * S, s = pw.o.s || 1;
        let hx, hy, ux, uy, nx, ny;
        if (pw.e === 'z') { hx = SX(pi, pw.a); hy = SY(pi, pw.v); ux = 1; uy = 0; nx = 0; ny = -s; } else { hx = SX(pi, pw.v); hy = SY(pi, pw.a); ux = 0; uy = -1; nx = s; ny = 0; }
        const p1 = [hx + ux * L, hy + uy * L], p2 = [hx + nx * L, hy + ny * L], sw = ux * ny - uy * nx > 0 ? 1 : 0;
        el('path', { class: 'porta', d: `M${hx} ${hy} L${p2[0]} ${p2[1]} M${p1[0]} ${p1[1]} A${L} ${L} 0 0 ${sw} ${p2[0]} ${p2[1]}` }, g, dl + 0.2);
      }
    });
    // nomes e áreas
    p.comodos.forEach((c, k) => {
      if (c.sem || c.p === 'vazio') return;
      const x = SX(pi, c.x + c.w / 2), y = SY(pi, c.z + c.d / 2) + (c.esc ? 0 : 0);
      const tx = el('text', { class: 'nome', x, y: y - 2 }, g, base + 1.2 + k * 0.05); tx.textContent = c.n;
      const ta = el('text', { class: 'area', x, y: y + 11 }, g, base + 1.25 + k * 0.05); ta.textContent = `${(c.w * c.d).toFixed(2).replace('.', ',')} m²`;
    });
    // cotas
    const y0 = SY(pi, -1.4) + 22, x0 = SX(pi, 0) - 26;
    el('path', { class: 'cota', d: `M${SX(pi, 0)} ${y0} H${SX(pi, 9)} M${SX(pi, 0)} ${y0 - 5} v10 M${SX(pi, 9)} ${y0 - 5} v10` }, g, base + 1.4);
    el('text', { class: 'cotaT', x: SX(pi, 4.5), y: y0 - 6 }, g, base + 1.45).textContent = '9,00';
    el('path', { class: 'cota', d: `M${x0} ${SY(pi, 0)} V${SY(pi, 14)} M${x0 - 5} ${SY(pi, 0)} h10 M${x0 - 5} ${SY(pi, 14)} h10` }, g, base + 1.4);
    const ct = el('text', { class: 'cotaT', x: x0 - 6, y: SY(pi, 7), transform: `rotate(-90 ${x0 - 6} ${SY(pi, 7)})` }, g, base + 1.45); ct.textContent = '14,00';
    const tt = el('text', { class: 'tit', x: SX(pi, 4.5), y: y0 + 26, 'text-anchor': 'middle' }, g, base + 1.5); tt.textContent = pi ? 'PAVIMENTO SUPERIOR' : 'TÉRREO';
    const st = el('text', { class: 'sub', x: SX(pi, 4.5), y: y0 + 40, 'text-anchor': 'middle' }, g, base + 1.5); st.textContent = pi ? '117,6 m² · 3 quartos · 1 suíte' : '126,0 m² · garagem para 2 carros'; st.style.animation = 'fadeIn .5s both'; st.style.animationDelay = `${base + 1.55}s`;
    // rua
    if (!pi) { el('text', { class: 'sub', x: SX(pi, 4.5), y: SY(pi, 0) + 14, 'text-anchor': 'middle' }, g, 0.5).textContent = '↓ RUA'; el('text', { class: 'sub', x: SX(pi, 4.5), y: SY(pi, 14) - 10, 'text-anchor': 'middle' }, g, 1.6).textContent = '↑ ÁREA GOURMET · PISCINA'; }
  });
  // carimbo
  const cb = el('g', {}, svg, 0);
  el('rect', { x: 800, y: 530, width: 92, height: 70, fill: '#fff', stroke: '#1c1917', 'stroke-width': 1 }, cb);
  [['LINHA RETA', 548, 'tit'], ['sobrado 3q · v1', 564, 'sub'], ['esc 1:100', 578, 'sub'], ['desenho da IA', 592, 'sub']].forEach(([t, y, c]) => { const e = el('text', { class: c, x: 846, y, 'text-anchor': 'middle' }, cb); e.textContent = t; if (c === 'tit') e.style.fontSize = '11px'; });
  cb.style.animation = 'fadeIn .5s both'; cb.style.animationDelay = '3.4s';
}

// ---------- fluxo da IA ----------
const btG = $('#btGerar');
btG.innerHTML = `${ICON.spark}Gerar planta com IA`; btG.classList.add('pulsa');
async function passo(txt, res, ms = 650) {
  const e = h(`<div class="ps-i"><span class="spin"></span><span>${txt}</span><b></b></div>`);
  $('#passos').append(e); await sleep(ms);
  e.querySelector('.spin').replaceWith(h(`<i>${ICON.check}</i>`)); e.querySelector('b').textContent = res;
}
const mil = (v) => `R$ ${Math.round(v / 1000)} mil`;
function contar(elm, alvo, fmt, ms = 1200) { const t0 = performance.now(); const f = () => { const k = Math.min(1, (performance.now() - t0) / ms); elm.textContent = fmt(alvo * ease(k)); if (k < 1) requestAnimationFrame(f); }; f(); }
async function gerar() {
  btG.disabled = true; btG.classList.remove('pulsa'); btG.innerHTML = '<span class="spin"></span>A IA está desenhando';
  $('#passos').innerHTML = ''; $('#resp').hidden = true; $('#dica').classList.add('fora');
  await passo('Lendo o terreno', '12 × 25 m · recuo de 5 m');
  await passo('Distribuindo o térreo', 'garagem, estar, cozinha, gourmet');
  await passo('Subindo a escada e montando o andar de cima', '3 quartos · suíte');
  $('#papel').hidden = false; $('#papel').classList.remove('sai'); desenharPlanta();
  await passo('Conferindo luz e ventilação', 'todo quarto com janela', 900);
  await passo('Medindo cada cômodo', `${Math.round(AREA_TOTAL)} m² construídos`, 900);
  $('#kpis').hidden = false; contar($('#kA'), AREA_TOTAL, (v) => `${Math.round(v)} m²`); contar($('#kO'), AREA_TOTAL * 2950, (v) => mil(v));
  const R = $('#resp'); R.hidden = false;
  const lista = (pi) => PISOS[pi].comodos.filter((c) => !c.sem && c.p !== 'vazio').map((c, k) => `<div style="animation-delay:${k * 0.05}s"><span>${c.n}</span><b>${(c.w * c.d).toFixed(1).replace('.', ',')} m²</b></div>`).join('');
  R.innerHTML = `<div class="ia-nota"><div class="ia-h"><span class="ia-tag">IA</span><b>Planta pronta em 2 pavimentos</b></div><p id="iaTxt"></p></div>
    <div class="bts"><button class="btn pri lg" id="bt3d">${ICON.spark}Ver em 3D mobiliado</button></div>
    <div class="comodos"><span class="t">Térreo</span>${lista(0)}<span class="t">Superior</span>${lista(1)}</div>`;
  $('#bt3d').onclick = ver3d; $('#bt3d').classList.add('pulsa');
  await type($('#iaTxt'), 'Coloquei a suíte em cima da garagem, de frente para a rua e com varanda. A escada fica no meio da casa, então nenhum quarto tem corredor comprido. Sala, jantar e cozinha viram um ambiente só e abrem de vidro para a área gourmet e a piscina.', 10);
  btG.disabled = false; btG.innerHTML = `${ICON.reset}Gerar outra versão`;
}
btG.onclick = gerar;
async function ver3d() {
  const b = $('#bt3d'); if (b) { b.disabled = true; b.classList.remove('pulsa'); b.innerHTML = '<span class="spin"></span>A IA está montando o 3D'; }
  $('#papel').classList.add('sai'); await sleep(500); $('#papel').hidden = true;
  $('#vista').hidden = false; $('#pav').hidden = false;
  if (!ja3d) {
    ja3d = true; relogio = 0;
    voar(VISTAS.casa[0], VISTAS.casa[1], 2600);
    let t = construirPiso(0, 0.3); t = construirFora(t - 1.2); t = construirLaje(t); t = construirPiso(1, t); construirTelhado(t);
    await sleep(((t + 1.2) * 1000) / VEL);
    montado = true; girando = true;
  } else { voar(VISTAS.casa[0], VISTAS.casa[1], 1400); }
  if (b) { b.disabled = false; b.innerHTML = `${ICON.whats}Mandar para o cliente`; b.onclick = mandar; b.classList.add('pulsa'); }
  $('#dica').textContent = 'Arraste para girar · troque o pavimento lá em cima'; $('#dica').classList.remove('fora');
}
function vista(v) {
  $$('#vista button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  if (v === '2d') { $('#papel').hidden = false; requestAnimationFrame(() => $('#papel').classList.remove('sai')); }
  else { $('#papel').classList.add('sai'); setTimeout(() => ($('#papel').hidden = true), 500); }
}
$$('#vista button').forEach((b) => (b.onclick = () => vista(b.dataset.v)));
async function mandar() {
  const b = $('#bt3d'); b.disabled = true; b.classList.remove('pulsa'); b.innerHTML = `${ICON.check}Enviado para a Renata`;
  $('.zap')?.remove();
  const z = h(`<div class="zap"><div class="zap-h"><span class="av">LR</span><div><b>Para: Renata (cliente)</b><small>Linha Reta · arquiteta com IA</small></div></div><div class="zap-b"><div class="anexo"><i>PDF</i><div>Sobrado_3q_v1.pdf<small>planta + 3D mobiliado · 4 páginas</small></div></div><div class="msg"><span class="ia">ESCRITO PELA IA</span><span id="zm"></span><time>agora</time></div></div></div>`);
  $('.app').append(z); $('#dica').classList.add('fora');
  toast('Planta e 3D enviados para a cliente', ICON.check);
  await type($('#zm'), `Oi, Renata! Ficou pronta a primeira versão do seu sobrado: 3 quartos com a suíte de frente e varanda, sala integrada com a cozinha e área gourmet com piscina. São ${Math.round(AREA_TOTAL)} m² e a obra fica em torno de ${mil(AREA_TOTAL * 2950)}. Mandei a planta e o 3D mobiliado. Quer marcar 20 minutos amanhã para ajustarmos juntas?`, 9);
}
window.__lab = { gerar, ver3d, mostrarPav, aplicar, vista, mandar, THREE, TELHADO, GRUPO, FORA, cam, ctl };
await sleep(300);
voar([-16, 13, -24], [0, 0.5, 1], 3000);
