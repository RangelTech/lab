import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { $, $$, h, sleep, brl, toast, ICON } from '/assets/lab.js';
import qrcode from '/assets/vendor/qrcode.js';

/* ---------- cardápio ---------- */
const TAM = [
  { id: '1p', nome: '1 andar · 15 cm', sub: 'serve 15', p: 180, tiers: [0.74], f: .7, serve: 15 },
  { id: '1m', nome: '1 andar · 20 cm', sub: 'serve 25', p: 260, tiers: [0.95], f: 1, serve: 25 },
  { id: '2a', nome: '2 andares', sub: '20 + 15 cm · serve 40', p: 420, tiers: [0.95, 0.7], f: 1.6, serve: 40 },
  { id: '3a', nome: '3 andares', sub: '20 + 15 + 10 cm · serve 55', p: 620, tiers: [0.98, 0.74, 0.5], f: 2.2, serve: 55 },
];
const MASSA = [
  { id: 'baunilha', nome: 'Baunilha', p: 0, c: '#f1d79f' }, { id: 'chocolate', nome: 'Chocolate 50%', p: 0, c: '#5b3526' },
  { id: 'redvelvet', nome: 'Red velvet', p: 25, c: '#9b2232' }, { id: 'cenoura', nome: 'Cenoura', p: 0, c: '#e4a053' },
];
const RECH = [
  { id: 'brigadeiro', nome: 'Brigadeiro', p: 0, c: '#4b2a1d' }, { id: 'ninho', nome: 'Ninho com morango', p: 30, c: '#f6efe1' },
  { id: 'doceleite', nome: 'Doce de leite e nozes', p: 40, c: '#c4884a' }, { id: 'ganache', nome: 'Ganache meio amargo', p: 20, c: '#3a2119' },
  { id: 'maracuja', nome: 'Mousse de maracujá', p: 15, c: '#f2c14e' }, { id: 'pistache', nome: 'Pistache', p: 60, c: '#a7c27c' },
];
const COB = [
  { id: 'chantininho', nome: 'Chantininho', sub: 'leve, branco', p: 0, cor: false }, { id: 'butter', nome: 'Buttercream', sub: 'na cor que quiser', p: 30, cor: true },
  { id: 'ganache', nome: 'Ganache', sub: 'chocolate brilhante', p: 40, cor: false }, { id: 'naked', nome: 'Naked cake', sub: 'massa aparente', p: -20, cor: false },
  { id: 'pasta', nome: 'Pasta americana', sub: 'lisa, acabamento fino', p: 80, cor: true },
];
const CORES = [['branco', '#fbf6ef'], ['rosa', '#f2bcc3'], ['lilás', '#d6c2e7'], ['azul', '#bcd6ea'], ['sálvia', '#bacfb2'], ['manteiga', '#f5e2a6']];
const DRIP = [{ id: 'nenhum', nome: 'Sem drip', p: 0 }, { id: 'choco', nome: 'Drip de chocolate', p: 35 }, { id: 'ouro', nome: 'Drip dourado', p: 45 }, { id: 'frutas', nome: 'Calda de frutas vermelhas', p: 30 }];
const DECO = [
  { id: 'flores', nome: 'Flores de açúcar', p: 40 }, { id: 'morangos', nome: 'Morangos frescos', p: 28 },
  { id: 'macarons', nome: 'Macarons', p: 42 }, { id: 'ouro', nome: 'Folha de ouro', p: 30 }, { id: 'topo', nome: 'Topo com nome', p: 35 },
];
const DATAS = [['Sex', '02/01', true], ['Sáb', '03/01'], ['Dom', '04/01'], ['Ter', '06/01'], ['Qua', '07/01'], ['Sáb', '10/01']];

const S = { tam: '1m', massa: 'baunilha', rech: ['brigadeiro'], cob: 'chantininho', cor: 'branco', drip: 'nenhum', deco: new Set(), topo: 'Feliz 30, Ana', data: '03/01' };
const by = (L, id) => L.find((x) => x.id === id);

function itens(s = S) {
  const t = by(TAM, s.tam), f = t.f, L = [];
  const r = (v) => Math.round(v * f / 5) * 5;
  L.push({ k: 'tam', n: `Bolo · ${t.nome}`, s: t.sub, v: t.p });
  const m = by(MASSA, s.massa); L.push({ k: 'massa', n: `Massa ${m.nome.toLowerCase()}`, v: r(m.p) });
  s.rech.forEach((id, i) => { const x = by(RECH, id); L.push({ k: `rech${i}`, n: `Recheio: ${x.nome.toLowerCase()}`, v: r(x.p) }); });
  const c = by(COB, s.cob); L.push({ k: 'cob', n: `Cobertura: ${c.nome.toLowerCase()}`, s: c.cor ? `cor ${s.cor}` : '', v: r(c.p) });
  const d = by(DRIP, s.drip); if (d.id !== 'nenhum') L.push({ k: 'drip', n: d.nome, v: r(d.p) });
  DECO.forEach((x) => { if (s.deco.has(x.id)) L.push({ k: x.id, n: x.nome, s: x.id === 'topo' ? `“${s.topo}”` : '', v: x.id === 'topo' ? x.p : r(x.p) }); });
  return L;
}
const total = (s = S) => itens(s).reduce((a, b) => a + b.v, 0);

/* ---------- 3D ---------- */
const cv = $('#cv');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = .55;
const cam = new THREE.PerspectiveCamera(30, 1, .1, 100);
cam.position.set(0, 2.5, 6.4);
const ctl = new OrbitControls(cam, cv);
ctl.enableDamping = true; ctl.autoRotate = true; ctl.autoRotateSpeed = 1.1; ctl.enablePan = false;
ctl.minDistance = 3.5; ctl.maxDistance = 9; ctl.maxPolarAngle = Math.PI * .52; ctl.target.set(0, 1.1, 0);
const sol = new THREE.DirectionalLight(0xfff4ea, 2.2); sol.position.set(3, 6.5, 4); sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 6; sol.shadow.bias = -.0004;
Object.assign(sol.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 });
scene.add(sol, new THREE.HemisphereLight(0xfff8f2, 0xe9d6cc, .55));
const chao = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: .16 }));
chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; scene.add(chao);

// prato de bolo em cerâmica
const pratoMat = new THREE.MeshPhysicalMaterial({ color: 0xfbfbfa, roughness: .28, clearcoat: .6, clearcoatRoughness: .2 });
let prato;
function fazerPrato(r) {
  if (prato) { scene.remove(prato); prato.geometry.dispose(); }
  const p = [[0, 0], [.62, 0], [.64, .02], [.6, .05], [.24, .1], [.16, .16], [.15, .36], [.2, .41], [r, .44], [r + .03, .47], [r, .5], [0, .5]].map(([x, y]) => new THREE.Vector2(x, y));
  prato = new THREE.Mesh(new THREE.LatheGeometry(p, 96), pratoMat);
  prato.castShadow = prato.receiveShadow = true; scene.add(prato);
}

let semente = 7;
const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
function texCanvas(w, hgt, draw) { const c = document.createElement('canvas'); c.width = w; c.height = hgt; draw(c.getContext('2d'), w, hgt); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
const espatula = texCanvas(512, 256, (g, w, hh) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, hh);
  for (let i = 0; i < 140; i++) { const y = Math.random() * hh; g.strokeStyle = `rgba(${Math.random() < .5 ? 255 : 0},${Math.random() < .5 ? 255 : 0},${Math.random() < .5 ? 255 : 0},.05)`; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 4, w * .6, y - 4, w, y + Math.random() * 3); g.stroke(); }
});
espatula.colorSpace = THREE.NoColorSpace;
function nakedTex(massa, r1, r2) {
  return texCanvas(1024, 512, (g, w, hh) => {
    const bandas = [[0, .26, massa], [.26, .35, r1], [.35, .63, massa], [.63, .72, r2], [.72, 1, massa]];
    bandas.forEach(([a, b, c]) => { g.fillStyle = c; g.fillRect(0, a * hh, w, (b - a) * hh + 1); });
    for (let i = 0; i < 9000; i++) { const x = Math.random() * w, y = Math.random() * hh; g.fillStyle = `rgba(${Math.random() < .5 ? '255,240,215' : '80,40,20'},${Math.random() * .18})`; g.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3); }
    for (let i = 0; i < 70; i++) { const x = Math.random() * w, y = Math.random() * hh, ww = 40 + Math.random() * 160; g.fillStyle = `rgba(252,248,240,${.25 + Math.random() * .45})`; g.beginPath(); g.ellipse(x, y, ww, 6 + Math.random() * 18, 0, 0, 6.28); g.fill(); }
  });
}
const TEXTO = (txt) => texCanvas(1024, 300, (g, w, hh) => {
  g.clearRect(0, 0, w, hh); g.fillStyle = '#e8c06a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `italic 700 ${txt.length > 14 ? 120 : 150}px "Brush Script MT", "Segoe Script", Georgia, cursive`;
  g.shadowColor = 'rgba(120,80,20,.45)'; g.shadowBlur = 4; g.shadowOffsetY = 3; g.fillText(txt, w / 2, hh / 2);
});

let bolo = new THREE.Group(); scene.add(bolo);
const ALT = .58;
function limpar(o) { o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) [].concat(m.material).forEach((x) => { if (x.map && x.map !== espatula) x.map.dispose(); x.dispose(); }); }); }
function malha(geo, mat, sombra = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = sombra; m.receiveShadow = true; return m; }
function corCob(s) { const c = by(COB, s.cob); if (c.cor) return CORES.find((x) => x[0] === s.cor)[1]; return { chantininho: '#fbf6ee', ganache: '#3d2318', naked: '#f4ead8' }[s.cob]; }

function montarBolo(s = S, alvo = bolo) {
  limpar(alvo); alvo.clear(); semente = 11;
  const t = by(TAM, s.tam), cob = by(COB, s.cob), massa = by(MASSA, s.massa).c;
  const r1 = by(RECH, s.rech[0]).c, r2 = by(RECH, s.rech[1] || s.rech[0]).c;
  const base = .5;
  let y = base;
  const andares = [];
  t.tiers.forEach((r, i) => {
    const hh = i === 0 ? ALT : ALT * .96;
    let lado, topo;
    if (s.cob === 'naked') {
      lado = new THREE.MeshStandardMaterial({ map: nakedTex(massa, r1, r2), roughness: .86 });
      topo = new THREE.MeshStandardMaterial({ color: '#f6eddc', roughness: .8 });
    } else {
      const rough = { chantininho: .72, butter: .55, ganache: .2, pasta: .42 }[s.cob];
      lado = new THREE.MeshPhysicalMaterial({ color: corCob(s), roughness: rough, bumpMap: s.cob === 'pasta' || s.cob === 'ganache' ? null : espatula, bumpScale: 1.2, sheen: s.cob === 'pasta' ? .2 : .5, sheenColor: '#ffffff', clearcoat: s.cob === 'ganache' ? .7 : 0 });
      topo = lado;
    }
    const g = new THREE.CylinderGeometry(r, r, hh, 120, 1, false);
    const m = malha(g, [lado, topo, topo]); m.position.y = y + hh / 2; alvo.add(m);
    // borda arredondada no topo
    if (s.cob !== 'naked') { const tor = malha(new THREE.TorusGeometry(r - .028, .03, 14, 120), lado); tor.rotation.x = Math.PI / 2; tor.position.y = y + hh - .005; alvo.add(tor); }
    // pérolas na base (bico de confeitar)
    if (s.cob === 'chantininho' || s.cob === 'butter') {
      const n = Math.round(r * 44), geo = new THREE.SphereGeometry(.034, 14, 10);
      const inst = new THREE.InstancedMesh(geo, lado, n); const o = new THREE.Object3D();
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; o.position.set(Math.cos(a) * (r + .012), y + .03, Math.sin(a) * (r + .012)); o.scale.set(1, .85, 1); o.updateMatrix(); inst.setMatrixAt(k, o.matrix); }
      inst.castShadow = true; alvo.add(inst);
    }
    andares.push({ r, y, hh });
    y += hh;
  });
  const topoY = y, rt = t.tiers[t.tiers.length - 1];

  // drip
  if (s.drip !== 'nenhum') {
    const mat = s.drip === 'ouro' ? new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: .22 })
      : new THREE.MeshPhysicalMaterial({ color: s.drip === 'choco' ? '#3a1f14' : '#7a1225', roughness: .14, clearcoat: 1 });
    andares.forEach(({ r, y: y0, hh }) => {
      if (s.drip === 'ouro') { const cap = malha(new THREE.TorusGeometry(r - .004, .022, 12, 120), mat); cap.rotation.x = Math.PI / 2; cap.position.y = y0 + hh - .012; alvo.add(cap); }
      else { const cap = malha(new THREE.CylinderGeometry(r + .012, r + .012, .04, 120), mat); cap.position.y = y0 + hh - .01; alvo.add(cap); }
      const n = Math.round(r * 30);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + rnd() * .12, len = .06 + rnd() * (k % 3 === 0 ? .2 : .1);
        const d = malha(new THREE.CapsuleGeometry(.026 + rnd() * .008, len, 6, 12), mat);
        d.position.set(Math.cos(a) * (r + .014), y0 + hh - .02 - len / 2, Math.sin(a) * (r + .014)); alvo.add(d);
      }
    });
  }
  // flores em cascata
  if (s.deco.has('flores')) {
    const cores = ['#f6d3d6', '#fffaf4', '#f4c8a8', '#a3263d', '#f1b5c0'];
    const folha = new THREE.MeshStandardMaterial({ color: '#7f9a7a', roughness: .7 });
    const flor = (pos, esc, cor) => {
      const gr = new THREE.Group(); const mp = new THREE.MeshStandardMaterial({ color: cor, roughness: .6, side: THREE.DoubleSide });
      const pet = new THREE.SphereGeometry(.07, 16, 10);
      for (let k = 0; k < 7; k++) { const p = malha(pet, mp); const a = (k / 7) * Math.PI * 2; p.scale.set(1, .32, .62); p.position.set(Math.cos(a) * .06, 0, Math.sin(a) * .06); p.rotation.y = -a; p.rotation.z = .35; gr.add(p); }
      for (let k = 0; k < 5; k++) { const p = malha(pet, mp); const a = (k / 5) * Math.PI * 2 + .4; p.scale.set(.7, .4, .45); p.position.set(Math.cos(a) * .03, .03, Math.sin(a) * .03); p.rotation.y = -a; p.rotation.z = .8; gr.add(p); }
      gr.add(malha(new THREE.SphereGeometry(.025, 10, 8), new THREE.MeshStandardMaterial({ color: '#e7c46a', roughness: .5 })));
      gr.position.copy(pos); gr.scale.setScalar(esc); gr.lookAt(pos.clone().multiplyScalar(2).setY(pos.y + .6)); alvo.add(gr);
    };
    const folhaEm = (pos) => { const f = malha(new THREE.SphereGeometry(.06, 10, 8), folha); f.scale.set(.45, .12, 1); f.position.copy(pos); f.rotation.set(rnd(), rnd() * 6, rnd()); alvo.add(f); };
    andares.forEach(({ r, y: y0, hh }, i) => {
      const a0 = .6 + i * .5;
      for (let k = 0; k < 3; k++) { const a = a0 + k * .22, yy = y0 + hh * (.85 - k * .32); const p = new THREE.Vector3(Math.cos(a) * (r + .05), yy, Math.sin(a) * (r + .05)); flor(p, .9 + rnd() * .5, cores[(i + k) % cores.length]); folhaEm(p.clone().add(new THREE.Vector3(.06, -.08, .04))); }
    });
    [[-.2, .1], [.05, -.15], [.22, .12]].forEach(([x, z], k) => flor(new THREE.Vector3(x * rt * 1.6, topoY + .05, z * rt * 1.6), 1.2, cores[k + 1]));
  }
  if (s.deco.has('morangos')) {
    const mat = new THREE.MeshPhysicalMaterial({ color: '#c3122d', roughness: .3, clearcoat: .6 }), verde = new THREE.MeshStandardMaterial({ color: '#3f7a35', roughness: .6 });
    const n = 8;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, gr = new THREE.Group();
      const m = malha(new THREE.SphereGeometry(.075, 18, 14), mat); m.scale.set(1, 1.25, 1); gr.add(m);
      const cp = malha(new THREE.ConeGeometry(.06, .03, 6), verde); cp.position.y = .09; cp.rotation.x = Math.PI; gr.add(cp);
      gr.position.set(Math.cos(a) * rt * .7, topoY + .09, Math.sin(a) * rt * .7); gr.rotation.set(.5, -a, .2); alvo.add(gr);
    }
  }
  if (s.deco.has('macarons')) {
    const cores = ['#f3c3cc', '#cde4c5', '#f6e3a8', '#d8c6ea', '#bcd8ec'];
    const rech = new THREE.MeshStandardMaterial({ color: '#fbf3e6', roughness: .6 });
    const n = 6;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + .3, gr = new THREE.Group(), mt = new THREE.MeshStandardMaterial({ color: cores[k % 5], roughness: .7 });
      const cs = new THREE.SphereGeometry(.08, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      const t1 = malha(cs, mt); t1.scale.set(1, .38, 1); t1.position.y = .022; gr.add(t1);
      const t2 = malha(cs, mt); t2.scale.set(1, -.38, 1); t2.position.y = -.022; gr.add(t2);
      gr.add(malha(new THREE.CylinderGeometry(.072, .072, .03, 20), rech));
      gr.position.set(Math.cos(a) * rt * .78, topoY + .07, Math.sin(a) * rt * .78); gr.rotation.set(Math.PI / 2.6, 0, 0); gr.rotation.y = -a + Math.PI / 2; alvo.add(gr);
    }
  }
  if (s.deco.has('ouro')) {
    const mat = new THREE.MeshStandardMaterial({ color: '#d6a43c', metalness: 1, roughness: .3, side: THREE.DoubleSide });
    andares.forEach(({ r, y: y0, hh }) => {
      for (let k = 0; k < Math.round(r * 9); k++) {
        const sh = new THREE.Shape(); const n = 7, rr = .05 + rnd() * .06;
        for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2, q = rr * (.6 + rnd() * .6); j ? sh.lineTo(Math.cos(a) * q, Math.sin(a) * q) : sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
        const f = malha(new THREE.ShapeGeometry(sh), mat, false);
        const a = -1.2 + rnd() * 2.6, yy = y0 + hh * (.25 + rnd() * .6);
        f.position.set(Math.cos(a) * (r + .004), yy, Math.sin(a) * (r + .004)); f.lookAt(Math.cos(a) * 9, yy, Math.sin(a) * 9); alvo.add(f);
      }
    });
  }
  if (s.deco.has('topo') && s.topo.trim()) {
    const gr = new THREE.Group();
    const placa = malha(new THREE.PlaneGeometry(1.15, .34), new THREE.MeshStandardMaterial({ map: TEXTO(s.topo.trim()), transparent: true, metalness: .55, roughness: .35, side: THREE.DoubleSide }), false);
    placa.position.y = .42; gr.add(placa);
    const pau = new THREE.MeshStandardMaterial({ color: '#d9b25a', metalness: .9, roughness: .3 });
    [-.32, .32].forEach((x) => { const p = malha(new THREE.CylinderGeometry(.008, .008, .5), pau); p.position.set(x, .2, 0); gr.add(p); });
    gr.position.y = topoY; alvo.add(gr);
    alvo.userData.topo = gr;
  }
  alvo.userData.alt = topoY;
  return { topoY, rb: t.tiers[0] };
}

let alvoCam = { y: 1.1, d: 6.4 };
function reconstruir(pop = true) {
  const { topoY, rb } = montarBolo();
  fazerPrato(rb + .2);
  alvoCam = { y: .5 + (topoY - .5) * .55 + (S.deco.has('topo') ? .15 : 0), d: 4.6 + topoY * 1.2 };
  if (pop) { bolo.scale.setScalar(.965); }
  $('#serve').textContent = `serve ${by(TAM, S.tam).serve} pessoas`;
  $('#plNome').textContent = `${by(TAM, S.tam).nome} · ${by(COB, S.cob).nome}${by(COB, S.cob).cor ? ` ${S.cor}` : ''}${S.drip !== 'nenhum' ? ` · ${by(DRIP, S.drip).nome.toLowerCase()}` : ''}`;
}
function tamanho() { const r = cv.parentElement.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); }
new ResizeObserver(tamanho).observe(cv.parentElement);
function laco() {
  requestAnimationFrame(laco);
  bolo.scale.lerp(new THREE.Vector3(1, 1, 1), .14);
  ctl.target.y += (alvoCam.y - ctl.target.y) * .06;
  const v = cam.position.clone().sub(ctl.target); const d = v.length(); v.setLength(d + (alvoCam.d - d) * .06); cam.position.copy(ctl.target).add(v);
  if (bolo.userData.topo) bolo.userData.topo.lookAt(cam.position.x, bolo.userData.topo.position.y, cam.position.z);
  ctl.update(); renderer.render(scene, cam);
}

/* ---------- opções na tela ---------- */
function op(sel, x, extra = '') { return `<button class="op ${sel ? 'on' : ''}" data-id="${x.id}"><b>${x.nome}</b>${x.sub ? `<small>${x.sub}</small>` : ''}<span class="pr">${x.p > 0 ? `+ ${brl(x.p)}` : x.p < 0 ? `− ${brl(-x.p)}` : 'incluso'}</span>${extra}</button>`; }
function opcoes() {
  const f = by(TAM, S.tam).f, esc = (L) => L.map((x) => ({ ...x, p: Math.round(x.p * f / 5) * 5 }));
  $('#opcoes').innerHTML = `
    <div class="grupo"><div class="g-h"><b>Tamanho</b></div><div class="ops" data-g="tam">${TAM.map((x) => op(S.tam === x.id, x)).join('')}</div></div>
    <div class="grupo"><div class="g-h"><b>Massa</b></div><div class="ops" data-g="massa">${esc(MASSA).map((x) => op(S.massa === x.id, x)).join('')}</div></div>
    <div class="grupo"><div class="g-h"><b>Recheio</b><span>escolha até 2</span></div><div class="ops" data-g="rech">${esc(RECH).map((x) => op(S.rech.includes(x.id), x)).join('')}</div></div>
    <div class="grupo"><div class="g-h"><b>Cobertura</b></div><div class="ops" data-g="cob">${esc(COB).map((x) => op(S.cob === x.id, x)).join('')}</div>
      <div class="g-h" style="margin-top:12px"><b>Cor</b><span>${by(COB, S.cob).cor ? 'buttercream e pasta americana' : 'só para buttercream e pasta'}</span></div>
      <div class="cores ${by(COB, S.cob).cor ? '' : 'off'}" data-g="cor">${CORES.map(([n, c]) => `<button class="cor ${S.cor === n ? 'on' : ''}" data-id="${n}" title="${n}" style="background:${c}"></button>`).join('')}</div></div>
    <div class="grupo"><div class="g-h"><b>Acabamento</b></div><div class="ops" data-g="drip">${esc(DRIP).map((x) => op(S.drip === x.id, x)).join('')}</div></div>
    <div class="grupo"><div class="g-h"><b>Decoração</b><span>pode marcar várias</span></div><div class="ops" data-g="deco">${esc(DECO).map((x) => op(S.deco.has(x.id), x.id === 'topo' ? { ...x, p: 35 } : x)).join('')}</div>
      <input class="input w topo-in" id="topoTxt" maxlength="22" value="${S.topo}" ${S.deco.has('topo') ? '' : 'hidden'} placeholder="Texto do topo"></div>`;
  $$('#opcoes [data-g]').forEach((g) => g.querySelectorAll('button').forEach((b) => b.onclick = () => escolher(g.dataset.g, b.dataset.id)));
  const ti = $('#topoTxt'); ti.oninput = () => { S.topo = ti.value; reconstruir(false); resumo(); };
}
function escolher(g, id) {
  if (g === 'rech') {
    if (S.rech.includes(id)) { if (S.rech.length > 1) S.rech = S.rech.filter((x) => x !== id); }
    else { S.rech.push(id); if (S.rech.length > 2) S.rech.shift(); }
  } else if (g === 'deco') { S.deco.has(id) ? S.deco.delete(id) : S.deco.add(id); }
  else if (g === 'cor') { if (!by(COB, S.cob).cor) return; S.cor = id; }
  else S[g] = id;
  if (g === 'cob' && by(COB, id).cor && S.cor === 'branco') S.cor = 'rosa';
  const y = $('#opcoes').scrollTop;
  opcoes(); $('#opcoes').scrollTop = y;
  reconstruir(); resumo();
  if (g === 'deco' && id === 'topo' && S.deco.has('topo')) { const t = $('#topoTxt'); t.focus(); t.select(); }
}

let antes = new Map(), totAntes = 0;
function resumo() {
  const L = itens(), tot = total();
  $('#linhas').innerHTML = L.map((x) => `<div class="ln ${antes.get(x.k) !== `${x.n}|${x.v}|${x.s}` ? 'novo' : ''}"><span>${x.n}${x.s ? `<small>${x.s}</small>` : ''}</span><span class="v">${x.v > 0 ? brl(x.v) : x.v < 0 ? `− ${brl(-x.v)}` : 'incluso'}</span></div>`).join('');
  antes = new Map(L.map((x) => [x.k, `${x.n}|${x.v}|${x.s}`]));
  $('#itens').textContent = `${L.length} itens`;
  const el = $('#total'), de = totAntes, t0 = performance.now();
  const passo = (t) => { const k = Math.min(1, (t - t0) / 450); el.textContent = brl(de + (tot - de) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
  if (tot !== totAntes) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  totAntes = tot;
  $('#sinal').textContent = brl(tot / 2);
  $('#btSinal').innerHTML = `<span>Pagar sinal de ${brl(tot / 2)} no Pix</span>`;
}
function datas() {
  $('#datas').innerHTML = DATAS.map(([d, dt, cheio]) => `<button class="dt ${cheio ? 'cheio' : ''} ${S.data === dt ? 'on' : ''}" data-d="${dt}"><b>${dt.slice(0, 2)}</b>${d}${cheio ? ' · lotado' : ''}</button>`).join('');
  $$('#datas .dt').forEach((b) => b.onclick = () => { S.data = b.dataset.d; datas(); });
}

/* ---------- assistente de IA ---------- */
const FALA = 'Bolo de 30 anos pra minha irmã Ana, umas 40 pessoas. Ela ama rosa clarinho, flores e um toque dourado. Recheio de ninho com morango e brigadeiro.';
const sem = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function entender(txt) {
  const t = sem(txt), P = [];
  const n = +(t.match(/(\d+)\s*(pessoas|convidados)/) || [])[1];
  if (n) { const tam = n <= 15 ? '1p' : n <= 25 ? '1m' : n <= 40 ? '2a' : '3a'; P.push([`<b>${n} pessoas</b> → ${by(TAM, tam).nome}`, () => (S.tam = tam), 'tam', tam]); }
  const m = MASSA.find((x) => t.includes(sem(x.nome).split(' ')[0])); if (m) P.push([`massa <b>${m.nome.toLowerCase()}</b>`, () => (S.massa = m.id), 'massa', m.id]);
  const rs = RECH.filter((x) => t.includes(sem(x.nome).split(' ')[0])).slice(0, 2);
  if (rs.length) P.push([`recheio <b>${rs.map((x) => x.nome.toLowerCase()).join(' e ')}</b>`, () => (S.rech = rs.map((x) => x.id)), 'rech', rs[0].id]);
  const cor = CORES.find(([c]) => t.includes(sem(c)));
  if (/naked/.test(t)) P.push(['cobertura <b>naked cake</b>', () => (S.cob = 'naked'), 'cob', 'naked']);
  else if (/ganache/.test(t) && !rs.some((x) => x.id === 'ganache')) P.push(['cobertura <b>ganache</b>', () => (S.cob = 'ganache'), 'cob', 'ganache']);
  else if (cor) P.push([`<b>${cor[0]}${/clar/.test(t) ? ' clarinho' : ''}</b> → buttercream ${cor[0]}`, () => { S.cob = 'butter'; S.cor = cor[0]; }, 'cob', 'butter']);
  if (/dourad|ouro/.test(t)) P.push(['<b>toque dourado</b> → drip dourado', () => (S.drip = 'ouro'), 'drip', 'ouro']);
  else if (/drip|escorrid/.test(t)) P.push(['drip de chocolate', () => (S.drip = 'choco'), 'drip', 'choco']);
  if (/flor/.test(t)) P.push(['<b>flores</b> em cascata', () => S.deco.add('flores'), 'deco', 'flores']);
  if (/morango/.test(t) && !rs.some((x) => x.id === 'ninho')) P.push(['morangos frescos no topo', () => S.deco.add('morangos'), 'deco', 'morangos']);
  if (/macaron/.test(t)) P.push(['macarons', () => S.deco.add('macarons'), 'deco', 'macarons']);
  const idade = (t.match(/(\d+)\s*anos/) || [])[1], nome = (txt.match(/\b(?:irm[ãa]|filh[ao]|m[ãa]e|esposa|marido|amiga?)\s+([A-ZÁÉÍÓÚ][a-záéíóúãõç]+)/) || [])[1];
  if (idade || nome) { const tx = `Feliz ${idade || ''}${idade && nome ? ', ' : ''}${nome || ''}`.trim(); P.push([`topo escrito <b>“${tx}”</b>`, () => { S.deco.add('topo'); S.topo = tx; }, 'deco', 'topo']); }
  return P;
}
let falando = false;
async function digitarFala() {
  if (falando) return; falando = true;
  const el = $('#iaTxt'); el.textContent = '';
  $('#iaMic').innerHTML = `<span class="dot pulse" style="color:var(--bad)"></span><span>ouvindo…</span>`;
  for (const w of FALA.split(' ')) { el.textContent += (el.textContent ? ' ' : '') + w; await sleep(110 + Math.random() * 90); }
  $('#iaMic').innerHTML = `${ICON.mic}<span>Falar</span>`; falando = false;
}
async function montarComIA() {
  let txt = $('#iaTxt').textContent.trim();
  if (!txt) { await digitarFala(); txt = $('#iaTxt').textContent.trim(); }
  const go = $('#iaGo'); go.disabled = true; go.innerHTML = '<span class="spin"></span><span>IA pensando…</span>';
  const log = $('#iaLog'); log.hidden = false; log.innerHTML = '';
  const linha = (html) => { const el = h(`<div class="lg"><i>${ICON.check}</i><span>${html}</span></div>`); log.appendChild(el); log.scrollTop = log.scrollHeight; };
  await sleep(900);
  const passos = entender(txt);
  for (const [html, fazer, g, id] of passos) {
    fazer();
    const y = $('#opcoes').scrollTop; opcoes(); $('#opcoes').scrollTop = y;
    const b = $(`#opcoes [data-g="${g}"] [data-id="${id}"]`); if (b) { b.classList.add('ia-pisca'); b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    reconstruir(); resumo(); linha(html);
    await sleep(850);
  }
  const fim = h(`<div class="fim">Montei assim: <b>${by(TAM, S.tam).nome.toLowerCase()}</b>, serve ${by(TAM, S.tam).serve}. Fica <b>${brl(total())}</b> e o sinal é ${brl(total() / 2)}. Se quiser trocar alguma coisa, é só tocar nas opções aqui embaixo.</div>`);
  log.appendChild(fim); log.scrollTop = log.scrollHeight;
  go.disabled = false; go.innerHTML = `${ICON.spark}<span>Montar de novo</span>`;
}

/* ---------- Pix ---------- */
function crc16(s) { let c = 0xffff; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1; } return (c & 0xffff).toString(16).toUpperCase().padStart(4, '0'); }
const tlv = (id, v) => `${id}${String(v.length).padStart(2, '0')}${v}`;
function payload(v) {
  const chave = 'b7f1c2a4-5d3e-4c8b-9a61-2e0f7d4c1b93';
  const p = tlv('00', '01') + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', chave)) + tlv('52', '0000') + tlv('53', '986') + tlv('54', v.toFixed(2)) + tlv('58', 'BR') + tlv('59', 'ATELIE DONA FLOR') + tlv('60', 'GOIANIA') + tlv('62', tlv('05', 'BOLO1048')) + '6304';
  return p + crc16(p);
}
let pedido = null;
async function pagarSinal() {
  const tot = total(), v = tot / 2;
  const qr = qrcode(0, 'M'); qr.addData(payload(v)); qr.make();
  const c = $('#qr'), g = c.getContext('2d'), n = qr.getModuleCount(), m = 12, s = (220 - m * 2) / n;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 220, 220); g.fillStyle = '#1d0f16';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) g.fillRect(m + k * s, m + r * s, s + .5, s + .5);
  $('#pixV').textContent = brl(v);
  $('#pixSt').className = 'pix-st'; $('#pixSt').innerHTML = '<span class="spin"></span><span>Esperando o pagamento…</span>';
  $('#pix').hidden = false;
  const foto = fotografar({ ...S, rech: [...S.rech], deco: new Set(S.deco) });
  pedido = { n: 1048, cliente: 'Ana Clara Ribeiro', tel: '(62) 99812-4410', s: { ...S, rech: [...S.rech], deco: new Set(S.deco) }, tot, foto, quando: new Date() };
  await sleep(3200);
  $('#pixSt').className = 'pix-st ok'; $('#pixSt').innerHTML = `${ICON.check}<span>Pix recebido · ${brl(v)}</span>`;
  await sleep(1300);
  $('#pix').hidden = true;
  toast(`Sinal pago. Dia ${S.data} reservado para o seu bolo.`, ICON.check);
  $('#btSinal').innerHTML = `${ICON.check}<span>Sinal pago · pedido #1048</span>`; $('#btSinal').disabled = true;
  $('#nNovo').hidden = false;
  await sleep(1500);
  ver('conf');
  chegou();
}

/* ---------- confeitaria ---------- */
const PRESETS = [
  { n: 1046, cliente: 'Helena · 1 ano', col: 'prod', data: '04/01', s: { tam: '2a', massa: 'baunilha', rech: ['ninho', 'brigadeiro'], cob: 'pasta', cor: 'azul', drip: 'nenhum', deco: new Set(['macarons', 'topo']), topo: 'Helena 1 ano' } },
  { n: 1045, cliente: 'Chá revelação · Lara', col: 'prod', data: '03/01', s: { tam: '1m', massa: 'redvelvet', rech: ['ninho'], cob: 'naked', cor: 'branco', drip: 'frutas', deco: new Set(['morangos']), topo: '' } },
  { n: 1043, cliente: 'Bodas de prata · Souza', col: 'pronto', data: '02/01', s: { tam: '3a', massa: 'baunilha', rech: ['doceleite', 'ninho'], cob: 'chantininho', cor: 'branco', drip: 'nenhum', deco: new Set(['flores', 'ouro']), topo: '' } },
  { n: 1047, cliente: 'Aniversário do Pedro', col: 'novo', data: '06/01', s: { tam: '1m', massa: 'chocolate', rech: ['brigadeiro', 'ganache'], cob: 'ganache', cor: 'branco', drip: 'choco', deco: new Set(['morangos']), topo: '' } },
];
const pedidos = [];
function fotografar(s) {
  const tmp = new THREE.Group(); scene.remove(bolo); scene.add(tmp);
  const { topoY, rb } = montarBolo(s, tmp); fazerPrato(rb + .2);
  const pos = cam.position.clone(), tg = ctl.target.clone();
  const y = .5 + (topoY - .5) * .55 + (s.deco.has('topo') ? .15 : 0), d = 4.6 + topoY * 1.2;
  const dd = d * 1.05; ctl.target.set(0, y, 0); cam.position.set(dd * .45, y + dd * .3, dd * .84); cam.lookAt(0, y, 0);
  if (tmp.userData.topo) tmp.userData.topo.lookAt(cam.position.x, tmp.userData.topo.position.y, cam.position.z);
  const r0 = new THREE.Vector2(); renderer.getSize(r0); const asp = cam.aspect;
  renderer.setSize(720, 520, false); cam.aspect = 720 / 520; cam.updateProjectionMatrix();
  renderer.setClearColor('#f6eee9', 1);
  renderer.render(scene, cam);
  const url = cv.toDataURL('image/jpeg', .88);
  renderer.setClearColor(0x000000, 0); renderer.setSize(r0.x, r0.y, false); cam.aspect = asp; cam.updateProjectionMatrix();
  scene.remove(tmp); limpar(tmp); scene.add(bolo); cam.position.copy(pos); ctl.target.copy(tg);
  const { rb: rb2 } = { rb: by(TAM, S.tam).tiers[0] }; fazerPrato(rb2 + .2);
  return url;
}
function compras(p) {
  const t = by(TAM, p.s.tam), f = t.f, L = [];
  L.push(['Farinha de trigo', `${(f * .6).toFixed(1).replace('.', ',')} kg`], ['Ovos', `${Math.round(f * 10)} un.`], ['Açúcar', `${(f * .5).toFixed(1).replace('.', ',')} kg`], ['Manteiga', `${Math.round(f * 250)} g`]);
  if (p.s.massa === 'chocolate' || p.s.rech.includes('brigadeiro') || p.s.rech.includes('ganache') || p.s.cob === 'ganache' || p.s.drip === 'choco') L.push(['Chocolate 50%', `${Math.round(f * 600)} g`]);
  L.push(['Leite condensado', `${Math.ceil(f * 3) * p.s.rech.length} latas`], ['Creme de leite', `${Math.ceil(f * 2)} caixas`]);
  if (p.s.rech.includes('ninho') || p.s.deco.has('morangos') || p.s.drip === 'frutas') L.push(['Morangos', `${Math.ceil(f * 2)} caixas`]);
  if (p.s.deco.has('flores')) L.push(['Flores de açúcar', `${Math.round(t.tiers.length * 4 + 3)} un.`]);
  if (p.s.deco.has('ouro')) L.push(['Folha de ouro', '1 cartela']);
  if (p.s.deco.has('macarons')) L.push(['Macarons', '6 un.']);
  if (p.s.deco.has('topo')) L.push(['Topo personalizado', 'cortar na Silhouette']);
  if (p.s.cob === 'pasta') L.push(['Pasta americana', `${(f * .8).toFixed(1).replace('.', ',')} kg`]);
  return L;
}
function plano(p) {
  const [d, m] = p.data.split('/').map(Number), dt = (k) => { const x = new Date(2027, m - 1, d - k); return `${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][x.getDay()]} ${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}`; };
  const t = by(TAM, p.s.tam);
  return [[`${dt(2)}`, `comprar a lista abaixo · assar ${t.tiers.length * 2} discos de massa ${by(MASSA, p.s.massa).nome.toLowerCase()}`], [`${dt(1)}`, `rechear e gelar 6 h · ${p.s.deco.has('flores') ? 'modelar as flores de açúcar' : 'preparar a cobertura'}`], [`${dt(0)} 8h`, `cobrir${p.s.drip !== 'nenhum' ? ', drip' : ''} e decorar · pronto às 13h`], [`${dt(0)} 15h`, 'retirada · cobrar o restante']];
}
function kanban() {
  const cols = [['novo', 'Novos'], ['prod', 'Em produção'], ['pronto', 'Prontos para retirar']];
  $('#kan').innerHTML = cols.map(([id, n]) => `<div class="col" id="k-${id}"><div class="col-h">${n}<span class="n">0</span></div></div>`).join('');
  pedidos.forEach((p) => $(`#k-${p.col}`).appendChild(cartao(p)));
  cols.forEach(([id]) => { $(`#k-${id} .n`).textContent = $$(`#k-${id} .pd`).length; });
}
function cartao(p) {
  const t = by(TAM, p.s.tam);
  const el = h(`<div class="pd" data-n="${p.n}"><img src="${p.foto}" alt=""><div class="b"><div class="row"><b>#${p.n} · ${p.cliente}</b></div>
    <div class="r">${t.nome} · ${by(COB, p.s.cob).nome.toLowerCase()}</div>
    <div class="r"><span class="badge ${p.col === 'novo' ? 'acc' : p.col === 'pronto' ? 'ok' : ''}">retira ${p.data}</span><span class="sp"></span><span class="mono">${brl(total(p.s))}</span></div></div></div>`);
  el.onclick = () => detalhe(p);
  return el;
}
function detalhe(p) {
  $$('.pd').forEach((x) => x.classList.toggle('on', +x.dataset.n === p.n));
  const L = itens(p.s), tot = total(p.s);
  $('#det').innerHTML = `<img src="${p.foto}" alt=""><div class="b">
    <div class="row"><h2>#${p.n} · ${p.cliente}</h2><span class="sp"></span><span class="badge ${p.novo ? 'acc' : ''}">${p.novo ? 'chegou agora' : `retira ${p.data}`}</span></div>
    <div class="muted">${p.tel || '(62) 99' + String(p.n * 7919).slice(0, 3) + '-' + String(p.n * 31).slice(0, 4)} · retirada ${p.data} às 15h</div>
    <div class="sub">Ficha do bolo</div>
    ${L.map((x) => `<div class="kv"><span>${x.n.replace(/^Bolo · /, '')}</span><b>${x.s || ''}</b></div>`).join('')}
    <div class="sub">Pagamento</div>
    <div class="kv"><span>Total</span><b class="num">${brl(tot)}</b></div>
    <div class="kv"><span>Sinal no Pix</span><b class="num" style="color:var(--ok-ink)">${brl(tot / 2)} pago</b></div>
    <div class="kv"><span>Falta na retirada</span><b class="num">${brl(tot / 2)}</b></div>
    <div class="sub">Plano de produção<span class="ia-sel">IA</span></div>
    <div class="plano">${plano(p).map(([a, b]) => `<div><span>${a}</span><b style="font-weight:550">${b}</b></div>`).join('')}</div>
    <div class="sub">Lista de compras<span class="ia-sel">IA</span></div>
    <div class="compras">${compras(p).map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>
    ${p.novo ? `<button class="btn pri lg w" id="btAceitar" style="margin-top:16px">Aceitar e colocar na produção</button>` : ''}</div>`;
  const b = $('#btAceitar');
  if (b) b.onclick = () => {
    p.novo = false; p.col = 'prod'; kanban(); detalhe(p);
    $('#kBolos').textContent = '8';
    toast('Na produção. A IA confirmou com a Ana no WhatsApp e reservou a agenda.', ICON.whats);
  };
}
function chegou() {
  const p = { ...pedido, col: 'novo', data: pedido.s.data, novo: true };
  pedidos.unshift(p);
  kanban();
  const el = $(`.pd[data-n="${p.n}"]`); el.classList.add('chegou');
  $('#kSinal').textContent = brl(2140 + p.tot / 2);
  detalhe(p);
  toast(`Pedido novo: #${p.n}, sinal de ${brl(p.tot / 2)} pago`, ICON.check);
}
function ver(v) {
  $$('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  $('#vCli').hidden = v !== 'cli'; $('#vConf').hidden = v !== 'conf';
  if (v === 'conf') { $('#nNovo').hidden = true; }
  else requestAnimationFrame(tamanho);
}

/* ---------- início ---------- */
tamanho();
reconstruir(false);
opcoes(); resumo(); datas();
// fotos dos pedidos que já estão na agenda
PRESETS.forEach((p) => pedidos.push({ ...p, foto: fotografar(p.s) }));
reconstruir(false);
kanban();
laco();
$('#btSinal').onclick = pagarSinal;
$('#iaGo').innerHTML = `${ICON.spark}<span>Montar com a IA</span>`; $('#iaMic').innerHTML = `${ICON.mic}<span>Falar</span>`;
$('#iaGo').onclick = montarComIA; $('#iaMic').onclick = digitarFala;
$('#pixX').onclick = () => ($('#pix').hidden = true);
$('#pixCopia').onclick = () => { navigator.clipboard?.writeText(payload(total() / 2)); toast('Código Pix copiado', ICON.copy); };
$$('#nav button').forEach((b) => b.onclick = () => ver(b.dataset.v));
