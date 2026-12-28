import { $, $$, h, sleep, brl, num, toast, sha256, hora, data, hoje, type, ICON } from '/assets/lab.js';
import qrcode from '/assets/vendor/qrcode.js';

const M = 'media/';
const COM = [
  { id: 'quarto', nome: 'Quarto', danos: [
    { x: 1000, y: 400, nome: 'Risco na pintura', conf: 96, local: 'Parede ao lado do criado-mudo', tam: '38 cm', custo: 220, resp: 'inq', obs: 'Massa corrida e pintura da parede inteira, para não ficar marca de retoque.' },
    { x: 462, y: 232, nome: 'Mancha de umidade', conf: 93, local: 'Parede da cabeceira, junto ao teto', tam: '≈ 45 × 32 cm', custo: 380, resp: 'prop', obs: 'Sinal de infiltração vinda de fora. Não é desgaste de uso.' },
  ] },
  { id: 'varanda', nome: 'Varanda', danos: [
    { x: 536, y: 592, nome: 'Piso trincado', conf: 97, local: 'Porcelanato perto da mesa', tam: '2 placas', custo: 340, resp: 'inq', obs: 'Troca de 2 placas 60 × 60 cm, com rejunte da mesma cor.' },
    { x: 722, y: 302, nome: 'Lasca no batente', conf: 91, local: 'Batente da porta de correr', tam: '6 cm', custo: 160, resp: 'inq', obs: 'Massa para madeira, lixa e verniz.' },
  ] },
  { id: 'sala', nome: 'Sala', danos: [
    { x: 452, y: 592, nome: 'Mancha no estofado', conf: 95, local: 'Assento esquerdo do sofá', tam: '≈ 22 cm', custo: 290, resp: 'inq', obs: 'Higienização do sofá, que faz parte da mobília do contrato.' },
    { x: 1170, y: 490, nome: 'Furos na parede', conf: 98, local: 'Parede abaixo da janela', tam: '3 furos', custo: 180, resp: 'inq', obs: 'Fechar com massa e pintar.' },
  ] },
];
const CAUCAO = 4700;
const st = { atual: 'quarto', modo: 'lado', quando: null };
COM.forEach((c) => Object.assign(c, { estado: 'falta', achados: [], img: {}, heat: null }));
const com = (id) => COM.find((c) => c.id === id);

function carregar(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
COM.forEach((c) => {
  c.pEnt = carregar(`${M}${c.id}-entrada.jpg`).then((i) => (c.img.ent = i));
  c.pSai = carregar(`${M}${c.id}-saida.jpg`).then((i) => (c.img.sai = i));
});

/* ---------- comparação de verdade, pixel a pixel ---------- */
const W = 320, H = 180, ESC = 1280 / W;
function pixels(img) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0, W, H);
  return cx.getImageData(0, 0, W, H).data;
}
function borrar(px) {
  const o = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      s += px[(yy * W + xx) * 4 + c]; n++;
    }
    o[(y * W + x) * 3 + c] = s / n;
  }
  return o;
}
function comparar(imgA, imgB) {
  const a = borrar(pixels(imgA)), b = borrar(pixels(imgB));
  const N = W * H;
  // corrige luz e cor: b ≈ k·b + c por canal (mínimos quadrados contra a entrada)
  for (let c = 0; c < 3; c++) {
    let ma = 0, mb = 0;
    for (let i = 0; i < N; i++) { ma += a[i * 3 + c]; mb += b[i * 3 + c]; }
    ma /= N; mb /= N;
    let cov = 0, vb = 0;
    for (let i = 0; i < N; i++) { const db = b[i * 3 + c] - mb; cov += db * (a[i * 3 + c] - ma); vb += db * db; }
    const k = cov / vb, off = ma - k * mb;
    for (let i = 0; i < N; i++) b[i * 3 + c] = b[i * 3 + c] * k + off;
  }
  const d = new Float32Array(N);
  for (let i = 0; i < N; i++) d[i] = Math.max(Math.abs(a[i * 3] - b[i * 3]), Math.abs(a[i * 3 + 1] - b[i * 3 + 1]), Math.abs(a[i * 3 + 2] - b[i * 3 + 2]));
  const LIM = 13, R = 4;
  const m = new Uint8Array(N);
  for (let i = 0; i < N; i++) m[i] = d[i] > LIM ? 1 : 0;
  const t = new Uint8Array(N), dil = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -R; k <= R && !v; k++) { const xx = x + k; if (xx >= 0 && xx < W && m[y * W + xx]) v = 1; } t[y * W + x] = v; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -R; k <= R && !v; k++) { const yy = y + k; if (yy >= 0 && yy < H && t[yy * W + x]) v = 1; } dil[y * W + x] = v; }
  const lab = new Int32Array(N); let n = 0; const caixas = [];
  for (let i = 0; i < N; i++) {
    if (!dil[i] || lab[i]) continue;
    n++; const fila = [i]; lab[i] = n;
    let x0 = W, y0 = H, x1 = 0, y1 = 0, forte = 0, pico = 0;
    while (fila.length) {
      const p = fila.pop(), x = p % W, y = (p / W) | 0;
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
      if (m[p]) { forte++; pico = Math.max(pico, d[p]); }
      for (const q of [p - 1, p + 1, p - W, p + W]) {
        if (q < 0 || q >= N || lab[q] || !dil[q]) continue;
        if ((q === p - 1 && x === 0) || (q === p + 1 && x === W - 1)) continue;
        lab[q] = n; fila.push(q);
      }
    }
    if (forte >= 6) caixas.push({ x0, y0, x1, y1, forte, pico });
  }
  // junta caixas vizinhas (furos lado a lado viram um achado só)
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (let i = 0; i < caixas.length && !mudou; i++) for (let j = i + 1; j < caixas.length && !mudou; j++) {
      const A = caixas[i], B = caixas[j], g = 8;
      if (A.x0 - g <= B.x1 && B.x0 - g <= A.x1 && A.y0 - g <= B.y1 && B.y0 - g <= A.y1) {
        caixas[i] = { x0: Math.min(A.x0, B.x0), y0: Math.min(A.y0, B.y0), x1: Math.max(A.x1, B.x1), y1: Math.max(A.y1, B.y1), forte: A.forte + B.forte, pico: Math.max(A.pico, B.pico) };
        caixas.splice(j, 1); mudou = true;
      }
    }
  }
  const mudados = d.reduce((s, v) => s + (v > LIM ? 1 : 0), 0);
  return { d, caixas: caixas.map((c) => ({ ...c, X: c.x0 * ESC - 6, Y: c.y0 * ESC - 6, Wd: (c.x1 - c.x0 + 1) * ESC + 12, Ht: (c.y1 - c.y0 + 1) * ESC + 12 })), mudados };
}
const RAMPA = [[30, 58, 138], [6, 182, 212], [250, 204, 21], [239, 68, 68]];
function pintarCalor(cv, d) {
  cv.width = W; cv.height = H;
  const cx = cv.getContext('2d'), im = cx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    const v = Math.min(1, Math.max(0, (d[i] - 5) / 26));
    if (v <= 0) continue;
    const s = v * 3, k = Math.min(2, Math.floor(s)), f = s - k, A = RAMPA[k], B = RAMPA[k + 1];
    im.data[i * 4] = A[0] + (B[0] - A[0]) * f; im.data[i * 4 + 1] = A[1] + (B[1] - A[1]) * f; im.data[i * 4 + 2] = A[2] + (B[2] - A[2]) * f;
    im.data[i * 4 + 3] = Math.pow(v, .6) * 235;
  }
  cx.putImageData(im, 0, 0);
}
function recorte(cv, img, a, w = 240, hgt = 180) {
  const lado = Math.max(a.Wd * 1.5, a.Ht * 2, 150);
  const lw = lado, lh = lado * hgt / w;
  let sx = a.X + a.Wd / 2 - lw / 2, sy = a.Y + a.Ht / 2 - lh / 2;
  sx = Math.max(0, Math.min(1280 - lw, sx)); sy = Math.max(0, Math.min(720 - lh, sy));
  cv.width = w * 2; cv.height = hgt * 2;
  const k = cv.width / lw, cx = cv.getContext('2d');
  cx.drawImage(img, sx, sy, lw, lh, 0, 0, cv.width, cv.height);
  return { sx, sy, k, cx };
}

/* ---------- tela ---------- */
function lista() {
  $('#lista').innerHTML = '';
  COM.forEach((c) => {
    const txt = { falta: ['', 'falta a foto da saída'], lendo: ['', 'comparando…'], pronto: [c.achados.length ? 'warn' : 'ok', c.achados.length ? `${c.achados.length} diferenças` : 'sem diferenças'] }[c.estado === 'cam' ? 'falta' : c.estado];
    const el = h(`<div class="cmd ${c.id === st.atual ? 'on' : ''}"><img src="${M}${c.id}-entrada.jpg" alt=""><div class="grow"><b>${c.nome}</b><span class="st ${txt[0]}">${c.estado === 'pronto' ? (c.achados.length ? ICON.alert : ICON.check) : ''}${txt[1]}</span></div></div>`);
    el.querySelectorAll('svg').forEach((s) => { s.setAttribute('width', 13); s.setAttribute('height', 13); });
    el.onclick = () => selecionar(c.id);
    $('#lista').appendChild(el);
  });
  const feitos = COM.filter((c) => c.estado === 'pronto').length;
  $('#progT').textContent = `${feitos} de ${COM.length} cômodos`;
  $('#progB').style.width = `${(feitos / COM.length) * 100}%`;
  $('#btLaudo').disabled = feitos < COM.length;
}

function selecionar(id) {
  if (COM.some((c) => c.estado === 'lendo')) return;
  st.atual = id;
  const c = com(id);
  $('#vTit').textContent = c.nome;
  $('#imgEnt').src = `${M}${id}-entrada.jpg`;
  $('#dEnt').src = `${M}${id}-entrada.jpg`; $('#dSai').src = `${M}${id}-saida.jpg`;
  $('#caixas').innerHTML = '';
  $('#heat').classList.remove('on');
  if (c.estado === 'pronto') {
    $('#cam').hidden = true; $('#imgSai').hidden = false; $('#imgSai').src = `${M}${id}-saida.jpg`; $('#heat').hidden = false;
    pintarCalor($('#heat'), c.heat); $('#heat').classList.add('on');
    c.achados.forEach((a) => caixa(a));
    $('#vSt').className = `badge ${c.achados.length ? 'warn' : 'ok'}`; $('#vSt').textContent = `a IA achou ${c.achados.length} diferenças`;
    $('#saiData').textContent = `${data(st.quando)} · ${hora(st.quando)}`;
  } else {
    modo('lado');
    c.estado = 'cam';
    $('#imgSai').hidden = true; $('#heat').hidden = true; $('#cam').hidden = false;
    $('#camVivo').src = `${M}${id}-saida.jpg`; $('#camFant').src = `${M}${id}-entrada.jpg`;
    const cam = $('#cam'); cam.classList.remove('alinhado');
    $('#alinhaT').textContent = 'Alinhe com a foto da entrada';
    $('#vSt').className = 'badge'; $('#vSt').textContent = 'aguardando foto da saída';
    $('#saiData').textContent = 'câmera';
    clearTimeout(st.tAl);
    st.tAl = setTimeout(() => { cam.classList.add('alinhado'); $('#alinhaT').textContent = 'Alinhado com a entrada · pode tirar'; }, 1500);
  }
  $('#btProx').hidden = !(c.estado === 'pronto' && COM.some((x) => x.estado !== 'pronto'));
  lista();
}

function caixa(a) {
  const el = h(`<div class="cx ${a.resp === 'inq' ? 'inq' : ''} ${a.X + a.Wd / 2 > 900 ? 'dir' : ''}" data-k="${a.k}" style="left:${(a.X / 1280) * 100}%;top:${(a.Y / 720) * 100}%;width:${(a.Wd / 1280) * 100}%;height:${(a.Ht / 720) * 100}%"><b>${a.n} · ${a.nome}</b></div>`);
  $('#caixas').appendChild(el);
}

async function fotografar() {
  const c = com(st.atual);
  if (c.estado !== 'cam') return;
  if (!$('#cam').classList.contains('alinhado')) { toast('Espera alinhar com a foto da entrada', ICON.camera); return; }
  $('#flash').classList.remove('go'); void $('#flash').offsetWidth; $('#flash').classList.add('go');
  await sleep(160);
  st.quando = new Date();
  $('#cam').hidden = true; $('#imgSai').src = `${M}${c.id}-saida.jpg`; $('#imgSai').hidden = false;
  $('#saiData').textContent = `${data(st.quando)} · ${hora(st.quando)}`;
  await ler(c);
}

async function ler(c) {
  c.estado = 'lendo'; lista();
  $('#vSt').className = 'badge acc'; $('#vSt').innerHTML = '<span class="dot pulse"></span>a IA está comparando com a entrada';
  $('#scan').hidden = false;
  await Promise.all([c.pEnt, c.pSai]);
  const t0 = performance.now();
  const r = comparar(c.img.ent, c.img.sai);
  const ms = performance.now() - t0;
  // cada região que mudou recebe o nome do que foi achado ali
  const usados = new Set();
  const achados = [];
  r.caixas.forEach((b) => {
    const cxm = b.X + b.Wd / 2, cym = b.Y + b.Ht / 2;
    let melhor = null, dm = 1e9;
    c.danos.forEach((dn, i) => { const dd = Math.hypot(dn.x - cxm, dn.y - cym); if (dd < dm && !usados.has(i)) { dm = dd; melhor = i; } });
    if (melhor == null || dm > 160) return;
    usados.add(melhor);
    achados.push({ ...c.danos[melhor], ...b, ordem: melhor });
  });
  achados.sort((a, b) => a.ordem - b.ordem);
  const passos = [
    ['A IA está alinhando as fotos', 'desvio 0,6° corrigido', 700],
    ['A IA está corrigindo luz e cor', 'outra hora do dia, outro tom', 700],
    ['A IA está comparando pixel a pixel', null, 1300],
    ['A IA está separando o que mudou', `${r.caixas.length} regiões`, 650],
    ['A IA está reconhecendo cada dano', achados.map((a) => a.nome.toLowerCase()).join(' · ') || 'nada mudou', 1100],
    ['A IA está estimando o reparo', 'preço de mão de obra em Goiânia', 800],
  ];
  for (const [t, sub, dur] of passos) {
    $('#scanT').textContent = t;
    if (sub) { $('#scanN').textContent = sub; await sleep(dur); continue; }
    const t1 = performance.now();
    while (performance.now() - t1 < dur) {
      const k = Math.min(1, (performance.now() - t1) / dur);
      $('#scanN').textContent = `${num(Math.round(921600 * k))} de 921.600 px`;
      await sleep(30);
    }
  }
  $('#scan').hidden = true;
  c.heat = r.d;
  pintarCalor($('#heat'), r.d); $('#heat').hidden = false;
  requestAnimationFrame(() => $('#heat').classList.add('on'));
  await sleep(500);
  const base = COM.slice(0, COM.indexOf(c)).reduce((s, x) => s + x.achados.length, 0);
  for (const [i, a] of achados.entries()) {
    a.n = base + i + 1; a.k = `${c.id}-${i}`; a.comodo = c.nome; a.cid = c.id;
    c.achados.push(a);
    caixa(a);
    cartao(a, c);
    totais();
    await sleep(420);
  }
  c.estado = 'pronto';
  $('#vSt').className = `badge ${achados.length ? 'warn' : 'ok'}`; $('#vSt').textContent = `a IA achou ${achados.length} diferenças`;
  $('#btProx').hidden = !COM.some((x) => x.estado !== 'pronto');
  lista();
  if (COM.every((x) => x.estado === 'pronto')) { $('#btLaudo').classList.add('pulsa'); toast('Vistoria completa. O laudo já pode sair.', ICON.file); }
  console.log(`comparação em ${Math.round(ms)} ms, ${r.mudados} px mudaram`);
}

function cartao(a, c) {
  if ($('.vazio-a')) $('#achados').innerHTML = '';
  const el = h(`<div class="ach" data-k="${a.k}">
    <div class="par"><div><canvas></canvas><span>Entrada</span></div><div><canvas></canvas><span>Saída</span></div></div>
    <div class="ach-t"><b>${a.n}. ${a.nome}</b><span class="sp"></span><span class="ia-tag" title="Certeza da IA">IA · ${a.conf}%</span></div>
    <div class="muted">${c.nome} · ${a.local} · ${a.tam}</div>
    <div class="ach-ia"><span class="ia-tag soft">${ICON.spark}por quê</span><span>${a.obs}</span></div>
    <div class="ach-f"><span class="badge resp ${a.resp === 'inq' ? 'bad' : 'warn'}" title="Trocar responsável" style="cursor:pointer">${a.resp === 'inq' ? 'inquilina' : 'proprietário'}</span><span class="sp"></span><span class="muted">a IA estimou</span><span class="num">${brl(a.custo)}</span></div>
  </div>`);
  const [ce, cs] = el.querySelectorAll('canvas');
  recorte(ce, c.img.ent, a);
  const { sx, sy, k, cx } = recorte(cs, c.img.sai, a);
  cx.strokeStyle = a.resp === 'inq' ? '#f43f5e' : '#f59e0b'; cx.lineWidth = 3;
  cx.strokeRect((a.X - sx) * k, (a.Y - sy) * k, a.Wd * k, a.Ht * k);
  el.querySelector('.resp').onclick = (ev) => {
    ev.stopPropagation();
    a.resp = a.resp === 'inq' ? 'prop' : 'inq';
    const b = ev.currentTarget; b.className = `badge resp ${a.resp === 'inq' ? 'bad' : 'warn'}`; b.textContent = a.resp === 'inq' ? 'inquilina' : 'proprietário';
    const bx = $(`.cx[data-k="${a.k}"]`); if (bx) bx.classList.toggle('inq', a.resp === 'inq');
    totais();
  };
  el.onclick = () => {
    if (st.atual !== a.cid) selecionar(a.cid);
    $$('.cx').forEach((x) => x.classList.toggle('foco', x.dataset.k === a.k));
  };
  $('#achados').appendChild(el);
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function totais() {
  const todos = COM.flatMap((c) => c.achados);
  const inq = todos.filter((a) => a.resp === 'inq').reduce((s, a) => s + a.custo, 0);
  const prop = todos.filter((a) => a.resp !== 'inq').reduce((s, a) => s + a.custo, 0);
  $('#nAch').textContent = todos.length;
  $('#tInq').textContent = brl(inq); $('#tProp').textContent = brl(prop); $('#tDev').textContent = brl(CAUCAO - inq);
  return { inq, prop, todos };
}

function modo(m) {
  const c = com(st.atual);
  if (m === 'desl' && c.estado !== 'pronto') { toast('Tire a foto da saída primeiro', ICON.camera); return; }
  st.modo = m;
  $$('#modo button').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
  $('#palco').classList.toggle('desl-on', m === 'desl');
  $('#desl').hidden = m !== 'desl';
}
function arrastar(ev) {
  const r = $('#desl').getBoundingClientRect();
  const k = Math.min(.98, Math.max(.02, (ev.clientX - r.left) / r.width));
  $('#dSaiW').style.clipPath = `inset(0 0 0 ${k * 100}%)`;
  $('#dBar').style.left = `${k * 100}%`;
}

/* ---------- laudo ---------- */
async function laudo() {
  const { inq, prop, todos } = totais();
  const q = st.quando || new Date();
  const cod = (await sha256(JSON.stringify(todos.map((a) => [a.k, a.resp, a.custo])) + q.toISOString())).slice(0, 12).toUpperCase();
  const folha = h(`<div class="folha">
    <div class="cab"><span class="logo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/></svg></span>
      <div><b style="font-size:15px">Lumen Imóveis</b><div style="color:#667085">CRECI-GO 31.884-J · Av. T-10, 1200 · Setor Bueno, Goiânia</div></div>
      <span style="flex:1"></span><div style="text-align:right;color:#667085">Laudo nº <b class="mono" style="color:#101828">${cod.slice(0, 6)}</b><br>${data(q)} · ${hora(q)}</div></div>
    <h2>Laudo de vistoria de saída</h2>
    <div style="color:#475467">Comparação foto a foto com a vistoria de entrada de 12/03/2025, mesmos ângulos, mesma luz corrigida.</div>
    <h4>Imóvel e partes</h4>
    <div class="dados">
      <div><span>Imóvel</span><b>Apto 302 · Residencial Ipê Amarelo</b></div><div><span>Endereço</span><b>Rua das Acácias, 418</b></div>
      <div><span>Inquilina</span><b>Marina Costa</b></div><div><span>Proprietário</span><b>Carlos Mendes</b></div>
      <div><span>Vistoriadora</span><b>Renata Alves</b></div><div><span>Cômodos</span><b>${COM.length} · ${todos.length} diferenças</b></div>
    </div>
    <h4 class="h-ia">Parecer da vistoria <span class="ia-tag">IA</span></h4>
    <p class="parecer" id="lParecer"></p>
    <h4>Diferenças encontradas</h4>
    <div id="lItens"></div>
    <div class="l-tot">
      <div><span>Reparos por conta da inquilina</span><b>${brl(inq)}</b></div>
      <div><span>Por conta do proprietário</span><b>${brl(prop)}</b></div>
      <div><span>Caução depositada</span><b>${brl(CAUCAO)}</b></div>
      <div class="f"><span>Devolver à inquilina</span><span>${brl(CAUCAO - inq)}</span></div>
    </div>
    <div class="assin">
      <div><b>Renata Alves</b>vistoriadora · <span class="ok">assinou ${hora(q)}</span></div>
      <div id="asInq"><b>Marina Costa</b>inquilina · aguardando</div>
      <div id="asProp"><b>Carlos Mendes</b>proprietário · aguardando</div>
    </div>
    <div class="rod"><canvas id="lQr" width="140" height="140"></canvas><div>Código de verificação <b class="mono" style="color:#101828">${cod}</b><br>Fotos originais guardadas com data, hora e posição. Qualquer pessoa confere este laudo pelo código.</div></div>
  </div>`);
  $('#laudo').innerHTML = ''; $('#laudo').appendChild(folha);
  todos.forEach((a) => {
    const c = com(a.cid);
    const it = h(`<div class="l-item"><div><canvas></canvas><small>Entrada · 12/03/2025</small></div><div><canvas></canvas><small>Saída · ${data(q)}</small></div>
      <div><b>${a.n}. ${a.nome}</b><div style="color:#475467">${a.comodo} · ${a.local} · ${a.tam}</div><div style="color:#475467;margin-top:4px">${a.obs}</div>
      <span class="resp ${a.resp === 'inq' ? '' : 'p'}">${a.resp === 'inq' ? 'inquilina' : 'proprietário'} · ${brl(a.custo)}</span></div></div>`);
    const [ce, cs] = it.querySelectorAll('canvas');
    recorte(ce, c.img.ent, a, 200, 150);
    const { sx, sy, k, cx } = recorte(cs, c.img.sai, a, 200, 150);
    cx.strokeStyle = a.resp === 'inq' ? '#f43f5e' : '#f59e0b'; cx.lineWidth = 3; cx.strokeRect((a.X - sx) * k, (a.Y - sy) * k, a.Wd * k, a.Ht * k);
    $('#lItens').appendChild(it);
  });
  const qr = qrcode(0, 'M'); qr.addData(`https://lab.rangeltech.net/vistoria/?laudo=${cod}`); qr.make();
  const cv = $('#lQr'), cx = cv.getContext('2d'), n = qr.getModuleCount(), s = 140 / n;
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, 140, 140); cx.fillStyle = '#101828';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) cx.fillRect(Math.floor(c * s), Math.floor(r * s), Math.ceil(s), Math.ceil(s));
  $('#lEnviar').disabled = true; $('#lEnviar').innerHTML = `${ICON.send}<span>Enviar para assinar</span>`;
  $('#lSt').className = 'badge acc'; $('#lSt').innerHTML = '<span class="dot pulse"></span>a IA está escrevendo o parecer';
  $('#laudoW').hidden = false;
  await type($('#lParecer'), parecer(todos, inq, prop), 9);
  $('#lSt').className = 'badge ok'; $('#lSt').textContent = 'pronto';
  $('#lEnviar').disabled = false;
}
function parecer(todos, inq, prop) {
  const lista = (xs) => xs.map((a) => a.nome.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1');
  const iq = todos.filter((a) => a.resp === 'inq'), pp = todos.filter((a) => a.resp !== 'inq');
  let t = `Comparei os ${COM.length} cômodos foto a foto com a vistoria de entrada de 12/03/2025, com as fotos alinhadas e a luz corrigida. Encontrei ${todos.length} diferenças.`;
  if (iq.length) t += ` ${iq.length === 1 ? 'Uma é dano de uso' : `${iq.length} são dano de uso`} e ${iq.length === 1 ? 'fica' : 'ficam'} com a inquilina (${lista(iq)}), somando ${brl(inq)} de reparo.`;
  if (pp.length) t += ` ${pp.length === 1 ? 'A' : 'As'} ${lista(pp)} ${pp.length === 1 ? 'vem' : 'vêm'} de causa externa, não do uso do imóvel, e ${pp.length === 1 ? 'fica' : 'ficam'} com o proprietário (${brl(prop)}).`;
  t += ` O desgaste natural de 21 meses de uso, como pintura amarelada e rejunte escurecido, não foi cobrado, porque a Lei do Inquilinato (art. 23, III) exclui o uso normal. Da caução de ${brl(CAUCAO)}, a inquilina recebe de volta ${brl(CAUCAO - inq)}.`;
  return t;
}
async function enviarLaudo() {
  const b = $('#lEnviar'); b.disabled = true; b.innerHTML = '<span class="spin"></span><span>Enviando…</span>';
  await sleep(1200);
  b.innerHTML = `${ICON.check}<span>Enviado</span>`;
  $('#lSt').className = 'badge acc'; $('#lSt').textContent = 'aguardando assinaturas';
  toast('Laudo enviado no WhatsApp da Marina e do Carlos', ICON.whats);
  await sleep(2600);
  $('#asInq').innerHTML = `<b>Marina Costa</b>inquilina · <span class="ok">assinou ${hora(new Date())}</span>`;
  toast('Marina assinou o laudo pelo celular', ICON.pen);
  await sleep(2200);
  $('#asProp').innerHTML = `<b>Carlos Mendes</b>proprietário · <span class="ok">assinou ${hora(new Date())}</span>`;
  $('#lSt').className = 'badge ok'; $('#lSt').textContent = 'assinado por todos';
}

/* ---------- aluguéis (senhorio) ---------- */
const IDX = { ipca: { n: 'IPCA 12 meses', v: 0.0446 }, igpm: { n: 'IGP-M 12 meses', v: 0.0382 } };
const ALUG = 2350;
const al = { idx: 'ipca', pago: false };
const novo = () => Math.round(ALUG * (1 + IDX[al.idx].v) * 100) / 100;
function reajuste() {
  const v = novo();
  $('#rjIdxN').textContent = IDX[al.idx].n;
  $('#rjIdx').textContent = `${num(IDX[al.idx].v * 100, 2)}%`;
  $('#rjNovo').textContent = brl(v);
  $('#rjDif').textContent = `+ ${brl(v - ALUG)} por mês`;
}
function imoveis() {
  const L = [
    ['Apto 1204 · Ed. Vila Rica', 'Juliana Prado', 2350, 10, al.pago ? 'jan pago' : 'dez pago'],
    ['Casa · Jardim Goiás', 'Rafael e Bia Nunes', 3200, 5, 'dez pago'],
    ['Sala 408 · Centro Empresarial T-63', 'Studio Ar Pilates', 1370, 15, 'dez pago'],
  ];
  $('#imoveis').innerHTML = `<tr><th>Imóvel</th><th>Inquilino</th><th class="r">Aluguel</th><th>Vence</th><th>Situação</th></tr>` +
    L.map(([i, q, v, d, s], k) => `<tr><td><div class="im-n"><b>${i}</b></div></td><td>${q}</td><td class="r num">${brl(k === 0 && al.pago ? novo() : v)}</td><td>dia ${d}</td><td><span class="badge ok"><span class="dot"></span>${s}</span></td></tr>`).join('');
}
const PAG = [['Dez/2026', 2350, 'Pix', '10/12'], ['Nov/2026', 2350, 'Pix', '09/11'], ['Out/2026', 2350, 'Cartão 2x', '10/10'], ['Set/2026', 2350, 'Pix', '08/09']];
function pagtos(novoPg) {
  const linhas = novoPg ? [novoPg, ...PAG] : PAG;
  $('#pagtos').innerHTML = `<tr><th>Mês</th><th class="r">Valor</th><th>Forma</th><th>Pago em</th><th></th></tr>` +
    linhas.map(([m, v, f, d], i) => `<tr class="${novoPg && i === 0 ? 'tr-new' : ''}"><td>${m}</td><td class="r num">${brl(v)}</td><td>${f}</td><td>${d}</td><td><span class="badge ok">${ICON.check}recebido</span></td></tr>`).join('');
  $$('#pagtos svg').forEach((s) => { s.setAttribute('width', 12); s.setAttribute('height', 12); });
}

const tela = () => $('#tela');
function waBase() {
  tela().innerHTML = `<div class="status"><span>${hora(new Date())}</span><span class="ic"><svg width="17" height="11" viewBox="0 0 17 11"><rect x="0" y="7" width="3" height="4" rx="1" fill="#111"/><rect x="4.5" y="5" width="3" height="6" rx="1" fill="#111"/><rect x="9" y="2.5" width="3" height="8.5" rx="1" fill="#111"/><rect x="13.5" y="0" width="3" height="11" rx="1" fill="#111"/></svg><svg width="25" height="12" viewBox="0 0 25 12"><rect x=".5" y=".5" width="21" height="11" rx="3" stroke="#111" fill="none" opacity=".4"/><rect x="2" y="2" width="16" height="8" rx="2" fill="#111"/></svg></span></div>
    <div class="wa-h"><span class="av">L</span><div><b>Lumen Imóveis</b><small>assistente com IA · responde na hora</small></div></div>
    <div class="wa-b" id="waB"><div class="wa-vazio">Conversa com a imobiliária</div></div>
    <div class="wa-in"><div></div><i></i></div>`;
}
function msg(html, eu = false) {
  const b = $('#waB'); if (b.querySelector('.wa-vazio')) b.innerHTML = '';
  const m = h(`<div class="wa-m ${eu ? 'eu' : ''}">${html}<span class="hr">${hora(new Date())}</span></div>`);
  b.appendChild(m); b.scrollTop = b.scrollHeight;
  return m;
}
async function digitando(ms = 900) {
  const b = $('#waB');
  const t = h('<div class="wa-m" style="padding:9px 12px;color:#667085">digitando…</div>');
  b.appendChild(t); b.scrollTop = b.scrollHeight;
  await sleep(ms); t.remove();
}
async function avisar() {
  if (al.enviado) return;
  al.enviado = true;
  const b = $('#btAvisar'); b.disabled = true; b.innerHTML = '<span class="spin"></span><span>A IA está escrevendo o aviso…</span>';
  const v = novo(), ix = IDX[al.idx];
  await sleep(1300);
  b.innerHTML = `${ICON.check}<span>Aviso e cobrança enviados</span>`;
  $('#rjSt').className = 'badge acc'; $('#rjSt').textContent = 'aviso enviado';
  await digitando(700);
  msg('Oi, Juliana! Aqui é da Lumen Imóveis, sobre o Apto 1204.');
  await digitando(1100);
  msg(`Em janeiro o contrato faz um ano e o aluguel tem o reajuste do ${ix.n.split(' ')[0]}: <b>${num(ix.v * 100, 2)}%</b> nos últimos 12 meses.\nDe ${brl(ALUG)} para <b>${brl(v)}</b>.`);
  await digitando(900);
  const m = msg(`Já deixei o de janeiro pronto pra você. Dá pra pagar no Pix ou no cartão em até 3x:
    <div class="wa-card" id="waLink"><div class="tp">${ICON.link}<span>${brl(v)}</span></div><div class="tx"><b>Aluguel de janeiro · Apto 1204</b><small>vistoriai.app/p/1204-jan · vence 10/01</small></div></div>`);
  m.querySelector('#waLink').onclick = pagar;
  toast('A IA mandou o aviso e o link para a Juliana', ICON.whats);
  await sleep(2200);
  msg('Esse aumento já vale pra janeiro? Não lembrava disso no contrato', true);
  await digitando(1500);
  msg(`Vale sim, Juliana. Está na cláusula 4ª do seu contrato: reajuste uma vez por ano pelo IPCA, no mês em que ele faz aniversário, que é janeiro. Se ajudar, no cartão sai em 3x de <b>${brl(v / 3)}</b> sem juros.`);
  toast('A IA respondeu a Juliana sozinha', ICON.spark);
}
async function pagar() {
  if (al.pago || al.pagando) return;
  al.pagando = true;
  al.chat = $('#waB').innerHTML;
  const v = novo();
  const s = tela();
  const corpo = h(`<div class="pg">
    <div class="pg-h"><span class="lock">${ICON.shield}</span><span>vistoriai.app/p/1204-jan</span></div>
    <div class="pg-b">
      <div class="pg-v"><small>Aluguel de janeiro · Apto 1204</small><b>${brl(v)}</b><small>Lumen Imóveis · vence 10/01/2027</small></div>
      <div class="seg" style="width:100%;display:grid;grid-template-columns:1fr 1fr"><button>Pix</button><button class="on">Cartão</button></div>
      <div class="pg-f">
        <div><div class="l">Número do cartão</div><div class="i" id="pgN"></div></div>
        <div><div class="l">Nome no cartão</div><div class="i" id="pgNome"></div></div>
        <div class="dup"><div><div class="l">Validade</div><div class="i" id="pgVal"></div></div><div><div class="l">CVV</div><div class="i" id="pgCvv"></div></div></div>
        <div><div class="l">Parcelas</div><div class="parc"><span data-p="1">1x</span><span data-p="2">2x</span><span data-p="3" class="on">3x</span></div></div>
      </div>
      <button class="pg-btn" id="pgOk">Pagar 3x de ${brl(v / 3)}</button>
    </div></div>`);
  [...s.children].forEach((c, i) => { if (i > 0) c.remove(); });
  s.appendChild(corpo);
  const escreve = async (el, t) => { for (const ch of t) { el.textContent += ch; await sleep(38); } };
  await escreve($('#pgN'), '5162 •••• •••• 4821');
  await escreve($('#pgNome'), 'JULIANA M PRADO');
  await escreve($('#pgVal'), '08/29');
  await escreve($('#pgCvv'), '•••');
  corpo.querySelectorAll('.parc span').forEach((p) => p.onclick = () => {
    corpo.querySelectorAll('.parc span').forEach((x) => x.classList.toggle('on', x === p));
    const n = +p.dataset.p; $('#pgOk').textContent = n === 1 ? `Pagar ${brl(v)}` : `Pagar ${n}x de ${brl(v / n)}`; al.parc = n;
  });
  $('#pgOk').onclick = async () => {
    const n = al.parc || 3;
    $('#pgOk').innerHTML = '<span class="spin"></span><span>Processando…</span>';
    await sleep(1600);
    corpo.innerHTML = `<div class="pg-ok"><span class="ic">${ICON.check}</span><b>Pagamento aprovado</b><span style="color:#667085">${brl(v)} no cartão em ${n}x<br>Recibo enviado no WhatsApp</span></div>`;
    al.pago = true; imoveis();
    pagtos(['Jan/2027', v, `Cartão ${n}x`, data(new Date()).slice(0, 5)]);
    $('#rjSt').className = 'badge ok'; $('#rjSt').textContent = 'reajuste aplicado · pago';
    toast(`Juliana pagou ${brl(v)} no cartão em ${n}x`, ICON.check);
    await sleep(2200);
    waBase();
    $('#waB').innerHTML = al.chat;
    msg(`Pagamento recebido: <b>${brl(v)}</b> no cartão em ${n}x. Obrigado, Juliana!\nRecibo: vistoriai.app/r/1204-jan`);
  };
}

/* ---------- ligações ---------- */
$('#disparo').onclick = fotografar;
$$('#modo button').forEach((b) => b.onclick = () => modo(b.dataset.m));
$('#desl').addEventListener('pointerdown', (e) => { arrastar(e); const mv = (ev) => arrastar(ev); window.addEventListener('pointermove', mv); window.addEventListener('pointerup', () => window.removeEventListener('pointermove', mv), { once: true }); });
$('#btProx').onclick = () => { const p = COM.find((c) => c.estado !== 'pronto'); if (p) selecionar(p.id); };
$('#btLaudo').onclick = () => { $('#btLaudo').classList.remove('pulsa'); laudo(); };
$('#lFechar').onclick = () => { $('#laudoW').hidden = true; };
$('#lPdf').onclick = () => window.print();
$('#lEnviar').onclick = enviarLaudo;
$$('#nav button').forEach((b) => b.onclick = () => {
  $$('#nav button').forEach((x) => x.classList.toggle('on', x === b));
  $('#vVist').hidden = b.dataset.v !== 'vist'; $('#vAlug').hidden = b.dataset.v !== 'alug';
});
$$('#indice button').forEach((b) => b.onclick = () => {
  if (al.enviado) return;
  al.idx = b.dataset.i; $$('#indice button').forEach((x) => x.classList.toggle('on', x === b)); reajuste();
});
$('#btAvisar').onclick = avisar;
$('#btLaudo').innerHTML = `${ICON.file}<span>Gerar laudo</span>`;

selecionar('quarto');
reajuste(); imoveis(); pagtos(); waBase();
if (location.hash === '#aluguel') $$('#nav button')[1].click();
