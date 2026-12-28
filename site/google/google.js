import { $, $$, h, sleep, num, type, toast, ICON } from '/assets/lab.js';

const ALVO = 'Ótica Visão Clara';
const SUG = [
  ['Ótica Visão Clara', 'Av. T-4, 1.230 · Setor Bueno, Goiânia'],
  ['Ótica Visão Total', 'Rua 70, 455 · Setor Central, Goiânia'],
  ['Visão Clara Óptica e Relojoaria', 'Av. Brasil, 2.010 · Anápolis'],
];

// os 13 itens que a IA confere; "perde" soma 59, então a nota começa em 41
const ITENS = [
  { id: 'respostas', nome: 'Respostas às avaliações', st: 'bad', perde: 12, depois: 'ok', achou: '19 de 47 avaliações sem resposta, a mais antiga há 7 meses',
    corr: 'As 19 respostas já estão escritas na coluna da direita, uma para cada pessoa, no tom da ótica.\nAs 4 reclamações recebem uma resposta que reconhece o problema e chama a pessoa para resolver. Perfil com avaliação sem resposta passa a imagem de empresa abandonada.' },
  { id: 'categoria', nome: 'Categoria principal', st: 'bad', perde: 10, depois: 'ok', achou: '"Loja", genérica: o perfil não aparece quando buscam ótica',
    corr: 'Trocar a categoria principal para Ótica.\nSomar como secundárias: Loja de óculos de sol, Optometrista e Conserto de óculos.\nSó essa troca já coloca o perfil na busca por "ótica perto de mim".' },
  { id: 'descricao', nome: 'Descrição', st: 'bad', perde: 8, depois: 'ok', achou: '"Os melhores preços da região! Venha conferir." Não diz o que faz nem onde',
    corr: 'Ótica no Setor Bueno, em Goiânia, com exame de vista na hora e óculos pronto em até 2 dias. Lentes multifocais, armações a partir de R$ 149 e óculos de sol com grau. Ajustamos e consertamos óculos de qualquer ótica, sem cobrar o ajuste. Atendemos de segunda a sexta das 8h às 19h e no sábado até as 13h. Parcelamos em até 10x.' },
  { id: 'fotos', nome: 'Fotos', st: 'bad', perde: 6, depois: 'pend', achou: '6 fotos, a mais nova de março de 2024',
    corr: 'Fotos que faltam (tirar com o celular, de dia):\n1. Fachada vista da calçada\n2. Balcão com a equipe\n3. Sala de exame\n4. Vitrine de armações\n5. Óculos infantis\n6. Antes e depois de um conserto' },
  { id: 'feriado', nome: 'Horário de feriado', st: 'bad', perde: 4, depois: 'ok', achou: 'Horário de 31/12 e 01/01 em branco',
    corr: '31/12 (quinta): 8h às 13h\n01/01 (sexta): fechado\nSem isso, quem busca no feriado vê "o horário pode ser diferente" e vai para a concorrente.' },
  { id: 'whats', nome: 'WhatsApp e site', st: 'bad', perde: 4, depois: 'ok', achou: 'Sem botão de conversa e sem site',
    corr: 'Adicionar o link de conversa: wa.me/5562981142290\nNo campo de site, usar a página de agendamento até a ótica ter um site próprio.' },
  { id: 'servicos', nome: 'Produtos e serviços', st: 'bad', perde: 4, depois: 'ok', achou: 'Nenhum serviço cadastrado, nenhum preço',
    corr: 'Exame de vista · R$ 60 (grátis na compra da lente)\nLente multifocal · a partir de R$ 590\nArmação · a partir de R$ 149\nÓculos de sol com grau · a partir de R$ 390\nAjuste e conserto · na hora\nLente de contato · avaliação gratuita' },
  { id: 'posts', nome: 'Postagens', st: 'warn', perde: 4, depois: 'pend', achou: 'Última postagem há 8 meses',
    corr: '4 posts prontos para janeiro:\n· Volta às aulas: exame de vista para criança\n· Lente com filtro de luz azul para quem passa o dia no computador\n· Óculos de sol com grau para o verão\n· Ajuste e conserto na hora, de qualquer ótica' },
  { id: 'nota', nome: 'Nota média', st: 'warn', perde: 3, depois: 'pend', achou: '4,1 de média; as concorrentes da região têm 4,6',
    corr: 'Mensagem para mandar no WhatsApp quando o óculos fica pronto:\n"Oi, {nome}! Seu óculos ficou pronto 😊 Se gostou do atendimento, deixa uma avaliação pra gente? Leva 20 segundos: {link}"\nPedir na entrega pega o cliente no momento em que ele está mais satisfeito.' },
  { id: 'perguntas', nome: 'Perguntas e respostas', st: 'warn', perde: 2, depois: 'ok', achou: '3 perguntas de clientes sem resposta',
    corr: '"Aceita convênio?" Sim, aceitamos os principais. Mande a carteirinha no WhatsApp que a gente confere.\n"Faz exame de vista?" Sim, com optometrista, de segunda a sábado.\n"Tem estacionamento?" Vaga na porta e estacionamento conveniado ao lado.' },
  { id: 'pino', nome: 'Pino no mapa', st: 'warn', perde: 2, depois: 'ok', achou: 'Pino a 80 m da porta: no aplicativo de trânsito o motorista para no prédio vizinho',
    corr: 'Arrastar o pino até a entrada da Av. T-4, 1.230 e confirmar o endereço também no aplicativo de trânsito.\nQuem chega de carro passa a parar na porta.' },
  { id: 'telefone', nome: 'Telefone', st: 'ok', perde: 0, achou: 'Número fixo confere com o da fachada' },
  { id: 'nome', nome: 'Nome da empresa', st: 'ok', perde: 0, achou: 'Igual ao da fachada, sem palavra enfiada no nome' },
];

const AV = [
  ['Mariana S.', 5, 'há 2 dias', 'Fiz o exame de vista e saí com o óculos encomendado no mesmo dia. O atendimento da Lu é nota 10.', 'Obrigado, Mariana! A Lu vai adorar saber. Qualquer ajuste na armação, é só passar aqui que a gente faz na hora.'],
  ['Roberto A.', 2, 'há 5 dias', 'Prometeram a lente pra sexta e só ficou pronta na terça. Ninguém avisou.', 'Roberto, você tem razão: atrasou e a gente não avisou, e isso não pode acontecer. Agora o aviso de atraso sai no WhatsApp no mesmo dia. Passa aqui que a limpeza e o ajuste ficam por nossa conta.'],
  ['Carla M.', 5, 'há 1 semana', 'Melhor preço que achei pra multifocal na região. Parcelaram em 10x.', 'Que bom, Carla! A multifocal pede uns dias de adaptação. Se sentir qualquer coisa, volta aqui que a gente confere sem custo.'],
  ['Jefferson L.', 4, 'há 1 semana', 'Bom atendimento, mas o estacionamento é complicado no horário de almoço.', 'Obrigado, Jefferson! Depois das 14h a vaga da porta costuma estar livre. Se preferir, a gente leva o óculos pronto até o seu carro.'],
  ['Célia R.', 5, 'há 2 semanas', 'Consertaram meus óculos de outra ótica sem cobrar nada. Gente honesta.', 'Dona Célia, foi um prazer! Ajuste e pequeno conserto aqui não se cobra. Venha sempre que precisar.'],
  ['Thiago P.', 1, 'há 2 semanas', 'Liguei três vezes e ninguém atendeu.', 'Thiago, desculpe. Nesse dia estávamos com uma pessoa a menos no balcão. O WhatsApp (62) 9 8114-2290 responde na hora, inclusive no sábado. Chama lá que a gente resolve.'],
  ['Paula V.', 5, 'há 3 semanas', 'Armação linda e ficou pronto rápido.', 'Obrigado, Paula! Ficou lindo em você. Volta em seis meses para a gente revisar as plaquetas.'],
  ['Anderson F.', 3, 'há 1 mês', 'Preço bom, mas demorou pra ser atendido num sábado.', 'Anderson, obrigado pela sinceridade. Sábado de manhã é o horário mais cheio. Dá para agendar pelo WhatsApp e ser atendido na hora marcada.'],
  ['Luana C.', 5, 'há 1 mês', 'Fiz o exame com a optometrista e ela explicou tudo com paciência.', 'Que bom, Luana! Vamos passar o elogio para a Renata.'],
  ['Marcos T.', 4, 'há 1 mês', 'Gostei, só achei a espera do exame longa.', 'Obrigado, Marcos! Para não esperar, agende o exame pelo WhatsApp. Os horários das 9h e das 15h costumam estar livres.'],
  ['Fernanda O.', 5, 'há 2 meses', 'Atendimento excelente, voltarei com meus filhos.', 'Vamos esperar vocês, Fernanda! Para criança temos armação de silicone, que aguenta queda.'],
  ['Gilberto N.', 2, 'há 2 meses', 'A lente veio com um risco e tive que voltar.', 'Gilberto, sentimos muito. A lente foi trocada sem custo, mas você não devia ter precisado voltar. Agora conferimos cada lente junto com o cliente na entrega.'],
  ['Bianca D.', 5, 'há 2 meses', 'Lindas armações e ótimo preço.', 'Obrigado, Bianca! Chegam modelos novos em janeiro, vem conhecer.'],
  ['Rafael G.', 5, 'há 3 meses', 'Rápidos e educados.', 'Valeu, Rafael! Conta com a gente.'],
  ['Sônia M.', 3, 'há 3 meses', 'Bom, mas o horário de sábado é curto.', 'Obrigado, Sônia! No sábado atendemos das 8h às 13h. Se precisar de outro horário, agende pelo WhatsApp que a gente se organiza.'],
  ['Igor B.', 4, 'há 4 meses', 'Gostei da armação, entrega no prazo.', 'Obrigado, Igor! Qualquer ajuste, estamos aqui.'],
  ['Patrícia L.', 5, 'há 5 meses', 'Melhor ótica do bairro!', 'Obrigado, Patrícia! Isso anima a equipe inteira.'],
  ['Wellington S.', 1, 'há 6 meses', 'Atendente mal-educado no caixa.', 'Wellington, pedimos desculpas. Não é assim que queremos tratar ninguém. Conversamos com a equipe e gostaríamos de te atender pessoalmente: chama no WhatsApp (62) 9 8114-2290.'],
  ['Joana K.', 5, 'há 7 meses', 'Óculos de sol com grau ficou perfeito.', 'Que bom, Joana! Aproveita o verão.'],
];
const CONC = [
  ['Ótica Primavera', 4.8, 312], ['Óticas Lumière', 4.7, 198], ['Ótica do Bueno', 4.6, 141], ['Visão & Cia', 4.6, 88],
  ['Ótica Central T-63', 4.5, 120], ['Olhar Ótica', 4.4, 65], ['Ótica Visão Clara', 4.1, 47, true], ['Ótica Popular', 3.9, 30],
];
const COR = ['#e0f2fe:#075985', '#fce7f3:#9d174d', '#dcfce7:#166534', '#fef3c7:#92400e', '#ede9fe:#5b21b6', '#ffe4e6:#9f1239', '#ccfbf1:#115e59'];

const st = { fase: 'busca', pos: 0, nota: 41, respondidas: false, aplicando: false };
const estrela = (cheia) => `<svg viewBox="0 0 24 24" class="${cheia ? '' : 'v'}" fill="currentColor"><path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9Z"/></svg>`;
const estrelas = (n) => [1, 2, 3, 4, 5].map((i) => estrela(i <= n)).join('');
const letra = (n) => (n >= 90 ? 'A' : n >= 75 ? 'B' : n >= 60 ? 'C' : n >= 40 ? 'D' : 'E');
const corNota = (n) => (n >= 75 ? 'var(--ok)' : n >= 60 ? 'var(--warn)' : 'var(--bad)');
const CHEV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>';
const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const EXC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 6v8M12 18.5v.5"/></svg>';
const RELOGIO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>';
const icone = (s) => (s === 'ok' ? ICON.check : s === 'bad' ? X : s === 'pend' ? RELOGIO : EXC);

/* ---------- busca: cada tecla escreve a próxima letra do nome ---------- */
const q = $('#q');
$('#btRx').innerHTML = `${ICON.spark}<span>Fazer o raio-X com a IA</span>`;
q.addEventListener('keydown', (e) => {
  if (st.fase !== 'busca') return;
  if (e.key === 'Enter') { e.preventDefault(); if (!$('#sug').hidden) escolher(0); else if (!$('#btRx').disabled) raioX(); return; }
  if (e.key === 'Backspace') { e.preventDefault(); st.pos = Math.max(0, st.pos - 1); q.value = ALVO.slice(0, st.pos); sugerir(); return; }
  if (e.key.length !== 1 || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  if (st.pos < ALVO.length) { st.pos++; q.value = ALVO.slice(0, st.pos); }
  sugerir();
});
q.addEventListener('input', () => { st.pos = q.value.length; sugerir(); });
function sugerir() {
  const v = q.value.trim().toLowerCase();
  $('#btRx').disabled = true;
  if (v.length < 3) { $('#sug').hidden = true; return; }
  const sem = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  $('#sug').innerHTML = SUG.map(([n, e], i) => {
    const k = sem(n).indexOf(sem(v));
    const nm = k >= 0 ? `${n.slice(0, k)}<mark>${n.slice(k, k + v.length)}</mark>${n.slice(k + v.length)}` : n;
    return `<button type="button" class="${i ? '' : 'sel'}" data-i="${i}"><span class="pin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/></svg></span><span><b>${nm}</b><small>${e}</small></span></button>`;
  }).join('');
  $('#sug').hidden = false;
}
$('#sug').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) escolher(+b.dataset.i); });
function escolher(i) {
  if (i !== 0) { toast('Esse perfil é de outra cidade. Escolha a Ótica Visão Clara do Setor Bueno', ICON.alert); return; }
  q.value = SUG[0][0]; st.pos = ALVO.length;
  $('#sug').hidden = true;
  $('#btRx').disabled = false;
  $('#btRx').classList.add('pulsa');
}
$('#btRx').onclick = raioX;
document.addEventListener('click', (e) => { if (!e.target.closest('.busca')) $('#sug').hidden = true; });

/* ---------- raio-X ---------- */
async function raioX() {
  if (st.fase !== 'busca') return;
  st.fase = 'lendo';
  const b = $('#btRx'); b.disabled = true; b.classList.remove('pulsa'); b.innerHTML = '<span class="spin"></span><span>A IA está analisando…</span>';
  q.disabled = true;
  $('#perfil').hidden = false;
  $('#pfEst').innerHTML = estrelas(4);
  $('#vazio').hidden = true; $('#lendo').hidden = false;
  const passos = [
    ['A IA está abrindo o perfil público', 'categoria, horário, fotos, links', 900],
    ['Lendo as 47 avaliações', null, 2200],
    ['Conferindo os 13 itens que contam para a busca e o mapa', '13 itens', 1300],
    ['Comparando com 8 óticas num raio de 3 km', '8 concorrentes', 1100],
    ['Escrevendo a correção de cada item', '11 correções', 1100],
  ];
  const tot = passos.reduce((s, p) => s + p[2], 0);
  let feito = 0;
  for (const [t, sub, dur] of passos) {
    $('#ldT').textContent = t;
    const el = h(`<div><span class="spin"></span><span>${t}</span><small></small></div>`);
    $('#ldL').appendChild(el);
    const t0 = performance.now();
    if (sub === null) {
      // as avaliações entram na coluna da direita enquanto a IA lê
      $('#avL').innerHTML = '';
      let k = 0;
      while (performance.now() - t0 < dur) {
        const f = Math.min(1, (performance.now() - t0) / dur);
        const n = Math.round(47 * f);
        el.querySelector('small').textContent = `${n} de 47`;
        $('#ldN').textContent = `${n} de 47`;
        while (k < Math.round(AV.length * f)) { avaliacao(AV[k], k); k++; }
        $('#ldB').style.width = `${((feito + (performance.now() - t0)) / tot) * 100}%`;
        await sleep(40);
      }
      while (k < AV.length) { avaliacao(AV[k], k); k++; }
      $('#avSt').className = 'badge bad'; $('#avSt').textContent = '19 sem resposta';
    } else {
      el.querySelector('small').textContent = sub;
      $('#ldN').textContent = '';
      while (performance.now() - t0 < dur) { $('#ldB').style.width = `${((feito + (performance.now() - t0)) / tot) * 100}%`; await sleep(40); }
    }
    feito += dur;
    el.querySelector('.spin').outerHTML = `<i>${ICON.check}</i>`;
  }
  $('#ldB').style.width = '100%';
  await sleep(350);
  $('#lendo').hidden = true;
  resultado();
}

function avaliacao([n, est, quando, txt], i) {
  const [bg, fg] = COR[i % COR.length].split(':');
  const el = h(`<div class="av" data-i="${i}"><div class="av-h"><span class="ini" style="background:${bg};color:${fg}">${n.split(' ').map((x) => x[0]).join('')}</span><div class="grow"><b>${n}</b><small><span class="estrelas" style="vertical-align:-2px">${estrelas(est)}</span> · ${quando}</small></div><span class="badge ${est <= 2 ? 'bad' : 'warn'}">sem resposta</span></div><p>${txt}</p></div>`);
  $('#avL').appendChild(el);
}

async function resultado() {
  st.fase = 'res';
  $('#res').hidden = false;
  $('#btRx').innerHTML = `${ICON.check}<span>Raio-X pronto</span>`;
  $('#heroS').textContent = 'A IA conferiu 13 itens e achou 11 problemas. Pesam mais as 19 avaliações sem resposta, a categoria errada e uma descrição que não diz o que a ótica faz nem onde fica.';
  $('#btTudo').innerHTML = `${ICON.spark}<span>Aplicar as correções da IA</span>`;
  $('#prevT').textContent = 'Com as correções, a nota vai para 87 (B).';
  $('#pfCat').classList.add('ruim');
  nota(41);
  ITENS.forEach((it, i) => setTimeout(() => item(it), 140 * i));
  setTimeout(concorrentes, 600);
  await sleep(900);
  $('#avTop').hidden = false;
  $('#avIa').innerHTML = '<b>19 avaliações estão sem resposta.</b> Escrevi uma resposta para cada pessoa, no tom da ótica. As 4 reclamações recebem resposta que resolve o problema.';
  $('#btResp').innerHTML = `${ICON.send}<span>Publicar as 19 respostas</span>`;
}

function nota(n) {
  st.nota = n;
  const g = corNota(n);
  $('#res').style.setProperty('--g', g);
  $('.hero').style.setProperty('--g', g);
  $('#gFg').style.strokeDashoffset = `${326.7 * (1 - n / 100)}`;
  $('#gL').textContent = letra(n);
  const ini = +$('#gN').textContent || 0, t0 = performance.now();
  const f = () => { const k = Math.min(1, (performance.now() - t0) / 1000); $('#gN').textContent = Math.round(ini + (n - ini) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f); };
  f();
}
const perdido = () => ITENS.reduce((s, it) => s + (it.st === 'ok' ? 0 : it.perde), 0);

function item(it) {
  const el = h(`<div class="it ${it.st}" data-id="${it.id}"><div class="it-h"><span class="st">${icone(it.st)}</span><span class="it-n">${it.nome}</span><span class="it-a">${it.achou}</span><span class="it-p">${it.perde ? `−${it.perde}` : 'ok'}</span><span class="chev">${it.corr ? CHEV : ''}</span></div>
    ${it.corr ? `<div class="it-c"><div class="corr"><div class="corr-h"><span class="ia-tag">IA</span>Correção escrita pela IA</div><div class="corr-t"></div>
      <div class="corr-f"><button class="btn sm" data-a="copiar">${ICON.copy}<span>Copiar</span></button>${it.depois === 'ok' ? `<button class="btn sm pri" data-a="aplicar">${ICON.check}<span>Aplicar no perfil</span></button>` : '<span class="muted" style="font-size:12px;align-self:center">depende da ótica: a IA deixou pronto</span>'}</div></div></div>` : ''}</div>`);
  el.querySelector('.it-h').onclick = () => abrir(it, el);
  el.querySelector('[data-a="copiar"]')?.addEventListener('click', (e) => { e.stopPropagation(); navigator.clipboard?.writeText(it.corr).catch(() => {}); toast('Correção copiada', ICON.copy); });
  el.querySelector('[data-a="aplicar"]')?.addEventListener('click', (e) => { e.stopPropagation(); aplicar(it); });
  $('#itens').appendChild(el);
}
async function abrir(it, el) {
  if (!it.corr) return;
  const ab = el.classList.toggle('aberto');
  if (ab && !it.escrito) { it.escrito = true; await type(el.querySelector('.corr-t'), it.corr, 6); }
}
async function aplicar(it, rapido = false) {
  if (it.st === 'ok' || it.st === 'pend') return;
  if (it.id === 'respostas' && !st.respondidas) await responder(rapido);
  it.st = it.depois;
  const el = $(`.it[data-id="${it.id}"]`);
  el.className = `it ${it.st}${el.classList.contains('aberto') ? ' aberto' : ''}`;
  el.querySelector('.st').innerHTML = icone(it.st);
  el.querySelector('.it-p').textContent = it.st === 'ok' ? `+${it.perde}` : 'pendente';
  el.querySelector('[data-a="aplicar"]')?.replaceWith(h(`<span class="badge ok">${ICON.check}aplicado</span>`));
  if (it.id === 'categoria') { $('#pfCat').textContent = 'Ótica · Setor Bueno'; $('#pfCat').classList.remove('ruim'); }
  if (it.id === 'whats') { const s = $$('.pf-l b').at(-1); s.textContent = 'wa.me/5562981142290'; s.classList.remove('falta'); }
  nota(100 - perdido());
  if (!rapido) toast(`${it.nome}: correção aplicada`, ICON.check);
}

/* ---------- respostas às avaliações ---------- */
async function responder(rapido = false) {
  if (st.respondidas || st.respondendo) return;
  st.respondendo = true;
  const b = $('#btResp'); b.disabled = true; b.innerHTML = '<span class="spin"></span><span>A IA está respondendo…</span>';
  const caixa = $('#avL');
  let faltam = AV.length;
  for (const [i, a] of AV.entries()) {
    const el = $(`.av[data-i="${i}"]`);
    $$('.av.foco').forEach((x) => x.classList.remove('foco'));
    el.classList.add('foco');
    caixa.scrollTo({ top: el.offsetTop - caixa.offsetTop - 60, behavior: rapido ? 'auto' : 'smooth' });
    const r = h('<div class="resp"><b><span class="ia-tag">IA</span>Resposta da Ótica Visão Clara</b><span class="t"></span></div>');
    el.appendChild(r);
    if (rapido || i > 3) { r.querySelector('.t').textContent = a[4]; await sleep(rapido ? 60 : 180); } else await type(r.querySelector('.t'), a[4], 5);
    el.querySelector('.badge').className = 'badge ok'; el.querySelector('.badge').textContent = 'respondida';
    faltam--;
    $('#avSt').textContent = faltam ? `${faltam} sem resposta` : 'todas respondidas';
    if (!faltam) $('#avSt').className = 'badge ok';
  }
  $$('.av.foco').forEach((x) => x.classList.remove('foco'));
  st.respondidas = true;
  b.innerHTML = `${ICON.check}<span>19 respostas publicadas</span>`;
  $('#avIa').innerHTML = '<b>Todas as avaliações respondidas.</b> Daqui pra frente, cada avaliação nova recebe a resposta em minutos, e as negativas chegam no seu WhatsApp antes de serem respondidas.';
  const it = ITENS.find((x) => x.id === 'respostas');
  if (it.st !== 'ok') aplicar(it, true);
  if (!rapido) toast('A IA respondeu as 19 avaliações', ICON.spark);
}
$('#btResp').onclick = () => responder(false);

/* ---------- aplicar tudo ---------- */
$('#btTudo').onclick = async () => {
  if (st.aplicando) return;
  st.aplicando = true;
  const b = $('#btTudo'); b.disabled = true; b.innerHTML = '<span class="spin"></span><span>A IA está aplicando…</span>';
  for (const it of ITENS) {
    if (it.st === 'ok' || it.st === 'pend') continue;
    if (it.depois === 'pend') { it.st = 'pend'; const el = $(`.it[data-id="${it.id}"]`); el.className = 'it pend'; el.querySelector('.st').innerHTML = icone('pend'); el.querySelector('.it-p').textContent = 'pendente'; await sleep(200); continue; }
    await aplicar(it, true);
    await sleep(380);
  }
  b.innerHTML = `${ICON.check}<span>Correções aplicadas</span>`;
  $('#heroT').textContent = 'Nota B: o perfil volta a aparecer na busca';
  $('#heroS').textContent = 'A IA corrigiu categoria, descrição, horário de feriado, serviços, perguntas, pino do mapa e respondeu as 19 avaliações. O que falta depende da ótica e já está pronto: as fotos, os 4 posts de janeiro e o pedido de avaliação no pós-venda.';
  $('#prevT').textContent = '';
  concorrentes(true);
  toast(`Nota subiu de 41 para ${st.nota}`, ICON.spark);
};

function concorrentes(subiu = false) {
  $('#conc').hidden = false;
  let L = CONC.map((c) => [...c]);
  if (subiu) { const eu = L.splice(6, 1)[0]; eu[1] = 4.1; L.splice(2, 0, eu); }
  $('#concPos').className = `badge ${subiu ? 'ok' : 'bad'}`;
  $('#concPos').textContent = subiu ? '3º lugar estimado' : '7º lugar';
  $('#concL').innerHTML = L.map(([n, nt, qt, eu], i) => `<div class="cc ${eu ? 'eu' : ''} ${eu && subiu ? 'subiu' : ''}"><span class="p">${i + 1}º</span><span><b>${n}</b><small>${qt} avaliações</small></span><span class="nt">${num(nt, 1)} ★</span></div>`).join('');
}
