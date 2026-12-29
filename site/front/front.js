import { $, $$, h, sleep, type, toast, ICON } from '/assets/lab.js';

const vp = $('#vp'), bt = $('#btDiag');
bt.innerHTML = `${ICON.spark}Diagnosticar com IA`;

const ACH = [
  { pin: 1, t: 'Degradê roxo e azul no fundo', d: 'É o fundo padrão de quase todo site gerado no automático. Quem bate o olho reconhece em 1 segundo.', fix: 'Fundo creme quente, a cor do pão e da brasa.' },
  { pin: 2, t: 'Etiqueta redonda com brilho', d: '"✨ Novidade · Inovação em sabor" não informa nada. Virou assinatura de site feito por IA.', fix: 'Saiu. No lugar: bairro e ano de abertura.' },
  { pin: 3, t: 'Título que serve para qualquer empresa', d: '"Transforme seus momentos com sabor inigualável" cabe numa academia, num banco ou numa pizzaria.', fix: 'Título com o produto: smash de costela na chapa de ferro.' },
  { pin: 4, t: 'Três cards iguais com emoji', d: 'Qualidade, sabor, atendimento: o trio que todo gerador escreve. Nenhum diz o que você vende.', fix: 'Viraram o cardápio com foto e preço.' },
  { pin: 5, t: 'Botão degradê com sombra brilhando', d: '"Descubra mais" não leva a lugar nenhum. O cliente quer pedir, não descobrir.', fix: 'Um botão só, sólido: "Ver o cardápio".' },
  { pin: 6, t: 'Sem foto, sem preço, sem endereço', d: 'Quem chega com fome procura três coisas: o lanche, quanto custa e onde fica. O site não mostra nenhuma.', fix: 'Foto do lanche, preço do balcão, endereço e horário.' },
];

function pins() {
  const box = vp.getBoundingClientRect();
  return ACH.map((a) => {
    const el = $(`#antes [data-pin="${a.pin}"]`); const r = el.getBoundingClientRect();
    const p = h(`<div class="pin" style="left:${r.left - box.left - 4}px;top:${r.top - box.top - 4}px;width:${r.width + 8}px;height:${r.height + 8}px"><b>${a.pin}</b></div>`);
    return p;
  });
}
function medidor(v, cor, txt) {
  $('#pct').textContent = `${v}%`; $('#pct').style.color = cor;
  $('#mbar').style.width = `${v}%`; $('#mbar').style.background = cor;
  if (txt) $('#mtx').textContent = txt;
}
function passo(txt) { const el = h(`<div class="ps-i"><span class="spin"></span><span>${txt}</span><b></b></div>`); $('#acao .passos').append(el); return { ok(n = '') { el.querySelector('.spin').outerHTML = `<i>${ICON.check}</i>`; el.querySelector('b').textContent = n; } }; }

async function diagnosticar() {
  bt.disabled = true; bt.classList.remove('pulsa'); bt.innerHTML = '<span class="spin"></span>A IA está lendo o site';
  $('#scan').hidden = false;
  await sleep(1800);
  const ps = pins();
  for (let i = 0; i < ACH.length; i++) {
    const a = ACH[i];
    $('#pins').append(ps[i]);
    $('#ach').append(h(`<div class="ac" id="ac${a.pin}"><b>${a.pin}</b><div><strong>${a.t}</strong><small>${a.d}</small></div></div>`));
    $('#ach').scrollTop = 1e4;
    medidor(Math.round(((i + 1) / ACH.length) * 87), '#ef4444');
    await sleep(750);
  }
  $('#scan').hidden = true;
  medidor(87, '#ef4444', 'Seu cliente percebe. Site com cara de IA passa a impressão de negócio sem cuidado, e ele fecha a aba antes de ver o lanche.');
  bt.innerHTML = `${ICON.alert}6 sinais de site feito no automático`;
  const a = $('#acao'); a.hidden = false;
  a.innerHTML = `<button class="btn pri lg" id="btRefaz">${ICON.spark}Refazer no padrão dos melhores front-ends do Brasil</button>`;
  $('#btRefaz').onclick = refazer;
}

async function refazer() {
  const a = $('#acao');
  a.innerHTML = `<div class="ia-nota"><div class="ia-h"><span class="ia-tag">IA</span><b>A IA está refazendo o site</b></div><div class="passos"></div></div>`;
  $('#ladoT').textContent = 'Refazendo';
  let p = passo('Lendo a marca, o cardápio e o bairro'); await sleep(1100); p.ok('14 itens');
  p = passo('Escolhendo tipografia e cor da marca'); await sleep(1000); p.ok('creme e brasa');
  p = passo('Escrevendo o texto com a voz da casa'); await sleep(1200); p.ok('sem clichê');
  p = passo('Montando o layout e testando no celular'); $('#pins').classList.add('fora');
  // varre o site novo da direita para a esquerda
  const dp = $('#depois');
  const t0 = performance.now(), ms = 2200;
  await new Promise((res) => {
    const f = (agora) => { const k = Math.min(1, (agora - t0) / ms), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; dp.style.clipPath = `inset(0 0 0 ${100 - e * 100}%)`; if (k < 1) requestAnimationFrame(f); else res(); };
    requestAnimationFrame(f);
  });
  p.ok('1,1 s para abrir');
  $$('.ac').forEach((el, i) => { el.classList.add('ok'); el.querySelector('div').insertAdjacentHTML('beforeend', `<span class="fix">${ACH[i].fix}</span>`); });
  medidor(6, '#16a34a', 'Agora parece site de quem cuida do negócio: o lanche aparece primeiro, com preço e endereço.');
  $('#ladoT').textContent = 'Antes e depois';
  a.innerHTML = `<div class="ia-nota"><div class="ia-h"><span class="ia-tag">IA</span><b>Pronto</b></div><p id="fim"></p></div><div class="bts2"><button class="btn lg" id="btComp">Comparar antes e depois</button><button class="btn pri lg" id="btPub">${ICON.check}Publicar o site novo</button></div>`;
  await type($('#fim'), 'Tirei os 6 sinais de site automático. O título agora fala do seu lanche, a foto vem antes de qualquer texto e o botão leva direto ao pedido. Arraste a linha no site para comparar.', 10);
  comparar();
  $('#btComp').onclick = comparar;
  $('#btPub').onclick = () => { toast('Site novo no ar em brasaepao.site', ICON.check); $('#btPub').innerHTML = `${ICON.check}No ar`; $('#btPub').disabled = true; };
  bt.innerHTML = `${ICON.check}Site refeito`;
}

let arrastando = false;
function comparar() {
  const d = $('#div'); d.hidden = false; vp.classList.add('arrasta');
  posicao(0.5);
}
function posicao(k) {
  k = Math.min(0.98, Math.max(0.02, k));
  $('#div').style.left = `${k * 100}%`;
  $('#depois').style.clipPath = `inset(0 0 0 ${k * 100}%)`;
}
vp.addEventListener('pointerdown', (e) => { if ($('#div').hidden) return; arrastando = true; vp.setPointerCapture(e.pointerId); mover(e); });
vp.addEventListener('pointermove', (e) => { if (arrastando) mover(e); });
vp.addEventListener('pointerup', () => (arrastando = false));
function mover(e) { const r = vp.getBoundingClientRect(); posicao((e.clientX - r.left) / r.width); }

bt.onclick = diagnosticar;
window.__lab = { diagnosticar, refazer, posicao };
