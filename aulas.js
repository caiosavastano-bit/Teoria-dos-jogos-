// Lista fixa e conferida: 24 aulas de Ben Polak (Yale, ECON 159) e capítulos de "The Art of Strategy" (Dixit e Nalebuff).
// A IA só escolhe o código do conceito; aula e capítulo saem daqui, nunca da cabeça dela.
export const AULAS = [
  ['Introdução: cinco primeiras lições', 'O que é estratégia, dominância e dilema do prisioneiro.'],
  ['Colocar-se no lugar do outro', 'Pense no que ele quer antes de escolher.'],
  ['Eliminação iterada e o eleitor mediano', 'Corte as jogadas ruins, dele e suas, uma por vez.'],
  ['Melhor resposta no futebol e nas sociedades', 'A melhor jogada depende do que você espera dele.'],
  ['Equilíbrio de Nash: moda ruim e corrida aos bancos', 'Ponto em que ninguém ganha mudando sozinho.'],
  ['Equilíbrio de Nash: encontros e Cournot', 'Coordenação e disputa por quantidade.'],
  ['Equilíbrio de Nash: compras, posição e voto na linha', 'Bertrand: disputa por preço.'],
  ['Equilíbrio de Nash: localização, segregação e sorteio', 'Pequenas escolhas geram grandes padrões.'],
  ['Estratégias mistas: teoria e tênis', 'Quando ser previsível custa caro.'],
  ['Estratégias mistas: beisebol, encontros e impostos', 'Misturar jogadas e o papel da fiscalização.'],
  ['Estabilidade evolutiva: cooperação e mutação', 'Que comportamentos sobrevivem num grupo.'],
  ['Estabilidade evolutiva: convenção e agressão', 'Como costumes e brigas se estabilizam.'],
  ['Jogos sequenciais: risco moral, incentivos e leões famintos', 'Quem age depois reage; desenhe o incentivo.'],
  ['Indução retroativa: compromisso, espiões e quem joga primeiro', 'Stackelberg e a vantagem de se comprometer.'],
  ['Indução retroativa: xadrez e ameaças críveis', 'Ameaça só vale se for do seu interesse cumprir.'],
  ['Indução retroativa: reputação e duelos', 'Fama de durão e a hora certa de agir.'],
  ['Indução retroativa: ultimatos e barganha', 'Quem tem pressa cede mais.'],
  ['Informação imperfeita e subjogos', 'Decidir sem ver a jogada dele.'],
  ['Subjogo perfeito: casamenteiro e investimento estratégico', 'Investir hoje muda o jogo de amanhã.'],
  ['Subjogo perfeito: guerras de desgaste', 'Brigas longas em que os dois perdem.'],
  ['Jogos repetidos: cooperação e fim do jogo', 'O futuro sustenta a cooperação; o fim a derruba.'],
  ['Jogos repetidos: trapaça, punição e terceirização', 'Quanto o futuro precisa valer para ele cumprir.'],
  ['Informação assimétrica: silêncio e sinalização', 'O que ele revela, inclusive calando.'],
  ['Informação assimétrica: leilões e a maldição do vencedor', 'Ganhar pode significar ter pago demais.'],
];
const C = { 1: 'Dez histórias de estratégia', 2: 'Jogos que se resolvem de trás para a frente', 3: 'Dilemas do prisioneiro e como resolvê-los', 4: 'Um belo equilíbrio', 5: 'Escolha e acaso', 6: 'Movimentos estratégicos', 7: 'Tornar a estratégia crível', 8: 'Interpretar e manipular informação', 9: 'Cooperação e coordenação', 10: 'Leilões, lances e disputas', 11: 'Barganha', 13: 'Incentivos' };
// código: [nome, explicação em uma frase, aulas, capítulo]
export const CONCEITOS = {
  dominancia: ['Estratégia dominante e dominada', 'Dominante é a jogada melhor para você, faça o outro o que fizer; dominada é a que sempre perde para outra.', [1, 2], 3],
  eliminacao: ['Eliminação iterada', 'Cortar as jogadas que ninguém sensato usaria até sobrar pouco.', [2, 3], 4],
  melhor_resposta: ['Melhor resposta', 'A jogada que rende mais para você diante do que o outro deve fazer.', [4], 4],
  nash: ['Equilíbrio de Nash', 'Combinação em que nenhum dos dois ganha mudando sozinho.', [5, 6], 4],
  coordenacao: ['Jogo de coordenação', 'Os dois ganham se combinarem a mesma saída.', [5, 6], 9],
  dilema: ['Dilema do prisioneiro', 'Cada um defende o seu e os dois terminam pior do que cooperando.', [1, 21], 3],
  cournot: ['Cournot', 'Concorrentes escolhem quantidade ao mesmo tempo e o preço resulta disso.', [6], null],
  bertrand: ['Bertrand', 'Concorrentes disputam no preço e a margem tende a sumir.', [7], null],
  stackelberg: ['Stackelberg', 'Quem se compromete primeiro molda a resposta do outro.', [14], 6],
  misto: ['Estratégia mista', 'Variar a jogada de propósito para não ser previsível.', [9, 10], 5],
  retroativa: ['Indução retroativa', 'Começar pelo fim do jogo e voltar até a decisão de hoje.', [13, 14], 2],
  compromisso: ['Compromisso e credibilidade', 'Promessa ou ameaça só funciona se for do seu interesse cumprir.', [14, 15], 7],
  reputacao: ['Reputação', 'O que você faz hoje ensina os outros a tratar você amanhã.', [16], 7],
  barganha: ['Barganha', 'Divide melhor quem tem alternativa boa e menos pressa.', [17], 11],
  subjogo: ['Equilíbrio perfeito em subjogos', 'Plano que continua fazendo sentido em cada etapa, sem blefe vazio.', [18, 19], 2],
  desgaste: ['Guerra de desgaste', 'Briga em que os dois pagam para continuar.', [20], null],
  repetido: ['Jogo repetido', 'O negócio futuro vira o motivo para cumprir hoje.', [21, 22], 3],
  incentivos: ['Incentivos e risco moral', 'Desenhar o contrato para que seja bom para o outro fazer o certo.', [13], 13],
  sinalizacao: ['Sinalização', 'Mostrar algo que só quem fala a verdade conseguiria mostrar.', [23], 8],
  selecao_adversa: ['Seleção adversa', 'Quem mais aceita sua oferta pode ser justamente o pior caso.', [23], 8],
  bayesiano: ['Informação incompleta', 'Você joga sem saber quem o outro é de verdade e trabalha com chances.', [23, 24], 8],
  leilao: ['Leilões', 'O formato da disputa define quanto se paga; vencer pode ser pagar demais.', [24], 10],
};
export function referencia(cod) {
  const c = CONCEITOS[cod]; if (!c) return null;
  return { nome: c[0], frase: c[1], aulas: c[2], texto: `Aula${c[2].length > 1 ? 's' : ''} ${c[2].join(' e ')} do Polak` + (c[3] ? `; The Art of Strategy, cap. ${c[3]} (${C[c[3]]})` : '') };
}
