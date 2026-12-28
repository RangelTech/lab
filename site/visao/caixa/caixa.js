import { $, h, sleep, brl, num, type, toast, ICON } from '/assets/lab.js';

const v = $('#v'), cv = $('#cv'), cx = cv.getContext('2d');
const W = 1280;
const bt = $('#btLigar');
bt.innerHTML = `${ICON.play}Ligar a conferência ao vivo`;
bt.classList.add('pulsa');

const MESAS = [
  { n: 4, p: 2, desde: '20:05', itens: [['Salada da casa', 38], ['Risoto de cogumelos', 72], ['Água com gás', 8]] },
  { n: 7, p: 2, desde: '20:20', itens: [['Salada de salmão grelhado', 64, 'ok'], ['Taça de vinho branco', 32], ['Taça de vinho branco', 32]] },
  { n: 9, p: 4, desde: '20:12', itens: [['Picanha na brasa', 89, 'ok'], ['Picanha na brasa', 89, 'ok'], ['Fettuccine ao limão', 58, 'ok'], ['Suco de laranja', 12]] },
  { n: 11, p: 3, desde: '20:28', itens: [['Polvo grelhado', 96], ['Risoto de cogumelos', 72], ['Risoto de cogumelos', 72]] },
  { n: 12, p: 2, desde: '20:31', itens: [['Combinado 8 peças', 54], ['Temaki de salmão', 29], ['Saquê', 26]] },
];
const PRATOS = [
  { src: 'p1', nome: 'Combinado 8 peças', conf: 97, hh: '20:41', mesa: 12 },
  { src: 'p2', nome: 'Salada da casa', conf: 94, hh: '20:42', mesa: 4 },
  { src: 'p3', nome: 'Salada de salmão grelhado', conf: 96, hh: '20:43', mesa: null, preco: 64 },
];
const K = { saiu: 145, bate: 145, sem: 0, rec: 0 };

function mesas() {
  $('#ms').innerHTML = MESAS.map((m) => {
    const tot = m.itens.reduce((s, i) => s + i[1], 0);
    return `<div class="mesa" id="m${m.n}"><div class="mh"><b>Mesa ${m.n}</b><span>${m.p} pessoas · ${m.desde}</span><i>${brl(tot)}</i></div>${m.itens.map((i, k) => `<div class="it${i[2] ? ' ok' : ''}" id="m${m.n}i${k}"><em>${i[2] ? ICON.check : ''}</em><span>${i[0]}</span><span class="pr">${brl(i[1])}</span></div>`).join('')}</div>`;
  }).join('');
}
function kpis() {
  $('#k1').textContent = num(K.saiu); $('#k2').textContent = num(K.bate); $('#k3').textContent = num(K.sem); $('#k4').textContent = brl(K.rec);
  $('.kb').classList.toggle('on', K.sem > 0);
}

let det = null, cor = '#f59e0b', rotulo = 'reconhecendo…';
function tam() { const r = cv.getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio; }
addEventListener('resize', tam);
function desenhar() {
  cx.clearRect(0, 0, cv.width, cv.height);
  if (!det) return;
  const i = Math.min(det.frames.length - 1, Math.floor((v.currentTime * det.fps) / det.stride));
  let b = det.frames[i];
  for (let k = i; !b && k > 0; k--) b = det.frames[k];
  if (!b) return;
  const s = cv.width / W, dp = devicePixelRatio;
  const [x, y, w, hh] = b.map((q) => q * s);
  cx.lineWidth = 3 * dp; cx.strokeStyle = cor;
  cx.beginPath(); cx.roundRect(x, y, w, hh, 10 * dp); cx.stroke();
  cx.font = `650 ${14 * dp}px Geist, sans-serif`;
  const tw = cx.measureText(rotulo).width + 20 * dp, th = 28 * dp;
  const ly = Math.max(4 * dp, y - th - 6 * dp);
  cx.fillStyle = cor; cx.beginPath(); cx.roundRect(x, ly, tw, th, 8 * dp); cx.fill();
  cx.fillStyle = '#fff'; cx.fillText(rotulo, x + 10 * dp, ly + 19 * dp);
}

function thumb() {
  const c = document.createElement('canvas'); c.width = 160; c.height = 90;
  c.getContext('2d').drawImage(v, 0, 0, 160, 90);
  return c.toDataURL('image/jpeg', 0.7);
}

async function tocar(p) {
  det = await (await fetch(`media/${p.src}.json`)).json();
  v.src = `media/${p.src}.mp4`;
  await new Promise((r) => v.addEventListener('loadeddata', r, { once: true }));
  cor = '#f59e0b'; rotulo = 'a IA está reconhecendo…';
  $('#plT').textContent = 'saiu um prato do passe';
  await v.play();
  let fim = false;
  v.addEventListener('ended', () => { fim = true; }, { once: true });
  const loop = () => { desenhar(); if (!fim) requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  while (v.currentTime < 1.3) await sleep(50);
  rotulo = `${p.nome} · ${p.conf}%`;
  $('#plT').textContent = `a IA reconheceu: ${p.nome}. Conferindo no caixa…`;
  while (v.currentTime < 2.4) await sleep(50);
  K.saiu++;
  if (p.mesa) {
    const m = MESAS.find((x) => x.n === p.mesa), k = m.itens.findIndex((i) => i[0] === p.nome && !i[2]);
    m.itens[k][2] = 'ok';
    const el = $(`#m${p.mesa}i${k}`); el.classList.add('ok'); el.querySelector('em').innerHTML = ICON.check;
    const me = $(`#m${p.mesa}`); me.classList.add('bate'); me.querySelector('.mh').insertAdjacentHTML('beforeend', '<span class="tag" id="tg">bateu</span>');
    setTimeout(() => { me.classList.remove('bate'); me.querySelector('.tag')?.replaceWith(); }, 2600);
    cor = '#16a34a';
    $('#plT').textContent = `bateu com a mesa ${p.mesa}`;
    K.bate++; kpis();
    $('#feed').prepend(h(`<div class="fd"><span class="hh">${p.hh}</span><img src="${thumb()}" alt=""><div><b>${p.nome}</b><small>lançado na mesa ${p.mesa}</small></div><span class="cf">IA ${p.conf}%</span><span class="badge ok">bateu</span></div>`));
    while (!fim) await sleep(60);
  } else {
    cor = '#dc2626'; rotulo = `${p.nome} · SEM LANÇAMENTO`;
    $('.vid').classList.add('vermelho');
    $('#alerta').hidden = false; $('#alTxt').textContent = `${p.nome} saiu às ${p.hh} e não está em nenhuma comanda.`;
    $('#plT').textContent = 'saiu um prato que ninguém lançou';
    K.sem++; kpis();
    $('#feed').prepend(h(`<div class="fd bad" id="fdBad"><span class="hh">${p.hh}</span><img src="${thumb()}" alt=""><div><b>${p.nome}</b><small>não está em nenhuma comanda</small></div><span class="cf">IA ${p.conf}%</span><span class="badge bad">sem lançar</span></div>`));
    while (!fim) await sleep(60);
    v.pause();
    desenhar();
    await semLancar(p);
  }
}

async function semLancar(p) {
  const m7 = $('#m7'); m7.classList.add('sug'); m7.querySelector('.mh').insertAdjacentHTML('beforeend', '<span class="tag w" id="tgSug">a IA sugere</span>');
  const a = $('#acao'); a.hidden = false;
  a.innerHTML = `<div class="ia-nota"><div class="ia-h"><span class="ia-tag">IA</span><b>De quem é esse prato</b></div><p id="iaTxt"></p></div>`;
  zap(p);
  await type($('#iaTxt'), `Saiu uma ${p.nome} (${brl(p.preco)}) e nenhuma comanda tem uma esperando. A única lançada, na mesa 7, já tinha saído às 20:31. A mesa 7 sentou com 2 pessoas e tem só 1 prato principal: o mais provável é que esse seja dela. Já avisei o Marcelo.`, 11);
  a.append(h(`<div class="bts"><button class="btn pri lg" id="btLancar">${ICON.check}Lançar na mesa 7</button><button class="btn lg" id="btOutra">Escolher outra mesa</button></div>`));
  $('#btLancar').onclick = () => lancar(p);
  $('#btOutra').onclick = () => toast('Toque na mesa certa para lançar o prato', ICON.pen);
}

async function zap(p) {
  const z = h(`<div class="zap"><div class="zap-h"><span class="av">BA</span><div><b>Marcelo · gerente</b><small>alerta do passe · IA</small></div></div><div class="zap-b"><div class="msg"><span class="ia">ESCRITO PELA IA</span><span id="zm"></span><time>${p.hh}</time></div></div></div>`);
  document.body.append(z);
  await type($('#zm'), `Saiu uma ${p.nome} às ${p.hh} sem lançamento no caixa (${brl(p.preco)}). Pelo que vi, deve ser da mesa 7: 2 pessoas e só 1 prato lançado.`, 9);
  setTimeout(() => { z.hidden = true; }, 5200);
}

function lancar(p) {
  const m = MESAS.find((x) => x.n === 7);
  m.itens.push([p.nome, p.preco, 'ok']);
  const me = $('#m7');
  me.classList.remove('sug'); $('#tgSug')?.replaceWith();
  me.insertAdjacentHTML('beforeend', `<div class="it ok novo"><em>${ICON.check}</em><span>${p.nome}</span><span class="pr">${brl(p.preco)}</span></div>`);
  me.querySelector('.mh i').textContent = brl(m.itens.reduce((s, i) => s + i[1], 0));
  me.classList.add('bate');
  K.rec += p.preco; K.bate++; kpis();
  $('.vid').classList.remove('vermelho'); $('#alerta').hidden = true;
  cor = '#16a34a'; rotulo = `${p.nome} · lançado na mesa 7`; desenhar();
  $('#plT').textContent = 'lançado na mesa 7';
  const f = $('#fdBad'); f.classList.remove('bad'); f.querySelector('small').textContent = 'lançado na mesa 7 depois do alerta'; f.querySelector('.badge').className = 'badge ok'; f.querySelector('.badge').textContent = 'recuperado';
  $('#acao').innerHTML = `<div class="ia-nota"><div class="ia-h"><span class="ia-tag">IA</span><b>Resolvido</b></div><p>Lancei na mesa 7. Hoje foi 1 prato que sairia de graça. Se for 1 por noite, são uns ${brl(p.preco * 30)} por mês.</p></div>`;
  toast(`${p.nome} lançado na mesa 7`, ICON.check);
}

async function ligar() {
  bt.disabled = true; bt.classList.remove('pulsa'); bt.innerHTML = '<span class="spin"></span>A IA está olhando o passe';
  $('#vz').classList.add('fora'); $('#rec').classList.add('on');
  tam();
  for (const p of PRATOS) { await tocar(p); await sleep(500); }
  bt.innerHTML = `${ICON.check}Conferência ligada`;
}

mesas(); kpis();
bt.onclick = ligar;
v.addEventListener('loadeddata', () => { if (v.paused && v.currentTime === 0) v.currentTime = 0.5; }, { once: true });
