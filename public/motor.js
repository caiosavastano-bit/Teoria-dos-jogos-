// Motor de cálculo: contas exatas, sem IA. "Eu" escolho a linha i, "o outro" escolhe a coluna j.
// jogo = { eu:[nomes], outro:[nomes], cel:[i][j]={a,b,fa,fb}, ordem, repete, chance, prob:[...] }
const EPS = 1e-9;
const maior = v => Math.max(...v);
const idx = n => [...Array(n).keys()];

export function matrizes(jogo) {
  return { A: jogo.cel.map(l => l.map(c => c.a)), B: jogo.cel.map(l => l.map(c => c.b)) };
}
const transp = M => M[0].map((_, j) => M.map(l => l[j]));

// M[s][t] = ganho de quem escolhe s quando o outro escolhe t
function dominancia(M) {
  const n = M.length, dominadas = [];
  for (const s of idx(n)) for (const r of idx(n)) {
    if (r === s) continue;
    const d = M[r].map((v, t) => v - M[s][t]);
    if (d.every(x => x > EPS)) dominadas.push({ s, por: r, estrita: true });
    else if (d.every(x => x >= -EPS) && d.some(x => x > EPS)) dominadas.push({ s, por: r, estrita: false });
  }
  const dom = estrita => idx(n).find(r => n > 1 && idx(n).every(s => s === r || dominadas.some(d => d.s === s && d.por === r && (!estrita || d.estrita))));
  const e = dom(true), f = dom(false);
  return { dominadas, dominante: e ?? null, dominanteFraca: e === undefined && f !== undefined ? f : null };
}

function eliminar(A, B) {
  let L = idx(A.length), C = idx(A[0].length); const passos = [];
  for (let mudou = true; mudou;) {
    mudou = false;
    const l = L.find(s => L.some(r => r !== s && C.every(j => A[r][j] > A[s][j] + EPS)));
    if (l !== undefined) { passos.push({ quem: 'eu', s: l }); L = L.filter(x => x !== l); mudou = true; continue; }
    const c = C.find(s => C.some(r => r !== s && L.every(i => B[i][r] > B[i][s] + EPS)));
    if (c !== undefined) { passos.push({ quem: 'outro', s: c }); C = C.filter(x => x !== c); mudou = true; }
  }
  return { passos, linhas: L, colunas: C };
}

const melhores = v => { const m = maior(v); return idx(v.length).filter(i => v[i] >= m - EPS); };

export function calcular(jogo) {
  const { A, B } = matrizes(jogo), n = A.length, m = A[0].length, Bt = transp(B), At = transp(A);
  const eu = dominancia(A), outro = dominancia(Bt);
  const minhaMR = idx(m).map(j => melhores(At[j]));   // minha melhor resposta a cada jogada dele
  const deleMR = idx(n).map(i => melhores(B[i]));     // resposta dele a cada jogada minha
  const nash = [];
  for (const i of idx(n)) for (const j of idx(m)) if (minhaMR[j].includes(i) && deleMR[i].includes(j)) nash.push([i, j]);

  let misto = null;
  if (n === 2 && m === 2) {
    const dp = B[0][0] - B[1][0] - B[0][1] + B[1][1], dq = A[0][0] - A[0][1] - A[1][0] + A[1][1];
    if (Math.abs(dp) > EPS && Math.abs(dq) > EPS) {
      const p = (B[1][1] - B[1][0]) / dp, q = (A[1][1] - A[0][1]) / dq;
      if (p > EPS && p < 1 - EPS && q > EPS && q < 1 - EPS) misto = { p, q };
    }
  }
  // sequencial, de trás para a frente. No empate dele, conto com o pior para mim.
  const seEuPrimeiro = idx(n).map(i => { const j = deleMR[i].reduce((x, y) => (A[i][y] < A[i][x] ? y : x)); return { i, j, a: A[i][j], b: B[i][j], empate: deleMR[i].length > 1 }; });
  const euPrimeiro = seEuPrimeiro.reduce((x, y) => (y.a > x.a + EPS ? y : x));
  const seElePrimeiro = idx(m).map(j => { const i = minhaMR[j][0]; return { i, j, a: A[i][j], b: B[i][j] }; });
  const elePrimeiro = seElePrimeiro.reduce((x, y) => (y.b > x.b + EPS || (Math.abs(y.b - x.b) <= EPS && y.a < x.a) ? y : x));

  const pisos = A.map(l => Math.min(...l)), seguro = pisos.indexOf(maior(pisos));
  let esperado = null;
  const soma = (jogo.prob || []).reduce((s, x) => s + (x || 0), 0);
  if (jogo.prob && jogo.prob.length === m && soma > 0) esperado = A.map(l => l.reduce((s, v, j) => s + v * jogo.prob[j] / soma, 0));

  const r = { eu, outro, minhaMR, deleMR, nash, misto, seEuPrimeiro, euPrimeiro, seElePrimeiro, elePrimeiro, seguro, piso: pisos[seguro], pisos, esperado, eliminacao: eliminar(A, B) };
  r.dilema = dilema(A, B, eu, outro);
  r.tipo = classificar(A, B, r);
  r.rec = recomendar(jogo, r);
  return r;
}

// Dilema do prisioneiro 2x2 e paciência mínima para a cooperação se sustentar (punição permanente)
function dilema(A, B, eu, outro) {
  if (A.length !== 2 || A[0].length !== 2 || eu.dominante === null || outro.dominante === null) return null;
  const i = eu.dominante, j = outro.dominante, ci = 1 - i, cj = 1 - j;
  if (!(A[ci][cj] > A[i][j] + EPS && B[ci][cj] > B[i][j] + EPS)) return null;
  const meu = (A[i][cj] - A[ci][cj]) / (A[i][cj] - A[i][j]), dele = (B[ci][j] - B[ci][cj]) / (B[ci][j] - B[i][j]);
  return { coopEu: ci, coopOutro: cj, traiEu: i, traiOutro: j, minimo: Math.max(meu, dele), meu, dele };
}

function classificar(A, B, r) {
  const somas = A.flatMap((l, i) => l.map((v, j) => v + B[i][j]));
  if (r.dilema) return 'dilema';
  if (maior(somas) - Math.min(...somas) < EPS) return 'soma_constante';
  if (r.nash.length === 0) return 'sem_puro';
  const separados = r.nash.length > 1 && r.nash.some(([i, j]) => r.nash.some(([k, l]) => k !== i && l !== j));
  if (separados) {
    const melhorDeTodos = r.nash.some(([i, j]) => r.nash.every(([k, l]) => A[i][j] >= A[k][l] - EPS && B[i][j] >= B[k][l] - EPS));
    return melhorDeTodos ? 'coordenacao' : 'coordenacao_disputa';
  }
  if (r.eu.dominante !== null) return 'dominante';
  return r.nash.length === 1 ? 'um_equilibrio' : 'varios_equilibrios';
}

function recomendar(jogo, r) {
  let x;
  const d = r.dilema;
  if (d && jogo.repete === 'sim' && jogo.chance != null && jogo.chance >= d.minimo && jogo.ordem !== 'ele_primeiro') x = { i: d.coopEu, j: d.coopOutro, regra: 'cooperar' };
  else if (jogo.ordem === 'eu_primeiro') x = { i: r.euPrimeiro.i, j: r.euPrimeiro.j, regra: 'eu_primeiro' };
  else if (jogo.ordem === 'ele_primeiro') x = { i: r.elePrimeiro.i, j: r.elePrimeiro.j, regra: 'ele_primeiro' };
  else if (r.eu.dominante !== null) x = { i: r.eu.dominante, j: r.deleMR[r.eu.dominante][0], regra: 'dominante' };
  else if (r.nash.length === 1) x = { i: r.nash[0][0], j: r.nash[0][1], regra: 'nash_unico' };
  else if (r.esperado) { const i = r.esperado.indexOf(maior(r.esperado)); x = { i, j: jogo.prob.indexOf(maior(jogo.prob)), regra: 'aposta' }; }
  else x = { i: r.seguro, j: null, regra: 'seguro' };
  // se eu confiar na previsão de comportamento em vez da racionalidade dele, a escolha muda?
  if (r.esperado && !['ele_primeiro', 'eu_primeiro', 'cooperar', 'aposta'].includes(x.regra)) {
    const e = r.esperado.indexOf(maior(r.esperado));
    if (r.esperado[e] > r.esperado[x.i] + EPS) x.alternativa = e;
  }
  return x;
}

// Quais palpites, se errados, mudam a recomendação? Testa cada nota não confirmada até 4 pontos.
export function sensibilidade(jogo) {
  const base = calcular(jogo).rec.i, saida = [];
  jogo.cel.forEach((l, i) => l.forEach((c, j) => {
    for (const lado of ['a', 'b']) {
      if (c['f' + lado] === 'fato') continue;
      busca: for (const passo of [1, 2, 3, 4]) for (const sinal of [1, -1]) {
        const copia = { ...jogo, cel: jogo.cel.map(x => x.map(y => ({ ...y }))) };
        copia.cel[i][j][lado] += sinal * passo;
        const novo = calcular(copia).rec.i;
        if (novo !== base) { saida.push({ i, j, lado, delta: sinal * passo, novo }); break busca; }
      }
    }
  }));
  return saida.sort((x, y) => Math.abs(x.delta) - Math.abs(y.delta));
}

// Quanto uma única nota minha, não confirmada, precisa mudar para a minha jogada deixar de ser dominante (até 4 pontos).
export function folgaDominancia(jogo) {
  const dom = calcular(jogo).eu.dominante; if (dom === null) return null;
  let menor = null;
  jogo.cel.forEach((l, i) => l.forEach((c, j) => {
    if (c.fa === 'fato') return;
    for (let p = 1; p <= 4 && (!menor || p < Math.abs(menor.delta)); p++) for (const s of [1, -1]) {
      const copia = { ...jogo, cel: jogo.cel.map(x => x.map(y => ({ ...y }))) };
      copia.cel[i][j].a += s * p;
      if (calcular(copia).eu.dominante !== dom) { menor = { i, j, delta: s * p, dom }; return; }
    }
  }));
  return menor;
}

// Ameaça: "se ele fizer j, eu faço t em vez de s". Só é crível se cumprir for melhor para mim do que recuar.
export function avaliarAmeaca(jogo, a) {
  const [t, j, s] = [a?.faco, a?.se_ele, a?.em_vez_de].map(x => Number(x) - 1);
  if (!jogo.cel[t]?.[j] || !jogo.cel[s]?.[j] || t === s) return null;
  const cumprir = jogo.cel[t][j].a, recuar = jogo.cel[s][j].a, doi = jogo.cel[t][j].b - jogo.cel[s][j].b;
  return { t, j, s, cumprir, recuar, crivel: cumprir > recuar, doi: doi < 0 };
}

// Sem ameaça informada: parto do resultado dos sonhos dele. Se a minha melhor resposta ali é outra jogada, avisar disso é crível.
export function ameacaNatural(jogo) {
  let s = 0, j = 0;
  jogo.cel.forEach((l, i) => l.forEach((c, k) => { if (c.b > jogo.cel[s][j].b) { s = i; j = k; } }));
  const t = calcular(jogo).minhaMR[j][0];
  return t !== s && jogo.cel[t][j].b < jogo.cel[s][j].b ? { faco: t + 1, se_ele: j + 1, em_vez_de: s + 1 } : null;
}

// Confere e limpa o que a IA devolveu. Devolve null se não der para calcular.
export function limparJogo(d) {
  const nomes = v => (Array.isArray(v) ? v : []).map(x => String(x?.nome ?? x ?? '').trim()).filter(Boolean).slice(0, 4);
  const eu = nomes(d?.minhas_estrategias), outro = nomes(d?.estrategias_dele);
  if (eu.length < 2 || outro.length < 2) return null;
  const fonte = f => (['fato', 'estimativa'].includes(f) ? 'estimativa' : 'suposicao'); // "fato" só existe quando a pessoa confirma a nota na tela
  const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Math.max(-10, Math.min(10, Number(v))));
  const cel = eu.map(() => outro.map(() => null));
  for (const r of d.resultados || []) {
    const i = Number(r.minha) - 1, j = Number(r.dele) - 1, a = num(r.meu_ganho), b = num(r.ganho_dele);
    if (cel[i] && j >= 0 && j < outro.length && a !== null && b !== null) cel[i][j] = { a, b, fa: fonte(r.fonte_meu), fb: fonte(r.fonte_dele), pq: String(r.porque || '') };
  }
  if (cel.some(l => l.some(c => !c))) return null;
  const pct = v => { const x = num0(v); return x === null ? null : Math.min(1, x > 1 ? x / 100 : x); };
  const prob = outro.map((_, j) => pct((d.chance_de_cada_jogada_dele || [])[j]));
  return {
    eu, outro, cel,
    ordem: ['simultaneo', 'eu_primeiro', 'ele_primeiro'].includes(d.ordem) ? d.ordem : 'indefinido',
    repete: ['sim', 'nao'].includes(d.repete) ? d.repete : 'indefinido',
    chance: pct(d.chance_de_novo_negocio), prob: prob.every(p => p !== null) && prob.some(p => p > 0) ? prob : null,
  };
}
const num0 = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Number(v));
