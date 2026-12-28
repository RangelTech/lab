import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { $, $$, h, sleep, num, ICON, toast } from '/assets/lab.js';
import { CAMINHOES, PARADAS, PRODUTOS, volumes, montar } from './pack.js';
// rota em montagem: 5 entregas já cadastradas, a 6ª é cadastrada na tela
const rota = PARADAS.slice(0, 5);

const FLOOR = 1.12;           // altura do assoalho do baú
const G = 9.81, RAIO = 25;    // teste da curva
let cam = CAMINHOES.tq;
let res = null;
let modo = 'carga';

// ---------- Renderização ----------
const host = $('#cv');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
host.appendChild(renderer.domElement);
const css = new CSS2DRenderer();
Object.assign(css.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
host.appendChild(css.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
scene.fog = new THREE.Fog(0x080b10, 20, 46);

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
camera.position.set(11, 5.6, 9);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.48;
controls.minDistance = 4;
controls.maxDistance = 28;

scene.add(new THREE.HemisphereLight(0xc7d7ff, 0x0b0f15, 0.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.3);
sun.position.set(7, 13, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 45 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun);
const rim = new THREE.DirectionalLight(0xff9a4d, 0.9);
rim.position.set(-9, 5, -7);
scene.add(rim);

const ground = new THREE.Mesh(new THREE.CircleGeometry(70, 72), new THREE.MeshStandardMaterial({ color: 0x0c1118, roughness: 0.96 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const grid = new THREE.GridHelper(70, 70, 0x1c2531, 0x121822);
grid.position.y = 0.002;
grid.material.transparent = true;
grid.material.opacity = 0.55;
scene.add(grid);

// ---------- Caminhão ----------
const M = {
  paint: new THREE.MeshStandardMaterial({ color: 0xeceff3, metalness: 0.35, roughness: 0.32 }),
  stripe: new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.3, roughness: 0.4 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x14181e, metalness: 0.5, roughness: 0.6 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.12, envMapIntensity: 2.2 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.92 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xc0c7d1, metalness: 0.9, roughness: 0.22 }),
  wall: new THREE.MeshStandardMaterial({ color: 0xdfe7f1, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false, roughness: 0.3 }),
  door: new THREE.MeshStandardMaterial({ color: 0xdfe7f1, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, roughness: 0.3 }),
  edge: new THREE.LineBasicMaterial({ color: 0xb2c0d2, transparent: true, opacity: 0.55 }),
  rib: new THREE.LineBasicMaterial({ color: 0xb2c0d2, transparent: true, opacity: 0.14 }),
  floor: new THREE.MeshStandardMaterial({ color: 0x2b3542, metalness: 0.65, roughness: 0.42 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xfff1c2, emissiveIntensity: 2.2 }),
  tail: new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 1.4 }),
};

function caminhao(c, { portas = true } = {}) {
  const g = new THREE.Group();
  const { L, W, H } = c;
  const add = (geo, mat, x, y, z, sombra = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sombra; m.receiveShadow = true; g.add(m); return m; };

  // longarinas e assoalho
  for (const z of [-W * 0.3, W * 0.3]) add(new THREE.BoxGeometry(L + 2.4, 0.2, 0.14), M.dark, L / 2 - 1.2, FLOOR - 0.2, z);
  add(new THREE.BoxGeometry(L, 0.08, W), M.floor, L / 2, FLOOR - 0.04, 0);
  add(new THREE.BoxGeometry(0.12, 0.26, W * 0.96), M.dark, L + 0.05, FLOOR - 0.28, 0);
  for (const z of [-W * 0.42, W * 0.42]) add(new THREE.BoxGeometry(0.03, 0.1, 0.22), M.tail, L + 0.12, FLOOR - 0.28, z, false);

  // baú de vidro
  const bx = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(L, H, W)), M.edge);
  bx.position.set(L / 2, FLOOR + H / 2, 0);
  g.add(bx);
  const parede = (w, hh, x, y, z, ry = 0, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), M.wall); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.renderOrder = 10; g.add(m); };
  parede(L, H, L / 2, FLOOR + H / 2, -W / 2);
  parede(L, H, L / 2, FLOOR + H / 2, W / 2);
  parede(W, H, 0, FLOOR + H / 2, 0, Math.PI / 2);
  parede(L, W, L / 2, FLOOR + H, 0, 0, -Math.PI / 2);
  const pts = [];
  for (let x = 0.6; x < L - 0.1; x += 0.6) for (const z of [-W / 2, W / 2]) pts.push(x, FLOOR, z, x, FLOOR + H, z);
  for (let x = 0.6; x < L - 0.1; x += 0.6) pts.push(x, FLOOR + H, -W / 2, x, FLOOR + H, W / 2);
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(rg, M.rib));

  // portas abertas
  if (portas) {
    for (const s of [-1, 1]) {
      const piv = new THREE.Group();
      piv.position.set(L, FLOOR + H / 2, s * W / 2);
      const pn = new THREE.Mesh(new THREE.PlaneGeometry(W / 2, H), M.door);
      pn.rotation.y = Math.PI / 2;
      pn.position.z = -s * W / 4;
      pn.renderOrder = 11;
      const pe = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.001, H, W / 2)), M.edge);
      pe.position.z = -s * W / 4;
      piv.add(pn, pe);
      piv.rotation.y = s * -1.78;
      g.add(piv);
    }
  }

  // cabine
  const cabL = 1.95, cabH = 2.15, cabW = W * 0.96, cx = -0.12 - cabL / 2;
  add(new RoundedBoxGeometry(cabL, cabH, cabW, 4, 0.14), M.paint, cx, 0.62 + cabH / 2, 0);
  add(new RoundedBoxGeometry(cabL * 0.98, 0.16, cabW * 1.002, 2, 0.04), M.stripe, cx, 1.05, 0, false);
  const vid = new THREE.Mesh(new THREE.PlaneGeometry(cabW * 0.86, 0.78), M.glass);
  vid.position.set(cx - cabL / 2 - 0.006, 0.62 + cabH * 0.72, 0);
  vid.rotation.y = -Math.PI / 2;
  g.add(vid);
  for (const s of [-1, 1]) {
    const jl = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.62), M.glass);
    jl.position.set(cx - 0.32, 0.62 + cabH * 0.72, s * (cabW / 2 + 0.006));
    jl.rotation.y = s > 0 ? 0 : Math.PI;
    g.add(jl);
    add(new THREE.BoxGeometry(0.06, 0.34, 0.1), M.dark, cx - cabL / 2 + 0.12, 0.62 + cabH * 0.7, s * (cabW / 2 + 0.16));
    add(new THREE.BoxGeometry(0.05, 0.14, 0.32), M.lamp, cx - cabL / 2 - 0.02, 0.98, s * cabW * 0.34, false);
  }
  add(new THREE.BoxGeometry(0.16, 0.32, cabW * 0.98), M.dark, cx - cabL / 2 - 0.02, 0.72, 0);
  add(new THREE.CylinderGeometry(0.24, 0.24, 0.9, 24).rotateZ(Math.PI / 2), M.rim, cx + cabL / 2 + 0.6, 0.72, -W * 0.36);

  // rodas
  const roda = (x, z) => {
    const r = 0.47, w = 0.28;
    const t = add(new THREE.CylinderGeometry(r, r, w, 36).rotateX(Math.PI / 2), M.tire, x, r, z);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.012, 24).rotateX(Math.PI / 2), M.rim);
    t.add(a);
  };
  const xt = c.eixoD + c.entreEixos;
  for (const s of [-1, 1]) {
    roda(c.eixoD, s * (W / 2 - 0.2));
    roda(xt, s * (W / 2 - 0.2));
    roda(xt, s * (W / 2 - 0.5));
  }
  return g;
}

// ---------- Volumes ----------
const geoCache = new Map();
const geo = (l, hh, w) => {
  const k = `${l}|${hh}|${w}`;
  if (!geoCache.has(k)) geoCache.set(k, new RoundedBoxGeometry(l - 0.014, hh - 0.014, w - 0.014, 2, 0.02));
  return geoCache.get(k);
};
function listrada(cor) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const x = cv.getContext('2d');
  x.fillStyle = cor; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 5;
  for (let i = -64; i < 128; i += 16) { x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 64, 0); x.stroke(); }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  return t;
}
const MAT = {}, MATF = {};
for (const p of PARADAS) {
  MAT[p.n] = new THREE.MeshStandardMaterial({ color: p.cor, roughness: 0.55, metalness: 0.04 });
  MATF[p.n] = new THREE.MeshStandardMaterial({ map: listrada(p.cor), roughness: 0.55, metalness: 0.04 });
}

let truck = null;
const carga = new THREE.Group();
scene.add(carga);
const rotulos = [];
const anims = [];
const ease = (k) => 1 - Math.pow(1 - k, 3);
const bounce = (k) => { const n = 7.5625, d = 2.75; if (k < 1 / d) return n * k * k; if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75; if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375; return n * (k -= 2.625 / d) * k + 0.984375; };
function animar(o) { anims.push({ t0: performance.now() + (o.delay || 0), dur: 400, ease, ...o }); }

function limparCarga() {
  carga.clear();
  rotulos.forEach((r) => r.parent && r.parent.remove(r));
  rotulos.length = 0;
  anims.length = 0;
}

function voarCamera(pos, alvo, dur = 1100) {
  const p0 = camera.position.clone(), a0 = controls.target.clone();
  animar({ dur, ease, passo: (k) => { camera.position.lerpVectors(p0, pos, k); controls.target.lerpVectors(a0, alvo, k); } });
}

function trocarCaminhao(id) {
  cam = CAMINHOES[id];
  if (truck) scene.remove(truck);
  truck = caminhao(cam);
  scene.add(truck);
  $('#camInfo').innerHTML = `Baú ${num(cam.L, 1)} × ${num(cam.W, 2)} × ${num(cam.H, 2)} m · até ${num(cam.carga)} kg`;
  voarCamera(new THREE.Vector3(cam.L + 6.2, 5.4, 8.8), new THREE.Vector3(cam.L / 2 - 0.4, 1.5, 0));
}

async function montarCarga() {
  sair_curva();
  limparCarga();
  $$('.pd').forEach((e) => e.classList.remove('feito'));
  res = montar(cam, volumes(rota));
  $('#vazio3d').classList.add('off');
  $('#hud').hidden = false;
  hudCarregando();
  const passo = Math.max(9, Math.min(18, 4200 / res.postos.length));
  res.postos.forEach((p, i) => {
    const m = new THREE.Mesh(geo(p.l, p.h, p.w), p.fragil ? MATF[p.parada] : MAT[p.parada]);
    const alvo = new THREE.Vector3(p.x + p.l / 2, FLOOR + p.z + p.h / 2, p.y + p.w / 2 - cam.W / 2);
    m.position.copy(alvo).add(new THREE.Vector3(0, 2.2, 0));
    m.castShadow = true;
    m.receiveShadow = true;
    m.visible = false;
    m.userData = { p, alvo };
    carga.add(m);
    animar({ delay: i * passo, dur: 520, ease: bounce, ini: () => (m.visible = true), passo: (k) => { m.position.y = alvo.y + 2.2 * (1 - k); } });
  });
  const fim = res.postos.length * passo + 600;
  // rótulos por parada quando a parada termina de cair
  for (const pr of rota) {
    const bs = res.postos.filter((p) => p.parada === pr.n);
    if (!bs.length) continue;
    const x0 = Math.min(...bs.map((p) => p.x)), x1 = Math.max(...bs.map((p) => p.x + p.l));
    const zt = Math.max(...bs.map((p) => p.z + p.h));
    const ultimo = Math.max(...bs.map((p) => res.postos.indexOf(p)));
    const el = h(`<div class="lbl3d" style="background:${pr.cor};opacity:0"><i>${pr.n}</i>${pr.n === 1 ? '1ª entrega' : ''}</div>`);
    if (pr.n !== 1) el.classList.add('so-n');
    const o = new CSS2DObject(el);
    o.position.set((x0 + x1) / 2, FLOOR + Math.min(zt, cam.H) + 0.28, 0);
    o.userData.parada = pr.n;
    truck.add(o);
    rotulos.push(o);
    setTimeout(() => (el.style.opacity = 1), ultimo * passo + 500);
  }
  setTimeout(hudPronto, fim);
}

// ---------- Painel ----------
function barra(id, v, lim) {
  const b = $('#' + id);
  b.style.width = `${Math.min(100, (v / lim) * 100)}%`;
  b.parentElement.className = 'bar ' + (v > lim ? 'bad' : v > lim * 0.92 ? 'warn' : 'ok');
}
function hudCarregando() {
  $('#hudSt').className = 'badge acc';
  $('#hudSt').innerHTML = '<span class="spin" style="width:10px;height:10px"></span>montando';
  ['mPeso', 'mVol', 'mD', 'mT', 'mCg'].forEach((i) => ($('#' + i).textContent = '—'));
  ['bPeso', 'bVol', 'bD', 'bT'].forEach((i) => ($('#' + i).style.width = '0'));
  $('#chips').innerHTML = '';
}
function hudPronto() {
  const s = res.resumo;
  $('#mPeso').textContent = `${num(s.kg)} / ${num(cam.carga)} kg`;
  $('#mVol').textContent = `${num(s.volume, 1)} m³ · ${num(s.ocupacao * 100)}%`;
  $('#mD').textContent = `${num(s.eixoD)} / ${num(cam.limD)} kg`;
  $('#mT').textContent = `${num(s.eixoT)} / ${num(cam.limT)} kg`;
  $('#mCg').textContent = `${num(s.cgz, 2)} m do assoalho`;
  barra('bPeso', s.kg, cam.carga);
  barra('bVol', s.ocupacao, 1);
  barra('bD', s.eixoD, cam.limD);
  barra('bT', s.eixoT, cam.limT);
  const ok = !s.naoCoube && s.kg <= cam.carga && s.eixoD <= cam.limD && s.eixoT <= cam.limT;
  $('#hudSt').className = 'badge ' + (ok ? 'ok' : 'bad');
  $('#hudSt').innerHTML = ok ? '<span class="dot"></span>pronta para carregar' : '<span class="dot"></span>não cabe';
  const chips = [];
  if (s.naoCoube) {
    const prox = cam.id === 'vuc' ? '3/4' : 'Toco';
    chips.push(['bad', `${s.naoCoube} volumes não couberam (${num(s.naoCoubeKg)} kg). Use o ${prox} ou faça 2 viagens.`]);
  } else {
    chips.push(['ok', '1ª entrega na porta, última no fundo']);
    chips.push(['ok', 'Nada pesado em cima de frágil']);
    chips.push([s.eixoD <= cam.limD && s.eixoT <= cam.limT ? 'ok' : 'bad', 'Peso por eixo dentro do limite']);
    if (cam.id === 'toco') chips.push(['warn', `Sobram ${num(cam.L - Math.max(...res.postos.map((p) => p.x + p.l)), 1)} m de baú: esta rota cabe no 3/4.`]);
  }
  $('#chips').innerHTML = chips.map(([c, t]) => `<span class="badge ${c}">${c === 'ok' ? ICON.check : ICON.alert}<span>${t}</span></span>`).join('');
  $('#hudIa').hidden = false;
  $('#hudIaT').textContent = parecerCarga(s, ok);
}
function parecerCarga(s, ok) {
  if (s.naoCoube) return `Não coube tudo no ${cam.nome}: ficaram ${s.naoCoube} volumes de fora. Troque de veículo ou divida em 2 viagens, que eu remonto na hora.`;
  const prim = rota[0], ult = rota[rota.length - 1];
  const NOMEF = { ovos: 'os ovos', micro: 'os micro-ondas' };
  const frageis = [...new Set(rota.flatMap((p) => Object.keys(p.itens)).filter((k) => PRODUTOS[k].fragil).map((k) => NOMEF[k] || PRODUTOS[k].nome.toLowerCase()))];
  const pt = Math.round((s.eixoT / (s.eixoD + s.eixoT)) * 100);
  let t = `A última entrega (${ult.nome}) foi para o fundo e a primeira (${prim.nome}) ficou na porta: o motorista nunca tira caixa do lugar para chegar em outra.`;
  if (frageis.length) t += ` ${frageis.join(' e ').replace(/^./, (c) => c.toUpperCase())} foram por cima, sem nada pesado em cima.`;
  t += ` ${pt}% do peso ficou no eixo traseiro${ok ? ', dentro do limite' : ', acima do limite: tire peso do fundo'}.`;
  return t;
}

function listaParadas() {
  const vs = volumes(rota);
  $('#paradas').innerHTML = rota.map((p) => {
    const b = vs.filter((v) => v.parada === p.n);
    const kg = b.reduce((a, v) => a + v.kg, 0);
    return `<div class="pd" data-n="${p.n}"><span class="n" style="background:${p.cor}">${p.n}</span>
      <div><div class="nm">${p.nome}</div><div class="sb">${p.bairro} · ${p.janela}</div></div>
      <div class="rt"><b class="num">${b.length}</b> vol<br>${num(kg)} kg</div></div>`;
  }).join('');
  $$('.pd').forEach((el) => {
    el.addEventListener('mouseenter', () => realcar(+el.dataset.n));
    el.addEventListener('mouseleave', () => realcar(0));
  });
}
function realcar(n) {
  for (const p of PARADAS) {
    const e = n && p.n === n ? 0.45 : 0;
    MAT[p.n].emissive.set(p.cor).multiplyScalar(e);
    MATF[p.n].emissive.set(p.cor).multiplyScalar(e);
  }
}

// ---------- Entregas ----------
let entregando = false;
async function entregar() {
  if (!res) { toast('Calcule o carregamento primeiro', ICON.alert); return; }
  if (entregando || modo !== 'carga') return;
  if (res.resumo.naoCoube) { toast('Monte num veículo em que caiba tudo antes de simular as entregas', ICON.alert); return; }
  entregando = true;
  for (const pr of rota) {
    const el = $(`.pd[data-n="${pr.n}"]`);
    el.classList.add('hl');
    realcar(pr.n);
    const ms = carga.children.filter((m) => m.userData.p.parada === pr.n).sort((a, b) => b.userData.p.x - a.userData.p.x);
    ms.forEach((m, i) => {
      const a = m.position.clone();
      const b = new THREE.Vector3(cam.L + 1.4 + Math.random() * 1.2, 0.25, a.z * 0.6);
      animar({ delay: i * 14, dur: 650, passo: (k) => { m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * 0.5; m.scale.setScalar(1 - k * 0.9); }, fim: () => (m.visible = false) });
    });
    const rot = rotulos.find((r) => r.userData.parada === pr.n);
    if (rot) rot.element.style.opacity = 0;
    await sleep(ms.length * 14 + 900);
    realcar(0);
    el.classList.remove('hl');
    el.classList.add('feito');
  }
  toast(`${rota.length} entregas: nenhuma caixa precisou sair do lugar para pegar outra`);
  entregando = false;
}

// ---------- Teste da curva ----------
const curva = new THREE.Group();
let estrada = null, tCurva = null, estado = null;
function texturaEstrada() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const x = cv.getContext('2d');
  x.fillStyle = '#15191f'; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; x.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
  x.fillStyle = '#e5e7eb';
  x.fillRect(0, 10, 512, 6); x.fillRect(0, 240, 512, 6);
  for (let i = 0; i < 512; i += 128) x.fillRect(i, 125, 70, 6);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(10, 1);
  t.anisotropy = 8;
  return t;
}
const corPeso = (d, dmin, dmax) => new THREE.Color().lerpColors(new THREE.Color('#3b82f6'), new THREE.Color('#ef4444'), Math.min(1, Math.max(0, (d - dmin) / (dmax - dmin))));

function montarCurva() {
  if (!res || res.resumo.naoCoube) res = montar(CAMINHOES.tq, volumes(rota));
  const c = res.resumo.naoCoube ? CAMINHOES.tq : cam;
  curva.clear();
  const tex = texturaEstrada();
  estrada = new THREE.Mesh(new THREE.PlaneGeometry(140, 12), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  estrada.rotation.x = -Math.PI / 2;
  estrada.position.set(0, 0.004, 0);
  estrada.receiveShadow = true;
  curva.add(estrada);
  const dens = res.postos.map((p) => p.kg / (p.l * p.w * p.h));
  const dmin = Math.min(...dens), dmax = Math.max(...dens);
  const topo = Math.max(...res.postos.map((p) => p.z + p.h));
  const th = c.W / 2 - 0.2;
  const tr = [];
  for (const [lado, inverte] of [[2.9, false], [-2.9, true]]) {
    const piv = new THREE.Group();
    piv.position.set(0, 0, lado - th);
    const t = caminhao(c, { portas: false });
    t.position.set(-c.L / 2, 0, th);
    for (const p of res.postos) {
      const z = inverte ? topo - p.z - p.h : p.z;
      const m = new THREE.Mesh(geo(p.l, p.h, p.w), new THREE.MeshStandardMaterial({ color: corPeso(p.kg / (p.l * p.w * p.h), dmin, dmax), roughness: 0.6 }));
      m.position.set(p.x + p.l / 2, FLOOR + z + p.h / 2, p.y + p.w / 2 - c.W / 2);
      m.castShadow = true;
      t.add(m);
    }
    piv.add(t);
    curva.add(piv);
    // centro de gravidade do conjunto e limite de tombamento (estático, com fator de suspensão 0,62)
    const cgz = res.postos.reduce((a, p) => a + p.kg * ((inverte ? topo - p.z - p.h : p.z) + p.h / 2), 0) / res.resumo.kg;
    const hcg = (c.tara * 0.95 + res.resumo.kg * (FLOOR + cgz)) / (c.tara + res.resumo.kg);
    const e = inverte ? 0.25 : 0;
    const aLim = ((th - e) / hcg) * 0.62;
    tr.push({ piv, hcg, aLim, vLim: Math.sqrt(aLim * G * RAIO) * 3.6, caiu: false, ang: 0, vAng: 0 });
  }
  scene.add(curva);
  return tr;
}

function entrar_curva() {
  if (modo === 'curva') return sair_curva();
  modo = 'curva';
  truck.visible = false; carga.visible = false; grid.visible = false;
  rotulos.forEach((r) => (r.element.style.display = 'none'));
  $('#hud').hidden = true; $('#curvaHud').hidden = false; $('#curvaBaixo').hidden = false; $('#stage').classList.add('curva');
  $('#btCurva').innerHTML = `${ICON.reset}<span>Voltar à carga</span>`;
  const tr = montarCurva();
  const [A, B] = tr;
  $('#cA .st').textContent = 'estável';
  $('#cB .st').textContent = 'estável';
  $('#cA').classList.remove('caiu'); $('#cB').classList.remove('caiu');
  const alvo = Math.round((A.vLim + B.vLim) / 2 + (A.vLim - B.vLim) * 0.18);
  estado = { tr, v: 0, alvo, t0: performance.now() };
  voarCamera(new THREE.Vector3(18, 4.4, 0.01), new THREE.Vector3(0, 1.9, 0), 1200);
  tCurva = true;
}
function sair_curva() {
  if (modo !== 'curva') return;
  modo = 'carga';
  scene.remove(curva);
  tCurva = null;
  truck.visible = true; carga.visible = true; grid.visible = true;
  rotulos.forEach((r) => (r.element.style.display = ''));
  $('#hud').hidden = !res; $('#curvaHud').hidden = true; $('#curvaBaixo').hidden = true; $('#stage').classList.remove('curva');
  $('#btCurva').innerHTML = `${ICON.alert}<span>Teste da curva</span>`;
  voarCamera(new THREE.Vector3(cam.L + 6.2, 5.4, 8.8), new THREE.Vector3(cam.L / 2 - 0.4, 1.5, 0));
}
function passoCurva(dt) {
  const s = estado;
  const t = (performance.now() - s.t0) / 1000 - 1.2;
  s.v = t < 0 ? 0 : s.alvo * Math.min(1, ease(Math.min(1, t / 8)));
  const ms = s.v / 3.6, a = (ms * ms) / RAIO / G;
  $('#cVel').textContent = Math.round(s.v);
  $('#cAcc').textContent = `curva de ${RAIO} m · ${num(a, 2)} g lateral`;
  estrada.material.map.offset.x += (ms * dt) / 14;
  s.tr.forEach((T, i) => {
    const card = i === 0 ? $('#cA') : $('#cB');
    if (!T.caiu && a >= T.aLim) {
      T.caiu = true;
      T.vAng = 0.4;
      card.classList.add('caiu');
      card.querySelector('.st').textContent = `tombou a ${Math.round(s.v)} km/h`;
    }
    if (T.caiu) {
      if (T.ang < 1.45) { T.vAng += dt * 2.6; T.ang = Math.min(1.45, T.ang + T.vAng * dt); }
    } else {
      T.ang = (a / T.aLim) * 0.07;
      if (s.v >= s.alvo - 0.5) card.querySelector('.st').textContent = `estável · aguenta até ${Math.round(T.vLim)} km/h`;
      else card.querySelector('.st').textContent = a > 0.01 ? `inclinando ${num((T.ang * 180) / Math.PI, 1)}°` : 'estável';
    }
    T.piv.rotation.x = -T.ang;
  });
}

// ---------- Dica ao passar o mouse ----------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
renderer.domElement.addEventListener('pointermove', (e) => {
  if (modo !== 'carga') return;
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(carga.children.filter((m) => m.visible), false)[0];
  const tip = $('#tip');
  if (!hit) { tip.hidden = true; return; }
  const p = hit.object.userData.p, pr = PARADAS.find((x) => x.n === p.parada);
  tip.hidden = false;
  tip.style.left = `${e.clientX - r.left + 14}px`;
  tip.style.top = `${e.clientY - r.top + 14}px`;
  tip.innerHTML = `<b><span style="color:${pr.cor}">●</span> Parada ${pr.n} · ${pr.nome}</b>${p.nome}<br><span class="muted">${num(p.kg, 1)} kg${p.fragil ? ' · frágil' : ''} · ${num(p.x, 2)} m da cabine</span>`;
});
renderer.domElement.addEventListener('pointerleave', () => ($('#tip').hidden = true));

// ---------- Loop ----------
function tamanho() {
  const r = host.getBoundingClientRect();
  renderer.setSize(r.width, r.height);
  css.setSize(r.width, r.height);
  camera.aspect = r.width / r.height;
  camera.updateProjectionMatrix();
}
new ResizeObserver(tamanho).observe(host);
let tAnt = performance.now();
renderer.setAnimationLoop(() => {
  const agora = performance.now();
  const dt = Math.min(0.05, (agora - tAnt) / 1000);
  tAnt = agora;
  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i];
    if (agora < a.t0) continue;
    if (!a.iniciado) { a.iniciado = true; a.ini && a.ini(); }
    const k = Math.min(1, (agora - a.t0) / a.dur);
    a.passo && a.passo(a.ease(k));
    if (k >= 1) { a.fim && a.fim(); anims.splice(i, 1); }
  }
  if (tCurva) passoCurva(dt);
  controls.update();
  renderer.render(scene, camera);
  css.render(scene, camera);
});

// ---------- Calcular (processamento visível) ----------
let calculando = false;
async function calcular() {
  if (calculando || entregando) return;
  calculando = true;
  $('#btMontar').classList.remove('pulsa');
  $('#btMontar').disabled = true;
  sair_curva();
  limparCarga();
  const vs = volumes(rota);
  const kg = vs.reduce((a, v) => a + v.kg, 0);
  $('#proc').hidden = false;
  $('#procL').innerHTML = '';
  $('#procB').style.width = '0';
  const etapas = [
    [`A IA está lendo ${vs.length} volumes de ${rota.length} pedidos`, 520],
    ['Ordenando pela sequência da rota: última entrega no fundo', 640],
    ['Separando os frágeis para ir por cima', 560],
    [`Testando posições no baú do ${cam.nome}`, 1250],
    [`Conferindo peso por eixo (${num(kg)} kg na rota)`, 620],
  ];
  const t0 = performance.now();
  const tot = etapas.reduce((a, e) => a + e[1], 0);
  const cont = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / tot);
    $('#procB').style.width = `${k * 100}%`;
    $('#procN').textContent = `${num(Math.round(k * vs.length * 37))} posições`;
  }, 60);
  for (const [t, ms] of etapas) {
    const el = h(`<div><span class="spin" style="width:12px;height:12px"></span><span>${t}</span></div>`);
    $('#procL').appendChild(el);
    await sleep(ms);
    el.classList.add('ok');
    el.querySelector('.spin').outerHTML = ICON.check;
  }
  clearInterval(cont);
  $('#procB').style.width = '100%';
  $('#procN').textContent = `${num(vs.length * 37)} posições`;
  $('#procT').textContent = 'A IA achou a melhor disposição';
  await sleep(550);
  $('#proc').hidden = true;
  $('#procT').textContent = 'A IA está calculando o carregamento';
  montarCarga();
  $('#btMontar').disabled = false;
  $('#btMontar').querySelector('span').textContent = 'Recalcular com a IA';
  calculando = false;
}

// ---------- Cadastro de entrega ----------
const CLIENTES = [
  { n: 6, nome: 'Conveniência Posto 44', bairro: 'Setor Sul', end: 'Av. 136, 880', janela: '13:30–14:00', cor: '#22d3ee', ultimo: { bebida: 22, galao: 10, biscoito: 8, papel: 4 } },
  { n: 7, nome: 'Conveniência Vila Rica', bairro: 'Setor Coimbra', end: 'Rua 12, 302', janela: '14:10–14:40', cor: '#f87171', ultimo: { bebida: 12, biscoito: 6, galao: 4 } },
  { n: 8, nome: 'Supermercado Bom Lar', bairro: 'Setor Pedro Ludovico', end: 'Av. 4ª Radial, 1.150', janela: '14:30–15:30', cor: '#4ade80', ultimo: { arroz: 10, oleo: 8, acucar: 6 } },
  { n: 9, nome: 'Padaria Conde', bairro: 'Setor Marista', end: 'Rua 1.136, 45', janela: '15:00–15:30', cor: '#facc15', ultimo: { acucar: 8, ovos: 4, oleo: 4 } },
];
const CORES = ['#60a5fa', '#34d399', '#fbbf24', '#f472b6', '#a78bfa', '#22d3ee', '#f87171', '#4ade80', '#facc15'];
let cliSel = null, itensNovos = {};
$('#btNova').innerHTML = `<span style="font-size:18px;line-height:1">+</span><span>Nova entrega</span>`;
$('#feProd').innerHTML = Object.entries(PRODUTOS).map(([k, p]) => `<option value="${k}">${p.nome}</option>`).join('');
function abrirForm() {
  $('#formEnt').hidden = false;
  $('#btNova').parentElement.hidden = true;
  cliSel = null; itensNovos = {};
  $('#feCli').value = '';
  $('#feMsg').textContent = ''; $('#feLog').innerHTML = '';
  $('#feLer').disabled = false; $('#feLer').innerHTML = `${ICON.spark}<span>Ler com a IA</span>`;
  $('#feInfo').hidden = true;
  desenharItens();
  setTimeout(() => $('#feCli').focus(), 50);
  setTimeout(() => $('#formEnt').scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
}
function fecharForm() { $('#formEnt').hidden = true; $('#btNova').parentElement.hidden = false; $('#feSug').hidden = true; }
$('#btNova').onclick = abrirForm;
$('#feX').onclick = fecharForm;
const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
$('#feCli').addEventListener('input', () => {
  const bruto = $('#feCli').value.trim();
  const q = semAcento(bruto);
  const ja = new Set(rota.map((r) => r.nome));
  const l = CLIENTES.filter((c) => !ja.has(c.nome) && q && semAcento(c.nome + ' ' + c.bairro).includes(q));
  $('#feSug').hidden = !l.length;
  $('#feSug').innerHTML = l.map((c, i) => {
    const ini = semAcento(c.nome).indexOf(q);
    const nm = ini >= 0 ? `${c.nome.slice(0, ini)}<mark>${c.nome.slice(ini, ini + q.length)}</mark>${c.nome.slice(ini + q.length)}` : c.nome;
    return `<button type="button" data-n="${c.n}" class="${i ? '' : 'sel'}">${nm}<small>${c.end} · ${c.bairro}</small></button>`;
  }).join('');
});
$('#feCli').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); const b = $('#feSug button.sel'); if (b && !$('#feSug').hidden) escolher(+b.dataset.n); }
});
$('#feSug').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) escolher(+b.dataset.n); });
async function escolher(n, itens) {
  cliSel = CLIENTES.find((c) => c.n === n);
  $('#feCli').value = cliSel.nome;
  $('#feSug').hidden = true;
  $('#feInfo').hidden = false;
  $('#feInfo').innerHTML = `<span class="n" style="background:${CORES[rota.length % CORES.length]}">${rota.length + 1}</span><div>${cliSel.end} · ${cliSel.bairro}<br><span class="muted">recebe ${cliSel.janela} · ${itens ? 'itens lidos pela IA' : 'último pedido puxado'}</span></div>`;
  itensNovos = {};
  desenharItens();
  for (const [k, q] of Object.entries(itens || cliSel.ultimo)) { await sleep(170); itensNovos[k] = q; desenharItens(k); }
}
const PEDIDO = 'Boa tarde! Aqui é a Sandra, da Conveniência Posto 44. Pra amanhã preciso de 22 caixas de refrigerante, 10 galões de água, 8 caixas de biscoito e 4 fardos de papel higiênico. Se der, chega antes das 14h que depois o movimento aperta 🙏';
const PALAVRAS = { acucar: ['acucar'], ovos: ['ovo', 'ovos'], oleo: ['oleo'], limpeza: ['detergente', 'limpeza'], arroz: ['arroz'], bebida: ['refrigerante', 'refri', 'coca'], galao: ['galao', 'galoes', 'agua'], papel: ['papel'], biscoito: ['biscoito', 'bolacha'], micro: ['micro-ondas', 'microondas'] };
function lerPedido(txt) {
  const tk = semAcento(txt).replace(/[^a-z0-9\- ]/g, ' ').split(/\s+/).filter(Boolean);
  const itens = {};
  tk.forEach((w, i) => {
    const k = Object.keys(PALAVRAS).find((p) => PALAVRAS[p].includes(w));
    if (!k || itens[k]) return;
    for (let j = i - 1; j >= Math.max(0, i - 4); j--) if (/^\d+$/.test(tk[j])) { itens[k] = +tk[j]; break; }
  });
  const cli = CLIENTES.find((c) => semAcento(txt).includes(semAcento(c.nome).split(' ').slice(-1)[0]) && semAcento(txt).includes(semAcento(c.nome).split(' ')[0]));
  return { cli, itens };
}
async function lerComIA() {
  const b = $('#feLer');
  if (b.disabled) return;
  b.disabled = true;
  const caixa = $('#feMsg');
  if (!caixa.textContent.trim()) {
    caixa.classList.add('caret');
    for (const ch of PEDIDO) { caixa.textContent += ch; await sleep(ch === ',' || ch === '.' ? 60 : 9); }
    caixa.classList.remove('caret');
  }
  b.innerHTML = '<span class="spin" style="width:12px;height:12px"></span><span>A IA está lendo o pedido…</span>';
  const { cli, itens } = lerPedido(caixa.textContent);
  const log = $('#feLog'); log.innerHTML = '';
  const linha = async (t) => { const el = h(`<div><i>${ICON.check}</i><span>${t}</span></div>`); log.appendChild(el); await sleep(380); };
  await sleep(500);
  if (!cli) { await linha('Não achei o cliente no cadastro. Escolha abaixo.'); b.disabled = false; b.innerHTML = `${ICON.spark}<span>Ler de novo</span>`; return; }
  await linha(`Cliente: <b>${cli.nome}</b>, ${cli.bairro}`);
  for (const [k, q] of Object.entries(itens)) await linha(`${q} × ${PRODUTOS[k].nome}`);
  if (/cuidado|quebr|fragil/.test(semAcento(caixa.textContent))) await linha('Pediu cuidado: os frágeis vão por cima, longe do pesado');
  const hr = semAcento(caixa.textContent).match(/antes das? (\d{1,2})h/);
  if (hr) await linha(`Quer receber antes das ${hr[1]}h: a janela de recebimento é ${cli.janela}, dá certo`);
  await escolher(cli.n, itens);
  b.innerHTML = `${ICON.check}<span>Pedido lido. Confira e cadastre</span>`;
  $('#feSalvar').classList.add('pulsa');
}
$('#feLer').onclick = lerComIA;
function desenharItens(novo) {
  const es = Object.entries(itensNovos);
  $('#feItens').innerHTML = es.length ? es.map(([k, q]) => `<div class="fe-it${k === novo ? ' novo' : ''}"><span>${PRODUTOS[k].nome}</span><span class="q">${q} un</span><button type="button" data-k="${k}" aria-label="Remover">×</button></div>`).join('') : '<div class="fe-vaz">Escolha o cliente para puxar o pedido</div>';
  const kg = es.reduce((a, [k, q]) => a + PRODUTOS[k].kg * q, 0), vol = es.reduce((a, [, q]) => a + q, 0);
  $('#feTot').textContent = es.length ? `${vol} volumes · ${num(kg)} kg` : '';
  $('#feSalvar').disabled = !(cliSel && es.length);
}
$('#feItens').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { delete itensNovos[b.dataset.k]; desenharItens(); } });
$('#feAdd').onclick = () => {
  const k = $('#feProd').value, q = Math.max(1, +$('#feQtd').value || 1);
  itensNovos[k] = (itensNovos[k] || 0) + q;
  desenharItens(k);
};
$('#formEnt').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!cliSel) return;
  const n = rota.length + 1;
  const cor = CORES[(n - 1) % CORES.length];
  const nova = { n, nome: cliSel.nome, bairro: cliSel.bairro, janela: cliSel.janela, cor, itens: { ...itensNovos } };
  const ex = PARADAS.find((p) => p.n === n);
  if (ex) Object.assign(ex, nova); else PARADAS.push(nova);
  MAT[n] = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.55, metalness: 0.04 });
  MATF[n] = new THREE.MeshStandardMaterial({ map: listrada(cor), roughness: 0.55, metalness: 0.04 });
  rota.push(PARADAS.find((p) => p.n === n));
  $('#feSalvar').classList.remove('pulsa');
  fecharForm();
  listaParadas();
  topoRota();
  $(`.pd[data-n="${n}"]`).classList.add('entrou');
  const vols = Object.values(nova.itens).reduce((a, b) => a + b, 0);
  toast(`Entrega cadastrada: ${nova.nome}, ${vols} volumes`);
  if (res) $('#btMontar').querySelector('span').textContent = 'Recalcular com a IA';
  $('#btMontar').classList.add('pulsa');
});

// ---------- Botões ----------
$('#btMontar').innerHTML = `${ICON.spark}<span>Calcular com a IA</span>`;
$('#btEntregar').innerHTML = `${ICON.truck}<span>Simular entregas</span>`;
$('#btCurva').innerHTML = `${ICON.alert}<span>Teste da curva</span>`;
$('#btMontar').onclick = calcular;
$('#btEntregar').onclick = entregar;
$('#btCurva').onclick = entrar_curva;
$('#cams').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || entregando) return;
  $$('#cams button').forEach((x) => x.classList.toggle('on', x === b));
  sair_curva();
  trocarCaminhao(b.dataset.c);
  if (res) montarCarga();
});
function topoRota() {
  const tot = volumes(rota);
  $('#rotaTit').textContent = `${rota.length} entregas · ${tot.length} volumes`;
  $('#rotaSub').textContent = `${num(tot.reduce((a, v) => a + v.kg, 0))} kg · saída 07:00`;
}
listaParadas();
topoRota();
tamanho();
trocarCaminhao('tq');
$('#btMontar').classList.add('pulsa');
$('#hud').hidden = true;
