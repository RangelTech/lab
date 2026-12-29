import { $, h, sleep, brl, num, type, toast, ICON } from '/assets/lab.js';

const v = $('#v'), cv = $('#cv'), cx = cv.getContext('2d');
const W = 1280;
const VEL = 0.5;
const bt = $('#btIni');
bt.innerHTML = `${ICON.play}Iniciar conferência do pedido`;
bt.classList.add('pulsa');

// Pedido 8812: o que deve subir no caminhão 7.
const PED = [
  { et: '8812-01', nome: 'Detergente líquido 500 ml', emb: 'fardo com 24' },
  { et: '8812-02', nome: 'Sabão em pó 1 kg', emb: 'caixa com 10' },
  { et: '8812-03', nome: 'Desinfetante lavanda 2 L', emb: 'caixa com 6' },
  { et: '8812-04', nome: 'Esponja multiuso', emb: 'caixa com 60' },
];
// Cada caixa rastreada na esteira (id do rastreio), o momento em que a etiqueta é lida e o que a IA leu.
const LEIT = [
  { trk: 2, t: 0.12, i: 0, conf: 98 },
  { trk: 1, t: 0.92, i: 1, conf: 97 },
  { trk: 3, t: 2.56, i: 2, conf: 96, errado: { et: '8790-03', nome: 'Amaciante concentrado 2 L', ped: '8790', cli: 'Supermercado Ponte Alta', rota: 6 } },
  { trk: 4, t: 4.32, i: 3, conf: 98 },
];
const K = { cx: 1284, ped: 96, bar: 0, ev: 0 };
const estado = {}; // trk -> {cor, txt}
let det = null, hora = [6, 12, 38];

function relogio() {
  hora[2] += 7; if (hora[2] >= 60) { hora[2] -= 60; hora[1]++; }
  return hora.map((x) => String(x).padStart(2, '0')).join(':');
}
function kpis() {
  $('#k1').textContent = num(K.cx); $('#k2').textContent = num(K.ped); $('#k3').textContent = num(K.bar); $('#k4').textContent = brl(K.ev);
  $('.kb').classList.toggle('on', K.bar > 0);
}
function itens() {
  $('#its').innerHTML = PED.map((p, k) => `<div class="cx" id="cx${k}"><span class="n">${k + 1}/4</span><div><b>${p.nome}</b><small>${p.emb} · etiqueta <span class="et">${p.et}</span></small></div><span class="badge" id="st${k}">aguardando</span></div>`).join('');
}
function progresso(n) {
  $('#prog').style.width = `${(n / 4) * 100}%`;
  $('#pc').textContent = `${n} de 4 caixas conferidas`;
}
function esteira(modo) {
  const e = $('#vel');
  e.className = `vel ${modo}`;
  $('#velTxt').textContent = modo === 'on' ? 'esteira rodando' : modo === 'stop' ? 'esteira parada pela IA' : 'esteira parada';
}

function tam() { const r = cv.getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio; }
addEventListener('resize', tam);

function quadro() {
  return Math.min(det.frames.length - 1, Math.floor((v.currentTime * det.fps) / det.stride));
}
function caixaDe(trk) {
  const f = det.frames[quadro()];
  return f && f.find((b) => b[0] === trk);
}
function desenhar() {
  cx.clearRect(0, 0, cv.width, cv.height);
  if (!det) return;
  const s = cv.width / W, dp = devicePixelRatio;
  // linha de leitura
  const lx = 820 * s;
  cx.save(); cx.setLineDash([8 * dp, 8 * dp]); cx.strokeStyle = 'rgba(125,211,252,.55)'; cx.lineWidth = 2 * dp;
  cx.beginPath(); cx.moveTo(lx, 20 * dp); cx.lineTo(lx, cv.height - 20 * dp); cx.stroke(); cx.restore();
  cx.font = `600 ${11 * dp}px Geist, sans-serif`; cx.fillStyle = 'rgba(186,230,253,.9)';
  cx.fillText('LINHA DE LEITURA', lx + 8 * dp, cv.height - 26 * dp);
  for (const b of det.frames[quadro()] || []) {
    const [id, x0, y0, w0, h0] = b;
    const st = estado[id] || { cor: '#f59e0b', txt: 'lendo etiqueta…' };
    const [x, y, w, hh] = [x0, y0, w0, h0].map((q) => q * s);
    cx.lineWidth = 3 * dp; cx.strokeStyle = st.cor;
    cx.beginPath(); cx.roundRect(x + 2 * dp, y + 2 * dp, w - 4 * dp, hh - 4 * dp, 10 * dp); cx.stroke();
    cx.font = `650 ${14 * dp}px Geist, sans-serif`;
    const tw = cx.measureText(st.txt).width + 20 * dp, th = 28 * dp;
    const lxx = Math.min(Math.max(4 * dp, x + 2 * dp), cv.width - tw - 4 * dp);
    const ly = Math.max(4 * dp, y - th - 6 * dp);
    cx.fillStyle = st.cor; cx.beginPath(); cx.roundRect(lxx, ly, tw, th, 8 * dp); cx.fill();
    cx.fillStyle = '#fff'; cx.fillText(st.txt, lxx + 10 * dp, ly + 19 * dp);
  }
}

function recorte(trk) {
  const c = document.createElement('canvas'); c.width = 160; c.height = 110;
  const b = caixaDe(trk);
  const g = c.getContext('2d');
  if (b) g.drawImage(v, b[1], b[2], b[3], b[4], 0, 0, 160, 110); else g.drawImage(v, 0, 0, 160, 110);
  return c.toDataURL('image/jpeg', 0.75);
}

let rodando = false;
function loop() { desenhar(); if (rodando) requestAnimationFrame(loop); }

async function ate(t) { while (v.currentTime < t && !v.ended) await sleep(30); }

async function ler(l) {
  const p = PED[l.i];
  $(`#cx${l.i}`).classList.add('lendo');
  $(`#st${l.i}`).className = 'badge warn'; $(`#st${l.i}`).textContent = 'lendo…';
  await ate(l.t);
  const hh = relogio();
  $(`#cx${l.i}`).classList.remove('lendo');
  if (!l.errado) {
    estado[l.trk] = { cor: '#16a34a', txt: `${l.i + 1}/4 · ${p.nome} ✓` };
    $(`#cx${l.i}`).classList.add('ok');
    $(`#cx${l.i} .n`).innerHTML = ICON.check;
    $(`#st${l.i}`).className = 'badge ok'; $(`#st${l.i}`).textContent = 'confere';
    $('#feed').prepend(h(`<div class="fd"><span class="hh">${hh}</span><img src="${recorte(l.trk)}" alt=""><div><b>${p.et} · ${p.nome}</b><small>pedido 8812 · caminhão 7</small></div><span class="cf">IA ${l.conf}%</span><span class="badge ok">confere</span></div>`));
    progresso(l.i + 1);
    $('#plT').textContent = `caixa ${l.i + 1} de 4 confere com o pedido`;
    return;
  }
  // caixa errada: a IA para a esteira
  const e = l.errado;
  v.pause(); esteira('stop');
  estado[l.trk] = { cor: '#dc2626', txt: `${e.et} · pedido errado` };
  desenhar();
  $('.vid').classList.add('vermelho');
  $('#alerta').hidden = false;
  $('#alTxt').textContent = `A caixa ${l.i + 1} é do pedido ${e.ped} (${e.cli}). O pedido 8812 espera ${p.nome}.`;
  $(`#cx${l.i}`).classList.add('err');
  $(`#cx${l.i} .n`).innerHTML = ICON.alert;
  $(`#cx${l.i} > div`).insertAdjacentHTML('beforeend', `<div class="lido">A IA leu ${e.et} · ${e.nome}</div>`);
  $(`#st${l.i}`).className = 'badge bad'; $(`#st${l.i}`).textContent = 'errada';
  $('#feed').prepend(h(`<div class="fd bad" id="fdBad"><span class="hh">${hh}</span><img src="${recorte(l.trk)}" alt=""><div><b>${e.et} · ${e.nome}</b><small>do pedido ${e.ped}, não do 8812</small></div><span class="cf">IA ${l.conf}%</span><span class="badge bad">barrada</span></div>`));
  $('#plT').textContent = 'caixa errada na esteira: a IA parou tudo';
  K.bar++; K.ev += 1870; kpis();
  zap(l, hh);
  const a = $('#acao'); a.hidden = false;
  a.innerHTML = `<div class="ia-nota"><div class="ia-h"><span class="ia-tag">IA</span><b>O que aconteceu</b></div><p id="iaTxt"></p></div>`;
  await type($('#iaTxt'), `A caixa 3 tem a etiqueta ${e.et}: é o ${e.nome} do pedido ${e.ped}, do ${e.cli}, rota ${e.rota}. O desinfetante do 8812 ficou no corredor B, posição 14. Se essa caixa subisse, o Bom Preço recusava na entrega e o Ponte Alta ficava sem o amaciante: duas viagens perdidas, cerca de ${brl(1870)} entre frete de volta e reentrega. Já avisei o Rogério da separação.`, 10);
  a.append(h(`<div class="bts"><button class="btn pri lg" id="btTroca">${ICON.check}Caixa trocada · liberar esteira</button><button class="btn lg" id="btFoto">${ICON.camera}Ver foto da etiqueta</button></div>`));
  $('#btFoto').onclick = () => toast(`Foto da etiqueta ${e.et} salva no relatório do turno`, ICON.camera);
  await new Promise((r) => { $('#btTroca').onclick = r; });
  // liberado
  estado[l.trk] = { cor: '#16a34a', txt: `${l.i + 1}/4 · ${p.nome} ✓ trocada` };
  $('.vid').classList.remove('vermelho'); $('#alerta').hidden = true;
  const c = $(`#cx${l.i}`); c.classList.remove('err'); c.classList.add('ok');
  $(`#cx${l.i} .n`).innerHTML = ICON.check;
  c.querySelector('.lido').style.color = 'var(--ok-ink)';
  c.querySelector('.lido').textContent = `trocada às ${relogio()} · ${e.et} voltou para a rota ${e.rota}`;
  $(`#st${l.i}`).className = 'badge ok'; $(`#st${l.i}`).textContent = 'confere';
  const f = $('#fdBad'); f.classList.remove('bad'); f.querySelector('small').textContent = `trocada pela ${p.et} · ${p.nome}`; f.querySelector('.badge').className = 'badge ok'; f.querySelector('.badge').textContent = 'trocada';
  progresso(l.i + 1);
  a.innerHTML = `<div class="ia-nota"><div class="ia-h"><span class="ia-tag">IA</span><b>Esteira liberada</b></div><p>Conferi a caixa nova: ${p.et}, ${p.nome}. A ${e.et} voltou para a rota ${e.rota}. Sigo conferindo o resto do pedido.</p></div>`;
  toast('Caixa trocada. Esteira liberada.', ICON.check);
  esteira('on');
  await v.play();
}

async function zap(l, hh) {
  const e = l.errado;
  const z = h(`<div class="zap"><div class="zap-h"><span class="av">SA</span><div><b>Rogério · separação</b><small>alerta da doca 3 · IA</small></div></div><div class="zap-b"><div class="msg"><span class="ia">ESCRITO PELA IA</span><span id="zm"></span><time>${hh}</time></div></div></div>`);
  document.body.append(z);
  await type($('#zm'), `Rogério, parei a esteira da doca 3. Subiu a caixa ${e.et} (amaciante, pedido ${e.ped}) no lugar do desinfetante do 8812. O certo está no corredor B, posição 14. Caminhão 7 sai às 06:40.`, 9);
  setTimeout(() => { z.hidden = true; }, 5600);
}

async function iniciar() {
  bt.disabled = true; bt.classList.remove('pulsa'); bt.innerHTML = '<span class="spin"></span>A IA está conferindo a esteira';
  $('#vz').classList.add('fora'); $('#rec').classList.add('on');
  det = await (await fetch('media/esteira.json')).json();
  tam();
  v.currentTime = 0; v.playbackRate = VEL;
  rodando = true; requestAnimationFrame(loop);
  esteira('on');
  $('#plT').textContent = 'a IA está lendo as etiquetas';
  await v.play();
  for (const l of LEIT) await ler(l);
  await new Promise((r) => (v.ended ? r() : v.addEventListener('ended', r, { once: true })));
  rodando = false; desenhar();
  esteira('');
  K.cx += 4; K.ped++; kpis();
  $('#plT').textContent = 'pedido 8812 conferido: pode carregar';
  $('.cli').insertAdjacentHTML('beforeend', `<span class="badge ok" style="align-self:flex-start">${ICON.truck}liberado para o caminhão 7</span>`);
  bt.innerHTML = `${ICON.check}Pedido 8812 liberado`;
  toast('Pedido 8812 conferido: 4 de 4 caixas certas', ICON.truck);
}

itens(); kpis(); progresso(0);
bt.onclick = iniciar;
v.addEventListener('loadeddata', () => { if (v.paused && v.currentTime === 0) v.currentTime = 0.05; }, { once: true });
window.__lab = { iniciar, v };
