import { $, $$, h, sleep, brl, type, toast, sha256, data, hora, hoje, ICON } from '/assets/lab.js';

// ---------- O combinado (o que o áudio diz) ----------
const FALA = 'Fechei com o Carlos Henrique a reforma da cozinha da casa dele. Fica oito mil e quinhentos, metade de entrada e o resto na entrega. Prazo de trinta dias a partir de segunda. O material é por conta dele, a mão de obra é minha. Se eu atrasar, dou cem reais de desconto por dia.';
const prox = (dow) => { const d = hoje(); d.setDate(d.getDate() + ((dow + 7 - d.getDay()) % 7 || 7)); return d; };
const inicio = prox(1);
const fim = new Date(inicio); fim.setDate(fim.getDate() + 30);
const C = {
  id: 'FA-' + new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0') + '-0412',
  contratado: { nome: 'Rafael Souza Reformas', doc: 'CNPJ 38.***.***/0001-91', resp: 'Rafael Souza Lima', tel: '(62) 9 9***-2208' },
  contratante: { nome: 'Carlos Henrique Almeida', cpf: null, cpfFinal: '214.583.796-30', tel: '(62) 9 8***-4471' },
  objeto: 'reforma da cozinha',
  endereco: null, enderecoFinal: 'Rua T-55, 840, apto 1202, Setor Bueno, Goiânia/GO',
  valor: 8500, entrada: 4250,
};
let fase = 'inicio';
let assCarlos = null, assRafael = null;
const eventos = [];
const ev = (t) => eventos.push({ t: new Date(), txt: t });

// ---------- Chat ----------
function msg(html, cls) {
  const m = h(`<div class="msg ${cls} in">${html}</div>`);
  $('#msgs').appendChild(m);
  $('#msgs').scrollTop = 1e6;
  return m;
}
function acoes(lista) {
  $('#acoesChat').innerHTML = '';
  for (const [t, fn] of lista) {
    const b = h(`<button class="in">${t}</button>`);
    b.onclick = () => { $('#acoesChat').innerHTML = ''; fn(); };
    $('#acoesChat').appendChild(b);
  }
}

// ---------- Microfone ----------
const mic = $('#mic');
mic.innerHTML = ICON.mic.replace(/16/g, '18');
const wave = $('#wave');
for (let i = 0; i < 64; i++) wave.appendChild(document.createElement('i'));
let gravando = false, t0 = 0, raf = 0, autoStop = 0;
function ondas() {
  const t = (performance.now() - t0) / 1000;
  $('#recT').textContent = `0:${String(Math.floor(t)).padStart(2, '0')}`;
  [...wave.children].forEach((b, i) => (b.style.height = `${4 + Math.abs(Math.sin(t * 6 + i * 0.55) * Math.sin(t * 1.7 + i * 0.9)) * 20 + Math.random() * 3}px`));
  raf = requestAnimationFrame(ondas);
}
mic.addEventListener('click', () => {
  if (fase !== 'inicio' && fase !== 'pronto-novo') return;
  if (!gravando) {
    gravando = true; t0 = performance.now();
    mic.classList.add('on'); $('#rec').hidden = false; ondas();
    autoStop = setTimeout(parar, 45000);
  } else parar();
});
function parar() {
  if (!gravando) return;
  clearTimeout(autoStop); cancelAnimationFrame(raf);
  gravando = false; mic.classList.remove('on'); $('#rec').hidden = true;
  const dur = Math.max(38, Math.round((performance.now() - t0) / 1000));
  receber(dur);
}
window.addEventListener('keydown', (e) => { if (e.altKey && e.key === '1') { e.preventDefault(); if (!gravando && fase === 'inicio') receber(41); } });
$('#composer').addEventListener('submit', (e) => { e.preventDefault(); if (fase === 'inicio') receber(41); });

async function receber(dur) {
  fase = 'lendo';
  ev('Áudio recebido e transcrito');
  const barras = Array.from({ length: 34 }, (_, i) => `<i style="height:${5 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * 15}px"></i>`).join('');
  const m = msg(`<div class="pl"><span class="b">${ICON.play}</span><span class="ondas">${barras}</span><span class="mono" style="font-size:12px">0:${dur}</span></div><div class="tr"></div>`, 'me audio');
  await type(m.querySelector('.tr'), FALA, 8);
  const p = msg('<div class="passos"></div>', 'bot');
  const PASSOS = [
    ['Transcrevendo o áudio', `${dur} s · português`],
    ['Achando as partes', 'Rafael (você) e Carlos Henrique'],
    ['Lendo valor, pagamento e prazo', `${brl(C.valor)} · 50/50 · 30 dias`],
    ['Escolhendo o tipo de contrato', 'prestação de serviço'],
    ['Conferindo o que é arriscado', 'multa sem teto'],
  ];
  for (const [t, d] of PASSOS) {
    const li = h(`<div class="ps"><span class="spin"></span><span><b>${t}</b><small>${d}</small></span></div>`);
    p.querySelector('.passos').appendChild(li); $('#msgs').scrollTop = 1e6;
    await sleep(480);
    li.querySelector('.spin').outerHTML = `<i>${ICON.check}</i>`;
  }
  await sleep(350);
  p.innerHTML = `Entendi. Montei um <b>contrato de prestação de serviço</b>:
    <ul><li>Reforma da cozinha para o Carlos Henrique</li><li>${brl(C.valor)}: ${brl(C.entrada)} de entrada e ${brl(C.valor - C.entrada)} na entrega</li>
    <li>30 dias, de ${data(inicio)} a ${data(fim)}</li><li>Material dele, mão de obra sua</li><li>Desconto de R$ 100 por dia de atraso</li></ul>
    <div class="ia-nota" style="margin:8px 0"><span class="ia-tag">IA</span><span>O desconto por atraso estava <b>sem limite</b>: 30 dias de atraso comeriam R$ 3.000. Sugeri um teto de <b>10% do valor</b> (R$ 850), o comum nesse tipo de contrato.</span></div>
    Faltam <b>2 dados</b>: CPF do Carlos e endereço da obra. Peço pra ele preencher na hora de assinar?`;
  ev('Contrato redigido a partir do áudio');
  $('#docIa').hidden = false;
  await renderDoc();
  acoes([['Sim, ele preenche', liberar], ['Eu digito agora', liberar]]);
}

function liberar() {
  msg('Sim, ele preenche', 'me');
  setTimeout(() => {
    msg('Combinado. Quando ele abrir o link, o CPF e o endereço entram no contrato antes da assinatura. Pode enviar.', 'bot');
    fase = 'pronto';
    $('#enviar').disabled = false;
  }, 600);
}

// ---------- Documento ----------
const V = (t, c = '') => `<span class="v ${c}">${t}</span>`;
function textoContrato() {
  const cpf = C.contratante.cpf ? V(C.contratante.cpf) : V('preenchido pelo contratante na assinatura', 'falta');
  const end = C.endereco ? V(C.endereco) : V('endereço da obra, preenchido na assinatura', 'falta');
  return `
  <h1>CONTRATO DE PRESTAÇÃO DE SERVIÇO</h1>
  <div class="sub">${C.id} · Goiânia/GO</div>
  <div class="parte">
    <div><b>Contratante</b>${V(C.contratante.nome)}<br>CPF ${cpf}</div>
    <div><b>Contratado</b>${V(C.contratado.nome)}<br>${C.contratado.doc}</div>
  </div>
  <h2>1. Objeto</h2>
  <p>O CONTRATADO executará a ${V(C.objeto)} do imóvel situado em ${end}, conforme o combinado entre as partes, fornecendo toda a mão de obra necessária.</p>
  <h2>2. Materiais</h2>
  <p>Os ${V('materiais ficam por conta do CONTRATANTE')}, que os entregará no local da obra de modo a não interromper o andamento do serviço. Atraso na entrega de material suspende o prazo pelo mesmo período.</p>
  <h2>3. Preço e pagamento</h2>
  <p>Pelo serviço o CONTRATANTE pagará ${V(brl(C.valor) + ' (oito mil e quinhentos reais)')}, sendo ${V(brl(C.entrada) + ' de entrada')} na assinatura deste contrato e ${V(brl(C.valor - C.entrada) + ' na entrega')} do serviço concluído, por Pix ou transferência.</p>
  <h2>4. Prazo</h2>
  <p>O serviço começa em ${V(data(inicio))} e será entregue em até ${V('30 (trinta) dias corridos')}, ou seja, até ${V(data(fim))}.</p>
  <h2>5. Atraso</h2>
  <p>Por dia de atraso imputável ao CONTRATADO, será concedido ${V('desconto de R$ 100,00 por dia')}, ${V('limitado a 10% do valor do contrato (R$ 850,00)', 'sug')}, abatido da parcela final.</p>
  <h2>6. Garantia</h2>
  <p>O CONTRATADO garante a mão de obra pelo prazo de 90 (noventa) dias contados da entrega, nos termos do Código de Defesa do Consumidor.</p>
  <h2>7. Assinatura eletrônica</h2>
  <p>As partes reconhecem como válida a assinatura deste contrato por meio eletrônico, com registro de data, hora, IP, aparelho e confirmação por código enviado ao celular, nos termos do art. 10, § 2º, da MP 2.200-2/2001 e da Lei 14.063/2020.</p>
  <div class="ass">
    <div><div class="linha">${assCarlos ? `<img src="${assCarlos}">` : ''}</div>${C.contratante.nome}<br>${assCarlos ? `<span class="ok">assinado em ${data(eventos.find((e) => e.txt.startsWith('Assinado por Carlos')).t)} às ${hora(eventos.find((e) => e.txt.startsWith('Assinado por Carlos')).t)}</span>` : 'Contratante'}</div>
    <div><div class="linha">${assRafael ? `<img src="${assRafael}">` : ''}</div>${C.contratado.resp}<br>${assRafael ? '<span class="ok">assinado na criação</span>' : 'Contratado'}</div>
  </div>`;
}
async function renderDoc(anim = true) {
  $('#paper').innerHTML = `<div class="ct"></div><div class="legenda-v"><span><i style="background:#e0e7ff"></i>veio do áudio</span><span><i style="background:#d1fadf"></i>sugerido pela IA</span><span><i style="background:#fef0c7"></i>falta preencher</span></div>`;
  const ct = $('#paper .ct');
  const tmp = h(`<div>${textoContrato()}</div>`);
  for (const n of [...tmp.children]) {
    if (anim) n.classList.add('in');
    ct.appendChild(n);
    if (anim) { await sleep(110); $('#paper').scrollTop = $('#paper').scrollHeight; }
  }
  if (anim) $('#paper').scrollTo({ top: 0, behavior: 'smooth' });
}

// ---------- Enviar ----------
const btEnv = $('#enviar');
const rotEnv = (t, ic = ICON.send) => (btEnv.innerHTML = `${ic}<span>${t}</span>`);
rotEnv('Enviar para assinatura');
btEnv.onclick = async () => {
  if (fase !== 'pronto') return;
  fase = 'enviado';
  btEnv.disabled = true;
  btEnv.innerHTML = '<span class="spin"></span><span>Gerando link…</span>';
  assRafael = assinaturaSintetica('Rafael');
  ev('Assinado por Rafael Souza Lima (contratado), na criação');
  await sleep(1200);
  rotEnv('Aguardando assinatura', ICON.link);
  $('#docSt').className = 'badge warn';
  $('#docSt').innerHTML = '<span class="dot pulse"></span>aguardando Carlos';
  ev('Link de assinatura enviado por WhatsApp para (62) 9 8***-4471');
  msg(`Link enviado pro WhatsApp do Carlos: <b class="mono">fecha.ai/c/7KQ2M9</b>. Te aviso quando ele assinar.`, 'bot');
  telaZap(true);
};

// ---------- Celular ----------
const tela = $('#tela');
const status = (escuro) => `<div class="status" style="position:absolute;top:0;left:0;right:0;color:${escuro ? '#fff' : '#101828'};z-index:4"><span>9:41</span><span class="ic">
  <svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor"><rect x="0" y="7" width="3" height="4" rx="1"/><rect x="4.5" y="5" width="3" height="6" rx="1"/><rect x="9" y="2.5" width="3" height="8.5" rx="1"/><rect x="13.5" y="0" width="3" height="11" rx="1"/></svg>
  <svg width="24" height="11" viewBox="0 0 24 11" fill="none"><rect x=".5" y=".5" width="20" height="10" rx="3" stroke="currentColor" opacity=".5"/><rect x="2" y="2" width="15" height="7" rx="1.5" fill="currentColor"/></svg></span></div>`;
function telaZap(comLink) {
  tela.innerHTML = `${status(true)}
    <div class="zap-h"><span>‹</span><span class="av">RS</span><div><b>Rafael Reformas</b><small>online</small></div></div>
    <div class="zap-b" id="zapB">
      <div class="zb">Carlos, fechado então. Começo segunda 👍<div class="hr">10:12</div></div>
      <div class="zb eu">Fechado! Manda o contrato que eu assino<div class="hr">10:13</div></div>
    </div>
    <div class="zap-in"><span></span><i></i></div>`;
  if (comLink) {
    setTimeout(() => {
      const b = h(`<div class="zb pop"><div class="prev" id="abrir"><div class="img">${ICON.pen.replace(/16/g, '34')}</div>
        <div class="t"><b>Contrato · Reforma da cozinha</b>Toque para ler e assinar</div></div>
        <a>https://fecha.ai/c/7KQ2M9</a><div class="hr">${hora(new Date())}</div></div>`);
      $('#zapB').appendChild(b);
      $('#abrir').onclick = abrirAssinatura;
      b.animate([{ boxShadow: '0 0 0 0 rgba(79,70,229,.5)' }, { boxShadow: '0 0 0 10px rgba(79,70,229,0)' }], { duration: 1400, iterations: 3 });
    }, 700);
  }
}

function topoAss() {
  return `${status(false)}<div class="ass-top"><span class="bm">${ICON.pen}</span><b>Fecha Aí</b><span class="lock">${ICON.shield}conexão segura</span></div>`;
}
async function abrirAssinatura() {
  if (fase !== 'enviado') return;
  fase = 'assinando';
  ev('Link aberto pelo contratante · iPhone, Safari 18 · IP 177.37.***.104 · Goiânia/GO');
  $('#docSt').innerHTML = '<span class="dot pulse"></span>Carlos está lendo';
  tela.innerHTML = `<div class="ass-pg">${topoAss()}
    <div class="ass-c">
      <div class="passo">Passo 1 de 3 · confira</div>
      <h3>Contrato de reforma da cozinha</h3>
      <div class="resumo">
        <div class="kv"><span>Serviço</span><b>Reforma da cozinha</b></div>
        <div class="kv"><span>Valor</span><b>${brl(C.valor)}</b></div>
        <div class="kv"><span>Pagamento</span><b>50% agora, 50% na entrega</b></div>
        <div class="kv"><span>Prazo</span><b>até ${data(fim)}</b></div>
        <div class="kv"><span>Atraso</span><b>R$ 100/dia, até R$ 850</b></div>
      </div>
      <div class="field"><label>Seu CPF</label><input class="input" id="fCpf" placeholder="000.000.000-00"></div>
      <div class="field"><label>Endereço da obra</label><input class="input" id="fEnd" placeholder="Rua, número, bairro"></div>
      <a class="muted" style="font-size:12.5px;text-decoration:underline">Ler o contrato completo (2 páginas)</a>
    </div>
    <div class="ass-f"><button class="btn pri lg" id="p1">Continuar</button></div></div>`;
  ev('Contrato visualizado por completo');
  await sleep(500);
  await digitar($('#fCpf'), C.contratante.cpfFinal);
  await digitar($('#fEnd'), C.enderecoFinal.replace(', Goiânia/GO', ''));
  $('#p1').onclick = passo2;
}
async function digitar(inp, t) {
  inp.focus();
  for (const ch of t) { inp.value += ch; await sleep(38 + Math.random() * 30); }
}

let desenhou = false;
function passo2() {
  C.contratante.cpf = C.contratante.cpfFinal;
  C.endereco = C.enderecoFinal;
  renderDoc(false);
  ev('CPF e endereço da obra preenchidos pelo contratante');
  tela.innerHTML = `<div class="ass-pg">${topoAss()}
    <div class="ass-c">
      <div class="passo">Passo 2 de 3 · assine</div>
      <h3>Desenhe sua assinatura</h3>
      <div class="muted" style="font-size:13px">Use o dedo, como no papel.</div>
      <div class="pad-w"><canvas class="pad" id="pad"></canvas><div class="ph" id="ph">assine aqui</div><button class="lp" id="lp">limpar</button></div>
      <div class="muted" style="font-size:12px">Carlos Henrique Almeida · CPF ${C.contratante.cpf.slice(0, 3)}.***.***-${C.contratante.cpf.slice(-2)}</div>
    </div>
    <div class="ass-f"><button class="btn pri lg" id="p2">Assinar</button></div></div>`;
  const cv = $('#pad');
  const r = cv.getBoundingClientRect();
  const dpr = devicePixelRatio || 1;
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  const x = cv.getContext('2d');
  x.scale(dpr, dpr); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#1e1b4b';
  let ult = null;
  const pt = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top, performance.now()]; };
  cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); ult = pt(e); $('#ph').hidden = true; desenhou = true; };
  cv.onpointermove = (e) => {
    if (!ult) return;
    const p = pt(e);
    const v = Math.hypot(p[0] - ult[0], p[1] - ult[1]) / Math.max(1, p[2] - ult[2]);
    x.lineWidth = Math.max(1.4, 3.2 - v * 1.2);
    x.beginPath(); x.moveTo(ult[0], ult[1]); x.lineTo(p[0], p[1]); x.stroke();
    ult = p;
  };
  cv.onpointerup = () => (ult = null);
  $('#lp').onclick = () => { x.clearRect(0, 0, cv.width, cv.height); desenhou = false; $('#ph').hidden = false; };
  $('#p2').onclick = async () => {
    if (!desenhou) { $('#ph').hidden = true; await rabiscar(x, r.width, r.height); }
    assCarlos = recortar(cv);
    passo3();
  };
}

// assinatura desenhada sozinha quando ninguém desenha na gravação
async function rabiscar(x, w, hh) {
  const pts = caminhoAssinatura(w, hh, 3);
  x.lineWidth = 2.3;
  let i = 1;
  await new Promise((res) => {
    const f = () => {
      for (let k = 0; k < 9 && i < pts.length; k++, i++) { x.beginPath(); x.moveTo(...pts[i - 1]); x.lineTo(...pts[i]); x.stroke(); }
      if (i < pts.length) requestAnimationFrame(f); else res();
    };
    f();
  });
}
// Letra cursiva: laço da inicial, cicloides em sequência (cada uma uma letra) e um traço por baixo
function caminhoAssinatura(w, hh, semente) {
  let s = semente * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const pts = [];
  const base = hh * 0.64, x0 = w * 0.1;
  for (let t = 0; t <= 1; t += 0.04) pts.push([x0 + Math.sin(t * Math.PI) * 6, base - t * hh * 0.5]);
  for (let a = -Math.PI / 2; a <= Math.PI * 1.35; a += 0.12) pts.push([x0 + 14 + Math.cos(a) * hh * 0.14, base - hh * 0.36 + Math.sin(a) * hh * 0.16]);
  let x = x0 + 20;
  const n = 6 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const alta = rnd() < 0.28;
    const amp = hh * (alta ? 0.42 : 0.16 + rnd() * 0.1);
    const k = (w * (0.075 + rnd() * 0.03)) / (Math.PI * 2);
    const r = k * (alta ? 2.2 : 1.5);
    for (let t = 0; t <= Math.PI * 2; t += 0.16) pts.push([x + k * t - r * Math.sin(t), base - amp * (1 - Math.cos(t)) / 2]);
    x += k * Math.PI * 2;
  }
  const xf = x;
  for (let t = 0; t <= 1; t += 0.03) pts.push([xf + 10 * Math.sin(t * Math.PI) - t * (xf - x0 - 10), base + hh * 0.06 + Math.sin(t * Math.PI) * hh * 0.1]);
  return pts;
}
function assinaturaSintetica(sem) {
  const cv = document.createElement('canvas');
  cv.width = 300; cv.height = 120;
  const x = cv.getContext('2d');
  x.strokeStyle = '#1e1b4b'; x.lineWidth = 2.2; x.lineCap = 'round';
  const pts = caminhoAssinatura(300, 120, sem.length * 5 + 1);
  x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke();
  return cv.toDataURL();
}
function recortar(cv) { return cv.toDataURL(); }

async function passo3() {
  tela.innerHTML = `<div class="ass-pg">${topoAss()}
    <div class="ass-c" style="text-align:center;align-items:center">
      <div class="passo">Passo 3 de 3 · confirme que é você</div>
      <h3>Código enviado por SMS</h3>
      <div class="muted" style="font-size:13px">para ${C.contratante.tel}</div>
      <div class="cod" id="cod">${'<span></span>'.repeat(6)}</div>
      <div class="muted" style="font-size:12px">preenchido automaticamente pelo celular</div>
    </div>
    <div class="ass-f"><button class="btn pri lg" id="p3" disabled>Confirmar e assinar</button></div></div>`;
  ev('Código de confirmação enviado por SMS para (62) 9 8***-4471');
  await sleep(1100);
  const cs = $$('#cod span');
  for (const [i, d] of [...'418273'].entries()) { cs[i].textContent = d; cs[i].classList.add('f', 'pop'); await sleep(120); }
  $('#p3').disabled = false;
  $('#p3').onclick = concluir;
}

async function concluir() {
  ev('Código SMS validado');
  ev('Assinado por Carlos Henrique Almeida (contratante) · assinatura desenhada');
  tela.innerHTML = `<div class="ass-pg">${topoAss()}
    <div class="feito"><div class="big">${ICON.check}</div><h3 style="margin:6px 0 0">Contrato assinado</h3>
    <div class="muted" style="font-size:13.5px;max-width:240px">Você vai receber o PDF assinado e o certificado aqui no WhatsApp.</div></div></div>`;
  fase = 'assinado';
  await renderDoc(false);
  const texto = $('#paper .ct').innerText;
  C.hash = await sha256(texto);
  ev('PDF selado com carimbo de tempo · documento íntegro');
  $('#docSt').className = 'badge ok';
  $('#docSt').innerHTML = '<span class="dot"></span>assinado pelas 2 partes';
  rotEnv('Baixar PDF assinado', ICON.file);
  btEnv.disabled = false;
  btEnv.onclick = () => toast('PDF assinado baixado', ICON.file);
  msg('O Carlos assinou agora. Contrato fechado e certificado gerado. Mandei o PDF pros dois.', 'bot');
  toast('Carlos assinou o contrato');
  renderCert();
  setTimeout(() => $$('#tabs button')[1].click(), 1400);
}

function renderCert() {
  const ultimo = (p) => eventos.filter((e) => e.txt.startsWith(p)).at(-1)?.t || new Date();
  $('#cert').innerHTML = `<div class="cert">
    <div class="cert-h"><span class="sel">${ICON.shield}</span>
      <div class="grow"><div class="h2">Certificado de assinatura</div><div class="muted">${C.id} · Contrato de prestação de serviço · 2 páginas</div></div>
      <span class="badge ok"><span class="dot"></span>documento íntegro</span></div>
    <div class="up" style="margin-bottom:6px">Impressão digital do documento (SHA-256)</div>
    <div class="hash">${C.hash}</div>
    <div class="muted" style="font-size:12px;margin-top:6px">Qualquer letra alterada no contrato muda esse código. É assim que se prova que ninguém mexeu depois.</div>
    <div class="sig-card">
      <div><b>Carlos Henrique Almeida</b> · contratante<br><span class="muted">CPF 214.***.***-30 · ${C.contratante.tel}</span>
        <div class="kv"><span>Assinou em</span><b>${data(ultimo('Assinado por Carlos'))} às ${ultimo('Assinado por Carlos').toLocaleTimeString('pt-BR')}</b></div>
        <div class="kv"><span>Aparelho</span><b>iPhone · Safari 18</b></div>
        <div class="kv"><span>IP e local</span><b>177.37.***.104 · Goiânia/GO</b></div>
        <div class="kv"><span>Confirmação</span><b>código SMS validado</b></div></div>
      <img src="${assCarlos}">
    </div>
    <div class="sig-card">
      <div><b>Rafael Souza Lima</b> · contratado<br><span class="muted">Rafael Souza Reformas · ${C.contratado.doc}</span>
        <div class="kv"><span>Assinou em</span><b>${data(ultimo('Assinado por Rafael'))} às ${ultimo('Assinado por Rafael').toLocaleTimeString('pt-BR')}</b></div>
        <div class="kv"><span>Aparelho</span><b>Windows · Chrome 131</b></div>
        <div class="kv"><span>Confirmação</span><b>conta verificada</b></div></div>
      <img src="${assRafael}">
    </div>
    <div class="up" style="margin:18px 0 0">Linha do tempo</div>
    <div class="tl">${eventos.map((e) => `<div class="ev"><span>${data(e.t)} ${e.t.toLocaleTimeString('pt-BR')}</span><span>${e.txt}</span></div>`).join('')}</div>
    <div class="muted" style="font-size:12px;margin-top:14px">Assinatura eletrônica com validade jurídica: MP 2.200-2/2001, art. 10, § 2º, e Lei 14.063/2020.</div>
  </div>`;
}

$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  $$('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
  const cert = b.dataset.v === 'cert';
  if (cert && !C.hash) { $('#cert').innerHTML = '<div class="vazio"><b>O certificado sai quando todos assinarem</b><span class="muted">Data, hora, IP, aparelho e o código de cada assinatura.</span></div>'; }
  $('#paper').hidden = cert; $('#cert').hidden = !cert;
});
$('#vazioI').innerHTML = ICON.file.replace(/16/g, '26');
telaZap(false);
