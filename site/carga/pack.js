// Montagem da carga: pontos extremos com regras de entrega.
// Eixo x = comprimento do baú (0 = parede da cabine, L = porta), y = largura, z = altura.
// Regras: quem é entregue primeiro fica perto da porta; nada de outra parada entre a caixa e a porta;
// pesado embaixo, frágil por cima e nada em cima de frágil; apoio mínimo de 75% da base.

export const CAMINHOES = {
  vuc: { id: 'vuc', nome: 'VUC', L: 4.2, W: 2.1, H: 2.15, carga: 3000, tara: 3300, entreEixos: 3.4, eixoD: -1.15, limD: 2600, limT: 6000 },
  tq: { id: 'tq', nome: '3/4', L: 5.2, W: 2.35, H: 2.4, carga: 4300, tara: 3900, entreEixos: 4.2, eixoD: -1.25, limD: 3200, limT: 7600 },
  toco: { id: 'toco', nome: 'Toco', L: 7.2, W: 2.5, H: 2.65, carga: 7800, tara: 6200, entreEixos: 5.3, eixoD: -1.4, limD: 6000, limT: 10000 },
};

export const PRODUTOS = {
  oleo: { nome: 'Caixa de óleo de soja (20 un)', d: [0.5, 0.32, 0.26], kg: 18.4 },
  arroz: { nome: 'Fardo de arroz 30 kg', d: [0.62, 0.42, 0.2], kg: 30 },
  bebida: { nome: 'Caixa de refrigerante 2 L (6 un)', d: [0.36, 0.24, 0.34], kg: 12.8 },
  papel: { nome: 'Fardo de papel higiênico (64 rolos)', d: [0.62, 0.46, 0.42], kg: 5.6 },
  micro: { nome: 'Micro-ondas 30 L', d: [0.56, 0.46, 0.36], kg: 13.5, fragil: true },
  ovos: { nome: 'Caixa de ovos (30 dúzias)', d: [0.62, 0.32, 0.31], kg: 21, fragil: true },
  acucar: { nome: 'Fardo de açúcar 5 kg (6 un)', d: [0.48, 0.34, 0.18], kg: 30 },
  galao: { nome: 'Galão de água 20 L', d: [0.3, 0.3, 0.5], kg: 21 },
  limpeza: { nome: 'Caixa de detergente (24 un)', d: [0.42, 0.3, 0.26], kg: 13 },
  biscoito: { nome: 'Caixa de biscoito (40 pct)', d: [0.5, 0.36, 0.34], kg: 6.2 },
};

export const PARADAS = [
  { n: 1, nome: 'Supermercado Bom Preço', bairro: 'Setor Bueno', janela: '07:30–08:30', cor: '#60a5fa', itens: { arroz: 14, oleo: 12, bebida: 16, papel: 8, biscoito: 8 } },
  { n: 2, nome: 'Padaria Pão Dourado', bairro: 'Jardim Goiás', janela: '08:40–09:20', cor: '#34d399', itens: { acucar: 16, ovos: 8, oleo: 6, limpeza: 4 } },
  { n: 3, nome: 'Mercearia Dois Irmãos', bairro: 'Vila Nova', janela: '09:30–10:15', cor: '#fbbf24', itens: { bebida: 20, arroz: 8, papel: 6, limpeza: 8, biscoito: 6 } },
  { n: 4, nome: 'Restaurante Fogão a Lenha', bairro: 'Setor Oeste', janela: '10:30–11:00', cor: '#f472b6', itens: { oleo: 10, arroz: 10, galao: 8, ovos: 4 } },
  { n: 5, nome: 'Empório Santa Luzia', bairro: 'Campinas', janela: '11:20–12:00', cor: '#a78bfa', itens: { micro: 6, biscoito: 10, limpeza: 8, papel: 6 } },
  { n: 6, nome: 'Conveniência Posto 44', bairro: 'Setor Sul', janela: '13:30–14:00', cor: '#22d3ee', itens: { bebida: 22, galao: 10, biscoito: 8, papel: 4 } },
];

export function volumes(paradas = PARADAS) {
  const out = [];
  for (const p of paradas) {
    for (const [k, q] of Object.entries(p.itens)) {
      const pr = PRODUTOS[k];
      for (let i = 0; i < q; i++) out.push({ id: `${p.n}-${k}-${i}`, parada: p.n, prod: k, nome: pr.nome, d: pr.d, kg: pr.kg, fragil: !!pr.fragil });
    }
  }
  return out;
}

const E = 1e-6;
const sobrepoe = (a0, a1, b0, b1) => a0 < b1 - E && b0 < a1 - E;

export function montar(caminhao, lista = volumes()) {
  const { L, W, H } = caminhao;
  // a última entrega entra primeiro (fundo); dentro da parada: pesado e firme primeiro, frágil por último
  const ordem = [...lista].sort((a, b) => b.parada - a.parada || (a.fragil - b.fragil) || b.kg / vol(b) - a.kg / vol(a) || vol(b) - vol(a));
  const postos = [];
  const naoCoube = [];
  let pontos = [[0, 0, 0]];

  for (const v of ordem) {
    let melhor = null;
    const orient = v.d[0] === v.d[1] ? [[v.d[0], v.d[1], v.d[2]]] : [[v.d[0], v.d[1], v.d[2]], [v.d[1], v.d[0], v.d[2]]];
    for (const [x, y, z] of pontos) {
      for (const [l, w, h] of orient) {
        if (x + l > L + E || y + w > W + E || z + h > H + E) continue;
        const cand = { x, y, z, l, w, h };
        if (!livre(cand, postos)) continue;
        if (!apoiado(cand, postos)) continue;
        if (!acessivel(cand, v.parada, postos)) continue;
        const chave = [Math.round(x / 0.04), Math.round(z / 0.04), y];
        if (!melhor || menor(chave, melhor.chave)) melhor = { cand, chave };
      }
    }
    if (!melhor) { naoCoube.push(v); continue; }
    const c = melhor.cand;
    postos.push({ ...v, ...c });
    const p1 = [c.x + c.l, c.y, c.z], p2 = [c.x, c.y + c.w, c.z], p3 = [c.x, c.y, c.z + c.h];
    pontos.push(p1, p2, p3, proj(p1, 1, postos), proj(p1, 2, postos), proj(p2, 0, postos), proj(p2, 2, postos), proj(p3, 0, postos), proj(p3, 1, postos));
    pontos = unicos(pontos);
    pontos = pontos.filter((p) => !dentro(p, postos));
    pontos.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  }
  return { postos, naoCoube, resumo: resumo(caminhao, postos, naoCoube) };
}

const vol = (v) => v.d[0] * v.d[1] * v.d[2];
function menor(a, b) { for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) return a[i] < b[i]; } return false; }
function livre(c, postos) {
  for (const p of postos) {
    if (sobrepoe(c.x, c.x + c.l, p.x, p.x + p.l) && sobrepoe(c.y, c.y + c.w, p.y, p.y + p.w) && sobrepoe(c.z, c.z + c.h, p.z, p.z + p.h)) return false;
  }
  return true;
}
function apoiado(c, postos) {
  if (c.z < E) return true;
  let area = 0;
  for (const p of postos) {
    if (Math.abs(p.z + p.h - c.z) > 0.005) continue;
    const ox = Math.min(c.x + c.l, p.x + p.l) - Math.max(c.x, p.x);
    const oy = Math.min(c.y + c.w, p.y + p.w) - Math.max(c.y, p.y);
    if (ox > E && oy > E) { if (p.fragil) return false; area += ox * oy; }
  }
  return area >= 0.7 * c.l * c.w;
}
// Nenhuma caixa de entrega posterior entre a caixa e a porta (x maior, mesma faixa de largura e altura)
function acessivel(c, parada, postos) {
  for (const p of postos) {
    if (p.parada <= parada) continue;
    if (p.x >= c.x + c.l - E && sobrepoe(c.y, c.y + c.w, p.y, p.y + p.w) && sobrepoe(c.z, c.z + c.h, p.z, p.z + p.h)) return false;
  }
  return true;
}
// Leva o ponto ao longo do eixo até encostar numa caixa ou na parede
function proj(pt, eixo, postos) {
  const q = [...pt];
  const k = ['x', 'y', 'z'], d = ['l', 'w', 'h'];
  const o = [0, 1, 2].filter((i) => i !== eixo);
  let lim = 0;
  for (const p of postos) {
    const fim = p[k[eixo]] + p[d[eixo]];
    if (fim > pt[eixo] + E) continue;
    if (o.every((i) => pt[i] >= p[k[i]] - E && pt[i] < p[k[i]] + p[d[i]] - E)) lim = Math.max(lim, fim);
  }
  q[eixo] = lim;
  return q;
}
function unicos(pts) {
  const vist = new Set();
  return pts.filter((p) => { const c = p.map((v) => v.toFixed(3)).join(','); if (vist.has(c)) return false; vist.add(c); return true; });
}
function dentro(pt, postos) {
  const [x, y, z] = pt;
  return postos.some((p) => x >= p.x - E && x < p.x + p.l - E && y >= p.y - E && y < p.y + p.w - E && z >= p.z - E && z < p.z + p.h - E);
}

export function resumo(cam, postos, naoCoube = []) {
  const kg = postos.reduce((a, p) => a + p.kg, 0);
  const vb = postos.reduce((a, p) => a + p.l * p.w * p.h, 0);
  const cgx = kg ? postos.reduce((a, p) => a + p.kg * (p.x + p.l / 2), 0) / kg : 0;
  const cgy = kg ? postos.reduce((a, p) => a + p.kg * (p.y + p.w / 2), 0) / kg : 0;
  const cgz = kg ? postos.reduce((a, p) => a + p.kg * (p.z + p.h / 2), 0) / kg : 0;
  // eixos: dianteiro em eixoD (antes do baú), traseiro a entreEixos dele; tara dividida 60/40
  const xT = cam.eixoD + cam.entreEixos;
  const cargaT = kg * (cgx - cam.eixoD) / cam.entreEixos;
  const cargaD = kg - cargaT;
  return {
    kg, volume: vb, ocupacao: vb / (cam.L * cam.W * cam.H), cgx, cgy, cgz,
    eixoD: cam.tara * 0.6 + cargaD, eixoT: cam.tara * 0.4 + cargaT, xTraseiro: xT,
    desvioLateral: cgy - cam.W / 2, volumes: postos.length, naoCoube: naoCoube.length,
    naoCoubeKg: naoCoube.reduce((a, p) => a + p.kg, 0),
  };
}
