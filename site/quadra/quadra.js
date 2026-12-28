import { $, $$, h, sleep, type, toast, ICON } from '/assets/lab.js';

const JOG = ['Diego M.', 'Rafa', 'Bruno', 'Caio', 'Léo', 'Tiago', 'Gui', 'Pedro', 'Vini', 'Matheus'];
const FONES = [0, 1, 3, 4];
const AG = [
  ['18:00', 'Fut das quintas', '6 lances enviados', 'encerrado'],
  ['19:00', 'Vértice Engenharia', '4 lances enviados', 'encerrado'],
  ['20:00', 'Reserva do Diego', '10 jogadores · em jogo', 'agora', true],
  ['21:00', 'Turma do Kaio', '12 jogadores', 'reservado'],
  ['22:00', 'Livre', 'aceita reserva pelo WhatsApp', ''],
];
const ini = (n) => n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();

$('#ag').innerHTML = AG.map(([hh, n, s, st, on]) => `<div class="ag-i${on ? ' on' : ''}"><span class="h">${hh}</span><div><b>${n}</b><small>${s}</small></div>${st ? `<span class="st">${st}</span>` : ''}</div>`).join('');
$('#jog').innerHTML = JOG.map((n, i) => `<div id="j${i}"><span class="av">${ini(n)}</span>${n}<i>${ICON.check}</i></div>`).join('');
$('#fs').innerHTML = FONES.map((i) => `<div class="tel" id="t${i}"><span class="ilha"></span><div class="scr"><div class="th"><span class="av">BV</span><div><b>Arena Boa Vista</b><small>para ${JOG[i]}</small></div></div><div class="tb" id="tb${i}"><div class="vazio">sem mensagens novas</div></div></div></div>`).join('');

// relógio da quadra
let seg = 20 * 3600 + 37 * 60 + 12;
const fmt = (s) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((x) => String(x).padStart(2, '0')).join(':');
const fmtM = (s) => fmt(s).slice(0, 5);
setInterval(() => { seg++; $('#relogio').textContent = fmt(seg); mover(); }, 1000);

const clips = [];
function mover() { clips.forEach((c) => { c.r += 100 / 120; c.el.style.right = `${c.r}%`; if (c.r > 100) c.el.hidden = true; }); }

const PASSOS = [
  ['Guardando os 30 s antes do botão', 'a1'],
  ['A IA achou o lance no vídeo', 'a2'],
  ['Deixando o chute em câmera lenta', 'a3'],
  ['Vendo quem está na reserva', 'a4'],
  ['Mandando no WhatsApp de cada um', 'a5'],
];
function montar() { $('#passos').innerHTML = PASSOS.map(([t, id]) => `<div class="ps-i" id="p${id}"><i></i><span>${t}</span><b id="${id}"></b></div>`).join(''); }
function passo(id, estado, txt) {
  const el = $(`#p${id}`);
  el.classList.toggle('on', estado === 'on'); el.classList.toggle('ok', estado === 'ok');
  el.querySelector('i, .spin').replaceWith(h(estado === 'on' ? '<span class="spin"></span>' : `<i>${estado === 'ok' ? ICON.check : ''}</i>`));
  if (txt != null) $(`#${id}`).textContent = txt;
}

function lenta(vid, de, ate) {
  vid.addEventListener('timeupdate', () => { vid.playbackRate = vid.currentTime > de && vid.currentTime < ate ? 0.5 : 1; });
}

let lances = 0, ocupado = false;
const botao = $('#botao');
botao.classList.add('pulsa');

async function apertar() {
  if (ocupado) return;
  ocupado = true; lances++;
  botao.classList.remove('pulsa'); botao.classList.add('ap'); setTimeout(() => botao.classList.remove('ap'), 160);
  $('#flash').classList.remove('on'); void $('#flash').offsetWidth; $('#flash').classList.add('on');
  const fim = seg, comeco = seg - 30;
  montar();
  $('#vtTxt').textContent = 'botão apertado: a IA está montando o replay';

  passo('a1', 'on');
  const buf = $('#buf'); buf.classList.add('salvo'); buf.querySelector('span').textContent = 'guardado';
  $('#lnTxt').textContent = `${fmt(comeco)} até ${fmt(fim)} guardado`;
  await sleep(700);
  passo('a1', 'ok', `${fmt(comeco)} → ${fmt(fim)}`);
  const clip = h(`<div class="clip" style="right:2px;width:25%">lance ${lances}</div>`);
  $('#ln').append(clip); clips.push({ el: clip, r: 0 });
  buf.classList.remove('salvo'); buf.querySelector('span').textContent = '30 s';

  passo('a2', 'on'); await sleep(900); passo('a2', 'ok', 'chute aos 0:24');
  passo('a3', 'on'); await sleep(650); passo('a3', 'ok', '0,5x no chute');
  passo('a4', 'on'); await sleep(600); passo('a4', 'ok', 'Diego + 9 no grupo');
  passo('a5', 'on');

  $('#fSt').textContent = 'enviando'; $('#fSt').className = 'badge acc';
  const legenda = `Replay das ${fmtM(fim)} na Quadra 2. Chute cruzado aos 24 s, com câmera lenta no lance.`;
  for (const i of FONES) {
    entregar(i, legenda, fmtM(fim));
    await sleep(160);
  }
  let r = 0;
  for (let i = 0; i < JOG.length; i++) { await sleep(70); $(`#j${i}`).classList.add('rec'); r++; $('#a5').textContent = `${r} de 10`; }
  passo('a5', 'ok', '10 de 10 receberam');
  $('#fSt').textContent = `${lances} ${lances === 1 ? 'lance enviado' : 'lances enviados'}`; $('#fSt').className = 'badge ok';
  $('#vtTxt').textContent = 'guardando sempre os últimos 30 segundos';
  await sleep(1400);
  $$('.gr-j div').forEach((d) => d.classList.remove('rec'));
  ocupado = false;
}

function entregar(i, legenda, hhmm, titulo = 'Replay do lance') {
  const tel = $(`#t${i}`), tb = $(`#tb${i}`);
  const vz = tb.querySelector('.vazio'); if (vz) vz.hidden = true;
  tel.classList.remove('vibra'); void tel.offsetWidth; tel.classList.add('vibra');
  const n = h(`<div class="notif"><span class="w">${ICON.whats}</span><div><b>Arena Boa Vista</b>${titulo} · Quadra 2, ${hhmm}</div></div>`);
  tel.append(n); setTimeout(() => { n.hidden = true; }, 2600);
  const b = h(`<div class="bolha"><video src="media/lance.mp4" muted playsinline autoplay loop poster="media/lance.jpg"></video><span class="ia">LEGENDA DA IA</span><p>${legenda}</p><time>${hhmm}</time></div>`);
  tb.append(b);
  lenta(b.querySelector('video'), 3.6, 5.6);
  const bolhas = tb.querySelectorAll('.bolha');
  bolhas.forEach((x, k) => { x.hidden = k < bolhas.length - 2; });
}

async function encerrar() {
  const bt = $('#btFim'); bt.disabled = true; bt.innerHTML = '<span class="spin"></span>A IA está escolhendo os melhores lances';
  await sleep(1600);
  const box = h(`<div class="ia-nota melhores"><span class="ia-tag">IA</span><div><b>Melhores do jogo</b><br><span id="mTxt"></span></div></div>`);
  $('#fim').before(box);
  const ap = Math.max(lances, 1);
  await type($('#mTxt'), `Juntei os ${ap} ${ap === 1 ? 'lance que vocês apertaram' : 'lances que vocês apertaram'} com 2 que eu achei sozinha no vídeo: um gol aos 41 min e uma defesa no fim. Ficou 1 min 40 s, já cortado e com câmera lenta nos chutes.`, 11);
  for (const i of FONES) { entregar(i, `Melhores do jogo · Reserva do Diego. ${ap + 2} lances em 1 min 40 s.`, fmtM(seg), 'Melhores do jogo'); await sleep(140); }
  bt.innerHTML = `${ICON.check}Melhores lances enviados para os 10`;
  toast('Melhores do jogo enviados para os 10 jogadores da reserva', ICON.whats);
}

botao.onclick = apertar;
$('#btFim').onclick = encerrar;
addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); apertar(); } });
montar();
