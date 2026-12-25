// Traduz o cálculo para português. Usado na tela, no PDF e no pedido de explicação à IA.
import { calcular, sensibilidade, folgaDominancia, avaliarAmeaca, ameacaNatural } from './motor.js';
import { CONCEITOS } from './aulas.js';

const TIPOS = {
  dilema: ['Dilema do prisioneiro', 'Cada lado, cuidando só de si, leva os dois a um resultado pior do que cooperar.', 'dilema'],
  soma_constante: ['Disputa pura', 'O que um ganha o outro perde; não há bolo para aumentar.', 'misto'],
  sem_puro: ['Jogo de gato e rato', 'Não há combinação estável: alguém sempre quer mudar. Ser previsível custa caro.', 'misto'],
  coordenacao: ['Jogo de coordenação', 'Há mais de um ponto estável e um deles é o melhor para os dois. Falta combinar.', 'coordenacao'],
  coordenacao_disputa: ['Coordenação com disputa', 'Há mais de um ponto estável, mas cada lado prefere um. Quem se compromete primeiro leva vantagem.', 'coordenacao'],
  dominante: ['Jogo com estratégia dominante', 'Uma jogada sua é a melhor, faça ele o que fizer.', 'dominancia'],
  um_equilibrio: ['Jogo com um ponto estável', 'Só uma combinação se sustenta: nela ninguém ganha mudando sozinho.', 'nash'],
  varios_equilibrios: ['Jogo com vários pontos estáveis', 'Mais de uma combinação se sustenta; a conta sozinha não escolhe entre elas.', 'nash'],
};
const REGRAS = {
  dominante: 'É a sua estratégia dominante: rende mais em qualquer cenário.',
  nash_unico: 'É a sua parte no único ponto estável do jogo (equilíbrio de Nash).',
  eu_primeiro: 'Você joga primeiro. Olhando do fim para o começo, é a abertura que deixa o melhor resultado depois da reação dele.',
  ele_primeiro: 'Ele joga primeiro. Esta é a sua melhor resposta à abertura que mais convém a ele; se ele abrir diferente, siga a tabela de ação e reação.',
  cooperar: 'O jogo se repete e a chance de novo negócio é alta o bastante para a cooperação valer mais, desde que você pare de cooperar se ele trair.',
  aposta: 'Não há ponto estável único. Esta jogada rende mais na média, pelas chances que você deu a cada jogada dele.',
  seguro: 'Não há ponto estável único e faltam as chances das jogadas dele. Esta é a escolha segura: a que tem o pior resultado menos ruim.',
};
const ORDENS = { simultaneo: 'Os dois decidem sem ver a jogada do outro', eu_primeiro: 'Você joga primeiro', ele_primeiro: 'O outro joga primeiro', indefinido: 'Ordem não informada (tratado como decisão ao mesmo tempo)' };
const pct = x => Math.round(x * 100) + '%';
export const nota = v => (v > 0 ? '+' : '') + String(Math.round(v * 10) / 10).replace('.', ',');

export function relatar(jogo, nomeOutro, ameaca) {
  const c = calcular(jogo), E = i => `"${jogo.eu[i]}"`, O = j => `"${jogo.outro[j]}"`, ele = nomeOutro || 'O outro lado';
  const [tipo, tipoFrase, conceito] = TIPOS[c.tipo];
  const conta = [];
  const dom = (d, N, quem) => {
    if (d.dominante !== null) conta.push(`${quem}: ${N(d.dominante)} é dominante, melhor em todos os cenários.`);
    else if (d.dominanteFraca !== null) conta.push(`${quem}: ${N(d.dominanteFraca)} é dominante fraca, nunca pior e às vezes melhor.`);
    else conta.push(`${quem}: não existe estratégia dominante; a melhor jogada depende do outro lado.`);
    const vistos = new Set();
    for (const x of d.dominadas) if (!vistos.has(x.s)) { vistos.add(x.s); const f = d.dominadas.find(y => y.s === x.s && y.estrita) || x; conta.push(`${quem}: ${N(f.s)} é dominada${f.estrita ? '' : ' (fracamente)'} por ${N(f.por)}.`); }
  };
  dom(c.eu, E, 'Você'); dom(c.outro, O, ele);
  if (c.eliminacao.passos.length > 1) conta.push(`Cortando as jogadas ruins uma a uma, sobra: ${c.eliminacao.linhas.map(E).join(', ')} contra ${c.eliminacao.colunas.map(O).join(', ')}.`);
  if (c.nash.length) conta.push(`Equilíbrio de Nash: ${c.nash.map(([i, j]) => `${E(i)} com ${O(j)}`).join('; ')}.`);
  else conta.push('Equilíbrio de Nash: nenhum em jogadas fixas.');
  if (c.misto && !c.nash.length) conta.push(`Para não ser previsível, a mistura de equilíbrio é usar ${E(0)} em ${pct(c.misto.p)} das vezes e ${E(1)} no resto.`);
  if (c.dilema) conta.push(`Se o jogo se repete, cooperar se sustenta quando a chance de novo negócio passa de ${pct(c.dilema.minimo)}.` + (jogo.repete === 'sim' && jogo.chance == null ? ' Falta você dizer essa chance.' : ''));
  if (c.esperado) conta.push(`Ganho médio pelas chances informadas: ${c.esperado.map((v, i) => `${E(i)} ${nota(v)}`).join('; ')}.`);
  conta.push(`Jogada mais segura: ${E(c.seguro)}, cujo pior resultado é ${nota(c.piso)}.`);
  if (c.euPrimeiro && c.elePrimeiro) {
    const dif = c.euPrimeiro.a - c.elePrimeiro.a;
    conta.push(Math.abs(dif) < 0.05 ? 'Esperar ou agir antes dá no mesmo para você.' : dif > 0 ? `Agir antes vale mais para você do que esperar (${nota(c.euPrimeiro.a)} contra ${nota(c.elePrimeiro.a)}).` : `Esperar ele abrir vale mais para você do que agir antes (${nota(c.elePrimeiro.a)} contra ${nota(c.euPrimeiro.a)}).`);
  }
  const reacao = jogo.outro.map((_, j) => ({ se: O(j), entao: c.minhaMR[j].map(E).join(' ou '), ganho: jogo.cel[c.minhaMR[j][0]][j].a }));
  const compromisso = c.seEuPrimeiro.map(x => ({ se: E(x.i), entao: O(x.j), ganho: x.a, empate: x.empate }));
  const s = sensibilidade(jogo);
  const frageis = s.slice(0, 5).map(x => `Se a nota ${x.lado === 'a' ? 'sua' : 'dele'} em ${E(x.i)} com ${O(x.j)} for ${nota(jogo.cel[x.i][x.j][x.lado] + x.delta)} em vez de ${nota(jogo.cel[x.i][x.j][x.lado])}, a escolha muda para ${E(x.novo)}.`);
  const fd = folgaDominancia(jogo);
  if (fd) frageis.unshift(`${E(fd.dom)} deixa de ser dominante se a sua nota em ${E(fd.i)} com ${O(fd.j)} for ${nota(jogo.cel[fd.i][fd.j].a + fd.delta)} em vez de ${nota(jogo.cel[fd.i][fd.j].a)}.`);
  const am = avaliarAmeaca(jogo, ameaca) || avaliarAmeaca(jogo, ameacaNatural(jogo));
  const ameacaTexto = am ? `Dizer que fará ${E(am.t)} se ele fizer ${O(am.j)}: ` + (am.crivel ? `é crível, porque cumprir vale ${nota(am.cumprir)} para você e recuar para ${E(am.s)} vale ${nota(am.recuar)}.` : `não é crível, porque cumprir vale ${nota(am.cumprir)} para você e recuar para ${E(am.s)} vale ${nota(am.recuar)}. Se ele perceber, vira blefe.`) + (am.doi ? ' E pesa para ele.' : ' Mas, pelas notas, não pesa para ele.') + ' Avisar não é o mesmo que fazer: o objetivo é ele ceder antes.' : '';
  const palpites = jogo.cel.flat().reduce((k, x) => k + (x.fa !== 'fato') + (x.fb !== 'fato'), 0), total = jogo.eu.length * jogo.outro.length * 2;
  const folga = s.length ? Math.abs(s[0].delta) : null;
  const rec = { nome: jogo.eu[c.rec.i], regra: REGRAS[c.rec.regra], alerta: c.rec.alternativa !== undefined ? `Pelas chances que você deu às jogadas dele, a melhor aposta seria ${E(c.rec.alternativa)}. Vale checar esse palpite.` : '' };
  const conceitos = [...new Set([conceito, ...(jogo.repete === 'sim' ? ['repetido'] : []), ...(jogo.ordem === 'eu_primeiro' ? ['stackelberg'] : jogo.ordem === 'ele_primeiro' ? ['retroativa'] : [])])];
  return { ameacaTexto, palpites, total, folga, folgaDom: fd ? Math.abs(fd.delta) : null, c, tipo, tipoFrase, ordem: ORDENS[jogo.ordem], conta, reacao, compromisso, frageis, rec, conceitos };
}

// A confiança tem um teto calculado: a IA pode baixar, nunca subir.
export function confiancaDe(r, d, x) {
  const NIVEL = ['baixa', 'média', 'alta'], motivos = []; let teto = 2;
  const limita = (n, m) => { teto = Math.min(teto, n); motivos.push(m); }, faltam = d.faltam?.length || 0;
  if (faltam) limita(faltam > 1 ? 0 : 1, faltam > 1 ? `faltam ${faltam} respostas` : 'falta uma resposta');
  if (r.folga !== null && r.folga <= 2) limita(0, `basta uma nota mudar ${r.folga} ${r.folga > 1 ? 'pontos' : 'ponto'} para a escolha ser outra`);
  else if (r.folga !== null) limita(1, `uma nota errada em ${r.folga} pontos muda a escolha`);
  if (r.folgaDom !== null && r.folgaDom <= 3) limita(1, `a dominância some se uma nota mudar ${r.folgaDom} ${r.folgaDom > 1 ? 'pontos' : 'ponto'}`);
  if (r.palpites * 2 > r.total) limita(1, `${r.palpites} das ${r.total} notas são palpite`);
  const ia = NIVEL.indexOf(String(x?.confianca || '').replace('media', 'média')), n = ia < 0 ? teto : Math.min(teto, ia);
  const m = motivos.length ? motivos.join('; ') + '.' : '';
  return { nivel: NIVEL[n], motivo: (m ? m[0].toUpperCase() + m.slice(1) : '') + (ia >= 0 && ia < teto && x.confianca_motivo ? ' ' + x.confianca_motivo : '') || x?.confianca_motivo || '' };
}

export const conceitosDe = (r, extras) => [...new Set([...r.conceitos, ...(extras || [])])].filter(k => CONCEITOS[k]).slice(0, 5);

export function resumoParaIA(d, jogo, r) {
  return [
    `SITUAÇÃO: ${d.situacao}`, `OUTRO LADO: ${d.nome_do_outro}`, `ALTERNATIVA DELE SE NÃO FECHAR: ${d.alternativa_dele || 'não informada'}`, `ALTERNATIVA DE QUEM PERGUNTA: ${d.minha_alternativa || 'não informada'}`,
    `INFORMAÇÃO: ${d.cinco_perguntas?.informacao || ''}`, `DADOS FALTANDO: ${(d.faltam || []).join(' | ') || 'nenhum'}`,
    'GANHOS (notas -10 a 10):', ...jogo.eu.flatMap((e, i) => jogo.outro.map((o, j) => { const c = jogo.cel[i][j]; return `- você "${e}" / ele "${o}": você ${c.a} (${c.fa}), ele ${c.b} (${c.fb}). ${c.pq || ''}`; })),
    `CÁLCULO: ${r.tipo}. ${r.tipoFrase} ${r.ordem}.`, ...r.conta.map(x => '- ' + x),
    'MELHOR RESPOSTA:', ...r.reacao.map(x => `- se ele fizer ${x.se}, você faz ${x.entao} (${x.ganho})`),
    'SE VOCÊ SE COMPROMETER:', ...r.compromisso.map(x => `- com ${x.se}, ele responde ${x.entao} (você fica com ${x.ganho})`),
    `AMEAÇA AVALIADA PELO CÁLCULO: ${r.ameacaTexto || 'nenhuma identificada'}`,
    `CONFIANÇA MÁXIMA PERMITIDA: ${confiancaDe(r, d).nivel}. ${confiancaDe(r, d).motivo}`,
    `RECOMENDAÇÃO DO CÁLCULO: "${r.rec.nome}". ${r.rec.regra} ${r.rec.alerta}`,
    `PALPITES FRÁGEIS: ${r.frageis.join(' ') || 'nenhuma nota não confirmada, sozinha, muda a escolha com variação de até 4 pontos'}`,
  ].join('\n');
}

export const ACERTO = { sim: 'acertou', parte: 'acertou em parte', nao: 'errou' };
export const textoPalpite = p => (p ? [p.outro && `ele vai: ${p.outro}`, p.eu && `eu faria: ${p.eu}`, p.chance != null && `chance ${p.chance}%`].filter(Boolean).join('; ').replace(/\.;/g, ';') : '');
// Memória das rodadas: a última vai completa, as outras resumidas
export function resumoRodadas(rodadas) {
  return (rodadas || []).map((r, k, v) => [
    `=== RODADA ${k + 1} ===`, k === v.length - 1 ? resumoParaIA(r.dados, r.jogo, relatar(r.jogo, r.dados.nome_do_outro, r.dados.ameaca)) : `SITUAÇÃO: ${r.dados.situacao}\nRECOMENDAÇÃO: ${relatar(r.jogo, r.dados.nome_do_outro, r.dados.ameaca).rec.nome}`,
    `PREVISÃO DO APP: ${r.texto?.previsao?.texto || 'não houve'}`, `PALPITE DE CAIO: ${textoPalpite(r.palpite) || 'não deu'}`, `O QUE CAIO DECIDIU: ${r.decisao || 'não informado'}`, `O QUE ACONTECEU: ${r.aconteceu || 'não informado'}`,
  ].join('\n')).join('\n\n');
}
