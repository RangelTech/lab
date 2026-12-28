import { $, $$, h, sleep, brl, num, type, toast, hoje, data, ICON } from '/assets/lab.js';

// preço de referência (o que o órgão estima, pelo que já pagou) e custo na tabela do fornecedor
const CAT = {
  det: ['Detergente neutro 500 ml', 'un', 2.89, 1.70],
  san: ['Água sanitária 1 L', 'un', 3.40, 2.05],
  des: ['Desinfetante 2 L', 'un', 6.90, 4.10],
  sac: ['Saco de lixo 100 L (pct 100)', 'pct', 38.00, 22.90],
  pap: ['Papel toalha interfolha (fardo)', 'fardo', 42.00, 25.40],
  sab: ['Sabonete líquido 5 L', 'galão', 24.50, 14.20],
  alc: ['Álcool 70% 1 L', 'un', 7.80, 4.70],
  lim: ['Limpador multiuso 500 ml', 'un', 3.90, 2.30],
  pph: ['Papel higiênico 300 m (fardo 8)', 'fardo', 46.00, 28.10],
  luv: ['Luva de borracha (par)', 'par', 4.20, 2.40],
  vas: ['Vassoura de pelo 40 cm', 'un', 18.90, 11.20],
  pan: ['Pano de chão alvejado', 'un', 4.60, 2.70],
};
const sextaQueVem = () => { let d = hoje(1); while (d.getDay() !== 5 || (d.getDate() === 1 && d.getMonth() === 0)) d = new Date(d.getTime() + 864e5); d.setHours(9, 0, 0, 0); return d; };
const util = (d) => { while (d.getDay() === 0 || d.getDay() === 6 || (d.getDate() === 1 && d.getMonth() === 0) || (d.getDate() === 25 && d.getMonth() === 11)) d = new Date(d.getTime() + 864e5); return d; };
const em = (n) => { const d = util(hoje(n)); d.setHours(9, 0, 0, 0); return d; };
const OPS = [
  { org: 'Prefeitura de Senador Canedo', sec: 'Secretaria de Educação', km: 21, mod: 'Pregão eletrônico 087/2026', obj: 'Material de limpeza para as 38 escolas municipais', fecha: sextaQueVem(), desc: 0.17, cf: 1,
    itens: [['det', 2400], ['san', 1800], ['des', 900], ['sac', 320], ['pap', 260], ['sab', 140]], entrega: '10 dias após o empenho, no almoxarifado central',
    hist: [['jul/2026', 'Pregão 044/2026', 'Higiban Distribuidora', 0.172, 'entregou com 12 dias de atraso', 'bad'], ['nov/2025', 'Pregão 112/2025', 'Limpa Goiás Comércio', 0.208, 'entregou no prazo', 'ok'], ['mar/2025', 'Pregão 031/2025', 'Higiban Distribuidora', 0.151, 'entregou no prazo', 'ok']] },
  { org: 'Prefeitura de Trindade', sec: 'Secretaria de Saúde', km: 25, mod: 'Pregão eletrônico 141/2026', obj: 'Higiene e limpeza para as unidades de saúde', fecha: em(9), desc: 0.19, cf: 1.02,
    itens: [['alc', 1600], ['sab', 260], ['pap', 300], ['luv', 900], ['des', 600]], entrega: '15 dias, em 3 unidades',
    hist: [['ago/2026', 'Pregão 098/2026', 'Distribuidora Vale Limpo', 0.188, 'entregou no prazo', 'ok'], ['jan/2026', 'Pregão 007/2026', 'Higiban Distribuidora', 0.201, 'entregou no prazo', 'ok'], ['jun/2025', 'Pregão 066/2025', 'Comercial Brilho Total', 0.164, 'entrega parcial, multa de 2%', 'bad']] },
  { org: 'Câmara Municipal de Aparecida de Goiânia', sec: 'Diretoria administrativa', km: 18, mod: 'Dispensa eletrônica 022/2026', obj: 'Papel toalha, papel higiênico e sabonete', fecha: em(4), desc: 0.12, cf: 0.98,
    itens: [['pap', 80], ['pph', 70], ['sab', 40]], entrega: '5 dias',
    hist: [['set/2026', 'Dispensa 014/2026', 'Comercial Brilho Total', 0.118, 'entregou no prazo', 'ok'], ['mar/2026', 'Dispensa 004/2026', 'Papelaria e Limpeza GO', 0.095, 'entregou no prazo', 'ok']] },
  { org: 'Instituto Federal Goiano · Campus Morrinhos', sec: 'Coordenação de compras', km: 128, mod: 'Pregão eletrônico 30/2026', obj: 'Sacos de lixo e desinfetante para o campus', fecha: em(11), desc: 0.21, cf: 0.96,
    itens: [['sac', 260], ['des', 1100], ['lim', 1300]], entrega: '20 dias',
    hist: [['jun/2026', 'Pregão 18/2026', 'Limpa Goiás Comércio', 0.214, 'entregou no prazo', 'ok'], ['out/2025', 'Pregão 41/2025', 'Distribuidora Vale Limpo', 0.226, 'entregou no prazo', 'ok']] },
  { org: 'Prefeitura de Inhumas', sec: 'Hospital Municipal', km: 46, mod: 'Pregão eletrônico 064/2026', obj: 'Material de limpeza hospitalar', fecha: em(13), desc: 0.18, cf: 1.05,
    itens: [['alc', 2200], ['des', 1400], ['luv', 1600], ['pan', 1200], ['sac', 300]], entrega: '10 dias',
    hist: [['jul/2026', 'Pregão 051/2026', 'Higiban Distribuidora', 0.177, 'entregou no prazo', 'ok'], ['dez/2025', 'Pregão 130/2025', 'Comercial Brilho Total', 0.19, 'entregou com 6 dias de atraso', 'bad']] },
  { org: 'Coordenação Regional de Educação de Anápolis', sec: 'Governo de Goiás', km: 57, mod: 'Pregão eletrônico 112/2026', obj: 'Kit de limpeza para 22 escolas estaduais', fecha: em(15), desc: 0.2, cf: 1.04,
    itens: [['vas', 440], ['pan', 1800], ['det', 2200], ['lim', 1500]], entrega: '30 dias, entrega em cada escola',
    hist: [['mai/2026', 'Pregão 061/2026', 'Distribuidora Vale Limpo', 0.198, 'entregou no prazo', 'ok']] },
  { org: 'Prefeitura de Goianira', sec: 'Secretaria de Administração', km: 29, mod: 'Pregão eletrônico 019/2027', obj: 'Material de limpeza para o paço municipal', fecha: em(17), desc: 0.24, cf: 1.12, itens: [['det', 600], ['san', 800], ['pph', 120]], hist: [] },
  { org: 'Prefeitura de Nerópolis', sec: 'Secretaria de Educação', km: 32, mod: 'Pregão eletrônico 101/2026', obj: 'Descartáveis para a merenda escolar', fecha: em(8), desc: 0.27, cf: 1.15, itens: [['luv', 2400], ['pan', 900]], hist: [] },
  { org: 'Prefeitura de Bela Vista de Goiás', sec: 'Secretaria de Saúde', km: 49, mod: 'Dispensa eletrônica 077/2026', obj: 'Álcool 70% e sabonete líquido', fecha: em(6), desc: 0.22, cf: 1.1, itens: [['alc', 900], ['sab', 70]], hist: [] },
];
for (const o of OPS) {
  o.linhas = o.itens.map(([k, q]) => { const [n, u, ref, c] = CAT[k]; const custo = Math.round(c * o.cf * 100) / 100; const lance = Math.round(ref * (1 - o.desc) * 100) / 100; return { n, u, q, ref, custo, lance }; });
  o.valor = o.linhas.reduce((s, l) => s + l.q * l.ref, 0);
  o.custo = o.linhas.reduce((s, l) => s + l.q * l.custo, 0);
  o.lance = o.linhas.reduce((s, l) => s + l.q * l.lance, 0);
  o.margem = 1 - o.custo / o.lance;
  o.lucro = o.lance - o.custo;
}
const st = { fase: 'parado', sel: null, timer: 0 };
const pc = (v, d = 1) => `${num(v * 100, d)}%`;
const dia = (d) => ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()];
const DIA = (d) => ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][d.getDay()];
const fechaTxt = (d) => { const n = Math.round((d - hoje(0)) / 864e5); return n <= 12 ? `fecha ${DIA(d)}, ${data(d).slice(0, 5)}` : `fecha ${data(d).slice(0, 5)}`; };

$('#btRadar').innerHTML = `${ICON.spark}<span>Rodar o radar de hoje</span>`;
$('#btRadar').classList.add('pulsa');
$('#btRadar').onclick = radar;

async function radar() {
  if (st.fase !== 'parado') return;
  st.fase = 'lendo';
  const b = $('#btRadar'); b.classList.remove('pulsa'); b.disabled = true; b.innerHTML = '<span class="spin"></span><span>A IA está lendo o portal…</span>';
  $('#vazio').hidden = true; $('#lendo').hidden = false;
  $('#lSt').className = 'badge acc'; $('#lSt').innerHTML = '<span class="dot pulse"></span>lendo';
  const passos = [
    ['Lendo as compras publicadas hoje no portal nacional', 3412, '#f1', 1800],
    ['Separando o que é do seu ramo', 41, '#f2', 1100],
    ['Tirando o que não cabe no seu caixa de R$ 60 mil', 9, '#f3', 900],
    ['Calculando a margem com o seu custo e o lance provável', 6, '#f4', 1200],
    ['Buscando quem ganhou antes em cada órgão', null, null, 900],
  ];
  for (const [t, alvo, id, dur] of passos) {
    $('#ldT').textContent = `A IA está ${t.charAt(0).toLowerCase()}${t.slice(1)}`;
    const el = h(`<div><span class="spin"></span><span>${t}</span><b></b></div>`);
    $('#ldL').appendChild(el);
    const t0 = performance.now();
    while (performance.now() - t0 < dur) {
      const k = Math.min(1, (performance.now() - t0) / dur);
      if (alvo != null) { const v = num(Math.round(alvo * (1 - (1 - k) ** 2))); el.querySelector('b').textContent = v; $(id).textContent = v; }
      await sleep(40);
    }
    if (alvo != null) { el.querySelector('b').textContent = num(alvo); $(id).textContent = num(alvo); } else el.querySelector('b').textContent = '23 compras antigas';
    el.querySelector('.spin').outerHTML = `<i>${ICON.check}</i>`;
  }
  await sleep(300);
  $('#lendo').hidden = true; $('#ops').hidden = false;
  lista();
  b.innerHTML = `${ICON.check}<span>Radar de hoje pronto</span>`;
  $('#lSt').className = 'badge ok'; $('#lSt').textContent = '6 boas para você';
  toast('A IA achou 6 licitações do seu ramo com margem acima de 20%', ICON.spark);
  await sleep(500);
  abrir(OPS[0]);
}

function lista() {
  const boas = [OPS[0], ...OPS.slice(1).filter((o) => o.margem >= 0.2).sort((a, b) => a.fecha - b.fecha)];
  const fracas = OPS.filter((o) => o.margem < 0.2);
  const card = (o, i) => `<div class="op ${o.margem < 0.2 ? 'fraca' : ''}" data-i="${OPS.indexOf(o)}" style="animation-delay:${i * 70}ms">
    <div><div class="org">${o.org} · ${o.km} km</div><b class="obj">${o.obj}</b></div>
    <div class="m"><b>${pc(o.margem)}</b><small>margem no lance</small></div>
    <div class="rod"><span class="v">${brl(o.valor)}</span><span class="badge ${o === OPS[0] ? 'bad' : (o.fecha - hoje(0)) / 864e5 <= 5 ? 'warn' : ''}">${fechaTxt(o.fecha)}</span><span class="badge">${o.mod.split(' ')[0] === 'Dispensa' ? 'dispensa' : 'pregão'}</span>${o.hist.length ? `<span class="badge">${o.hist.length} ${o.hist.length > 1 ? 'compras antigas' : 'compra antiga'}</span>` : ''}</div></div>`;
  $('#ops').innerHTML = boas.map(card).join('') + `<div class="sec-t">Abaixo da sua margem mínima</div>` + fracas.map((o, i) => card(o, boas.length + i)).join('');
  $$('#ops .op').forEach((el) => el.onclick = () => abrir(OPS[+el.dataset.i]));
}

function contagem(o) {
  clearInterval(st.timer);
  const f = () => { const ms = o.fecha - new Date(); if (ms <= 0 || !$('#cont')) return; const d = Math.floor(ms / 864e5), hh = Math.floor(ms / 36e5) % 24, mm = Math.floor(ms / 6e4) % 60, ss = Math.floor(ms / 1e3) % 60; $('#cont').textContent = `${d}d ${String(hh).padStart(2, '0')}h ${String(mm).padStart(2, '0')}m ${String(ss).padStart(2, '0')}s`; };
  f(); st.timer = setInterval(f, 1000);
}

async function abrir(o) {
  st.sel = o;
  $$('#ops .op').forEach((el) => el.classList.toggle('on', OPS[+el.dataset.i] === o));
  $('#detVz').hidden = true; $('#detC').hidden = false;
  const venc = o.hist.length ? o.hist.reduce((s, x) => s + x[3], 0) / o.hist.length : o.desc;
  $('#detC').innerHTML = `
    <div class="dh"><div class="grow"><div class="muted">${o.org} · ${o.sec}</div><h2>${o.obj}</h2><div class="muted">${o.mod} · menor preço por item · entrega ${o.entrega || 'conforme edital'}</div></div>
      <div class="cont"><div class="up">${fechaTxt(o.fecha)} às 9h</div><b id="cont">—</b><small>para enviar a proposta</small></div></div>
    <div class="kpis">
      <div class="kp"><span>Valor estimado</span><b>${brl(o.valor)}</b></div>
      <div class="kp"><span>Seu custo</span><b>${brl(o.custo)}</b></div>
      <div class="kp"><span>Lance sugerido</span><b>${brl(o.lance)}</b></div>
      <div class="kp ac"><span>Margem no lance</span><b>${pc(o.margem)}</b><small>${brl(o.lucro)} de lucro</small></div>
    </div>
    <div class="ia-nota" style="margin-top:12px"><span class="ia-tag">IA</span><span id="iaTxt"></span></div>
    <div class="bloco"><div class="bl-h"><b>Item por item</b><span class="muted" style="font-size:12.5px">referência do órgão × seu custo</span></div>
      <table class="table"><thead><tr><th>Item</th><th class="r">Qtd</th><th class="r">Referência</th><th class="r">Seu custo</th><th class="r">Lance sugerido</th><th class="r">Margem</th></tr></thead>
      <tbody>${o.linhas.map((l) => `<tr><td>${l.n}</td><td class="r num">${num(l.q)} ${l.u}</td><td class="r num">${brl(l.ref)}</td><td class="r num">${brl(l.custo)}</td><td class="r num">${brl(l.lance)}</td><td class="r mg">${pc(1 - l.custo / l.lance, 0)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td><td></td><td class="r num">${brl(o.valor)}</td><td class="r num">${brl(o.custo)}</td><td class="r num">${brl(o.lance)}</td><td class="r mg">${pc(o.margem, 0)}</td></tr></tfoot></table></div>
    <div class="bloco"><div class="bl-h"><b>Quem ganhou antes neste órgão</b><span class="muted" style="font-size:12.5px">contratos publicados</span></div>
      <div class="hist">${o.hist.length ? o.hist.map(([a, n, quem, d, ent, s], i) => `<div class="hs" style="animation-delay:${i * 90}ms"><span class="a">${a}</span><span><b>${quem}</b><small>${n} · ${brl(o.valor * (1 - d) * (0.92 + i * 0.05))}</small></span><span class="dsc">−${pc(d)}</span><span class="badge ${s}">${ent}</span></div>`).join('') : '<div class="muted" style="font-size:13px">Primeira compra desse tipo no órgão.</div>'}</div></div>
    <div id="propW"></div>
    <div class="acoes"><button class="btn pri lg" id="btProp">${ICON.spark}<span>IA monta a proposta</span></button><button class="btn lg" id="btLemb">${ICON.whats}<span>Lembrar no WhatsApp na véspera</span></button></div>`;
  contagem(o);
  $('#btProp').onclick = () => proposta(o);
  $('#btLemb').onclick = () => toast(`Lembrete marcado: ${DIA(new Date(o.fecha.getTime() - 864e5))} às 18h, no seu WhatsApp`, ICON.whats);
  const atraso = o.hist.find((x) => x[5] === 'bad');
  let t = o.hist.length ? `Quem ganhou aqui deu de ${pc(Math.min(...o.hist.map((x) => x[3])), 0)} a ${pc(Math.max(...o.hist.map((x) => x[3])), 0)} abaixo da referência. Sugiro lance ${pc(o.desc, 0)} abaixo: sua margem fica em ${pc(o.margem)}, ${brl(o.lucro)} de lucro.` : `Sem compra antiga aqui. Com lance ${pc(o.desc, 0)} abaixo da referência, a margem fica em ${pc(o.margem)}.`;
  if (atraso) t += ` O último vencedor (${atraso[2]}) ${atraso[4].replace('entrega parcial', 'fez entrega parcial')}, então o órgão vai cobrar prazo: separe o estoque antes de dar o lance.`;
  if (o.margem < 0.2) t = `Com o lance que costuma ganhar aqui (${pc(o.desc, 0)} abaixo), sua margem fica em ${pc(o.margem)}, abaixo dos seus 20%. Só vale se o fornecedor baixar o custo.`;
  await type($('#iaTxt'), t, 7);
}

async function proposta(o) {
  const b = $('#btProp'); if (b.disabled) return;
  b.disabled = true; b.innerHTML = '<span class="spin"></span><span>A IA está escrevendo a proposta…</span>';
  await sleep(700);
  $('#propW').innerHTML = `<div class="prop"><div class="row"><h4>Proposta comercial · ${o.mod}</h4><span class="sp"></span><span class="ia-tag">IA</span></div>
    <div class="muted" style="font-size:12.5px;margin-bottom:8px">Distribuidora Ponto Limpo Ltda · CNPJ 41.***.***/0001-07 · ${o.org}</div>
    <div class="pl" style="font-weight:600;color:var(--ink-3)"><span>Item</span><span>Qtd</span><span>Preço unit.</span><span>Total</span></div>
    <div id="pLin"></div>
    <div class="tot"><span>Valor global</span><span class="mono">${brl(o.lance)}</span></div>
    <div class="obs" id="pObs"></div></div>`;
  b.closest('.det-c').scrollTo({ top: 1e5, behavior: 'smooth' });
  for (const l of o.linhas) { $('#pLin').appendChild(h(`<div class="pl in"><span>${l.n}</span><span>${num(l.q)} ${l.u}</span><span>${brl(l.lance)}</span><span>${brl(l.lance * l.q)}</span></div>`)); await sleep(160); }
  await type($('#pObs'), `Validade da proposta: 60 dias.\nPrazo de entrega: ${o.entrega || '10 dias'}.\nProdutos com registro na Anvisa e ficha técnica anexa. Declaramos que conhecemos o edital e cumprimos todos os requisitos de habilitação.`, 5);
  b.innerHTML = `${ICON.check}<span>Proposta pronta para enviar</span>`;
  b.closest('.det-c').scrollTo({ top: 1e5, behavior: 'smooth' });
  toast(`Proposta de ${brl(o.lance)} pronta. Envie até ${dia(o.fecha)} 9h`, ICON.file);
}
