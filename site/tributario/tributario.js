import { $, $$, h, sleep, brl, type, toast, ICON } from '/assets/lab.js';

const QTD = 800, UNIT = 39.6, BASE = QTD * UNIT; // 800 fardos de 6 garrafas de 2 L
const R = (v) => Math.round(v * 100) / 100;
const CEN = {
  hoje: {
    rot: 'emitida hoje, 28/12/2026',
    linhas: [
      { n: 'ICMS', a: '18%', v: BASE * 0.18, s: 'estadual, continua até 2032' },
      { n: 'PIS', a: '2,32%', v: BASE * 0.0232, s: 'bebidas frias, alíquota da fábrica' },
      { n: 'Cofins', a: '10,68%', v: BASE * 0.1068, s: 'bebidas frias, alíquota da fábrica' },
      { n: 'CBS', a: '0,9%', v: BASE * 0.009, s: 'ano-teste: destacada e compensada com PIS/Cofins', c: 'novo' },
      { n: 'IBS', a: '0,1%', v: BASE * 0.001, s: 'ano-teste: destacado e compensado', c: 'novo' },
      { n: 'Imposto Seletivo', a: '2,6%', v: 0, s: 'começa em 01/03/2027 · hoje ainda não cobra', c: 'is zero' },
    ],
  },
  2027: {
    rot: 'mesma venda em março de 2027',
    linhas: [
      { n: 'ICMS', a: '18%', v: BASE * 0.18, s: 'estadual, continua até 2032' },
      { n: 'PIS', a: '—', v: 0, s: 'extinto em 2027', c: 'zero' },
      { n: 'Cofins', a: '—', v: 0, s: 'extinta em 2027', c: 'zero' },
      { n: 'CBS', a: '11,3%', v: BASE * 0.113, s: 'substitui PIS e Cofins', c: 'novo' },
      { n: 'IBS', a: '0,1%', v: BASE * 0.001, s: 'sobe aos poucos a partir de 2029', c: 'novo' },
      { n: 'Imposto Seletivo', a: '2,6%', v: BASE * 0.026, s: 'uma vez só, na saída da fábrica', c: 'is' },
    ],
  },
};
const pagar = (c) => CEN[c].linhas.filter((l) => !(c === 'hoje' && (l.n === 'CBS' || l.n === 'IBS'))).reduce((s, l) => s + l.v, 0);

$('#btEnv').innerHTML = ICON.send;
const msgs = $('#msgs');
const rolar = () => (msgs.scrollTop = msgs.scrollHeight);
const bolha = (html, quem = 'ia') => { const b = h(`<div class="b ${quem}">${html}</div>`); msgs.append(b); rolar(); return b; };

async function passo(box, txt, res, ms = 700) {
  const e = h(`<div class="ps"><span class="spin"></span><span>${txt}</span><b></b></div>`);
  box.append(e); rolar(); await sleep(ms);
  e.querySelector('.spin').replaceWith(h(`<i>${ICON.check}</i>`)); e.querySelector('b').textContent = res;
}
const folha = $('#folha'), scan = $('#scan');
async function ler(ato, marcas) {
  const a = $(`.ato[data-a="${ato}"]`);
  $$('.ato').forEach((x) => x.classList.toggle('apagado', x !== a));
  a.classList.add('lendo'); scan.hidden = false;
  a.scrollIntoView({ block: 'center', behavior: 'smooth' });
  for (const m of marcas) {
    const mk = $(`.mk[data-m="${m}"]`);
    scan.style.top = `${mk.offsetTop - 20}px`;
    await sleep(520); mk.classList.add('on'); await sleep(260);
  }
  a.classList.remove('lendo');
}

function nota(c) {
  const L = CEN[c].linhas, total = pagar(c);
  const dif = pagar('2027') - pagar('hoje');
  return `
    <div class="bl"><div class="bl-b c2" style="padding-top:10px"><div><span>Emitente · lucro real, indústria</span><br><strong>Refrigerantes Serra Clara Ltda</strong></div><div><span>Destinatário · CFOP 5101</span><br><strong>Comercial Vale Verde Distribuidora</strong></div></div></div>
    <div class="bl" style="animation-delay:.16s"><div class="bl-h">Produto</div><div class="bl-b"><div class="it"><strong>Refrigerante guaraná 2 L · fardo com 6</strong><strong class="mono">${brl(BASE)}</strong><span><span class="ncm">NCM 2202.10.00</span> &nbsp;${QTD} fardos × ${brl(UNIT)}</span><span>CST 00</span></div></div></div>
    <div class="bl" style="animation-delay:.24s"><div class="bl-h">Tributos · ${CEN[c].rot}</div>
      <table class="trib">${L.map((l, k) => `<tr class="${l.c || ''}" style="animation-delay:${0.3 + k * 0.12}s"><td>${l.n}${TAG(l.c)}<small>${l.s}</small></td><td>${l.a}</td><td>${brl(R(l.v))}</td></tr>`).join('')}</table>
    </div>
    <div class="tot" style="animation-delay:1.1s"><div><span>Tributos a pagar nesta nota</span><b>${brl(R(total))}</b></div>${c === '2027' ? `<div class="dif"><span>A mais por fardo</span><b>+ ${brl(R(dif / QTD))}</b></div>` : `<div class="dif"><span>Valor da nota</span><b>${brl(BASE)}</b></div>`}</div>
    <div class="fonte" style="animation:inUp .3s 1.2s both">${ICON.shield} Alíquotas da tabela oficial versão 2026.12.28 · fonte: MP 1.399/2026, Lei 15.588/2026, Ato Conjunto 7/2026</div>
    ${c === 'hoje' ? `<div class="bts" style="animation:inUp .3s 1.3s both"><button class="btn pri lg" id="btTx">${ICON.send}Transmitir para a Sefaz</button></div>` : `<div class="bts" style="animation:inUp .3s 1.3s both"><button class="btn lg" id="btVolta">Voltar para a nota de hoje</button></div>`}`;
}
let cenario = 'hoje', enviada = false;
function TAG(c = '') { if (c.includes('zero')) return ''; if (c.includes('is')) return '<em class="tg pec">IMPOSTO DO PECADO</em>'; if (c.includes('novo')) return '<em class="tg">NOVO</em>'; return ''; }
function mostra(c) {
  cenario = c;
  $$('#quando button').forEach((b) => b.classList.toggle('on', b.dataset.q === c));
  $('#nf').innerHTML = nota(c);
  $('#nfS').textContent = c === 'hoje' ? 'pronta para transmitir' : 'simulação, não transmite';
  $('#btTx')?.addEventListener('click', transmitir);
  $('#btVolta')?.addEventListener('click', () => mostra('hoje'));
}
$$('#quando button').forEach((b) => (b.onclick = () => { mostra(b.dataset.q); if (b.dataset.q === '2027') explica2027(); }));

async function transmitir() {
  const b = $('#btTx'); b.disabled = true; b.innerHTML = '<span class="spin"></span>Transmitindo';
  await sleep(1600);
  const chave = '3526 1248 5937 2100 0119 5500 1000 0482 7110 4859 2034';
  b.closest('.bts').replaceWith(h(`<div class="aut"><b>${ICON.check} Autorizada pela Sefaz</b><span>Protocolo 135263400918274 · ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span><span class="mono">${chave}</span></div>`));
  toast('NF-e autorizada', ICON.check);
}
let ja27 = false;
async function explica2027() {
  if (ja27) return; ja27 = true;
  const dif = pagar('2027') - pagar('hoje');
  const b = bolha(`<span class="ia-tag">IA</span><div class="bt"><p></p></div>`);
  await type(b.querySelector('p'), `Em março de 2027 a mesma venda troca PIS e Cofins pela CBS e passa a ter o Imposto Seletivo de 2,6%. Somando tudo, cada fardo paga ${brl(R(dif / QTD))} a mais de imposto. Se quiser manter a margem, o preço do fardo vai de ${brl(UNIT)} para ${brl(R(UNIT + dif / QTD))}.`, 9);
}

async function enviar() {
  const txt = $('#campo').textContent.trim(); if (!txt || enviada) return;
  enviada = true; $('#btEnv').classList.remove('pulsa'); $('#btEnv').disabled = true; $('#campo').textContent = ''; $('#campo').contentEditable = 'false';
  bolha(`<div class="bt">${txt}</div>`, 'eu');
  await sleep(400);
  const ia = bolha(`<span class="ia-tag">IA</span><div class="passos"></div>`);
  const box = ia.querySelector('.passos');
  $('#douB').className = 'badge acc'; $('#douB').innerHTML = '<span class="spin" style="width:10px;height:10px"></span> a IA está lendo';
  await passo(box, 'Lendo o Diário Oficial de hoje', '3 atos novos', 600);
  await ler(0, [0, 1, 2, 3]);
  await passo(box, 'Achei a regra do refrigerante', 'MP 1.399/2026', 300);
  await ler(1, [4]);
  await passo(box, 'Conferindo se virou lei', 'Lei 15.588/2026', 300);
  await ler(2, [5]);
  $$('.ato').forEach((x) => x.classList.remove('apagado')); scan.hidden = true;
  $('#douB').className = 'badge ok'; $('#douB').textContent = '3 atos aplicados';
  $('#vsT').textContent = 'Aplicou o Imposto Seletivo de 2,6% com início em 01/03/2027, cobrado uma vez na fábrica.';
  await passo(box, 'Classificando o produto', 'NCM 2202.10.00', 700);
  await passo(box, 'Conferindo o seu regime', 'lucro real · fábrica', 600);
  await passo(box, 'Calculando os tributos da nota', '6 tributos', 800);
  await passo(box, 'Montando o XML com os campos novos', 'CBS · IBS · IS', 700);
  $('#vazio')?.remove(); mostra('hoje'); $('#quando').hidden = false;
  const r = bolha(`<span class="ia-tag">IA</span><div class="bt"><p id="r1"></p><p id="r2"></p></div>`);
  await type($('#r1'), 'Nota pronta. Refrigerante é NCM 2202.10.00 e entrou no Imposto Seletivo, o "imposto do pecado": 2,6% sobre bebida com açúcar.', 9);
  await type($('#r2'), 'Hoje ele ainda não cobra. Começa em 1º de março de 2027, uma vez só, na saída da sua fábrica: a Vale Verde não paga de novo. Em 2026 a CBS e o IBS só aparecem destacados, sem custo a mais. Quer ver como essa mesma nota fica em março?', 9);
  r.append(h(`<button class="btn sm" style="align-self:flex-start">${ICON.arrow}Simular março de 2027</button>`));
  r.lastElementChild.onclick = (e) => { e.currentTarget.remove(); mostra('2027'); explica2027(); };
  rolar();
}
$('#btEnv').onclick = enviar;
$('#campo').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } });
window.__lab = { enviar, mostra, transmitir };
