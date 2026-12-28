import { $, h, sleep, num, type, toast, ICON } from '/assets/lab.js';

const v = $('#v'), cv = $('#cv'), cx = cv.getContext('2d');
const W = 1280, H = 720;
const btn = $('#btContar');
const LABEL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg>';
btn.innerHTML = `${LABEL}Contar com a IA`;
btn.classList.add('pulsa');

let T = null;            // rastreio: { stride, frames: [[id,x,y,w,h,conf,cls], ...] }
let ordem = new Map();   // id -> número da contagem (1..N)
let visto = new Map();   // id -> índice da amostra em que entrou na contagem
let N = 0, aparicoes = 0;

const PASTOS = [
  { n: 'Baixada', ha: 48, hist: [140, 141, 142, 142, 142, 142], quando: 'hoje, 07:10' },
  { n: 'Represa', ha: 35, hist: [97, 96, 96, 96, 96, 96], quando: 'hoje, 07:25' },
  { n: 'Retiro', ha: 22, hist: null, quando: 'voo de hoje, 07:40', on: true },
  { n: 'Cabeceira', ha: 41, hist: [116, 116, 117, 116, 116, 118], quando: 'ontem, 16:50' },
];
const DATAS = ['23/11', '30/11', '07/12', '14/12', '21/12', '28/12'];

async function carregar() {
  T = await (await fetch('media/track.json')).json();
  const n = new Map(), primeiro = new Map();
  T.frames.forEach((f, i) => f.forEach((d) => { n.set(d[0], (n.get(d[0]) || 0) + 1); if (!primeiro.has(d[0])) primeiro.set(d[0], i); }));
  const validos = [...n].filter(([, c]) => c >= T.min).map(([id]) => id).sort((a, b) => primeiro.get(a) - primeiro.get(b) || a - b);
  validos.forEach((id, k) => { ordem.set(id, k + 1); visto.set(id, primeiro.get(id)); });
  N = validos.length;
  aparicoes = T.frames.reduce((s, f) => s + f.filter((d) => ordem.has(d[0])).length, 0);
  const r = PASTOS[2]; r.hist = [N + 2, N + 2, N + 3, N + 2, N + 2, N];
  pastos(false);
  $('#fzTot').textContent = num(PASTOS.reduce((s, p) => s + p.hist[4], 0));
}

function spark(hist, ate) {
  const vs = hist.slice(0, ate), mn = Math.min(...hist) - 1, mx = Math.max(...hist) + 1;
  const pts = vs.map((y, i) => `${(i / 5) * 100},${20 - ((y - mn) / (mx - mn)) * 18}`).join(' ');
  return `<svg class="spark" viewBox="0 0 100 22" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="var(--acc)" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}

function pastos(feito) {
  $('#ps').innerHTML = '';
  PASTOS.forEach((p) => {
    const ultimo = p.on && !feito ? p.hist[4] : p.hist[5];
    const ant = p.hist[4], dif = p.hist[5] - ant;
    const meta = p.on && !feito ? `<span class="novo">${p.quando} · aguardando</span>` : `${p.ha} ha · ${p.quando}`;
    const dtxt = p.on && !feito ? `em 21/12` : dif === 0 ? 'igual' : `<span class="dif" style="color:${dif < 0 ? 'var(--bad-ink)' : 'var(--ok-ink)'}">${dif > 0 ? '+' : ''}${dif} na semana</span>`;
    $('#ps').append(h(`<div class="p${p.on ? ' on' : ''}"><div class="pn">${p.n}</div><div class="pc"><b class="num">${ultimo}</b><span>${dtxt}</span></div><div class="pm">${meta}</div>${spark(p.hist, p.on && !feito ? 5 : 6)}</div>`));
  });
}

// ---------- desenho ----------
function tam() { const r = cv.getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio; }
addEventListener('resize', tam);

function rr(x, y, w, hh, r) { cx.beginPath(); cx.roundRect(x, y, w, hh, r); }

let gradeK = -1;
function grade() {
  const sx = cv.width / 4, sy = cv.height / 3;
  cx.save();
  for (let c = 0; c < 12; c++) {
    const gx = (c % 4) * sx, gy = Math.floor(c / 4) * sy;
    if (c === gradeK) { cx.fillStyle = 'rgba(250,204,21,.22)'; cx.fillRect(gx, gy, sx, sy); }
    else if (c < gradeK) { cx.fillStyle = 'rgba(250,204,21,.06)'; cx.fillRect(gx, gy, sx, sy); }
  }
  cx.strokeStyle = 'rgba(250,204,21,.85)'; cx.lineWidth = 1.5 * devicePixelRatio; cx.setLineDash([8 * devicePixelRatio, 6 * devicePixelRatio]);
  for (let i = 1; i < 4; i++) { cx.beginPath(); cx.moveTo(i * sx, 0); cx.lineTo(i * sx, cv.height); cx.stroke(); }
  for (let i = 1; i < 3; i++) { cx.beginPath(); cx.moveTo(0, i * sy); cx.lineTo(cv.width, i * sy); cx.stroke(); }
  cx.restore();
}

function caixas(i, agora) {
  const k = cv.width / W, dp = devicePixelRatio;
  const f = T.frames[i] || [];
  let noQuadro = 0;
  cx.font = `600 ${11 * dp}px Geist, sans-serif`;
  f.forEach(([id, x, y, w, hh]) => {
    const n = ordem.get(id);
    if (!n) return;
    noQuadro++;
    const novo = i - visto.get(id) < 6;
    const X = x * k, Y = y * k, Wd = w * k, Hd = hh * k;
    if (novo) { cx.fillStyle = 'rgba(250,204,21,.28)'; rr(X, Y, Wd, Hd, 4 * dp); cx.fill(); }
    cx.strokeStyle = '#facc15'; cx.lineWidth = (novo ? 3 : 2) * dp; rr(X, Y, Wd, Hd, 4 * dp); cx.stroke();
    const t = String(n), tw = cx.measureText(t).width + 8 * dp, th = 16 * dp;
    cx.fillStyle = '#facc15'; rr(X - 1 * dp, Y - th - 2 * dp, tw, th, 4 * dp); cx.fill();
    cx.fillStyle = '#1c1405'; cx.fillText(t, X + 3 * dp, Y - 6 * dp);
  });
  return noQuadro;
}

let contados = 0;
function quadro() {
  cx.clearRect(0, 0, cv.width, cv.height);
  const i = Math.min(T.frames.length - 1, Math.floor((v.currentTime * 30) / T.stride));
  const q = caixas(i);
  let c = 0; for (const s of visto.values()) if (s <= i) c++;
  if (c !== contados) { contados = c; $('#hN').textContent = num(c); const a = $('#a3'); if (a) a.textContent = `${num(c)} achados`; }
  $('#hQ').textContent = q;
  $('#prog').style.width = `${(v.currentTime / v.duration) * 100}%`;
}

// ---------- passos ----------
const PASSOS = [
  ['Separando o voo em quadros', 'a1'],
  ['Cortando cada quadro em pedaços', 'a2'],
  ['Achando cada animal', 'a3'],
  ['Seguindo cada um, sem repetir', 'a4'],
  ['Comparando com a semana passada', 'a5'],
];
function montarPassos() {
  $('#passos').innerHTML = PASSOS.map(([t, id]) => `<div class="ps-i" id="p${id}"><div class="t"><i></i>${t}</div><b id="${id}">—</b></div>`).join('');
}
function passo(id, estado, txt) {
  const el = $(`#p${id}`);
  el.classList.toggle('on', estado === 'on'); el.classList.toggle('ok', estado === 'ok');
  el.querySelector('i, .spin').replaceWith(h(estado === 'on' ? '<span class="spin"></span>' : `<i>${estado === 'ok' ? ICON.check : ''}</i>`));
  if (txt != null) $(`#${id}`).textContent = txt;
}
function pass(txt) { const p = $('#pass'); p.hidden = false; p.innerHTML = `<span class="spin"></span>${txt}`; }

// ---------- fluxo ----------
async function contar() {
  btn.disabled = true; btn.classList.remove('pulsa'); btn.innerHTML = '<span class="spin"></span>A IA está contando';
  $('#vz').classList.add('fora');
  tam();
  $('#rSt').textContent = 'a IA está assistindo o voo'; $('#rSt').className = 'badge acc';

  passo('a1', 'on'); pass('A IA está separando o voo em quadros');
  const q = Math.round(v.duration * 30);
  for (let k = 0; k <= 10; k++) { $('#a1').textContent = `${num(Math.round((q * k) / 10))} quadros`; await sleep(70); }
  passo('a1', 'ok');

  passo('a2', 'on'); pass('A IA está cortando cada quadro em pedaços pequenos');
  for (gradeK = 0; gradeK <= 12; gradeK++) { cx.clearRect(0, 0, cv.width, cv.height); grade(); $('#a2').textContent = `${Math.min(gradeK + 1, 12)} de 12 pedaços`; await sleep(110); }
  $('#a2').textContent = '12 pedaços por quadro';
  passo('a2', 'ok');

  passo('a3', 'on', '0 achados'); passo('a4', 'on', 'cada animal ganha um número');
  pass('A IA está achando e seguindo cada animal');
  $('#hud').hidden = false;
  await v.play();
  await new Promise((res) => {
    const loop = () => { quadro(); if (!v.ended) requestAnimationFrame(loop); else res(); };
    requestAnimationFrame(loop);
  });
  quadro();
  passo('a3', 'ok', `${num(N)} achados`);
  passo('a4', 'ok', `${num(aparicoes)} aparições → ${N} animais`);

  passo('a5', 'on'); pass('A IA está comparando com os voos anteriores');
  await sleep(900);
  passo('a5', 'ok', 'faltam 2 desde 21/12');
  $('#pass').hidden = true;
  $('#hS').innerHTML = 'contagem fechada · <b>faltam 2</b>';
  btn.disabled = false; btn.innerHTML = `${ICON.reset}Contar de novo`;
  resultado();
}

function grafico(hist) {
  const mn = Math.min(...hist) - 2, mx = Math.max(...hist) + 1, bw = 100 / hist.length;
  const bars = hist.map((y, i) => {
    const hh = ((y - mn) / (mx - mn)) * 92, ul = i === hist.length - 1;
    return `<g><rect x="${i * bw + bw * 0.2}" y="${100 - hh}" width="${bw * 0.6}" height="${hh}" rx="1.4" fill="${ul ? 'var(--bad)' : 'color-mix(in oklab, var(--acc) 70%, transparent)'}"/>
      <text x="${i * bw + bw / 2}" y="${96 - hh}" text-anchor="middle" font-size="5.2" font-weight="650" fill="var(--ink)">${y}</text>
      <text x="${i * bw + bw / 2}" y="108" text-anchor="middle" font-size="4.6" fill="var(--ink-3)">${DATAS[i]}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 100 110" preserveAspectRatio="none">${bars}</svg>`;
}

async function resultado() {
  const r = PASTOS[2].hist;
  pastos(true);
  $('#fzTot').textContent = num(PASTOS.reduce((s, p) => s + p.hist[5], 0));
  $('#fzSub').textContent = '4 pastos · 146 ha · todos contados nesta semana';
  $('#rSt').textContent = 'faltam 2'; $('#rSt').className = 'badge bad';
  const c = $('#resC'); c.innerHTML = '';
  c.append(h(`<div class="big"><div><div class="up">Hoje</div><b class="num">${N}</b><small>cabeças no Retiro</small></div><div class="bad"><div class="up">Desde 21/12</div><b class="num">−2</b><small>eram ${r[4]} no voo anterior</small></div></div>`));
  c.append(h(`<div class="graf"><div class="gh"><span>Contagem do Retiro por voo</span><span>6 semanas</span></div>${grafico(r)}</div>`));
  const nota = h(`<div class="ia-nota"><div class="ia-h"><span class="ia-tag">IA</span><b>O que a IA viu</b></div><p id="iaTxt"></p></div>`);
  c.append(nota);
  await type($('#iaTxt'), `Contei ${N} animais no Retiro. No voo de 21/12 eram ${r[4]}: faltam 2. O voo cobriu o pasto inteiro e nenhum animal ficou cortado na borda, então não é falha da imagem. A Cabeceira, que faz divisa com o Retiro, ganhou 2 cabeças na mesma semana. O mais provável é que tenham passado pela cerca da divisa.`, 12);
  const ac = h(`<div class="acoes"><button class="btn pri lg w" id="btZap">${ICON.whats}IA avisa o seu Jorge no WhatsApp</button><button class="btn w" id="btFoto">${ICON.camera}Ver a foto da divisa</button></div>`);
  c.append(ac);
  $('#btZap').onclick = zap;
  $('#btFoto').onclick = () => toast('Foto da divisa com a Cabeceira aberta no quadro 412', ICON.camera);
}

async function zap() {
  $('#btZap').disabled = true;
  document.querySelector('.zap')?.remove();
  const z = h(`<div class="zap"><div class="zap-h"><span class="av">SL</span><div><b>Seu Jorge</b><small>assistente da fazenda · IA</small></div></div><div class="zap-b" id="zb"></div></div>`);
  document.body.append(z);
  const zb = $('#zb');
  const m1 = h(`<div class="msg eu"><span class="ia">ESCRITO PELA IA</span><span id="m1"></span><time>07:44</time></div>`);
  zb.append(m1);
  const r = PASTOS[2].hist;
  await type($('#m1'), `Bom dia, seu Jorge. Contagem do drone de hoje:\nBaixada: 142\nRepresa: 96\nRetiro: ${N} (faltam 2 desde 21/12)\nCabeceira: 118 (2 a mais)\n\nParece que 2 do Retiro passaram pra Cabeceira pela cerca da divisa. Quer que eu peça pro Toninho conferir a cerca hoje?`, 9);
  await sleep(900);
  zb.append(h(`<div class="msg ele">Pede sim. E manda ele trazer as duas de volta<time>07:46</time></div>`));
  await sleep(1100);
  const m3 = h(`<div class="msg eu"><span class="ia">ESCRITO PELA IA</span><span id="m3"></span><time>07:46</time></div>`);
  zb.append(m3);
  await type($('#m3'), 'Feito. Avisei o Toninho com a foto da divisa. Amanhã o drone passa de novo no Retiro e te mando a conferência.', 10);
  toast('Mensagem enviada e voo de conferência marcado para amanhã', ICON.check);
}

btn.onclick = () => (v.ended || v.currentTime > 0 ? reiniciar() : contar());
function reiniciar() {
  document.querySelector('.zap')?.remove();
  v.pause(); v.currentTime = 0; contados = 0; $('#hN').textContent = '0';
  cx.clearRect(0, 0, cv.width, cv.height); $('#prog').style.width = '0';
  montarPassos(); contar();
}

montarPassos();
carregar();
v.addEventListener('loadeddata', () => { v.currentTime = 0.01; });
