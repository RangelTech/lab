import { $, $$, h, sleep, num, type, toast, ICON } from '/assets/lab.js';

// ---------- dados (R$ mil por mês, todas as lojas) ----------
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SAZ = [0.70, 0.72, 0.88, 1.0, 1.22, 1.38, 1.30, 0.98, 0.90, 0.95, 1.10, 1.32];
const RUIDO = [0.02, -0.01, 0.015, -0.02, 0.01, 0.025, -0.015, 0.01, -0.02, 0.015, -0.01, 0.02];
const v25 = SAZ.map((s, m) => Math.round(1000 * s * (1 + RUIDO[m])));
const DESVIO26 = [1, 1, 1.03, 1.15, 1.11, 1.02, 0.99, 1, 1, 1.01, 0.95, 0.92]; // frio chegou cedo; Natal mais fraco
const v26 = SAZ.map((s, m) => Math.round(1110 * s * DESVIO26[m] * (1 + RUIDO[(m + 5) % 12] * 0.6)));
const ERR = [0.03, -0.02, 0.035, -0.03, 0.02, -0.035, 0.025, -0.02, 0.015, 0.03, -0.025, 0.02];
const mod26 = v26.map((v, m) => Math.round(v * (1 + ERR[m])));
const AJ27 = [1, 1, 1.02, 1.13, 1.12, 1.04, 1.0];
const FRACO = [1, 1, 1, 0.95, 0.88, 0.85, 0.9];
const mod27 = AJ27.map((a, m) => Math.round(1238 * SAZ[m] * a));
const faixa27 = mod27.map((v, m) => v * (0.04 + 0.008 * m));
const fraco27 = mod27.map((v, m) => Math.round((v / AJ27[m]) * FRACO[m]));
const chute27 = v26.slice(0, 7);
const soma = (a) => a.reduce((s, v) => s + v, 0);
const mape = (p, r) => p.reduce((s, v, i) => s + Math.abs(v - r[i]) / r[i], 0) / p.length;
const mi = (v) => `R$ ${num(v / 1000, 1)} mi`;
$('#k1').textContent = mi(soma(v26));
$('#k1').nextElementSibling.textContent = `+${num((soma(v26) / soma(v25) - 1) * 100, 0)}% sobre 2025`;

// ---------- gráfico ----------
const svg = $('#svg');
const N = 31; // jan/25 .. jul/27
const X0 = 58, X1 = 984, Y0 = 18, Y1 = 384, VMAX = 1900;
const x = (i) => X0 + ((X1 - X0) * i) / (N - 1);
const y = (v) => Y1 - ((Y1 - Y0) * v) / VMAX;
const NS = 'http://www.w3.org/2000/svg';
const el = (t, a = {}, pai = svg) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); pai.append(e); return e; };
const linha = (vals, i0) => vals.map((v, k) => `${k ? 'L' : 'M'}${x(i0 + k).toFixed(1)},${y(v).toFixed(1)}`).join('');
function eixos() {
  for (let v = 0; v <= 1800; v += 300) {
    el('line', { x1: X0, x2: X1, y1: y(v), y2: y(v), class: 'gr' });
    el('text', { x: X0 - 10, y: y(v) + 4, class: 'ax', 'text-anchor': 'end' }).textContent = num(v);
  }
  for (let i = 0; i < N; i++) {
    const m = i % 12, a = 2025 + Math.floor(i / 12);
    if (i % 2 === 0 || m === 0) el('text', { x: x(i), y: Y1 + 22, class: 'ax' + (m === 0 ? ' ano' : ''), 'text-anchor': 'middle' }).textContent = m === 0 ? `${MES[m]}/${String(a).slice(2)}` : MES[m];
  }
  el('rect', { x: x(24) - 14, y: Y0, width: X1 - x(24) + 20, height: Y1 - Y0, class: 'futuro' });
  el('text', { x: x(24) - 4, y: Y1 - 10, class: 'ax fut' }).textContent = 'próximos meses';
  el('line', { x1: x(24) - 14, x2: x(24) - 14, y1: Y0, y2: Y1, class: 'hoje' });
}
eixos();
const G = {};
async function desenha(nome, d, cls, ms = 1100) {
  // revela a linha da esquerda para a direita (máscara), sem depender do tamanho do traço
  G[nome]?.remove(); G[nome + 'm']?.remove();
  const id = 'm' + nome + Math.round(performance.now());
  const mk = el('clipPath', { id }); const r = el('rect', { x: 0, y: 0, width: 0, height: 440 }, mk);
  const p = el('path', { d, class: cls, 'clip-path': `url(#${id})` });
  G[nome] = p; G[nome + 'm'] = mk;
  const bb = p.getBBox(); r.setAttribute('x', bb.x - 6);
  const w = bb.width + 12, t0 = performance.now();
  await new Promise((res) => { const f = () => { const k = Math.min(1, (performance.now() - t0) / ms); const e = 1 - Math.pow(1 - k, 3); r.setAttribute('width', w * e); k < 1 ? requestAnimationFrame(f) : res(); }; f(); });
  return p;
}
async function tracejada(nome, vals, i0, cls, ms = 900) {
  // anima a tracejada revelando por máscara
  G[nome]?.remove(); G[nome + 'm']?.remove();
  const id = 'm' + nome;
  const mk = el('clipPath', { id }); const r = el('rect', { x: x(i0) - 4, y: 0, width: 0, height: 440 }, mk);
  const p = el('path', { d: linha(vals, i0), class: cls, 'clip-path': `url(#${id})` });
  G[nome] = p; G[nome + 'm'] = mk;
  const w = x(i0 + vals.length - 1) - x(i0) + 8, t0 = performance.now();
  await new Promise((res) => { const f = () => { const k = Math.min(1, (performance.now() - t0) / ms); r.setAttribute('width', w * k); k < 1 ? requestAnimationFrame(f) : res(); }; f(); });
}
function pontos(nome, vals, i0, cls) {
  G[nome]?.remove(); const g = el('g', { class: cls }); G[nome] = g;
  vals.forEach((v, k) => el('circle', { cx: x(i0 + k), cy: y(v), r: 3.2 }, g));
}
async function banda(nome, vals, larg, i0, cls) {
  G[nome]?.remove();
  const sup = vals.map((v, k) => [x(i0 + k), y(v + larg[k])]), inf = vals.map((v, k) => [x(i0 + k), y(v - larg[k])]).reverse();
  const p = el('path', { d: 'M' + [...sup, ...inf].map((q) => q.map((n) => n.toFixed(1)).join(',')).join('L') + 'Z', class: cls });
  p.style.opacity = 0; p.getBoundingClientRect(); p.style.transition = 'opacity .8s'; p.style.opacity = 1; G[nome] = p;
}
function nota(nome, i, v, txt, cls = '') {
  G[nome]?.remove(); const g = el('g', { class: 'nota ' + cls }); G[nome] = g;
  el('circle', { cx: x(i), cy: y(v), r: 6 }, g);
  const dir = x(i) > 760;
  const t = el('text', { x: x(i) + (dir ? -12 : 10), y: y(v) - 12, 'text-anchor': dir ? 'end' : 'start' }, g); t.textContent = txt;
  const bb = t.getBBox(); const r = el('rect', { x: bb.x - 7, y: bb.y - 4, width: bb.width + 14, height: bb.height + 8, rx: 7 }, g); g.insertBefore(r, t);
}
const real = [...v25, ...v26];
await sleep(250);
desenha('real', linha(real, 0), 'real', 1600).then(() => pontos('rp', real, 0, 'rp'));

// ---------- chat ----------
const msgs = $('#msgs');
new MutationObserver(() => (msgs.scrollTop = msgs.scrollHeight)).observe(msgs, { childList: true, subtree: true, characterData: true });
function balao(txt, quem = 'eu') {
  const b = h(`<div class="b ${quem}">${quem === 'ia' ? '<span class="ia-tag">IA</span>' : ''}<div class="bt"></div></div>`);
  msgs.append(b); msgs.scrollTop = msgs.scrollHeight; if (quem === 'eu') b.querySelector('.bt').textContent = txt; return b.querySelector('.bt');
}
$('#btEnv').innerHTML = ICON.send;
let ocupado = false;
async function rodar(passos) {
  const R = $('#rod'); R.hidden = false; $('#rdL').innerHTML = ''; $('#rdBar').style.width = '0%';
  const total = passos.length;
  for (let k = 0; k < total; k++) {
    const [t, res, ms = 700] = passos[k];
    const li = h(`<div><span class="spin"></span><span>${t}</span><b></b></div>`); $('#rdL').append(li);
    const t0 = performance.now(), alvo = ((k + 1) / total) * 100, de = (k / total) * 100;
    await new Promise((ok) => { const f = () => { const q = Math.min(1, (performance.now() - t0) / ms); $('#rdBar').style.width = `${de + (alvo - de) * q}%`; $('#rdN').textContent = `${Math.round(de + (alvo - de) * q)}%`; q < 1 ? requestAnimationFrame(f) : ok(); }; f(); });
    li.querySelector('.spin').replaceWith(h(`<i>${ICON.check}</i>`)); li.querySelector('b').textContent = res;
  }
  await sleep(350); R.classList.add('sai'); await sleep(300); R.hidden = true; R.classList.remove('sai');
}
const PERG = [
  async () => {
    balao('Quanto vou faturar de janeiro a julho de 2027?');
    await rodar([
      ['Lendo as vendas de 41 lojas desde jan/2023', '1.461 dias · 412 mil notas', 800],
      ['Separando Natal, Dia das Mães, Black Friday e inverno', '7 efeitos de calendário', 700],
      ['Cruzando com a previsão do tempo de abr a jul', 'frio chega 3 semanas antes', 800],
      ['Testando o modelo em 2026 sem deixar ele ver 2026', 'erro de ' + num(mape(mod26, v26) * 100, 1) + '%', 900],
      ['Rodando 1.000 cenários de jan a jul de 2027', 'faixa de 90%', 900],
    ]);
    // o teste: o chute (repetir 2025) contra o que a IA previu para 2026
    await tracejada('c26', v25, 12, 'chute', 900);
    $('#k2').textContent = num(mape(v25, v26) * 100, 1) + '%'; $('#k2').parentElement.classList.add('ruim');
    nota('n1', 15, v26[3], `abr/26: chute errou ${num((1 - v25[3] / v26[3]) * 100, 0)}%`, 'ruim');
    await sleep(500);
    await desenha('m26', linha(mod26, 12), 'mod', 1100);
    $('#k3').textContent = num(mape(mod26, v26) * 100, 1) + '%'; $('#k3').parentElement.classList.add('bom');
    $('.lm').hidden = false;
    await sleep(400);
    G.n1?.remove();
    // a previsão
    await banda('f27', mod27, faixa27, 24, 'faixa');
    await tracejada('c27', chute27, 24, 'chute', 700);
    await desenha('m27', linha([v26[11], ...mod27], 23), 'mod forte', 1200);
    pontos('mp', mod27, 24, 'mp');
    const tot = soma(mod27), ch = soma(chute27), lo = soma(mod27.map((v, i) => v - faixa27[i])), hi = soma(mod27.map((v, i) => v + faixa27[i]));
    $('#k4').textContent = mi(tot); $('#k4s').textContent = `entre ${mi(lo)} e ${mi(hi)}`; $('#k4').parentElement.classList.add('bom');
    nota('n2', 28, mod27[4] + faixa27[4], `mai/27: ${mi(mod27[4])}`);
    const t = balao('', 'ia');
    await type(t, `De janeiro a julho você deve faturar ${mi(tot)}, entre ${mi(lo)} e ${mi(hi)}. Se repetir 2026, o chute dá ${mi(ch)}: ${mi(tot - ch)} a menos. A diferença está em abril e maio: a previsão do tempo mostra o frio chegando antes, e em 2026, quando isso aconteceu, abril vendeu 15% acima do ano anterior. Testei o modelo em 2026 sem ele ver 2026 e ele errou ${num(mape(mod26, v26) * 100, 1)}% por mês. O chute errou ${num(mape(v25, v26) * 100, 1)}%.`, 9);
  },
  async () => {
    balao('Quanto moletom eu produzo para o inverno?');
    await rodar([
      ['Separando as vendas de moletom por loja', '38% do inverno', 700],
      ['Lendo o estoque das 3 fábricas e das lojas', '6.200 peças paradas', 700],
      ['Tirando o que já está pronto do que vai vender', 'abr a jul', 700],
      ['Calculando prazo de produção e entrega', '45 dias até a loja', 700],
    ]);
    const pecas = [5200, 6900, 6300, 3600];
    const t = balao('', 'ia');
    await type(t, `Para abril a julho você precisa de 22.000 moletons nas lojas. Já tem 6.200 prontos, então produza 15.800, e os primeiros 5.200 precisam sair da fábrica até 15 de fevereiro, porque o frio deve chegar no começo de abril. Se produzir pelo número do ano passado, faltam umas 3.900 peças em maio, que é quando o moletom vende no preço cheio.`, 9);
    const tb = h(`<div class="tb"><div><span>Mês</span><span>Sai da fábrica até</span><b>Peças</b></div>${['abr', 'mai', 'jun', 'jul'].map((m, i) => `<div><span>${m}/27</span><span>${['15/fev', '15/mar', '15/abr', '15/mai'][i]}</span><b>${num(pecas[i])}</b></div>`).join('')}</div>`);
    t.parentElement.append(tb); msgs.scrollTop = msgs.scrollHeight;
    nota('n3', 27, mod27[3], 'moletom: 38% do inverno');
  },
  async () => {
    balao('E se o inverno vier fraco?');
    await rodar([
      ['Trocando a previsão do tempo pelo cenário de inverno fraco', 'como em 2024', 700],
      ['Rodando de novo os 1.000 cenários', 'jan a jul de 2027', 900],
    ]);
    await tracejada('fr', [v26[11], ...fraco27], 23, 'mod fraco', 1100);
    const dif = soma(mod27) - soma(fraco27);
    nota('n4', 29, fraco27[5], `inverno fraco: ${mi(soma(fraco27))}`, 'aviso');
    const t = balao('', 'ia');
    await type(t, `Com inverno fraco você fatura ${mi(soma(fraco27))} de janeiro a julho, ${mi(dif)} a menos. Por isso eu não colocaria toda a produção de uma vez: faça os 5.200 de abril agora e decida maio e junho no dia 10 de março, quando a previsão do tempo para o outono estiver mais firme. Te aviso no dia.`, 9);
  },
];
let feitas = new Set();
$$('#sug .chip').forEach((b) => (b.onclick = async () => {
  if (ocupado) return; ocupado = true; b.classList.add('usada'); setTimeout(() => (b.hidden = true), 250);
  const q = +b.dataset.q;
  if (q > 0 && !feitas.has(0)) { feitas.add(0); const c0 = $$('#sug .chip')[0]; c0.classList.add('usada'); c0.hidden = true; await PERG[0](); }
  feitas.add(q); await PERG[q]();
  ocupado = false;
}));
$('#btEnv').onclick = () => $$('#sug .chip').find((c) => !c.classList.contains('usada'))?.click();
window.__prev = { PERG };
