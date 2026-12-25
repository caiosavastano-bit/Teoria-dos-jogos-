// Gera o PDF do caso no próprio celular. Nada é enviado a servidor.
import { relatar, conceitosDe, confiancaDe, nota, textoPalpite, ACERTO as CERTO } from './relato.js';
import { referencia } from './aulas.js';
const limpa = t => String(t ?? '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/\u00a0/g, ' ').replace(/[^\n\x20-\x7e\xa1-\xff]/g, '');
export const dataBR = t => new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const FONTE = { fato: 'fato', estimativa: 'est.', suposicao: 'sup.' };

// Os dados do caso vão dentro do PDF, em linhas de comentário que o leitor não mostra. Assim o app reabre o caso exato.
const paraB64 = o => { const u = new TextEncoder().encode(JSON.stringify(o)); let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
export async function lerPDF(arquivo) {
  const t = new TextDecoder('latin1').decode(await arquivo.arrayBuffer()), p = [...t.matchAll(/^%EST1 ([A-Za-z0-9+/=]+)/gm)].map(m => m[1]).join('');
  if (!p) return null;
  try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p), c => c.charCodeAt(0)))); } catch { return null; }
}

export function gerarPDF(caso) {
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), M = 18, L = 210 - 2 * M; let y = M;
  doc.internal.events.subscribe('postPutResources', () => { for (const x of paraB64(caso).match(/.{1,200}/g)) doc.internal.write('%EST1 ' + x); });
  const quebra = h => { if (y + h > 280) { doc.addPage(); y = M; } };
  const texto = (t, { tam = 10.5, neg = false, cor = [25, 35, 40], rec = 0, dep = 1.6 } = {}) => {
    if (!t) return; doc.setFont('helvetica', neg ? 'bold' : 'normal').setFontSize(tam); const a = tam * 0.46;
    for (const l of doc.splitTextToSize(limpa(t), L - rec)) { quebra(a); doc.setFont('helvetica', neg ? 'bold' : 'normal').setFontSize(tam).setTextColor(...cor); doc.text(l, M + rec, y + a * 0.75); y += a; } y += dep;
  };
  const titulo = t => { quebra(16); y += 3; texto(t, { tam: 13, neg: true, cor: [11, 92, 102], dep: 1.5 }); };
  const itens = v => (v || []).forEach(x => { quebra(6); doc.setFillColor(11, 92, 102).circle(M + 1.2, y + 2.4, 0.7, 'F'); texto(x, { rec: 4.5, dep: 1 }); });
  const par = (r, t) => { if (t) { texto(r, { neg: true, dep: 0.2 }); texto(t, { dep: 2 }); } };

  texto(caso.titulo || 'Caso sem título', { tam: 19, neg: true, dep: 1 });
  const n0 = (caso.rodadas || []).length + 1;
  texto(`Estrategista | rodada ${n0} | iniciado em ${dataBR(caso.criado)} | PDF gerado em ${dataBR(Date.now())}`, { tam: 9, cor: [95, 110, 115], dep: 3 });
  const d = caso.dados, jogo = caso.jogo;
  const fecho = (r) => { par('Previsão do app', r.texto?.previsao?.texto ? r.texto.previsao.texto + (r.texto.previsao.chance != null ? ` (${Math.round(r.texto.previsao.chance * 100)}%)` : '') + (r.acerto ? ' - ' + CERTO[r.acerto] : '') : ''); par('Seu palpite', textoPalpite(r.palpite) + (r.acertoMeu && r.palpite ? ' - ' + CERTO[r.acertoMeu] : '')); par('O que decidi', r.decisao || 'Não registrado'); par('O que aconteceu', r.aconteceu || 'Não registrado'); };
  (caso.rodadas || []).forEach((r, k) => { titulo(`Rodada ${k + 1}, em ${dataBR(r.data)}`); texto(r.dados.situacao); par('Melhor jogada pela conta', relatar(r.jogo, r.dados.nome_do_outro).rec.nome); fecho(r); });
  if (caso.rodadas?.length) titulo(`Rodada ${n0}, atual`);
  if (d && jogo) {
    const r = relatar(jogo, d.nome_do_outro, d.ameaca), x = caso.texto;
    if (d.o_que_mudou?.length && caso.rodadas?.length) { texto('O que mudou desde a rodada anterior', { neg: true }); itens(d.o_que_mudou); }
    if (d.faltam?.length) { titulo('Rascunho: dados que faltam'); itens(d.faltam); }
    titulo('Recomendação'); texto(r.rec.nome, { tam: 14, neg: true }); texto(r.rec.regra); texto(r.rec.alerta);
    if (x) {
      if (caso.desatualizado) texto('Atenção: as notas foram alteradas depois que este texto foi escrito.', { neg: true, cor: [170, 60, 15] });
      texto(x.recomendacao); texto(x.porque); { const c = confiancaDe(r, d, x); par('Confiança', c.nivel + '. ' + c.motivo); }
      if (x.como_fazer?.length) { titulo('Como fazer'); itens(x.como_fazer); }
      if (x.cartas?.length) { titulo('Suas cartas: mostrar ou guardar'); itens(x.cartas); }
      if (x.riscos?.length) { titulo('Riscos'); itens(x.riscos); }
      if (x.premissas?.length) { titulo('Premissas'); itens(x.premissas); }
      if (x.ressalva) par('Ressalva', x.ressalva);
      par('Seu palpite comparado com a análise', x.sobre_palpite);
    }
    titulo('Situação e cinco perguntas'); texto(d.situacao);
    const q = d.cinco_perguntas || {};
    par('1. Jogadores e o que querem', q.jogadores); par('2. Jogadas possíveis', q.estrategias); par('3. Ganhos e perdas', q.ganhos); par('4. O que ele sabe e não sabe', q.informacao); par('5. Repetição e movimento provável', q.repeticao);
    par('Sua alternativa se não fechar', d.minha_alternativa); par('Alternativa dele', d.alternativa_dele); par('Outros envolvidos', (d.outros_envolvidos || []).join(', '));
    // tabela
    quebra(28 + jogo.eu.length * 19); titulo('Tabela do jogo (notas de -10 a 10)');
    const n = jogo.outro.length, c0 = 38, cw = (L - c0) / n;
    const linha = (cels, neg, fundo) => {
      doc.setFontSize(8.5); const ls = cels.map((t, k) => { doc.setFont('helvetica', neg || k === 0 ? 'bold' : 'normal'); return doc.splitTextToSize(limpa(t), (k ? cw : c0) - 3); }), h = Math.max(...ls.map(l => l.length)) * 3.9 + 3; quebra(h);
      ls.forEach((l, k) => { const X = k ? M + c0 + (k - 1) * cw : M; doc.setDrawColor(190, 200, 203); doc.setFillColor(...(fundo || k === 0 ? [232, 240, 241] : [255, 255, 255])); doc.rect(X, y, k ? cw : c0, h, 'FD'); doc.setFont('helvetica', neg || k === 0 ? 'bold' : 'normal').setFontSize(8.5).setTextColor(25, 35, 40); l.forEach((s, z) => doc.text(s, X + 1.5, y + 4.2 + z * 3.9)); }); y += h;
    };
    linha(['Você / ' + (d.nome_do_outro || 'Outro lado'), ...jogo.outro], true, true);
    jogo.eu.forEach((e, i) => linha([e, ...jogo.cel[i].map(c => `Você ${nota(c.a)} (${FONTE[c.fa]})\nEle ${nota(c.b)} (${FONTE[c.fb]})${c.pq ? '\n' + c.pq : ''}`)]));
    y += 2; texto('fato = confirmado por você; est. = decorre do que você disse; sup. = palpite da IA.', { tam: 8.5, cor: [95, 110, 115] });
    titulo('Tipo de jogo e cálculo'); texto(`${r.tipo}. ${r.tipoFrase}`); texto(r.ordem + '. Chance de novo negócio: ' + (jogo.chance == null ? 'não informada' : Math.round(jogo.chance * 100) + '%') + '.'); if (d.parecido_com) par('Modelo clássico parecido (opinião da IA)', d.parecido_com); itens(r.conta);
    titulo('Ação e reação'); itens(r.reacao.map(v => `Se ele fizer ${v.se}, faça ${v.entao} (nota ${nota(v.ganho)}).`));
    titulo('Se você se comprometer antes'); itens(r.compromisso.map(v => `Com ${v.se}, ele tende a responder ${v.entao}${v.empate ? ' (ele fica indiferente; considerei o pior para você)' : ''}. Nota sua: ${nota(v.ganho)}.`));
    if (r.ameacaTexto) { titulo('Sua ameaça'); texto(r.ameacaTexto); }
    titulo('Palpites que mudam a escolha'); r.frageis.length ? itens(r.frageis) : texto('Nenhuma nota não confirmada, sozinha, muda a escolha com variação de até 4 pontos.');
    titulo('Para estudar'); itens(conceitosDe(r, d.conceitos).map(k => { const c = referencia(k); return `${c.nome}: ${c.frase} ${c.texto}.`; }));
  }
  titulo('Decisão e resultado'); fecho(caso);
  titulo('Conversa completa'); caso.falas.forEach((f, k) => { const n = [...(caso.rodadas || []).map(r => r.inicio || 0), caso.inicio || 0].lastIndexOf(k); if (n > 0) texto('Rodada ' + (n + 1), { neg: true, dep: 1 }); texto(`${f.q === 'eu' ? 'Você' : 'App'}: ${f.t}`, { tam: 9.5, cor: f.q === 'eu' ? [11, 70, 80] : [50, 60, 65], dep: 1 }); });
  if (caso.modelo) texto('Modelos usados: ' + caso.modelo, { tam: 8, cor: [95, 110, 115] });
  const total = doc.getNumberOfPages(); for (let p = 1; p <= total; p++) { doc.setPage(p); doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(120, 130, 135); doc.text(`${p} de ${total}`, 210 - M, 290, { align: 'right' }); }
  const nome = 'Caso ' + (caso.titulo || 'sem titulo').normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, 50) + ' ' + (n0 > 1 ? 'rodada ' + n0 + ' ' : '') + new Date().toLocaleDateString('sv-SE') + '.pdf';
  return { blob: doc.output('blob'), nome };
}
