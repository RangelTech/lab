import { $, $$, h, sleep, num, toast, hora, ICON } from '/assets/lab.js';

/* ---------- dados ---------- */
let semente = 20261228;
const rnd = () => { semente |= 0; semente = (semente + 0x6d2b79f5) | 0; let t = Math.imul(semente ^ (semente >>> 15), 1 | semente); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pega = (a) => a[Math.floor(rnd() * a.length)];
const F = ['Camila', 'Larissa', 'Beatriz', 'Ana Paula', 'Juliana', 'Fernanda', 'Gabriela', 'Letícia', 'Amanda', 'Bruna', 'Jéssica', 'Mariana', 'Thaís', 'Raquel', 'Patrícia', 'Vitória', 'Isabela', 'Natália', 'Carolina', 'Débora', 'Priscila', 'Aline', 'Daniela', 'Kelly', 'Sabrina', 'Tainá', 'Yasmin', 'Eduarda', 'Lorena', 'Rayane'];
const Mn = ['Lucas', 'Gabriel', 'Matheus', 'Rafael', 'Bruno', 'Felipe', 'Gustavo', 'Thiago', 'Diego', 'Vinícius', 'Leonardo', 'Rodrigo', 'Igor', 'Caio', 'Henrique', 'Wesley', 'Douglas', 'Renan', 'Eduardo', 'Murilo', 'Pedro', 'João Vitor', 'Samuel', 'Davi'];
const S = ['Souza', 'Oliveira', 'Santos', 'Lima', 'Pereira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Ferreira', 'Carvalho', 'Gomes', 'Martins', 'Araújo', 'Ribeiro', 'Barbosa', 'Rocha', 'Dias', 'Moreira', 'Cardoso', 'Teixeira', 'Mendes', 'Freitas', 'Batista', 'Moura', 'Vieira', 'Cunha', 'Pires'];
const B = [['Setor Oeste', 0.8], ['Setor Marista', 2.1], ['Setor Bueno', 2.9], ['Setor Coimbra', 3.4], ['Jardim América', 4.6], ['Setor Sul', 1.9], ['Vila Nova', 4.1], ['Setor Pedro Ludovico', 4.9], ['Jardim Goiás', 5.6], ['Setor Campinas', 3.8], ['Parque Amazônia', 7.2], ['Vila Redenção', 6.4], ['Jardim Novo Mundo', 9.8], ['Setor Faiçalville', 10.5], ['Jardim Curitiba', 14.2], ['Residencial Itaipu', 16.8], ['Aparecida de Goiânia', 12.6], ['Senador Canedo', 21.4]];
const CARGOS = [['atendente', 'Drogaria Rosário Central'], ['operadora de caixa', 'Supermercado Bom Lar'], ['vendedora', 'Lojas Ponto Certo'], ['recepcionista', 'Clínica Sorriso Leve'], ['atendente', 'Padaria Conde'], ['balconista', 'Drogaria Pacheco Lima'], ['repositora', 'Atacadão do Povo'], ['atendente de telemarketing', 'Contax Centro-Oeste'], ['caixa', 'Posto 44 Conveniência'], ['auxiliar de loja', 'Óticas Visão Plena']];
const COR = ['#ede9fe:#5b21b6', '#e0f2fe:#075985', '#dcfce7:#166534', '#fef3c7:#92400e', '#fce7f3:#9d174d', '#e0e7ff:#3730a3', '#ccfbf1:#115e59', '#ffe4e6:#9f1239'];

const REQ = [
  { id: 'medio', nome: 'Ensino médio completo', ob: true },
  { id: 'escala', nome: 'Topa escala 6x1', ob: true },
  { id: 'atend', nome: 'Experiência com atendimento', peso: 35, sub: '6 meses ou mais' },
  { id: 'caixa', nome: 'Já operou caixa ou PDV', peso: 25 },
  { id: 'dist', nome: 'Mora até 8 km da loja', peso: 20 },
  { id: 'curso', nome: 'Curso de balconista', peso: 20, di: true },
];

function gerar(n) {
  const L = [], usados = new Set();
  for (let i = 0; i < n; i++) {
    const fem = rnd() < .68;
    let nome;
    do { nome = `${pega(fem ? F : Mn)} ${pega(S)}`; } while (usados.has(nome));
    usados.add(nome);
    const [bairro, km] = pega(B);
    const meses = rnd() < .14 ? 0 : Math.round(2 + rnd() * rnd() * 58);
    const [cargo, empresa] = pega(CARGOS);
    const esc = rnd();
    const c = {
      i, nome, fem, idade: 18 + Math.floor(rnd() * rnd() * 26), bairro, km: Math.round((km + (rnd() - .5) * 1.2) * 10) / 10,
      meses, cargo: fem ? cargo : cargo.replace(/ora\b/, 'or').replace('recepcionista', 'recepcionista').replace('repositora', 'repositor'), empresa,
      medio: esc < .05 ? 'fundamental' : esc < .14 ? 'cursando' : esc < .78 ? 'médio' : 'superior',
      escala: rnd() < .8, caixa: rnd() < .42 || /caixa/.test(cargo), curso: rnd() < .18 ? 'sim' : rnd() < .12 ? 'cursando' : 'não',
      tel: `(62) 9${8 + Math.floor(rnd() * 2)}${String(Math.floor(rnd() * 1e7)).padStart(7, '0').replace(/(\d{3})(\d{4})/, '$1-$2')}`,
      arq: '', cor: pega(COR),
    };
    if (c.meses === 0) { c.cargo = ''; c.empresa = ''; }
    const t = rnd(), base = c.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    c.arq = t < .5 ? `curriculo_${base.replace(/ /g, '_')}.pdf` : t < .7 ? `CV ${c.nome}.docx` : t < .86 ? `IMG_2026121${Math.floor(rnd() * 9)}_${String(Math.floor(rnd() * 1e6)).padStart(6, '0')}.jpg` : `Currículo - ${c.nome.split(' ')[0]} ${c.nome.split(' ')[1][0]}. (1).pdf`;
    nota(c);
    L.push(c);
  }
  return L;
}
function nota(c) {
  const p = {};
  p.atend = Math.min(1, c.meses / 18);
  p.caixa = c.caixa ? 1 : 0;
  p.dist = c.km <= 3 ? 1 : c.km <= 8 ? 1 - (c.km - 3) / 10 : Math.max(0, .5 - (c.km - 8) * .08);
  p.curso = c.curso === 'sim' ? 1 : c.curso === 'cursando' ? .45 : 0;
  c.p = p;
  c.ok = (c.medio === 'médio' || c.medio === 'superior') && c.escala;
  c.motivo = !c.escala ? 'não topa escala 6x1' : c.medio === 'fundamental' ? 'sem ensino médio' : c.medio === 'cursando' ? 'ensino médio em curso' : '';
  c.nota = Math.round(REQ.filter((r) => r.peso).reduce((s, r) => s + p[r.id] * r.peso, 0) * .97) / 10;
}
const CAND = gerar(200);
const iniciais = (n) => n.split(' ').map((x) => x[0]).slice(0, 2).join('');
const av = (c, cls = 'av') => { const [bg, fg] = c.cor.split(':'); return `<span class="${cls}" style="background:${bg};color:${fg}">${iniciais(c.nome)}</span>`; };
const exp = (c) => (c.meses ? `${c.meses >= 12 ? `${Math.floor(c.meses / 12)} ano${c.meses >= 24 ? 's' : ''}${c.meses % 12 ? ` e ${c.meses % 12} m` : ''}` : `${c.meses} meses`} · ${c.cargo}` : 'primeiro emprego');

const st = { fase: 'vazio', sel: new Set() };

/* ---------- vaga ---------- */
function reqs() {
  $('#reqs').innerHTML = REQ.map((r) => `<div class="req"><b>${r.nome}</b><span class="peso">${r.ob ? '' : r.peso}</span>
    <div class="tipo">${r.ob ? '<span class="ob">obrigatório</span>' : r.di ? '<span class="di">diferencial</span>' : `<span>${r.sub || 'pontua'}</span>`}</div>
    ${r.peso ? `<div class="pb"><i style="width:${r.peso / 35 * 100}%"></i></div>` : ''}</div>`).join('');
}

/* ---------- subir e ler ---------- */
async function subir() {
  if (st.fase !== 'vazio') return;
  st.fase = 'lendo';
  const b = $('#btSubir'); b.disabled = true;
  const t0 = performance.now();
  while (performance.now() - t0 < 900) {
    const k = Math.min(1, (performance.now() - t0) / 900);
    b.innerHTML = `<span class="spin"></span><span>${Math.round(200 * k)} arquivos</span>`;
    await sleep(30);
  }
  $('#drop').hidden = true; $('#lendo').hidden = false;
  $('#st').className = 'badge acc'; $('#st').innerHTML = '<span class="dot pulse"></span>a IA está lendo os currículos';
  const fx = $('#fluxo');
  let aptos = 0;
  for (const [k, c] of CAND.entries()) {
    const tipo = c.arq.endsWith('.jpg') ? 'img' : c.arq.endsWith('.docx') ? 'doc' : 'pdf';
    const tags = [`${c.idade} anos`, `${c.bairro} · ${num(c.km, 1)} km`, exp(c)];
    if (tipo === 'img') tags.unshift('IA leu a foto');
    const el = h(`<div class="fl"><span class="ic ${tipo}">${tipo.toUpperCase()}</span><div style="min-width:0"><b style="font-size:13px">${c.nome}</b><div class="arq">${c.arq}</div></div>
      <div class="tags">${tags.map((t) => `<span>${t}</span>`).join('')}</div>
      <span class="nota" style="color:${c.ok ? 'var(--acc)' : 'var(--ink-4)'}">${c.ok ? num(c.nota, 1) : '—'}</span></div>`);
    if (k >= 12) el.style.animation = 'none';
    fx.prepend(el);
    if (fx.children.length > 40) fx.lastElementChild.remove();
    if (c.ok) aptos++;
    $('#nRec').textContent = k + 1; $('#nAt').textContent = aptos;
    $('#lendoN').textContent = `${k + 1} de 200`;
    $('#lendoB').style.width = `${((k + 1) / 200) * 100}%`;
    await sleep(k < 12 ? 120 : 26);
  }
  for (const t of ['A IA está conferindo o que é obrigatório', 'A IA está dando nota em cada requisito', 'A IA está montando o ranking']) {
    $('#lendoT').textContent = t; await sleep(650);
  }
  ranking();
}

function ranking() {
  st.fase = 'rank';
  const ord = [...CAND].sort((a, b) => (b.ok - a.ok) || (b.nota - a.nota));
  ord.forEach((c, i) => (c.pos = i + 1));
  st.sel = new Set(ord.slice(0, 12).map((c) => c.i));
  $('#lendo').hidden = true; $('#rank').hidden = false;
  const req = REQ.filter((r) => r.peso);
  $('#tab thead').innerHTML = `<tr><th>#</th><th>Candidato</th><th>Experiência</th><th>Por requisito</th><th class="r">Nota da IA</th><th></th></tr>`;
  $('#tab tbody').innerHTML = ord.map((c) => `<tr data-i="${c.i}" class="${st.sel.has(c.i) ? 'top' : ''} ${c.ok ? '' : 'fora'}">
    <td class="pos">${c.pos}</td>
    <td><div class="nome">${av(c)}<div><b>${c.nome}</b><small>${c.bairro} · ${num(c.km, 1)} km · ${c.idade} anos</small></div></div></td>
    <td style="font-size:12.5px;color:var(--ink-2)">${c.ok ? exp(c) : `<span class="badge bad">${c.motivo}</span>`}</td>
    <td><div class="mini" title="${req.map((r) => r.nome).join(' · ')}">${req.map((r) => `<i><b style="width:${c.p[r.id] * 100}%"></b></i>`).join('')}</div></td>
    <td><div class="score"><div class="bar"><i style="width:${c.ok ? c.nota * 10 : 0}%"></i></div><b>${c.ok ? num(c.nota, 1) : '—'}</b></div></td>
    <td><span class="chk ${st.sel.has(c.i) ? 'on' : ''}">${st.sel.has(c.i) ? ICON.check : ''}</span></td></tr>`).join('');
  $$('#tab tbody tr').forEach((tr) => tr.onclick = (ev) => {
    const c = CAND[+tr.dataset.i];
    if (ev.target.closest('.chk')) { if (!c.ok) return; marcar(c, tr); return; }
    gaveta(c);
  });
  const aptos = CAND.filter((c) => c.ok).length;
  $('#st').className = 'badge ok'; $('#st').textContent = `${aptos} atendem o obrigatório · a IA marcou os 12 melhores`;
  botao();
  $('#btChamar').hidden = false; $('#btChamar').classList.add('pulsa');
  toast(`A IA leu 200 currículos em ${num(8.4, 1)} s. ${aptos} atendem o que é obrigatório.`, ICON.spark);
}
function marcar(c, tr) {
  if (st.fase !== 'rank') return;
  st.sel.has(c.i) ? st.sel.delete(c.i) : st.sel.add(c.i);
  tr.classList.toggle('top', st.sel.has(c.i));
  tr.querySelector('.chk').className = `chk ${st.sel.has(c.i) ? 'on' : ''}`;
  tr.querySelector('.chk').innerHTML = st.sel.has(c.i) ? ICON.check : '';
  botao();
}
function botao() { $('#btChamar').innerHTML = `${ICON.spark}<span>IA chama os ${st.sel.size} no WhatsApp</span>`; }

function gaveta(c) {
  const q = {
    atend: c.meses ? `${exp(c)} na ${c.empresa}` : 'Não informou experiência com atendimento',
    caixa: c.caixa ? `Operou caixa${c.empresa ? ` na ${c.empresa}` : ''}, com fechamento de turno` : 'Não citou caixa ou PDV',
    dist: `Mora no ${c.bairro}, ${num(c.km, 1)} km da loja`,
    curso: c.curso === 'sim' ? 'Curso de Balconista de Farmácia, 120 h, concluído em 2025' : c.curso === 'cursando' ? 'Cursando Balconista de Farmácia (termina em março)' : 'Sem curso da área',
  };
  $('#gav').innerHTML = `<div class="row"><button class="btn sm ghost" id="gvX">Fechar</button><span class="sp"></span><span class="badge ${c.ok ? 'acc' : 'bad'}">${c.ok ? `${c.pos}º no ranking` : c.motivo}</span></div>
    <div class="row" style="margin:16px 0 4px;gap:12px">${av(c).replace('class="av"', 'class="av" style="width:48px;height:48px;font-size:16px;')}<div><h2>${c.nome}</h2><div class="muted">${c.idade} anos · ${c.bairro} · ${c.tel}</div></div></div>
    <div class="muted mono" style="font-size:12px;margin:10px 0 6px">${c.arq}</div>
    <div class="ia-nota" style="margin:4px 0 10px"><span class="ia-tag">IA</span><span>${porque(c)}</span></div>
    <div class="gv-sub">O que a IA achou no currículo</div>
    <div class="gv-r"><b>Ensino médio</b><span class="badge ${c.medio === 'médio' || c.medio === 'superior' ? 'ok' : 'bad'}">${c.medio === 'superior' ? 'superior em curso' : c.medio}</span></div>
    <div class="gv-r"><b>Escala 6x1</b><span class="badge ${c.escala ? 'ok' : 'bad'}">${c.escala ? 'disponível' : 'não topa'}</span></div>
    ${REQ.filter((r) => r.peso).map((r) => `<div class="gv-r"><b>${r.nome}</b><span class="n">${num(c.p[r.id] * r.peso / 10, 1)} / ${num(r.peso / 10, 1)}</span><div class="bar"><i style="width:${c.p[r.id] * 100}%"></i></div><q>${q[r.id]}</q></div>`).join('')}
    <div class="row" style="margin-top:16px"><b style="font-size:15px">Nota da IA</b><span class="sp"></span><b class="mono" style="font-size:22px;color:var(--acc)">${c.ok ? num(c.nota, 1) : '—'}</b></div>`;
  $('#gav').hidden = false;
  $('#gvX').onclick = () => ($('#gav').hidden = true);
}

function porque(c) {
  const pn = c.nome.split(' ')[0];
  if (!c.ok) return `Tirei ${pn} do ranking porque ${c.motivo === 'não topa escala 6x1' ? 'escreveu no currículo que não pode trabalhar em escala 6x1, e a vaga exige' : c.motivo === 'sem ensino médio' ? 'não tem ensino médio completo, que a vaga pede como obrigatório' : 'ainda está cursando o ensino médio, e a vaga pede completo'}. O resto do currículo eu guardei para outras vagas.`;
  const fortes = [], fracos = [];
  if (c.p.atend >= .8) fortes.push(`${exp(c).split(' · ')[0]} atendendo cliente na ${c.empresa}`); else if (!c.meses) fracos.push('é o primeiro emprego'); else fracos.push(`pouca experiência com atendimento (${exp(c).split(' · ')[0]})`);
  if (c.caixa) fortes.push('já operou caixa'); else fracos.push('não citou caixa');
  if (c.p.dist >= .8) fortes.push(`mora perto (${num(c.km, 1)} km)`); else if (c.p.dist < .4) fracos.push(`mora longe (${num(c.km, 1)} km)`);
  if (c.curso === 'sim') fortes.push('tem o curso de balconista'); else if (c.curso === 'cursando') fortes.push('está fazendo o curso de balconista');
  let t = `Dei ${num(c.nota, 1)} para ${pn}.`;
  if (fortes.length) t += ` Pesou a favor: ${fortes.join(', ').replace(/, ([^,]*)$/, ' e $1')}.`;
  if (fracos.length) t += ` Tirou ponto: ${fracos.join(', ').replace(/, ([^,]*)$/, ' e $1')}.`;
  if (c.pos <= 12) t += ' Está entre as 12 que eu chamaria primeiro.';
  return t;
}

/* ---------- funil e WhatsApp ---------- */
const DIAS = [['Qua', '07/01', ['09:00', '09:40', '10:20', '11:00']], ['Qui', '08/01', ['09:00', '09:40', '14:00', '14:40']], ['Sex', '09/01', ['09:00', '09:40', '10:20', '11:00']]];
const SLOTS = DIAS.flatMap(([d, dt, hs]) => hs.map((hh) => ({ d, dt, hh })));
const RESP = ['Posso sim! {s} fica ótimo', 'Oi! Pode ser {s}', 'Bom dia! Consigo {s}, obrigada', 'Pode marcar {s}', 'Oi, tudo bem? {s} eu consigo', 'Opa, {s} tá ótimo', 'Consigo sim, {s}', 'Oi! Quero sim. {s}', 'Pode ser {s}, obrigado pela oportunidade', '{s} pra mim é perfeito', 'Oi! Só consigo {s}', 'Posso! {s}'];

function kanban(fila) {
  const cols = [['rec', 'Recebidos', '#98a2b3'], ['pre', 'Pré-selecionados', '#a78bfa'], ['cha', 'Chamados no WhatsApp', '#25d366'], ['ent', 'Entrevista marcada', '#12b76a']];
  $('#kan').innerHTML = cols.map(([id, n, c]) => `<div class="col" id="c-${id}"><div class="col-h"><span class="bol" style="background:${c}"></span>${n}<span class="n">0</span></div></div>`).join('');
  const rec = $('#c-rec');
  rec.appendChild(h(`<div class="kc pilha">${200 - fila.length} currículos ficaram de fora</div>`));
  CAND.filter((c) => c.ok && !st.sel.has(c.i)).sort((a, b) => b.nota - a.nota).slice(0, 6).forEach((c) => rec.appendChild(card(c)));
  rec.querySelector('.n').textContent = 200 - fila.length;
  fila.forEach((c) => $('#c-pre').appendChild(card(c)));
  contar();
}
function card(c, extra = `<span class="nt">${num(c.nota, 1)}</span>`) {
  return h(`<div class="kc" data-i="${c.i}">${av(c)}<div style="min-width:0"><b>${c.nome}</b><small>${c.bairro} · ${num(c.km, 1)} km</small></div>${extra}</div>`);
}
function contar() {
  ['pre', 'cha', 'ent'].forEach((id) => { $(`#c-${id} .n`).textContent = $$(`#c-${id} .kc`).length; });
  $('#nCh').textContent = $$('#c-cha .kc').length + $$('#c-ent .kc').length;
  $('#nEnt').textContent = $$('#c-ent .kc').length;
}
function mover(c, col, extra) {
  const v = $(`.kc[data-i="${c.i}"]`); if (v) v.remove();
  const el = card(c, extra); $(`#c-${col}`).appendChild(el); contar(); return el;
}
function agenda() {
  $('#agenda').innerHTML = DIAS.map(([d, dt, hs]) => `<div class="dia"><b>${d} · ${dt}</b>${hs.map((hh) => `<div class="sl"><span class="h">${hh}</span><span class="q" data-s="${dt} ${hh}">livre</span></div>`).join('')}</div>`).join('');
}

const tela = () => $('#tela');
const barraSt = () => `<div class="status"><span>${hora(new Date())}</span><span class="ic"><svg width="17" height="11" viewBox="0 0 17 11"><rect x="0" y="7" width="3" height="4" rx="1" fill="#111"/><rect x="4.5" y="5" width="3" height="6" rx="1" fill="#111"/><rect x="9" y="2.5" width="3" height="8.5" rx="1" fill="#111"/><rect x="13.5" y="0" width="3" height="11" rx="1" fill="#111"/></svg><svg width="25" height="12" viewBox="0 0 25 12"><rect x=".5" y=".5" width="21" height="11" rx="3" stroke="#111" fill="none" opacity=".4"/><rect x="2" y="2" width="16" height="8" rx="2" fill="#111"/></svg></span></div>`;
function listaWa(fila) {
  tela().innerHTML = `${barraSt()}<div class="wa-top"><b>Conversas</b><span class="sp"></span><span class="badge" style="background:#e7fce9;color:#027a48">assistente de RH · IA</span></div><div class="wa-lista" id="wl"></div>`;
  if (!fila) $('#wl').innerHTML = `<div class="wa-vazio">${ICON.whats}<span>Os candidatos chamados aparecem aqui.</span></div>`;
}
function linha(c, txt, t, nova = false) {
  let el = $(`#wl .wl[data-i="${c.i}"]`);
  const html = `${av(c)}<div class="tx"><div><b>${c.nome}</b><span class="t ${nova ? 'nv' : ''}">${t}</span></div><div><p>${txt}</p>${nova ? '<span class="bd">1</span>' : ''}</div></div>`;
  if (!el) { el = h(`<div class="wl" data-i="${c.i}">${html}</div>`); $('#wl').prepend(el); } else { el.innerHTML = html; $('#wl').prepend(el); }
}
async function conversa(c, slot) {
  tela().innerHTML = `${barraSt()}<div class="wa-h">${av(c)}<div><b>${c.nome}</b><small>online · conversa com a assistente de RH</small></div></div><div class="wa-b" id="waB"></div><div class="wa-in"><div></div><i></i></div>`;
  const b = $('#waB');
  const m = (t, eu) => { const el = h(`<div class="wa-m ${eu ? 'eu' : ''}">${t}<span class="hr">${hora(new Date())}</span></div>`); b.appendChild(el); b.scrollTop = b.scrollHeight; };
  const pn = c.nome.split(' ')[0];
  const dig = async (ms) => { const d = h('<div class="wa-m" style="padding:9px 12px;color:#667085">digitando…</div>'); b.appendChild(d); b.scrollTop = b.scrollHeight; await sleep(ms); d.remove(); };
  m(`Oi, ${pn}! Sou a assistente do RH da Farmácia Vida Plena. Li seu currículo e você foi ${c.fem ? 'uma das selecionadas' : 'um dos selecionados'} para Atendente de farmácia na loja do Setor Oeste.`, true);
  await sleep(1100);
  m(`Você pode vir para uma conversa rápida? Tenho quarta (07/01) às 9h ou 10h20, ou quinta (08/01) às 14h.`, true);
  await sleep(1300);
  await dig(1300);
  m('Oi! Posso sim. Quanto é o salário? E é de domingo?', false);
  await dig(1500);
  m(`É CLT, R$ 1.980 mais vale-transporte, vale-alimentação e plano de saúde. A escala é 6x1, com uma folga por semana que pode cair no domingo, em rodízio. Qual horário fica melhor?`, true);
  await sleep(1100);
  await dig(1000);
  m('Fechou. Quarta às 9h', false);
  await dig(900);
  m(`Marcado: quarta, ${slot.dt}, às 9h. Rua 9, 1.140, Setor Oeste. Traga documento com foto e a carteira de trabalho. Na véspera eu te lembro por aqui.`, true);
  await sleep(900);
  m(c.fem ? 'Obrigada! Estarei lá' : 'Obrigado! Estarei lá', false);
  await sleep(1300);
}

async function chamar() {
  if (st.fase !== 'rank' || !st.sel.size) return;
  st.fase = 'chamando';
  $('#btChamar').classList.remove('pulsa'); $('#btChamar').disabled = true; $('#btChamar').innerHTML = '<span class="spin"></span><span>A IA está chamando no WhatsApp…</span>';
  const fila = CAND.filter((c) => st.sel.has(c.i)).sort((a, b) => b.nota - a.nota);
  aba('funil'); kanban(fila); agenda();
  $('#st').className = 'badge acc'; $('#st').innerHTML = '<span class="dot pulse"></span>a IA está conversando com os candidatos';
  await sleep(600);
  const slots = [...SLOTS];
  const marcar = (c, s, i) => {
    mover(c, 'ent', `<span class="hr">${s.d} ${s.hh}</span>`).classList.add('ok');
    const q = $(`.q[data-s="${s.dt} ${s.hh}"]`); q.classList.add('on'); q.textContent = c.nome.split(' ').slice(0, 2).join(' ');
    $('#agN').textContent = `${$$('.q.on').length} de ${fila.length}`;
  };
  // a primeira conversa aparece inteira
  const c0 = fila[0], s0 = slots.shift();
  mover(c0, 'cha', '<span class="nt">enviado</span>');
  await conversa(c0, s0);
  marcar(c0, s0);
  listaWa(true);
  linha(c0, '<span class="vv">✓✓</span>Marcado: quarta, 07/01, às 9h…', hora(new Date()));
  // as outras saem em sequência e as respostas chegam
  const resto = fila.slice(1);
  for (const c of resto) {
    mover(c, 'cha', '<span class="nt">enviado</span>');
    linha(c, `<span class="vv">✓✓</span>Oi, ${c.nome.split(' ')[0]}! Sou a assistente do RH…`, hora(new Date()));
    await sleep(320);
  }
  const ordem = [...resto].sort(() => rnd() - .5);
  for (const [k, c] of ordem.entries()) {
    await sleep(500 + rnd() * 700);
    const s = slots.shift();
    const r = RESP[k % RESP.length].replace('{s}', `${s.d === 'Qua' ? 'quarta' : s.d === 'Qui' ? 'quinta' : 'sexta'} ${s.hh.replace(':00', 'h').replace(':', 'h')}`);
    linha(c, r, hora(new Date()), true);
    await sleep(380);
    marcar(c, s);
    linha(c, `<span class="vv">✓✓</span>Marcado: ${s.d.toLowerCase()} ${s.dt} às ${s.hh}`, hora(new Date()));
  }
  st.fase = 'fim';
  $('#btChamar').innerHTML = `${ICON.check}<span>${fila.length} entrevistas marcadas</span>`;
  $('#st').className = 'badge ok'; $('#st').textContent = 'todos responderam · a IA fechou a agenda';
  toast(`A IA marcou ${fila.length} entrevistas entre quarta e sexta`, ICON.spark);
}

function aba(a) {
  if (a === 'funil' && st.fase === 'vazio') { toast('Suba os currículos primeiro', ICON.file); return; }
  $$('#abas button').forEach((b) => b.classList.toggle('on', b.dataset.a === a));
  $('#aRank').hidden = a !== 'rank'; $('#aFunil').hidden = a !== 'funil';
  if (a === 'funil' && !$('#kan').children.length) { kanban(CAND.filter((c) => st.sel.has(c.i))); agenda(); }
}

$('#btSubir').onclick = subir;
$('#drop').addEventListener('dragover', (e) => e.preventDefault());
$('#drop').addEventListener('drop', (e) => { e.preventDefault(); subir(); });
$('#btChamar').onclick = chamar;
$$('#abas button').forEach((b) => b.onclick = () => aba(b.dataset.a));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#gav').hidden = true; });
reqs(); listaWa();
