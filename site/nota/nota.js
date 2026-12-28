import { $, $$, h, sleep, brl, pct, type, toast, sha256, hora, data, ICON } from '/assets/lab.js';
import qrcode from '/assets/vendor/qrcode.js';

// ---------- Cadastro e tabela fiscal (a IA não mexe aqui) ----------
const CLIENTES = [
  { chaves: ['joao batista', 'joao'], nome: 'João Batista Ferreira', doc: 'CPF 482.***.***-07', tipo: 'PF', end: 'Rua 1.137, 210 · Setor Marista · Goiânia/GO' },
  { chaves: ['clinica sorriso', 'sorriso'], nome: 'Clínica Sorriso Odontologia Ltda', doc: 'CNPJ 27.***.***/0001-63', tipo: 'PJ', end: 'Av. T-63, 1.296 · Setor Bueno · Goiânia/GO' },
  { chaves: ['marcos vinicius', 'marcos'], nome: 'Marcos Vinícius Rocha', doc: 'CPF 731.***.***-40', tipo: 'PF', end: 'Rua C-149, 77 · Jardim América · Goiânia/GO' },
];
const TABELA = {
  versao: 'v2026.1',
  vigencia: '01/01/2026',
  itens: [
    { id: 'ISS', nome: 'ISS', aliq: 0.05, fonte: 'Município · item da lista de serviços' },
    { id: 'PIS', nome: 'PIS', aliq: 0.0065, fonte: 'Lucro presumido · cumulativo' },
    { id: 'COFINS', nome: 'Cofins', aliq: 0.03, fonte: 'Lucro presumido · cumulativo' },
    { id: 'CBS', nome: 'CBS', aliq: 0.009, fonte: 'LC 214/2025 · ano-teste 2026', novo: true },
    { id: 'IBS', nome: 'IBS', aliq: 0.001, fonte: 'LC 214/2025 · ano-teste 2026', novo: true },
  ],
};
const CODIGOS = [
  { re: /instala|montag/, cod: '14.06', desc: 'Instalação e montagem de aparelhos e equipamentos' },
  { re: /.*/, cod: '14.01', desc: 'Manutenção e conservação de máquinas, aparelhos e equipamentos' },
];

// ---------- Leitura do pedido ----------
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };

function lerValor(t) {
  const m = t.match(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/i);
  if (m) return parseFloat(m[1].replace(/\./g, '') + '.' + (m[2] || '0'));
  const ws = norm(t).replace(/[^a-z\s]/g, ' ').split(/\s+/);
  let total = 0, cur = 0, achou = false;
  for (const w of ws) {
    if (w === 'mil') { cur = (cur || 1) * 1000; total += cur; cur = 0; achou = true; continue; }
    if (w === 'e' && achou) continue;
    if (w in NUM) { cur += NUM[w]; achou = true; continue; }
    if (achou) break;
  }
  return achou ? total + cur : null;
}
function lerCliente(t) {
  const n = norm(t);
  return CLIENTES.find((c) => c.chaves.some((k) => n.includes(k)));
}
function lerServico(t) {
  const n = norm(t);
  const m = n.match(/(manutencao|instalacao|higienizacao|conserto|limpeza|reparo|montagem|troca)[^,.]*/);
  if (!m) return null;
  let s = m[0].replace(/\s+(pro|pra|para|ao|a)\s+.*$/, '').trim();
  // devolve com os acentos do texto original
  const ini = n.indexOf(s);
  s = t.slice(ini, ini + s.length);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function ler(t) {
  const cliente = lerCliente(t), valor = lerValor(t), servico = lerServico(t);
  const cod = servico ? CODIGOS.find((c) => c.re.test(norm(servico))) : null;
  return { cliente, valor, servico, cod };
}

// ---------- Estado ----------
let numero = 418;
let atual = null;
const audit = [];
const r2 = (v) => Math.round(v * 100) / 100;

function addMsg(html, cls) {
  const m = h(`<div class="msg ${cls} in">${html}</div>`);
  $('#msgs').appendChild(m);
  $('#msgs').scrollTop = 1e6;
  return m;
}
async function registrar(texto, dados) {
  const t = new Date();
  const hash = await sha256(JSON.stringify({ texto, dados, t: t.toISOString(), prev: audit.at(-1)?.hash || '' }));
  audit.push({ t, texto, hash });
  renderAudit();
}
function renderAudit() {
  $('#audList').innerHTML = audit.map((e) => `
    <div class="ev in"><span class="tm">${e.t.toLocaleTimeString('pt-BR')}</span>
      <div><div>${e.texto}</div><div class="hs">${e.hash.slice(0, 40)}…</div></div></div>`).join('');
}
function setStep(n, st) { const s = $(`.step[data-s="${n}"]`); s.classList.remove('on', 'done'); if (st) s.classList.add(st); if (st === 'on') s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

// ---------- Fluxo ----------
async function pedir(texto, { audio = false, dur = 0 } = {}) {
  const tag = audio ? `<div class="aud-tag">${ICON.mic} áudio · 0:0${Math.max(3, Math.round(dur))}</div>` : '';
  addMsg(`${tag}<span>${texto}</span>`, 'me');
  await registrar(audio ? `Áudio recebido e transcrito (${Math.max(3, Math.round(dur))} s)` : 'Pedido recebido por texto', { texto });
  const pensando = addMsg('<span class="think"><i></i><i></i><i></i></span>', 'bot');
  await sleep(900);
  const p = ler(texto);
  if (!p.cliente) { pensando.innerHTML = 'Não achei esse cliente no cadastro. Tenho <b>João Batista</b>, <b>Clínica Sorriso</b> e <b>Marcos Vinícius</b>.'; return; }
  if (!p.valor) { pensando.innerHTML = `Qual foi o valor do serviço para ${p.cliente.nome.split(' ')[0]}?`; return; }
  if (!p.servico) { pensando.innerHTML = 'Qual foi o serviço? Ex.: manutenção, instalação, higienização.'; return; }
  pensando.innerHTML = `Entendi: <b>${p.servico.toLowerCase()}</b> para <b>${p.cliente.nome}</b>, <b>${brl(p.valor)}</b>. Montei a ficha e passei pro motor de regras. O imposto vem da tabela, não de mim.`;
  await montar(p);
}

async function montar(p) {
  atual = null;
  $('#emitir').disabled = true;
  $('#motorStatus').textContent = 'montando a ficha';
  $('#motorStatus').className = 'badge acc';
  ['ficha', 'regras', 'checks'].forEach((id) => ($('#' + id).innerHTML = ''));
  [1, 2, 3].forEach((n) => setStep(n, null));

  // 1. ficha
  setStep(1, 'on');
  const campos = [
    ['Tomador', p.cliente.nome, 'w2'], ['Documento', p.cliente.doc],
    ['Serviço', p.servico, 'w2'], ['Item da lista', p.cod.cod],
    ['Tipo', p.cliente.tipo === 'PJ' ? 'Pessoa jurídica' : 'Pessoa física'], ['Valor', brl(p.valor)], ['Local', 'Goiânia/GO'],
  ];
  for (const [k, v, w] of campos) {
    $('#ficha').appendChild(h(`<div class="fld pop ${w || ''}"><span>${k}</span><b>${v}</b></div>`));
    await sleep(170);
  }
  await registrar('Ficha montada pela IA (7 campos)', { cliente: p.cliente.nome, valor: p.valor, cod: p.cod.cod });
  setStep(1, 'done');

  // 2. regras
  setStep(2, 'on');
  $('#motorStatus').textContent = `calculando · tabela ${TABELA.versao}`;
  const base = p.valor;
  const linhas = TABELA.itens.map((i) => ({ ...i, valor: r2(base * i.aliq) }));
  const tb = h(`<table class="regra-t"><thead><tr><th>Tributo</th><th class="r">Base</th><th class="r">Alíquota</th><th class="r">Valor</th></tr></thead><tbody></tbody></table>`);
  $('#regras').appendChild(tb);
  for (const l of linhas) {
    tb.tBodies[0].appendChild(h(`<tr class="in ${l.novo ? 'novo' : ''}"><td><b>${l.nome}</b>${l.novo ? '<span class="tag-novo">NOVO</span>' : ''}<div class="src">${l.fonte}</div></td>
      <td class="r mono">${brl(base)}</td><td class="r mono">${pct(l.aliq, l.aliq < 0.01 ? 2 : 2)}</td><td class="r mono"><b>${brl(l.valor)}</b></td></tr>`));
    await sleep(260);
  }
  $('#regras').appendChild(h(`<div class="garantia in">${ICON.shield}<span>Alíquotas da tabela <b>${TABELA.versao}</b> (vigência ${TABELA.vigencia}). A IA não escreve nenhum número desta tabela.</span></div>`));
  if (p.cliente.tipo === 'PJ') {
    $('#regras').appendChild(h(`<div class="kv in" style="margin-top:8px"><span>Tomador PJ · CBS/IBS destacados</span><b>${brl(linhas[3].valor + linhas[4].valor)} de crédito para ele</b></div>`));
  }
  const tabHash = await sha256(JSON.stringify(TABELA));
  await registrar(`Regras aplicadas · tabela ${TABELA.versao} (sha256 ${tabHash.slice(0, 10)})`, linhas);
  setStep(2, 'done');

  // 3. conferência
  setStep(3, 'on');
  $('#motorStatus').textContent = 'conferindo';
  const soma = r2(linhas.reduce((a, l) => a + l.valor, 0));
  const checks = [
    [`${p.cliente.tipo === 'PJ' ? 'CNPJ' : 'CPF'} válido e ativo`, 'Receita'],
    [`Item ${p.cod.cod} permitido para a empresa`, 'cadastro'],
    [`Soma dos tributos confere (${brl(soma)})`, 'recalculado'],
    ['CBS e IBS com classificação tributária', 'CST 000'],
    [`Versão da tabela gravada na nota`, TABELA.versao],
  ];
  for (const [t, m] of checks) {
    $('#checks').appendChild(h(`<div class="chk in"><span class="ok-i">${ICON.check}</span>${t}<span class="meta">${m}</span></div>`));
    await sleep(230);
  }
  await registrar('Conferência 5/5 aprovada', {});
  setStep(3, 'done');
  $('#motorStatus').textContent = 'pronta para emitir';
  $('#motorStatus').className = 'badge ok';

  atual = { ...p, linhas, soma, emitida: false };
  renderNota();
  $('#emitir').disabled = false;
}

async function renderNota() {
  const p = atual;
  const hs = await sha256(JSON.stringify({ n: numero, c: p.cliente.nome, v: p.valor, s: p.servico }));
  const chave = ('52' + BigInt('0x' + hs.slice(0, 40)).toString().padStart(48, '0')).slice(0, 50);
  const verif = hs.slice(0, 8).toUpperCase();
  const agora = new Date();
  const L = Object.fromEntries(p.linhas.map((l) => [l.id, l]));
  $('#paper').innerHTML = `
  <div class="nf in">
    ${p.emitida ? '<div class="carimbo">AUTORIZADA</div>' : ''}
    <div class="nf-h">
      <div><div class="t">NFS-e · Nota Fiscal de Serviço Eletrônica</div>
        <div class="s">Padrão nacional · Ambiente de produção</div></div>
      <div class="nf-n"><div class="s">Número</div><b>${p.emitida ? String(numero).padStart(6, '0') : '——'}</b>
        <div class="s">${data(agora)} ${hora(agora)}</div></div>
    </div>
    <div class="nf-sec"><div class="lbl">Prestador</div>
      <div class="nf-2"><b>Pereira Climatização Ltda</b><span>CNPJ 41.***.***/0001-28</span>
      <span class="muted">Av. Independência, 4.410 · Setor Leste Vila Nova</span><span class="muted">Goiânia/GO · Lucro presumido</span></div></div>
    <div class="nf-sec"><div class="lbl">Tomador</div>
      <div class="nf-2"><b>${p.cliente.nome}</b><span>${p.cliente.doc}</span><span class="muted" style="grid-column:1/-1">${p.cliente.end}</span></div></div>
    <div class="nf-sec"><div class="lbl">Serviço</div>
      <div><b>${p.cod.cod}</b> · ${p.cod.desc}</div>
      <div class="muted" style="margin-top:4px">${p.servico}. Local da prestação: Goiânia/GO.</div></div>
    <div class="nf-sec"><div class="lbl">Valores</div>
      <table class="nf-vals">
        <tr><td>Valor do serviço</td><td class="r">${brl(p.valor)}</td></tr>
        <tr><td>ISS (${pct(L.ISS.aliq, 2)})</td><td class="r">${brl(L.ISS.valor)}</td></tr>
        <tr><td>PIS (${pct(L.PIS.aliq, 2)}) · Cofins (${pct(L.COFINS.aliq, 2)})</td><td class="r">${brl(L.PIS.valor + L.COFINS.valor)}</td></tr>
        <tr class="tot"><td>Valor líquido</td><td class="r">${brl(p.valor)}</td></tr>
      </table>
      <div class="ibs"><div class="lbl">Tributos da reforma · CBS e IBS</div>
        <table class="nf-vals">
          <tr><td>CBS (${pct(L.CBS.aliq, 2)}) · federal</td><td class="r">${brl(L.CBS.valor)}</td></tr>
          <tr><td>IBS (${pct(L.IBS.aliq, 2)}) · estados e municípios</td><td class="r">${brl(L.IBS.valor)}</td></tr>
        </table>
        <div class="muted" style="font-size:11.5px;margin-top:6px">CST 000 · cClassTrib 000001 · destaque do ano-teste, compensável com PIS/Cofins</div>
      </div></div>
    <div class="nf-f">
      <canvas id="qr" width="86" height="86"></canvas>
      <div class="grow"><div class="lbl" style="font-size:10.5px;font-weight:650;letter-spacing:.06em;color:#667085">CHAVE DE ACESSO</div>
        <div class="mono" style="font-size:11.5px;word-break:break-all">${chave.replace(/(\d{4})/g, '$1 ')}</div>
        <div class="muted" style="margin-top:6px;font-size:11.5px">Código de verificação <b class="mono">${verif}</b> · tabela fiscal ${TABELA.versao}</div>
        ${p.emitida ? `<div style="margin-top:6px;font-size:11.5px;color:#027a48"><b>Protocolo ${p.protocolo}</b> · autorizada às ${hora(p.quando)}</div>` : ''}
      </div>
    </div>
  </div>`;
  const qr = qrcode(0, 'M');
  qr.addData(`https://www.nfse.gov.br/ConsultaPublica/?tpc=1&chave=${chave}`);
  qr.make();
  const cv = $('#qr'), ctx = cv.getContext('2d'), n = qr.getModuleCount(), s = 86 / n;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 86, 86); ctx.fillStyle = '#101828';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(Math.floor(c * s), Math.floor(r * s), Math.ceil(s), Math.ceil(s));
}

function rotuloEmitir(st) {
  const b = $('#emitir');
  if (st === 'go') b.innerHTML = `${ICON.send}<span>Emitir nota</span>`;
  if (st === 'wait') b.innerHTML = `<span class="spin"></span><span>Transmitindo…</span>`;
  if (st === 'ok') b.innerHTML = `${ICON.check}<span>Autorizada</span>`;
}
rotuloEmitir('go');
$('#emitir').addEventListener('click', async () => {
  if (!atual || atual.emitida) return;
  rotuloEmitir('wait');
  $('#emitir').disabled = true;
  await registrar('Nota assinada e transmitida ao ambiente nacional', {});
  await sleep(1700);
  atual.emitida = true;
  atual.quando = new Date();
  atual.protocolo = String(Date.now()).slice(-12);
  await renderNota();
  rotuloEmitir('ok');
  await registrar(`NFS-e ${String(numero).padStart(6, '0')} autorizada · protocolo ${atual.protocolo}`, {});
  toast(`Nota ${String(numero).padStart(6, '0')} autorizada`);
  addMsg(`Pronto, nota <b>${String(numero).padStart(6, '0')}</b> autorizada. Quer que eu mande o PDF pro WhatsApp do ${atual.cliente.nome.split(' ')[0]}?`, 'bot');
  numero += 1;
  setTimeout(() => { rotuloEmitir('go'); }, 2500);
});

// ---------- Abas ----------
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  $$('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
  const aud = b.dataset.v === 'aud';
  $('#paper').hidden = aud; $('#aud').hidden = !aud;
});

// ---------- Entrada por texto ----------
$('#composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = $('#txt').value.trim(); if (!t) return;
  $('#txt').value = '';
  pedir(t);
});
$('#sugs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) gravarRoteiro(b.dataset.t); });
$('.send').innerHTML = ICON.send;
$('.vazio-i').innerHTML = ICON.file.replace('width="16" height="16"', 'width="26" height="26"');

// ---------- Microfone ----------
const mic = $('#mic');
mic.innerHTML = ICON.mic;
const wave = $('#wave');
for (let i = 0; i < 60; i++) wave.appendChild(document.createElement('i'));
let animWave = null, recT0 = 0;
function ondas(on) {
  $('#rec').hidden = !on; mic.classList.toggle('on', on);
  cancelAnimationFrame(animWave);
  if (!on) return;
  recT0 = performance.now();
  const bars = [...wave.children];
  const tick = () => {
    const t = (performance.now() - recT0) / 1000;
    $('#recT').textContent = `0:${String(Math.floor(t)).padStart(2, '0')}`;
    bars.forEach((b, i) => { b.style.height = `${4 + Math.abs(Math.sin(t * 7 + i * 0.6) * Math.sin(t * 2.3 + i)) * 20 + Math.random() * 3}px`; });
    animWave = requestAnimationFrame(tick);
  };
  tick();
}
let roteiroIdx = 0;
async function gravarRoteiro(texto) {
  if (mic.classList.contains('on')) return;
  const t = texto || $$('#sugs button')[roteiroIdx++ % 3].dataset.t;
  ondas(true);
  const dur = 2.6 + t.length / 40;
  await sleep(dur * 1000);
  ondas(false);
  pedir(t, { audio: true, dur });
}

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
mic.addEventListener('click', async () => {
  if (rec) { rec.stop(); return; }
  if (!SR) return gravarRoteiro();
  rec = new SR();
  rec.lang = 'pt-BR'; rec.interimResults = true; rec.continuous = false;
  let final = '', t0 = performance.now(), falhou = false;
  ondas(true);
  rec.onresult = (e) => { final = [...e.results].map((r) => r[0].transcript).join(' '); $('#txt').value = final; };
  rec.onerror = () => { falhou = true; };
  rec.onend = () => {
    ondas(false); rec = null; $('#txt').value = '';
    if (final.trim()) pedir(final.trim(), { audio: true, dur: (performance.now() - t0) / 1000 });
    else if (falhou) gravarRoteiro();
  };
  try { rec.start(); } catch { rec = null; ondas(false); gravarRoteiro(); }
});
// Atalhos para gravação: Alt+1, Alt+2, Alt+3 disparam os áudios prontos
window.addEventListener('keydown', (e) => {
  if (e.altKey && ['1', '2', '3'].includes(e.key)) { e.preventDefault(); gravarRoteiro($$('#sugs button')[+e.key - 1].dataset.t); }
});
