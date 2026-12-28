import { $, $$, sleep, num, h, type, toast, ICON } from '/assets/lab.js';

// Os pontos do corpo (17 do padrão COCO) foram extraídos quadro a quadro dos vídeos reais; aqui o navegador
// desenha o esqueleto, mede os ângulos e dá a nota de cada repetição em sincronia com o vídeo.
const ARESTAS = [[5, 6], [5, 7], [7, 9], [6, 8], [8, 10], [5, 11], [6, 12], [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [0, 5], [0, 6]];
const CAIXA_CM = 60;
const ESCALA_SALTO = 0.85; // a caixa medida no vídeo bate com 60 cm usando este fator sobre a altura padrão do corpo

const ALUNOS = [
  { id: 'agachamento', nome: 'Rafael Lima', ini: 'RL', g: ['#bae6fd', '#38bdf8', '#082f49'], treino: 'Treino A · Pernas em casa', desc: 'Emagrecimento · 3x por semana · treina em casa com elástico', ex: 'Agachamento com elástico', curto: 'Agachamento', plano: ['Agachamento', 'Afundo', 'Ponte de glúteo', 'Prancha'], seg: 12.4, tipo: 'agachamento', vista: 'lado' },
  { id: 'goblet', nome: 'Camila Rocha', ini: 'CR', g: ['#fbcfe8', '#f472b6', '#500724'], treino: 'Treino B · Pernas', desc: 'Hipertrofia · 4x por semana · academia', ex: 'Agachamento goblet 16 kg', curto: 'Goblet 16 kg', plano: ['Goblet 16 kg', 'Stiff', 'Cadeira extensora', 'Panturrilha'], seg: 12.2, tipo: 'agachamento', vista: 'frente' },
  { id: 'flexao', nome: 'Diego Martins', ini: 'DM', g: ['#fde68a', '#f59e0b', '#451a03'], treino: 'Treino C · Peito e tríceps', desc: 'Condicionamento · 5x por semana · treina ao ar livre', ex: 'Flexão de braço', curto: 'Flexão', plano: ['Flexão', 'Mergulho no banco', 'Prancha lateral', 'Burpee'], seg: 19.5, tipo: 'flexao', vista: 'lado' },
  { id: 'salto', nome: 'Júlia Prado', ini: 'JP', g: ['#d9f99d', '#84cc16', '#1a2e05'], treino: 'Treino D · Potência', desc: 'Preparação para corrida · 4x por semana', ex: 'Salto na caixa 60 cm', curto: 'Salto na caixa', plano: ['Salto na caixa', 'Afundo com salto', 'Kettlebell swing', 'Sprint'], seg: 13.7, tipo: 'salto', vista: 'lado' },
];
const estado = Object.fromEntries(ALUNOS.map((a) => [a.id, { fase: 'espera', reps: [], dados: null }]));
let atual = ALUNOS[0];
let dados = null; // json do vídeo atual
let vistas = 0; // reps já anunciadas
let rodando = false;

const video = $('#video'), cv = $('#esq'), ctx = cv.getContext('2d');
const gcv = $('#graf'), gctx = gcv.getContext('2d');

// ---------- métricas ----------
const ang = (a, b, c) => {
  const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
  const d = Math.hypot(...v1) * Math.hypot(...v2) || 1;
  return (Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / d))) * 180) / Math.PI;
};
const P = (f, i) => { const p = dados.pontos[f][i]; return [p[0] * 0.8, p[1], p[2]]; }; // proporção real 4:5
const lado = () => {
  const esq = dados.pontos.reduce((s, k) => s + k[11][2] + k[13][2] + k[5][2], 0);
  const dir = dados.pontos.reduce((s, k) => s + k[12][2] + k[14][2] + k[6][2], 0);
  return esq >= dir ? { o: 5, c: 7, p: 9, q: 11, j: 13, t: 15 } : { o: 6, c: 8, p: 10, q: 12, j: 14, t: 16 };
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = (v) => Math.round(v * 10) / 10;

function analisar() {
  const L = lado();
  const fps = dados.fps;
  if (dados.tipo === 'salto') {
    const ss = dados.saltos.filter((s) => s.altura_quadril_cm > 15);
    const alts = ss.map((s) => s.altura_quadril_cm * ESCALA_SALTO);
    const melhor = Math.max(...alts);
    return ss.map((s, i) => {
      const alt = alts[i];
      let nota = 10; const obs = [];
      if (alt < melhor * 0.9) { nota -= clamp(((melhor * 0.9 - alt) / melhor) * 12, 0.4, 2); obs.push('impulsão menor que o melhor salto'); }
      if (s.amortecimento > 120) { nota -= 2; obs.push('aterrissou de perna dura'); }
      const quadM = dados.pontos[s.i1] ? Math.abs(dados.pontos[s.i1][11][1] - dados.pontos[s.i1][12][1]) : 0;
      if (quadM > 0.03) { nota -= 0.6; obs.push('quadril torto na chegada'); }
      if (!obs.length) obs.push(i === alts.indexOf(melhor) ? 'melhor salto da série' : 'chegou macio e estável');
      return { n: i + 1, t0: s.t0, tb: s.tp, t1: s.t1, alt: r1(alt), voo: s.voo_s, amort: Math.round(s.amortecimento), nota: r1(clamp(nota, 5, 10)), obs };
    });
  }
  const reps = dados.reps.map((r, i) => {
    const descida = (r.ib - r.i0) / fps, subida = (r.i1 - r.ib) / fps;
    const out = { n: i + 1, t0: r.t0, tb: r.tb, t1: r.t1, min: Math.round(r.minimo), descida: r1(descida), subida: r1(subida) };
    let nota = 10; const obs = [];
    if (dados.tipo === 'agachamento' && atual.vista === 'lado') {
      const tr = (k) => { const o = P(k, L.o), q = P(k, L.q); return Math.abs((Math.atan2(o[0] - q[0], q[1] - o[1]) * 180) / Math.PI); };
      out.tronco = Math.round(tr(r.ib));
      if (r.minimo > 90) { nota -= clamp((r.minimo - 90) / 6, 0.5, 3); obs.push('faltou chegar no paralelo'); }
      if (descida < 1.2) { nota -= 1; obs.push('desceu rápido'); }
      if (out.tronco > 48) { nota -= clamp((out.tronco - 48) / 6, 0.5, 2); obs.push('tronco inclinado à frente'); }
    } else if (dados.tipo === 'agachamento') {
      const jd = Math.abs(P(r.ib, 13)[0] - P(r.ib, 14)[0]), td = Math.abs(P(r.ib, 15)[0] - P(r.ib, 16)[0]) || 1;
      out.joelhos = Math.round((jd / td) * 100);
      const coxa = Math.hypot(P(r.ib, 11)[0] - P(r.ib, 13)[0], P(r.ib, 11)[1] - P(r.ib, 13)[1]) || 1;
      out.simetria = Math.round((Math.abs(P(r.ib, 11)[1] - P(r.ib, 12)[1]) / coxa) * 100);
      if (r.minimo > 92) { nota -= clamp((r.minimo - 92) / 5, 0.4, 2.5); obs.push('pode descer um pouco mais'); }
      if (descida < 0.9) { nota -= clamp((0.9 - descida) * 4, 0.4, 1.6); obs.push('descida rápida, sem controle'); }
      if (out.joelhos < 95) { nota -= clamp((95 - out.joelhos) / 6, 0.5, 2); obs.push('joelho entrando'); }
      if (out.simetria > 12) { nota -= 0.8; obs.push('quadril desnivelado'); }
    } else {
      out.ritmo = r1((r.i1 - r.i0) / fps);
      if (r.minimo > 82) { nota -= clamp(((r.minimo - 82) / 10) * 1.6, 0.3, 2.5); obs.push(r.minimo > 88 ? 'desceu pouco' : 'faltou um pouco de amplitude'); }
      if (descida < 0.9) { nota -= 0.8; obs.push('desceu rápido'); }
    }
    out.nota = r1(clamp(nota, 5, 10));
    out.obs = obs.length ? obs : ['boa execução'];
    return out;
  });
  // queda de velocidade: subida das 2 últimas contra as 2 primeiras
  if (reps.length >= 2) {
    const m = (a) => a.reduce((s, r) => s + r.subida, 0) / a.length;
    const k = Math.min(2, Math.floor(reps.length / 2));
    const q = 1 - m(reps.slice(0, k)) / m(reps.slice(-k));
    reps.queda = q;
    if (q > 0.18) { const u = reps[reps.length - 1]; if (!u.obs.includes('subida mais lenta')) { u.obs = u.obs.filter((o) => o !== 'boa execução'); u.obs.push('subida mais lenta: fadiga'); u.nota = r1(Math.max(5, u.nota - 0.6)); } }
  }
  return reps;
}

// ---------- esqueleto ----------
function quadro(t) {
  const f = clamp(t * dados.fps, 0, dados.quadros - 1);
  const a = Math.floor(f), b = Math.min(dados.quadros - 1, a + 1), k = f - a;
  return dados.pontos[a].map((p, i) => { const q = dados.pontos[b][i]; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, Math.min(p[2], q[2])]; });
}
function desenhar(t) {
  const W = cv.width, H = cv.height, dpr = W / cv.clientWidth;
  ctx.clearRect(0, 0, W, H);
  if (!dados) return;
  const K = quadro(t).map((p) => [p[0] * W, p[1] * H, p[2]]);
  const ok = (i) => K[i][2] > 0.35;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // linhas
  for (const [i, j] of ARESTAS) {
    if (!ok(i) || !ok(j)) continue;
    ctx.strokeStyle = 'rgba(180,240,60,.22)';
    ctx.lineWidth = 9 * dpr;
    ctx.beginPath(); ctx.moveTo(K[i][0], K[i][1]); ctx.lineTo(K[j][0], K[j][1]); ctx.stroke();
    ctx.strokeStyle = '#d6ff7a';
    ctx.lineWidth = 3 * dpr;
    ctx.beginPath(); ctx.moveTo(K[i][0], K[i][1]); ctx.lineTo(K[j][0], K[j][1]); ctx.stroke();
  }
  for (let i = 5; i < 17; i++) {
    if (!ok(i)) continue;
    ctx.fillStyle = '#05070a';
    ctx.beginPath(); ctx.arc(K[i][0], K[i][1], 5.2 * dpr, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(K[i][0], K[i][1], 3.2 * dpr, 0, 7); ctx.fill();
  }
  // articulação medida
  const L = lado();
  const tri = dados.tipo === 'flexao' ? [L.o, L.c, L.p] : dados.tipo === 'salto' ? [L.q, L.j, L.t] : atual.vista === 'frente' ? null : [L.q, L.j, L.t];
  if (tri && tri.every(ok)) {
    const [A, B, C] = tri.map((i) => K[i]);
    const v = ang([A[0] / W * 0.8, A[1] / H], [B[0] / W * 0.8, B[1] / H], [C[0] / W * 0.8, C[1] / H]);
    const a1 = Math.atan2(A[1] - B[1], A[0] - B[0]), a2 = Math.atan2(C[1] - B[1], C[0] - B[0]);
    let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const bom = dados.tipo === 'salto' ? true : v <= (dados.tipo === 'flexao' ? 88 : 92);
    ctx.fillStyle = bom ? 'rgba(180,240,60,.28)' : 'rgba(253,176,34,.25)';
    ctx.strokeStyle = bom ? '#b4f03c' : '#fdb022';
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.arc(B[0], B[1], 30 * dpr, a1, a1 + d, d < 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    const mid = a1 + d / 2, lx = B[0] - Math.cos(mid) * 52 * dpr, ly = B[1] - Math.sin(mid) * 52 * dpr;
    rotulo(`${Math.round(v)}°`, lx, ly, dpr, bom);
  }
  const emRep = estado[atual.id].reps.some((r) => t >= r.t0 - 0.1 && t <= r.t1 + 0.1);
  if (atual.vista === 'frente' && emRep && [13, 14, 15, 16].every(ok)) {
    // linhas de alinhamento joelho x pé
    for (const [j, p] of [[13, 15], [14, 16]]) {
      ctx.setLineDash([5 * dpr, 5 * dpr]);
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath(); ctx.moveTo(K[p][0], K[p][1]); ctx.lineTo(K[p][0], K[j][1] - 40 * dpr); ctx.stroke();
      ctx.setLineDash([]);
    }
    const jd = Math.abs(K[13][0] - K[14][0]), td = Math.abs(K[15][0] - K[16][0]) || 1;
    const r = Math.round((jd / td) * 100);
    rotulo(`joelhos ${r}%`, (K[13][0] + K[14][0]) / 2, Math.min(K[13][1], K[14][1]) - 26 * dpr, dpr, r >= 95);
  }
  if (dados.tipo === 'salto') {
    // linha da caixa e altura do quadril
    const q = (K[11][1] + K[12][1]) / 2, x = (K[11][0] + K[12][0]) / 2;
    const base = baseQuadril(t);
    if (base && base - q > 12 * dpr) {
      ctx.strokeStyle = 'rgba(125,211,252,.9)';
      ctx.setLineDash([4 * dpr, 4 * dpr]);
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath(); ctx.moveTo(x + 40 * dpr, base); ctx.lineTo(x + 40 * dpr, q); ctx.stroke();
      ctx.setLineDash([]);
      const cm = ((base - q) / H) * (1 / dados.cm_px_n) * ESCALA_SALTO;
      rotulo(`${Math.round(cm)} cm`, x + 74 * dpr, (base + q) / 2, dpr, true, '#7dd3fc');
    }
  }
}
function rotulo(t, x, y, dpr, bom, cor) {
  ctx.font = `700 ${13 * dpr}px Geist, system-ui`;
  const w = ctx.measureText(t).width + 14 * dpr, hh = 22 * dpr;
  ctx.fillStyle = 'rgba(5,7,10,.78)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - hh / 2, w, hh, 7 * dpr); ctx.fill();
  ctx.fillStyle = cor || (bom ? '#b4f03c' : '#fdb022');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(t, x, y + 0.5 * dpr);
}
function baseQuadril(t) {
  // quadril parado de pé antes do salto em curso
  const f = Math.floor(t * dados.fps);
  const s = dados.saltos.find((s) => f >= s.i0 - 2 && f <= s.i1 + 3 && s.altura_quadril_cm > 15);
  if (!s) return null;
  const ini = Math.max(0, s.i0 - 6);
  const ys = dados.pontos.slice(ini, s.i0 + 1).map((k) => (k[11][1] + k[12][1]) / 2).sort((a, b) => a - b);
  return ys[Math.floor(ys.length / 2)] * cv.height;
}

// ---------- gráfico ----------
function serie() {
  if (dados.tipo !== 'salto') return dados.angulo;
  const b = dados.pontos.map((k) => (k[11][1] + k[12][1]) / 2);
  const base = Math.max(...b.slice(0, 5));
  // altura do quadril acima da posição de pé inicial, em cm
  return b.map((y) => Math.max(0, (base - y) / dados.cm_px_n * ESCALA_SALTO));
}
let SERIE = [];
function grafico(t) {
  const W = gcv.width, H = gcv.height, dpr = W / gcv.clientWidth;
  gctx.clearRect(0, 0, W, H);
  if (!dados) return;
  const salto = dados.tipo === 'salto';
  const pl = 40 * dpr, pr = 14 * dpr, pt = 14 * dpr, pb = 24 * dpr;
  const [y0, y1] = salto ? [0, 110] : [40, 180];
  const X = (i) => pl + (i / (SERIE.length - 1)) * (W - pl - pr);
  const Y = (v) => salto ? H - pb - ((v - y0) / (y1 - y0)) * (H - pt - pb) : pt + ((v - y0) / (y1 - y0)) * (H - pt - pb);
  gctx.font = `${11 * dpr}px Geist, system-ui`;
  gctx.fillStyle = '#5d6878';
  gctx.textAlign = 'right'; gctx.textBaseline = 'middle';
  const marcas = salto ? [0, 30, 60, 90] : [60, 90, 120, 150, 180];
  for (const m of marcas) {
    gctx.strokeStyle = '#18202a'; gctx.lineWidth = 1;
    gctx.beginPath(); gctx.moveTo(pl, Y(m)); gctx.lineTo(W - pr, Y(m)); gctx.stroke();
    gctx.fillText(salto ? `${m}` : `${m}°`, pl - 8 * dpr, Y(m));
  }
  // faixas das repetições concluídas
  const fps = dados.fps;
  for (const r of estado[atual.id].reps) {
    if (r.t1 > t) continue;
    const a = X(r.t0 * fps), b = X(r.t1 * fps);
    gctx.fillStyle = r.nota >= 8.5 ? 'rgba(180,240,60,.07)' : 'rgba(253,176,34,.08)';
    gctx.fillRect(a, pt, b - a, H - pt - pb);
    gctx.fillStyle = r.nota >= 8.5 ? '#b4f03c' : '#fdb022';
    gctx.textAlign = 'center';
    gctx.font = `600 ${11 * dpr}px Geist, system-ui`;
    gctx.fillText(`${r.n} · ${num(r.nota, 1)}`, (a + b) / 2, H - 9 * dpr);
  }
  // referência
  const ref = salto ? CAIXA_CM : 90;
  gctx.setLineDash([4 * dpr, 4 * dpr]);
  gctx.strokeStyle = '#8b96a7'; gctx.lineWidth = 1 * dpr;
  gctx.beginPath(); gctx.moveTo(pl, Y(ref)); gctx.lineTo(W - pr, Y(ref)); gctx.stroke();
  gctx.setLineDash([]);
  // curva até o tempo atual
  const fim = Math.min(SERIE.length - 1, Math.floor(t * fps));
  if (fim < 1) return;
  const grad = gctx.createLinearGradient(0, pt, 0, H - pb);
  grad.addColorStop(0, 'rgba(180,240,60,.25)'); grad.addColorStop(1, 'rgba(180,240,60,0)');
  gctx.beginPath();
  for (let i = 0; i <= fim; i++) { const x = X(i), y = Y(clamp(SERIE[i], y0, y1)); i ? gctx.lineTo(x, y) : gctx.moveTo(x, y); }
  gctx.strokeStyle = '#b4f03c'; gctx.lineWidth = 2.2 * dpr; gctx.stroke();
  gctx.lineTo(X(fim), salto ? H - pb : pt); gctx.lineTo(X(0), salto ? H - pb : pt); gctx.closePath();
  gctx.fillStyle = salto ? grad : 'rgba(180,240,60,.05)'; gctx.fill();
  const cx = X(fim), cy = Y(clamp(SERIE[fim], y0, y1));
  gctx.fillStyle = '#b4f03c';
  gctx.beginPath(); gctx.arc(cx, cy, 4.5 * dpr, 0, 7); gctx.fill();
  gctx.fillStyle = 'rgba(180,240,60,.25)';
  gctx.beginPath(); gctx.arc(cx, cy, 9 * dpr, 0, 7); gctx.fill();
}

// ---------- tela ----------
function tamanho() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  for (const c of [cv, gcv]) { c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr); }
  if (dados && (rodando || estado[atual.id].fase === 'pronto')) { desenhar(video.currentTime); grafico(estado[atual.id].fase === 'pronto' && !rodando ? 1e9 : video.currentTime); }
}
addEventListener('resize', tamanho);

const tipoTxt = { agachamento: { g: 'Ângulo do joelho', leg: 'joelho', ref: 'paralelo (90°)', kp: 'Profundidade', kps: 'ângulo do joelho no fundo' },
  flexao: { g: 'Ângulo do cotovelo', leg: 'cotovelo', ref: '90° no fundo', kp: 'Amplitude', kps: 'ângulo do cotovelo no fundo' },
  salto: { g: 'Altura do quadril', leg: 'quadril (cm)', ref: 'caixa de 60 cm', kp: 'Altura média', kps: 'subida do quadril' } };

function cabecalhos() {
  const t = atual.tipo;
  const cols = t === 'salto' ? ['#', 'Altura', 'Voo', 'Aterrissagem', 'Nota', 'Observação']
    : t === 'flexao' ? ['#', 'Cotovelo', 'Descida', 'Subida', 'Ritmo', 'Nota', 'Observação']
      : atual.vista === 'frente' ? ['#', 'Joelho', 'Descida', 'Subida', 'Abertura joelhos', 'Nota', 'Observação']
        : ['#', 'Joelho', 'Descida', 'Subida', 'Tronco', 'Nota', 'Observação'];
  $('#thead').innerHTML = `<tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>`;
}
function linha(r) {
  const nt = `<td class="nt ${r.nota >= 8.5 ? 'ok' : 'warn'} num">${num(r.nota, 1)}</td><td class="obs">${r.obs.join(', ')}</td>`;
  if (atual.tipo === 'salto') return `<td class="num">${r.n}</td><td class="num">${num(r.alt, 0)} cm</td><td class="num">${num(r.voo, 2)} s</td><td class="num">${r.amort}°</td>${nt}`;
  const extra = atual.tipo === 'flexao' ? `${num(r.ritmo, 1)} s` : atual.vista === 'frente' ? `${r.joelhos}%` : `${r.tronco}°`;
  return `<td class="num">${r.n}</td><td class="num">${r.min}°</td><td class="num">${num(r.descida, 1)} s</td><td class="num">${num(r.subida, 1)} s</td><td class="num">${extra}</td>${nt}`;
}
function tabela(ate = Infinity) {
  const rs = estado[atual.id].reps.filter((r) => r.t1 <= ate);
  $('#tbody').innerHTML = rs.length ? rs.map((r) => `<tr>${linha(r)}</tr>`).join('') : `<tr class="vaz"><td colspan="7">${estado[atual.id].fase === 'espera' ? 'Aguardando o vídeo da série' : 'Lendo a primeira repetição…'}</td></tr>`;
}
function kpis(ate = Infinity) {
  const st = estado[atual.id];
  const rs = st.reps.filter((r) => r.t1 <= ate);
  const tt = tipoTxt[atual.tipo];
  $('#kProfL').textContent = tt.kp; $('#kProfS').textContent = tt.kps;
  $('#kReps').textContent = rs.length;
  $('#kRepsS').textContent = atual.tipo === 'salto' ? 'saltos na série' : 'da série';
  const media = rs.length ? rs.reduce((s, r) => s + r.nota, 0) / rs.length : null;
  $('#kNota').textContent = media ? num(media, 1) : '–';
  $('#kNota').className = 'num ' + (media ? (media >= 8.5 ? 'ok' : 'warn') : '');
  if (atual.tipo === 'salto') {
    $('#kProf').textContent = rs.length ? `${num(rs.reduce((s, r) => s + r.alt, 0) / rs.length, 0)} cm` : '–';
    $('#kVelL').textContent = 'Melhor salto';
    $('#kVel').textContent = rs.length ? `${num(Math.max(...rs.map((r) => r.alt)), 0)} cm` : '–';
    $('#kVelS').textContent = 'subida do quadril';
  } else {
    $('#kProf').textContent = rs.length ? `${num(rs.reduce((s, r) => s + r.min, 0) / rs.length, 0)}°` : '–';
    $('#kVelL').textContent = 'Queda de velocidade';
    const q = rs.length === st.reps.length && st.reps.queda !== undefined ? st.reps.queda : null;
    $('#kVel').textContent = q === null ? '–' : q > 0.03 ? `${num(q * 100, 0)}%` : 'sem queda';
    $('#kVel').className = 'num ' + (q !== null && q > 0.18 ? 'warn' : '');
    $('#kVelS').textContent = 'primeiras x últimas subidas';
  }
}

function telaAluno() {
  const a = atual, st = estado[a.id];
  $('#pAv').textContent = a.ini;
  $('#pAv').style.cssText = `background:linear-gradient(135deg,${a.g[0]},${a.g[1]});color:${a.g[2]}`;
  $('#pNome').textContent = a.nome;
  $('#pDesc').textContent = `${a.treino} · ${a.desc}`;
  const sts = { espera: ['', 'treinando agora'], enviando: ['acc', 'enviando vídeo'], analisando: ['acc', 'IA analisando'], pronto: ['ok', 'série analisada'] };
  const [c, t] = sts[st.fase];
  $('#pSt').className = `badge ${c}`;
  $('#pSt').innerHTML = `<span class="dot${st.fase === 'analisando' ? ' pulse' : ''}"></span>${t}`;
  const tt = tipoTxt[a.tipo];
  $('#cTit').textContent = `Retorno para ${a.nome.split(' ')[0]}`;
  $('.ao-vivo').lastChild.textContent = st.fase === 'pronto' ? 'Análise pronta' : 'IA analisando';
  $('#gTit').textContent = tt.g; $('#gLeg').textContent = tt.leg; $('#gRef').textContent = tt.ref;
  // app
  $('.app-oi').textContent = `Bom dia, ${a.nome.split(' ')[0]}`;
  $('.app-t').textContent = a.treino.split(' · ')[1] ? `${a.treino}` : a.treino;
  $('#chips').innerHTML = a.plano.map((p, i) => `<button class="${i === 0 ? 'on' : ''}">${i === 0 && st.fase === 'pronto' ? `<span class="ck">${ICON.check}</span>` : ''}${p}</button>`).join('');
  const feitos = st.fase === 'pronto' ? 1 : 0;
  $('#anelN').textContent = `${feitos}/4`;
  $('#anelPr').style.strokeDashoffset = 113.1 * (1 - feitos / 4);
  cabecalhos();
  fila();
}

function fila() {
  $('#fila').innerHTML = ALUNOS.map((a) => {
    const st = estado[a.id];
    const media = st.reps.length ? st.reps.reduce((s, r) => s + r.nota, 0) / st.reps.length : 0;
    const s = st.fase === 'pronto' ? `<b class="${media >= 8.5 ? 'ok' : 'warn'} num">${num(media, 1)}</b>` : st.fase === 'espera' ? '<span class="f-st">na fila</span>' : '<span class="f-st ac"><span class="dot pulse"></span>analisando</span>';
    return `<button class="f-it ${a === atual ? 'on' : ''}" data-id="${a.id}"><span class="avatar" style="background:linear-gradient(135deg,${a.g[0]},${a.g[1]});color:${a.g[2]}">${a.ini}</span><span class="f-t"><b>${a.nome}</b><small>${a.curto}</small></span>${s}</button>`;
  }).join('');
}
$('#fila').addEventListener('click', (e) => {
  const b = e.target.closest('.f-it');
  if (!b || rodando) { if (rodando) toast('Espere a análise desta série terminar', ICON.alert); return; }
  trocar(ALUNOS.find((a) => a.id === b.dataset.id));
});

async function carregar(a) {
  const r = await fetch(`media/${a.id}.json`);
  const d = await r.json();
  if (d.tipo === 'salto') d.cm_px_n = 1 / (d.cm_px * 720); // cm por fração da altura do vídeo (720 px)
  return d;
}

async function trocar(a) {
  atual = a;
  const st = estado[a.id];
  video.pause();
  video.src = `media/${a.id}.mp4`;
  video.poster = `media/${a.id}.jpg`;
  dados = st.dados || (st.dados = await carregar(a));
  if (!st.reps.length) st.reps = analisar();
  SERIE = serie();
  vistas = st.fase === 'pronto' ? st.reps.length : 0;
  telaAluno();
  $('#sheet').hidden = true;
  $('#hudNota').hidden = true;
  $('#repN').textContent = st.fase === 'pronto' ? st.reps.length : 0;
  $('#repL').textContent = a.tipo === 'salto' ? 'saltos' : 'reps';
  $('#barra').style.width = '0';
  $('#fase').textContent = st.fase === 'pronto' ? 'Analisado' : 'Pronta';
  $('#fase').className = 'fase';
  repsApp(st.fase === 'pronto' ? Infinity : -1);
  tabela(st.fase === 'pronto' ? Infinity : -1);
  kpis(st.fase === 'pronto' ? Infinity : -1);
  ctx.clearRect(0, 0, cv.width, cv.height);
  tamanho();
  if (st.fase === 'pronto') { grafico(dados.quadros / dados.fps); video.currentTime = 0; envioUI('refazer'); coach(true); }
  else { gctx.clearRect(0, 0, gcv.width, gcv.height); envioUI('inicio'); coachVazio(); }
  $('#dicaT').textContent = a.tipo === 'salto' ? 'Grave de lado, com a caixa inteira no quadro.' : a.vista === 'frente' ? 'Grave de frente, na altura do quadril, com os pés no quadro.' : 'Apoie o celular de lado, com o corpo inteiro no quadro.';
}

function repsApp(ate) {
  const rs = estado[atual.id].reps;
  const n = Math.max(rs.length, 3);
  const vis = rs.length > 6 ? rs.slice(-6) : rs;
  $('#reps').innerHTML = (rs.length > 6 ? vis : Array.from({ length: n }, (_, i) => rs[i])).map((r) => {
    if (!r || r.t1 > ate) return `<div class="rep vaz"><small>${r ? `${atual.tipo === 'salto' ? 'salto' : 'rep'} ${r.n}` : ''}</small><b>–</b></div>`;
    return `<div class="rep ${r.nota >= 8.5 ? 'ok' : 'warn'}"><small>${atual.tipo === 'salto' ? 'salto' : 'rep'} ${r.n}</small><b class="num">${num(r.nota, 1)}</b></div>`;
  }).join('');
}

// ---------- envio do vídeo (o que o aluno faz no app) ----------
function envioUI(fase, extra = {}) {
  const el = $('#envio');
  el.className = 'envio ' + fase;
  if (fase === 'inicio') {
    el.innerHTML = `<div class="env-c"><div class="env-i">${ICON.camera}</div><b>${atual.curto}</b><small>${atual.tipo === 'salto' ? 'série de 5 saltos' : 'série 1 de 3'}</small><button class="env-b" id="btEnviar">Enviar vídeo da série</button></div>`;
    $('#btEnviar').onclick = galeria;
  } else if (fase === 'enviando') {
    el.innerHTML = `<div class="env-c"><div class="env-anel"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" class="tr"/><circle cx="32" cy="32" r="28" class="pr" id="envPr"/></svg><span class="num" id="envPct">0%</span></div><b id="envT">Enviando vídeo</b><small id="envS">${num(atual.seg, 1)} s · ${num(atual.seg * 0.42, 1)} MB</small></div>`;
  } else if (fase === 'lendo') {
    el.innerHTML = `<div class="scan"></div><div class="env-c baixo"><b>Lendo o movimento</b><small class="num" id="lendoN">0 de ${dados.quadros} quadros</small></div>`;
  } else if (fase === 'refazer') {
    el.innerHTML = `<button class="env-re" id="btRever">${ICON.play}<span>Ver análise de novo</span></button>`;
    $('#btRever').onclick = () => tocar();
  } else el.innerHTML = '';
}

function galeria() {
  const sh = $('#sheet');
  sh.hidden = false;
  sh.className = 'sheet gal';
  const outros = ALUNOS.filter((a) => a !== atual).slice(0, 2);
  sh.innerHTML = `<div class="gal-h"><b>Escolher vídeo</b><span class="muted">Recentes</span></div>
    <div class="gal-g">
      <button class="gal-v novo" id="galV" style="background-image:url(media/${atual.id}.jpg)"><span class="dur num">0:${String(Math.round(atual.seg)).padStart(2, '0')}</span><span class="hoje">agora</span></button>
      ${outros.map((o) => `<div class="gal-v vel" style="background-image:url(media/${o.id}.jpg)"><span class="dur num">ontem</span></div>`).join('')}
      <div class="gal-v vel vz"></div><div class="gal-v vel vz"></div><div class="gal-v vel vz"></div>
    </div>`;
  $('#galV').onclick = enviar;
}

async function enviar() {
  const st = estado[atual.id];
  $('#sheet').hidden = true;
  rodando = true;
  st.fase = 'enviando';
  telaAluno();
  envioUI('enviando');
  tabela(-1);
  $('#cBadge').textContent = 'recebendo vídeo';
  const C = 175.9;
  const t0 = performance.now(), dur = 1700;
  await new Promise((ok) => {
    const passo = () => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      const e = 1 - Math.pow(1 - k, 2);
      $('#envPr').style.strokeDashoffset = C * (1 - e);
      $('#envPct').textContent = `${Math.round(e * 100)}%`;
      k < 1 ? requestAnimationFrame(passo) : ok();
    };
    passo();
  });
  $('#envT').textContent = 'Vídeo recebido';
  await sleep(350);
  st.fase = 'analisando';
  telaAluno();
  envioUI('lendo');
  $('#cBadge').textContent = 'IA lendo o movimento';
  const t1 = performance.now(), d2 = 1500;
  await new Promise((ok) => {
    const passo = () => {
      const k = Math.min(1, (performance.now() - t1) / d2);
      const el = $('#lendoN');
      if (el) el.textContent = `${num(Math.round(k * dados.quadros))} de ${num(dados.quadros)} quadros · 17 pontos do corpo`;
      k < 1 ? requestAnimationFrame(passo) : ok();
    };
    passo();
  });
  tocar();
}

async function tocar() {
  const st = estado[atual.id];
  rodando = true;
  if (st.fase !== 'pronto') { st.fase = 'analisando'; telaAluno(); }
  envioUI('nada');
  $('#sheet').hidden = true;
  $('#hudNota').hidden = true;
  vistas = 0;
  $('#repN').textContent = 0;
  repsApp(-1);
  tabela(-1);
  kpis(-1);
  video.currentTime = 0;
  try { await video.play(); } catch { video.muted = true; await video.play(); }
  laco();
}

function faseAtual(t) {
  const rs = estado[atual.id].reps;
  const r = rs.find((r) => t >= r.t0 && t <= r.t1);
  if (!r) return ['Em pé', ''];
  if (atual.tipo === 'salto') return t < r.tb ? ['No ar', 'voo'] : ['Aterrissando', 'sobe'];
  return t < r.tb ? ['Descendo', 'desce'] : ['Subindo', 'sobe'];
}

function laco() {
  const t = video.currentTime;
  desenhar(t);
  grafico(t);
  $('#barra').style.width = `${(t / (video.duration || 1)) * 100}%`;
  const [ft, fc] = faseAtual(t);
  const fe = $('#fase');
  if (fe.textContent !== ft) { fe.textContent = ft; fe.className = 'fase ' + fc; }
  const rs = estado[atual.id].reps;
  const novas = rs.filter((r) => r.t1 <= t).length;
  if (novas > vistas) {
    vistas = novas;
    const r = rs[novas - 1];
    const b = $('#repN'); b.textContent = novas; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
    const hn = $('#hudNota');
    hn.hidden = false;
    hn.className = `hud-nota ${r.nota >= 8.5 ? 'ok' : 'warn'}`;
    hn.innerHTML = `<b class="num">${num(r.nota, 1)}</b><small>${r.obs[0]}</small>`;
    hn.style.animation = 'none'; void hn.offsetWidth; hn.style.animation = '';
    repsApp(t);
    tabela(t);
    const tr = $('#tbody tr:last-child'); if (tr) tr.classList.add('novo');
    kpis(t);
    $('#tQuadros').textContent = `${num(Math.floor(t * dados.fps))} quadros lidos`;
  }
  if (!video.paused && !video.ended) { $('#tQuadros').textContent = `${num(Math.floor(t * dados.fps))} quadros lidos`; requestAnimationFrame(laco); }
  else fim();
}

async function fim() {
  const st = estado[atual.id];
  const rs = st.reps;
  rodando = false;
  kpis(Infinity); tabela(Infinity); repsApp(Infinity);
  $('#fase').textContent = 'Analisado'; $('#fase').className = 'fase';
  const jaPronto = st.fase === 'pronto';
  st.fase = 'pronto';
  telaAluno();
  const media = rs.reduce((s, r) => s + r.nota, 0) / rs.length;
  const sh = $('#sheet');
  sh.hidden = false;
  sh.className = 'sheet';
  sh.innerHTML = `<div class="sh-t"><div class="sh-n num ${media >= 8.5 ? '' : 'warn'}">${num(media, 1)}</div><div><h4>${atual.tipo === 'salto' ? `${rs.length} saltos analisados` : `Série 1 · ${rs.length} repetições`}</h4><div class="muted" style="font-size:12.5px">${resumoCurto(rs)}</div></div></div><p>${dicaAluno(rs)}</p><div class="sh-b"><button id="shRever">Rever</button><button class="pri" id="shProx">Próxima série</button></div>`;
  $('#shRever').onclick = () => tocar();
  $('#shProx').onclick = () => { sh.hidden = true; envioUI('refazer'); toast('Descanso de 60 s iniciado no app do aluno'); };
  coach(jaPronto);
}

function resumoCurto(rs) {
  if (atual.tipo === 'salto') return `melhor salto ${num(Math.max(...rs.map((r) => r.alt)), 0)} cm · caixa de 60 cm`;
  const boas = rs.filter((r) => r.nota >= 8.5).length;
  return `${boas} de ${rs.length} repetições dentro do padrão`;
}
function dicaAluno(rs) {
  const obs = rs.flatMap((r) => r.obs);
  const tem = (t) => obs.some((o) => o.includes(t));
  if (atual.tipo === 'salto') return tem('impulsão') ? 'Boa série. Nos últimos saltos a impulsão caiu: use mais os braços na saída e descanse 90 s antes da próxima.' : 'Saltos consistentes e aterrissagem macia. Mantém o ritmo na próxima série.';
  if (tem('joelho entrando')) return 'Na descida, empurra os joelhos para fora, na direção do dedão do pé. Desce em 2 segundos.';
  if (tem('rápid')) return 'Execução boa, mas a descida está rápida. Conta 2 segundos para descer e sobe firme.';
  if (tem('desceu pouco') || tem('amplitude')) return 'Boa série. Leva o peito até quase encostar no chão em todas: algumas pararam antes.';
  if (tem('fadiga')) return 'Ótima profundidade. A última subida ficou mais lenta: sinal de que a carga está no ponto certo.';
  return 'Execução dentro do padrão em todas as repetições. Mantém assim.';
}

function coachVazio() {
  $('#coach').innerHTML = '<div class="vaz">Quando a série terminar, a IA escreve o retorno com o que corrigir na próxima.</div>';
  $('#cBadge').textContent = 'aguardando a série';
  $('#ajustar').disabled = true; $('#enviar').disabled = true;
}
async function coach(instantaneo) {
  const rs = estado[atual.id].reps;
  const nome = atual.nome.split(' ')[0];
  const media = rs.reduce((s, r) => s + r.nota, 0) / rs.length;
  const pior = rs.reduce((a, r) => (r.nota < a.nota ? r : a), rs[0]);
  let p1, p2, p3;
  if (atual.tipo === 'salto') {
    const alts = rs.map((r) => r.alt), m = Math.max(...alts);
    p1 = `<b>${nome}</b>, ${rs.length} saltos na caixa de 60 cm com média de <b>${num(alts.reduce((a, b) => a + b, 0) / alts.length, 0)} cm</b> de subida do quadril. Melhor salto: ${num(m, 0)} cm no ${alts.indexOf(m) + 1}º.`;
    p2 = `Aterrissagem com joelho a ${Math.round(rs.reduce((s, r) => s + r.amort, 0) / rs.length)}° em média: chegada macia, absorvendo o impacto.${pior.nota < 9.5 ? ` No ${pior.n}º salto a impulsão caiu (${num(pior.alt, 0)} cm).` : ''}`;
    p3 = 'Próxima série: 90 s de descanso e braços puxando forte na saída.';
  } else if (atual.tipo === 'flexao') {
    p1 = `<b>${nome}</b>, ${rs.length} flexões com nota média <b>${num(media, 1)}</b>. Cotovelo chegou a ${Math.round(rs.reduce((s, r) => s + r.min, 0) / rs.length)}° no fundo em média, ritmo de ${num(rs.reduce((s, r) => s + r.ritmo, 0) / rs.length, 1)} s por repetição.`;
    p2 = pior.nota < 9.5 ? `Atenção na ${pior.n}ª: ${pior.obs.join(' e ')} (cotovelo parou em ${pior.min}°, o alvo é 80° ou menos).` : 'Amplitude completa em todas as repetições.';
    p3 = rs.queda > 0.18 ? `A subida ficou ${num(rs.queda * 100, 0)}% mais lenta no fim: está perto da falha, ótimo para hipertrofia.` : 'Sem perda de velocidade: dá para subir para 15 repetições na próxima.';
  } else {
    p1 = `<b>${nome}</b>, ${rs.length} repetições com nota média <b>${num(media, 1)}</b>. Profundidade média de ${Math.round(rs.reduce((s, r) => s + r.min, 0) / rs.length)}° no joelho${atual.vista === 'lado' ? ', abaixo do paralelo' : ''}.`;
    p2 = pior.nota < 9.5 ? `Na ${pior.n}ª: ${pior.obs.join(' e ')}.${atual.vista === 'frente' ? ` Abertura dos joelhos em ${pior.joelhos}% da largura dos pés.` : ''}` : 'Tronco estável e descida controlada em todas.';
    p3 = rs.queda > 0.18 ? `A última subida ficou ${num(rs.queda * 100, 0)}% mais lenta que a primeira: carga no ponto. Mantém o elástico atual na próxima série.` : `Descida média de ${num(rs.reduce((s, r) => s + r.descida, 0) / rs.length, 1)} s. Na próxima, conta 2 s para descer.`;
  }
  $('#cBadge').textContent = 'escrito pela IA';
  const el = $('#coach');
  el.innerHTML = '<p></p><p></p><p></p>';
  const ps = $$('p', el);
  if (instantaneo) { ps[0].innerHTML = p1; ps[1].innerHTML = p2; ps[2].innerHTML = p3; }
  else for (const [i, t] of [p1, p2, p3].entries()) await escrever(ps[i], t);
  $('#ajustar').disabled = false; $('#enviar').disabled = false;
}
async function escrever(el, html) {
  const txt = html.replace(/<[^>]+>/g, '');
  for (let i = 1; i <= txt.length; i += 3) { el.textContent = txt.slice(0, i); await sleep(12); }
  el.innerHTML = html;
}
$('#enviar').onclick = () => toast(`Retorno enviado para ${atual.nome.split(' ')[0]} no WhatsApp`, ICON.whats);
$('#ajustar').onclick = () => {
  const m = { agachamento: 'Próxima série: elástico vermelho, 12 repetições', goblet: 'Próxima série: mantém 16 kg e desce em 2 s', flexao: 'Próxima série: 15 repetições', salto: 'Próxima série: 5 saltos, 90 s de descanso' }[atual.id];
  toast(m);
};

// ---------- abas ----------
$('#abas').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  $$('#abas button').forEach((x) => x.classList.toggle('on', x === b));
  for (const a of ['serie', 'rel', 'alunos']) $('#aba-' + a).hidden = a !== b.dataset.aba;
  if (b.dataset.aba === 'rel') relatorio();
  if (b.dataset.aba === 'alunos') alunos();
  if (b.dataset.aba === 'serie') tamanho();
});

function relatorio() {
  const feitos = ALUNOS.filter((a) => estado[a.id].fase === 'pronto');
  const todas = feitos.flatMap((a) => estado[a.id].reps);
  const media = todas.length ? todas.reduce((s, r) => s + r.nota, 0) / todas.length : 0;
  $('#rel').innerHTML = `<div class="card rel-tot"><div><div class="up">Hoje</div><div class="big num">${feitos.length ? num(media, 1) : '–'}</div></div><div class="muted">${feitos.length} de ${ALUNOS.length} séries analisadas · ${todas.length} repetições lidas pela IA<br>${feitos.length ? 'Cada aluno já recebeu o retorno da própria série no app.' : 'Os vídeos chegam conforme os alunos treinam.'}</div></div>` +
    ALUNOS.map((a) => {
      const st = estado[a.id];
      if (st.fase !== 'pronto') return `<div class="card rel-c"><div class="th" style="background-image:url(media/${a.id}.jpg);opacity:.45"></div><div><h4>${a.nome}</h4><div class="muted">${a.ex}</div><div class="pend" style="margin-top:10px">aguardando o vídeo da série</div></div></div>`;
      const m = st.reps.reduce((s, r) => s + r.nota, 0) / st.reps.length;
      const obs = [...new Set(st.reps.flatMap((r) => r.obs))].slice(0, 3);
      return `<div class="card rel-c"><div class="th" style="background-image:url(media/${a.id}.jpg)"></div><div class="grow"><div class="row"><h4 class="grow">${a.nome}</h4><span class="nota num ${m >= 8.5 ? 'ok' : 'warn'}">${num(m, 1)}</span></div><div class="muted">${a.ex} · ${st.reps.length} ${a.tipo === 'salto' ? 'saltos' : 'reps'}</div><ul>${obs.map((o) => `<li>${o}</li>`).join('')}</ul></div></div>`;
    }).join('');
}

const OUTROS = [
  { nome: 'Ana Beatriz Souza', ini: 'AB', g: ['#ddd6fe', '#8b5cf6', '#2e1065'], ex: 'Levantamento terra', n: [8.1, 8.4, 8.6, 8.9, 9.1], al: '' },
  { nome: 'Pedro Henrique Alves', ini: 'PH', g: ['#fecaca', '#ef4444', '#450a0a'], ex: 'Supino reto', n: [8.8, 8.2, 7.6, 7.4, 7.1], al: 'nota caindo há 3 treinos' },
  { nome: 'Larissa Gomes', ini: 'LG', g: ['#a7f3d0', '#10b981', '#022c22'], ex: 'Afundo', n: [7.2, 7.9, 8.3, 8.8, 9.2], al: '' },
  { nome: 'Thiago Fernandes', ini: 'TF', g: ['#e2e8f0', '#64748b', '#0f172a'], ex: 'Remada curvada', n: [8.6, 8.7, 8.5, 8.8, 8.7], al: 'não enviou vídeo há 6 dias' },
  { nome: 'Fernanda Lopes', ini: 'FL', g: ['#fed7aa', '#f97316', '#431407'], ex: 'Agachamento livre', n: [6.9, 7.4, 7.3, 8.0, 8.4], al: '' },
];
function alunos() {
  const linhas = [
    ...ALUNOS.map((a) => {
      const st = estado[a.id];
      const m = st.fase === 'pronto' ? st.reps.reduce((s, r) => s + r.nota, 0) / st.reps.length : null;
      const hist = { agachamento: [8.2, 8.6, 8.9, 9.1], goblet: [7.6, 7.9, 8.2, 8.0], flexao: [7.1, 7.4, 7.9, 8.1], salto: [8.8, 9.0, 9.2, 9.3] }[a.id];
      return { a, ex: a.ex, n: m ? [...hist, r1(m)] : hist, al: m === null ? 'treinando agora' : '', hoje: m };
    }),
    ...OUTROS.map((o) => ({ a: o, ex: o.ex, n: o.n, al: o.al, hoje: null })),
  ];
  $('#alunos').innerHTML = `<thead><tr><th>Aluno</th><th>Último exercício</th><th>Nota</th><th>Últimos 5 treinos</th><th>Atenção</th></tr></thead><tbody>${linhas.map((l, i) => {
    const u = l.n[l.n.length - 1];
    return `<tr><td><div class="nm"><span class="avatar" style="background:linear-gradient(135deg,${l.a.g[0]},${l.a.g[1]});color:${l.a.g[2]}">${l.a.ini}</span>${l.a.nome}</div></td><td>${l.ex}</td><td class="nt num ${u >= 8.5 ? 'ok' : 'warn'}">${num(u, 1)}</td><td><canvas data-i="${i}"></canvas></td><td>${l.al ? `<span class="badge ${l.al.includes('agora') ? 'acc' : 'warn'}">${l.al}</span>` : '<span class="muted">—</span>'}</td></tr>`;
  }).join('')}</tbody>`;
  $$('#alunos canvas').forEach((c) => {
    const n = linhas[+c.dataset.i].n;
    const dpr = 2; c.width = 110 * dpr; c.height = 28 * dpr;
    const g = c.getContext('2d');
    const mn = Math.min(...n) - 0.3, mx = Math.max(...n) + 0.3;
    const sobe = n[n.length - 1] >= n[0];
    g.strokeStyle = sobe ? '#b4f03c' : '#fdb022'; g.lineWidth = 2 * dpr; g.lineJoin = 'round';
    g.beginPath();
    n.forEach((v, i) => { const x = 4 * dpr + (i / (n.length - 1)) * (102 * dpr), y = 4 * dpr + (1 - (v - mn) / (mx - mn)) * 20 * dpr; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke();
  });
}

// ---------- início ----------
video.addEventListener('ended', () => {});
await trocar(ALUNOS[0]);
tamanho();
