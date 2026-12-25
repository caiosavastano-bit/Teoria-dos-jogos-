import { limparJogo } from './motor.js';
import { relatar, conceitosDe, resumoParaIA, nota, resumoRodadas, confiancaDe, textoPalpite, ACERTO } from './relato.js';
import { AULAS, CONCEITOS, referencia } from './aulas.js';
import { CASO, ESTUDO } from './instrucoes.js';
import { Voz } from './voz.js';
import { gerarPDF, lerPDF, dataBR } from './pdf.js';

const $ = id => document.getElementById(id);
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
// h('p.classe', {onclick}, filhos...) sempre com texto puro: nada vindo da IA vira HTML
function h(tag, p, ...f) {
  const [t, ...cl] = tag.split('.'), e = document.createElement(t); if (cl.length) e.className = cl.join(' ');
  if (p && (typeof p !== 'object' || p.nodeType || Array.isArray(p))) { f.unshift(p); p = null; }
  for (const k in p || {}) k in e ? (e[k] = p[k]) : e.setAttribute(k, p[k]);
  e.append(...f.flat().filter(x => x !== null && x !== undefined && x !== false && x !== '')); return e;
}

// ---------- casos ----------
let casos = ler('est_casos', []), caso = casos.find(c => c.id === ler('est_atual', null)) || null;
const novoCaso = (modo = 'caso', titulo = '') => ({ id: Date.now().toString(36), criado: Date.now(), modo, titulo, falas: [] });
if (!caso) caso = novoCaso();
function salvar() {
  if (!caso.falas.length && !caso.jogo) return;
  casos = [caso, ...casos.filter(c => c.id !== caso.id)];
  while (!gravar('est_casos', casos) && casos.length > 1) casos.pop();
  gravar('est_atual', caso.id);
}

// ---------- servidor ----------
async function api(rota, corpo) {
  for (let vez = 0; vez < 2; vez++) {
    let r; try { r = await fetch('/api/' + rota, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-senha': encodeURIComponent(ler('est_senha', '')) }, body: JSON.stringify(corpo || {}) }); } catch { throw new Error('Sem internet. Tente de novo.'); }
    const d = await r.json().catch(() => null);
    if (r.status === 401 && vez === 0) { const s = prompt('Senha do app'); if (s) { gravar('est_senha', s.trim()); continue; } }
    if (r.status === 401) throw new Error('Senha incorreta.');
    if (!d) throw new Error(r.status === 404 ? 'A pasta "api" não foi publicada no GitHub.' : `Resposta inesperada do servidor (erro ${r.status}).`);
    if (!r.ok) throw new Error(d.error || 'erro ' + r.status);
    return d;
  }
}

// ---------- conversa ----------
const nRodada = c => (c.rodadas || []).length + 1;
const falasAgora = () => caso.falas.slice(caso.inicio || 0);
const conversaTexto = lim => falasAgora().map(f => `${f.q === 'eu' ? 'CAIO' : 'APP'}: ${f.t}`).join('\n').slice(-lim);
function contexto() {
  if (caso.modo === 'estudo') return `TEMA ESCOLHIDO: ${caso.titulo}\nAULAS:\n${AULAS.map((a, i) => `${i + 1}. ${a[0]}`).join('\n')}\nCONCEITOS:\n${Object.keys(CONCEITOS).map(k => { const c = referencia(k); return `${c.nome}: ${c.texto}`; }).join('\n')}`;
  return [caso.jogo && `ANÁLISE JÁ FEITA DESTA RODADA (${nRodada(caso)}):\n` + resumoParaIA(caso.dados, caso.jogo, relatar(caso.jogo, caso.dados.nome_do_outro, caso.dados.ameaca)),
    caso.rodadas?.length && `ESTAMOS NA RODADA ${nRodada(caso)}. RODADAS ANTERIORES:\n` + resumoRodadas(caso.rodadas)].filter(Boolean).join('\n\n');
}
const scr = () => { const r = $('falas').parentElement; r.scrollTop = r.scrollHeight; };
function desenharFalas() {
  $('tit').textContent = (nRodada(caso) > 1 ? `R${nRodada(caso)}: ` : '') + (caso.titulo || 'Estrategista');
  $('falas').replaceChildren(...(caso.falas.length ? caso.falas.flatMap((f, k) => { const n = [...(caso.rodadas || []).map(r => r.inicio || 0), caso.inicio || 0].lastIndexOf(k); return [n > 0 && h('div.marca', 'Rodada ' + (n + 1)), h(f.q === 'eu' ? 'div.f-eu' : 'div.f-app', f.t)].filter(Boolean); }) : [
    caso.modo === 'estudo' ? h('p.vazio', h('b', caso.titulo), 'Pergunte por voz ou por texto.') : h('p.vazio', h('b', 'O que está acontecendo?'), 'Conte a negociação, o conflito ou a decisão. No plano gratuito do Gemini, use apelidos e arredonde valores.')]));
  $('analisar').hidden = caso.modo === 'estudo' || falasAgora().filter(f => f.q === 'eu').length < (caso.rodadas?.length ? 1 : 2);
  scr();
}
const falar = (q, t) => { caso.falas.push({ q, t, h: Date.now() }); salvar(); desenharFalas(); };
function erro(t) { $('falas').append(h('div.erro', { role: 'alert' }, t)); scr(); }

let parcial = null; // fala em andamento na voz
function acumular(q, t) {
  if (!parcial || parcial.q !== q) { fecharParcial(); parcial = { q, t: '', el: h(q === 'eu' ? 'div.f-eu' : 'div.f-app') }; $('falas').querySelector('.vazio')?.remove(); $('falas').append(parcial.el); }
  parcial.t += t; parcial.el.textContent = parcial.t; scr();
}
function fecharParcial() { const p = parcial; parcial = null; if (p && p.t.trim()) falar(p.q, p.t.trim()); }

const voz = new Voz({
  sistema: () => (caso.modo === 'estudo' ? ESTUDO : CASO) + '\n\nCONTEXTO\n' + contexto() + (caso.falas.length ? '\n\nCONVERSA ATÉ AQUI\n' + conversaTexto(8000) : ''),
  comFerramenta: () => caso.modo !== 'estudo',
  abertura: volta => volta ? 'A ligação caiu e voltou. Continue de onde paramos, em uma frase.' : caso.rodadas?.length && !falasAgora().some(f => f.q === 'eu') ? 'Começou uma nova rodada. Em até duas frases, lembre a previsão anterior e pergunte o que aconteceu de verdade.' : caso.falas.length ? 'Cumprimente em uma frase e retome a conversa de onde parou.' : caso.modo === 'estudo' ? 'Comece a explicar o tema escolhido.' : 'Cumprimente em uma frase curta e pergunte qual é a situação.',
  pedirPasse: () => api('live-token'),
  interromper: () => $('inter').checked,
  aoFase(f, m) { const b = $('ligar'); b.className = f === 'on' ? 'on' : ''; b.firstChild.textContent = f === 'on' ? 'Encerrar conversa' : f === 'ligando' ? 'Conectando... (tocar cancela)' : 'Conversar por voz'; $('dica').textContent = m || ''; if (f !== 'on') b.querySelector('i').style.width = 0; },
  aoOuvir: t => acumular('eu', t), aoDizer: t => acumular('app', t), aoTurno: fecharParcial,
  aoFerramenta: a => { fecharParcial(); const ch = Number(a.chance), txt = v => String(v || '').trim(); if (!caso.palpite && (txt(a.palpite_outro) || txt(a.palpite_eu))) caso.palpite = { outro: txt(a.palpite_outro), eu: txt(a.palpite_eu), chance: a.chance != null && ch >= 0 && ch <= 100 ? Math.round(ch) : null }; analisar(); },
  aoNivel(n) { $('ligar').querySelector('i').style.width = n * 100 + '%'; },
  log(t) { $('log').textContent += t + '\n'; }, aoErro: erro,
});
$('ligar').onclick = () => (voz.fase === 'off' ? voz.iniciar() : voz.encerrar());
document.addEventListener('visibilitychange', () => { if (document.hidden && voz.fase !== 'off') voz.encerrar(); });
$('inter').checked = ler('est_inter', false); $('inter').onchange = e => gravar('est_inter', e.target.checked);

async function enviar() {
  const t = $('txt').value.trim(); if (!t || $('enviar').disabled) return;
  $('txt').value = ''; fecharParcial(); falar('eu', t);
  if (voz.fase === 'on') { voz.calar(); return voz.dizerAoModelo(t); }
  const alvo = caso; $('enviar').disabled = true; $('dica').textContent = 'Pensando...';
  try { const r = await api('chat', { falas: falasAgora(), modo: caso.modo, contexto: contexto() }); if (caso === alvo) falar('app', r.texto); }
  catch (e) { if (caso === alvo) erro(e.message); }
  $('enviar').disabled = false; $('dica').textContent = '';
}
$('enviar').onclick = enviar;
$('txt').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } };

// ---------- análise ----------
let ocupado = false;
async function analisar() {
  if (ocupado) return; ocupado = true; const alvo = caso, b = $('analisar');
  b.disabled = true; b.textContent = 'Montando o jogo...';
  try {
    const r = await api('analisar', { etapa: 'montar', conversa: conversaTexto(40000), anteriores: resumoRodadas(caso.rodadas) }), d = r.dados, jogo = limparJogo(d);
    if (!jogo) {
      const f = (d.faltam || []).slice(0, 4);
      const t = 'Ainda não dá para calcular. Preciso saber: ' + (f.join(' ') || 'o que cada lado pode fazer e o que ganha ou perde.');
      if (caso === alvo) { if (voz.fase === 'on') voz.dizerAoModelo('Faltam dados para a análise. Pergunte, uma por vez: ' + (f.join(' ') || 'jogadas e ganhos de cada lado.')); else falar('app', t); }
      return;
    }
    for (const v of [alvo.jogo, alvo.rodadas?.[alvo.rodadas.length - 1]?.jogo].filter(Boolean)) // nota já confirmada por ele continua confirmada se não mudou
      jogo.cel.forEach((l, i) => l.forEach((c, k) => { const z = v.cel[v.eu.indexOf(jogo.eu[i])]?.[v.outro.indexOf(jogo.outro[k])]; if (z) for (const q of ['a', 'b']) if (z['f' + q] === 'fato' && z[q] === c[q]) c['f' + q] = 'fato'; }));
    const ant = alvo.rodadas?.[alvo.rodadas.length - 1], f = d.rodada_anterior || {}; // completa a rodada anterior com o que ele contou, sem apagar o que ele escreveu
    if (ant) { ant.decisao ||= f.decisao || ''; ant.aconteceu ||= f.aconteceu || ''; if (ACERTO[f.app_acertou]) ant.acerto ||= f.app_acertou; if (ant.palpite && ACERTO[f.caio_acertou]) ant.acertoMeu ||= f.caio_acertou; }
    Object.assign(alvo, { dados: d, jogo, original: structuredClone(jogo), titulo: alvo.rodadas?.length ? alvo.titulo : String(d.titulo || 'Caso').slice(0, 60), texto: null, desatualizado: false, modelo: r.modelo });
    b.textContent = 'Escrevendo a recomendação...';
    if (caso === alvo) { salvar(); desenharFalas(); desenharAnalise(); if (voz.fase !== 'on') ver('analise'); }
    await explicar(alvo);
  } catch (e) { if (caso === alvo) { ver('conversar'); erro(e.message); if (voz.fase === 'on') voz.dizerAoModelo('A análise falhou. Avise em uma frase que ele pode tentar de novo pelo botão.'); } }
  finally { ocupado = false; b.disabled = false; b.textContent = 'Gerar análise'; }
}
async function explicar(alvo = caso) {
  const marca = JSON.stringify(alvo.jogo);
  try {
    const r = await api('analisar', { etapa: 'explicar', resumo: resumoParaIA(alvo.dados, alvo.jogo, relatar(alvo.jogo, alvo.dados.nome_do_outro, alvo.dados.ameaca)) + `\nPALPITE DELE: ${textoPalpite(alvo.palpite) || 'não deu'}` + (alvo.rodadas?.length ? '\n\nRODADAS ANTERIORES (memória do caso):\n' + resumoRodadas(alvo.rodadas) : '') });
    alvo.texto = r.dados; alvo.textoDe = marca; if (r.dados.confianca === 'media') r.dados.confianca = 'média'; alvo.desatualizado = marca !== JSON.stringify(alvo.jogo); alvo.erroTexto = '';
    if (!String(alvo.modelo || '').includes(r.modelo)) alvo.modelo = [alvo.modelo, r.modelo].filter(Boolean).join(', ');
    if (caso === alvo && voz.fase === 'on') voz.dizerAoModelo('RESULTADO DA ANÁLISE, já na tela. Explique em até 3 frases:\n' + (r.dados.voz || r.dados.recomendacao) + '\n\n' + contexto());
  } catch (e) { alvo.erroTexto = e.message; }
  if (caso === alvo) { salvar(); desenharAnalise(); } else gravar('est_casos', casos);
}
$('analisar').onclick = () => (caso.palpite || voz.fase === 'on' ? analisar() : pedirPalpite());
// O palpite vem antes da análise: é ele que treina o raciocínio
function pedirPalpite() {
  const dlg = $('dlg'), o = h('textarea', { rows: 2 }), e = h('textarea', { rows: 2 }), c = h('input', { type: 'number', inputMode: 'numeric', min: 0, max: 100 });
  dlg.replaceChildren(h('b', 'Antes de ver a análise, qual é o seu palpite?'), h('label.campo', 'O que o outro lado vai fazer?', o), h('label.campo', 'O que você faria?', e), h('label.campo', 'Sua chance de acertar o que ele fará (%)', c),
    h('button.bt.f.l', { onclick: () => { if (!o.value.trim() && !e.value.trim()) return o.focus(); caso.palpite = { outro: o.value.trim(), eu: e.value.trim(), chance: c.value === '' ? null : Math.max(0, Math.min(100, Math.round(Number(c.value)))) }; salvar(); dlg.close(); analisar(); } }, 'Guardar e analisar'),
    h('button.bt.l', { onclick: () => { dlg.close(); analisar(); } }, 'Pular desta vez'));
  dlg.showModal();
}
// Fecha a rodada atual na memória do caso e começa a próxima cobrando o que aconteceu
function novaRodada() {
  if (ocupado || !caso.jogo) return;
  if (voz.fase !== 'off') voz.encerrar(); fecharParcial();
  const r = { data: Date.now(), inicio: caso.inicio || 0 };
  for (const k of ['dados', 'jogo', 'texto', 'palpite', 'decisao', 'aconteceu', 'acerto', 'acertoMeu']) { if (caso[k] != null) r[k] = caso[k]; delete caso[k]; }
  for (const k of ['original', 'textoDe', 'desatualizado', 'erroTexto']) delete caso[k];
  caso.rodadas = [...(caso.rodadas || []), r]; caso.inicio = caso.falas.length;
  const prev = r.texto?.previsao?.texto, p = r.palpite?.outro;
  falar('app', `Rodada ${nRodada(caso)}.` + (prev ? ` Eu previ: ${prev.replace(/[.\s]*$/, '')}.` : '') + (p ? ` Você previu: ${p.replace(/[.\s]*$/, '')}.` : '') + (r.aconteceu ? ` Você registrou: ${r.aconteceu.replace(/[.\s]*$/, '')}. O que mais mudou desde então?` : ' O que aconteceu de verdade, e o que você fez?'));
  desenharAnalise(); ver('conversar');
}

const lista = v => h('ul', (v || []).map(x => h('li', String(x))));
const bloco = (t, v) => (v?.length ? [h('h2', t), lista(v)] : []);
function mudou() { caso.desatualizado = !!caso.texto && caso.textoDe !== JSON.stringify(caso.jogo); salvar(); const r = $('analise'), y = r.scrollTop; desenharAnalise(); r.scrollTop = y; }
function desenharAnalise() {
  const raiz = $('analise'), d = caso.dados, j = caso.jogo;
  const placar = (o, k, rot) => h('label.campo', rot, h('select', { onchange: e => { o[k] = e.target.value; salvar(); } }, [['', 'Ainda não sei'], ['sim', 'Acertou'], ['parte', 'Em parte'], ['nao', 'Errou']].map(([v, t]) => h('option', { value: v, selected: (o[k] || '') === v }, t))));
  const fecho = o => [o.texto?.previsao?.texto && h('p', h('b', 'Previsão do app: '), o.texto.previsao.texto, o.texto.previsao.chance != null ? ` (${Math.round(o.texto.previsao.chance * 100)}% de chance, estimativa)` : ''), o.palpite && h('p', h('b', 'Seu palpite: '), textoPalpite(o.palpite)),
    ...[['O que decidi', 'decisao'], ['O que aconteceu', 'aconteceu']].map(([t, k]) => h('label.campo', t, h('textarea', { rows: 2, value: o[k] || '', onchange: e => { o[k] = e.target.value; salvar(); } }))),
    o.texto?.previsao?.texto && placar(o, 'acerto', 'A previsão do app acertou?'), o.palpite && placar(o, 'acertoMeu', 'O seu palpite acertou?')].filter(Boolean);
  const antes = caso.rodadas?.length ? [h('h2', 'Rodadas anteriores'), ...caso.rodadas.map((o, k) => h('details.rod', h('summary', h('b', `Rodada ${k + 1}: `), relatar(o.jogo, o.dados.nome_do_outro).rec.nome, h('small', o.aconteceu ? 'Aconteceu: ' + o.aconteceu : 'Falta registrar o que aconteceu')), h('p', o.dados.situacao), ...fecho(o)))] : [];
  if (!j) return raiz.replaceChildren(h('p.vazio', { style: `margin-top:${antes.length ? 8 : 30}vh!important` }, h('b', antes.length ? `Rodada ${nRodada(caso)} sem análise ainda` : 'Nenhuma análise ainda'), antes.length ? 'Conte em Conversar o que aconteceu e toque em Gerar análise.' : 'Conte a situação em Conversar e toque em Gerar análise.'), ...antes);
  const r = relatar(j, d.nome_do_outro, d.ameaca), x = caso.texto, conf = confiancaDe(r, d, x), ele = d.nome_do_outro || 'Ele';
  const num = (v, f) => h(f === 'fato' ? 'i' : 'i.duv', { style: 'font-style:normal' }, nota(v));
  const tab = h('table.t' + j.outro.length,
    h('thead', h('tr', h('th', ''), j.outro.map(o => h('th', { scope: 'col' }, o)))),
    h('tbody', j.eu.map((e, i) => h('tr', h('th', { scope: 'row' }, e), j.outro.map((o, k) => {
      const c = j.cel[i][k], n = r.c.nash.some(([a, b]) => a === i && b === k);
      return h('td', h('button' + (n ? '.nash' : '') + (i === r.c.rec.i ? '.esc' : ''), { onclick: () => editar(i, k), 'aria-label': `${e} com ${o}: você ${nota(c.a)}, ele ${nota(c.b)}. Ajustar.` }, h('b', num(c.a, c.fa)), h('span', num(c.b, c.fb))));
    })))));
  const sel = (rot, campo, ops) => h('label.campo', rot, h('select', { onchange: e => { j[campo] = e.target.value; mudou(); } }, ops.map(([v, t]) => h('option', { value: v, selected: j[campo] === v }, t))));
  const q = d.cinco_perguntas || {};
  raiz.replaceChildren(...[
    d.faltam?.length ? h('div.aviso', h('b', 'Rascunho. Estas respostas podem mudar a análise:'), lista(d.faltam), h('button.bt.p', { onclick: () => ver('conversar') }, 'Responder')) : null,
    h('div.rec', h('p', 'Melhor jogada pela conta'), h('p.g', r.rec.nome), h('p', x && !caso.desatualizado ? x.recomendacao : r.rec.regra), r.rec.alerta && h('p', r.rec.alerta)),
    h('button.bt.l', { onclick: novaRodada }, `Houve novidade: abrir rodada ${nRodada(caso) + 1}`),
    ...(caso.rodadas?.length ? bloco('O que mudou desde a rodada anterior', d.o_que_mudou) : []),
    caso.palpite && h('p', h('b', 'Seu palpite: '), textoPalpite(caso.palpite) + '. ', x?.sobre_palpite || ''),
    caso.desatualizado || caso.erroTexto ? h('div.aviso', { style: 'margin-top:14px' }, caso.erroTexto || 'Você mudou o jogo. A conta já foi refeita, mas o texto abaixo é o antigo. ', h('button.bt.p', { onclick: async e => { e.target.disabled = true; e.target.textContent = 'Escrevendo...'; await explicar(); } }, 'Reescrever o texto')) : null,
    !x && !caso.erroTexto && ocupado ? h('p.leg', 'Escrevendo a explicação...') : null,
    ...(x ? [h('p', x.porque || ''), h('p', h('b', `Confiança ${conf.nivel}. `), conf.motivo), x.ressalva && h('p', h('b', 'Ressalva: '), x.ressalva), ...bloco('Como fazer', x.como_fazer), ...bloco('Suas cartas: mostrar ou guardar', x.cartas), ...bloco('Riscos', x.riscos)] : []),
    h('h2', 'Tabela do jogo'), h('div.tab', tab),
    h('p.leg', `Número de cima é seu, o de baixo é de: ${ele}. Notas de -10 a 10. O "?" marca palpite não confirmado. Borda escura é ponto estável. Toque para ajustar e a conta refaz.`),
    h('button.bt.p', { hidden: JSON.stringify(j) === JSON.stringify(caso.original), onclick: () => { caso.jogo = structuredClone(caso.original); mudou(); } }, 'Voltar ao original'),
    h('h2', r.tipo), h('p', r.tipoFrase), lista(r.conta), d.parecido_com && h('p.leg', 'Modelo parecido, na opinião da IA: ' + d.parecido_com),
    h('h2', 'Ação e reação'), ...r.reacao.map(v => h('div.par', h('span', 'Se ele fizer ' + v.se), h('span', h('b', v.entao), ' ', h('small', 'nota ' + nota(v.ganho))))),
    h('h2', 'E se eu me comprometer antes?'), ...r.compromisso.map(v => h('div.par.c', h('span', 'Você crava ' + v.se), h('span', 'Ele tende a ', h('b', v.entao), ' ', h('small', 'nota sua ' + nota(v.ganho))))),
    h('p.leg', 'Só vale se ele acreditar que você não volta atrás.'),
    r.ameacaTexto && h('h2', 'Sua ameaça'), r.ameacaTexto && h('p', r.ameacaTexto),
    h('h2', 'Mude as condições'),
    sel('Quem joga primeiro?', 'ordem', [['indefinido', 'Não sei'], ['simultaneo', 'Ao mesmo tempo'], ['eu_primeiro', 'Eu'], ['ele_primeiro', 'O outro lado']]),
    sel('O jogo se repete?', 'repete', [['indefinido', 'Não sei'], ['nao', 'É uma vez só'], ['sim', 'Vamos negociar de novo']]),
    h('label.campo', 'Chance de novo negócio (%)', h('input', { type: 'number', inputMode: 'numeric', min: 0, max: 100, value: j.chance == null ? '' : Math.round(j.chance * 100), onchange: e => { const v = e.target.value; j.chance = v === '' ? null : Math.max(0, Math.min(100, Number(v))) / 100; mudou(); } })),
    h('h2', 'Palpites que mudam a escolha'), r.frageis.length ? lista(r.frageis) : h('p', 'Nenhuma nota não confirmada, sozinha, muda a escolha com variação de até 4 pontos.'),
    ...bloco('Premissas', x?.premissas),
    h('h2', 'As cinco perguntas'), ...[['Jogadores', q.jogadores], ['Jogadas', q.estrategias], ['Ganhos', q.ganhos], ['O que ele sabe', q.informacao], ['Repetição', q.repeticao], ['Sua alternativa', d.minha_alternativa], ['Alternativa dele', d.alternativa_dele]].filter(v => v[1]).map(v => h('p', h('b', v[0] + ': '), v[1])),
    h('h2', 'Para estudar'), ...conceitosDe(r, d.conceitos).map(k => { const c = referencia(k); return h('p', h('b', c.nome + '. '), c.frase, h('small', { style: 'display:block;color:var(--suave)' }, c.texto)); }),
    h('h2', 'Previsão, decisão e resultado'),
    ...fecho(caso), ...antes,
    h('button.bt.f.l', { onclick: () => enviarPDF(caso) }, 'Enviar PDF do caso'),
  ].filter(Boolean));
}
function editar(i, k) {
  const c = { ...caso.jogo.cel[i][k] }, dlg = $('dlg');
  const linha = (rot, l) => { const n = h('b', nota(c[l])), p = s => () => { c[l] = Math.max(-10, Math.min(10, c[l] + s)); n.textContent = nota(c[l]); }; return h('div', h('div.pas', h('span', rot), h('button', { onclick: p(-1), 'aria-label': 'Diminuir' }, '−'), n, h('button', { onclick: p(1), 'aria-label': 'Aumentar' }, '+')), h('label', h('input', { type: 'checkbox', checked: c['f' + l] === 'fato', onchange: e => { c['f' + l] = e.target.checked ? 'fato' : 'estimativa'; } }), ' Tenho certeza')); };
  dlg.replaceChildren(h('b', `${caso.jogo.eu[i]} com ${caso.jogo.outro[k]}`), c.pq && h('p.leg', c.pq), linha('Você', 'a'), linha(caso.dados.nome_do_outro || 'Outro lado', 'b'),
    h('button.bt.f.l', { onclick: () => { caso.jogo.cel[i][k] = c; dlg.close(); mudou(); } }, 'Salvar e refazer a conta'), h('button.bt.l', { onclick: () => dlg.close() }, 'Cancelar'));
  dlg.showModal();
}

// ---------- PDF ----------
async function enviarPDF(c) {
  let r; try { r = gerarPDF(c); } catch (e) { return alert('Não consegui gerar o PDF: ' + e.message); }
  const arq = new File([r.blob], r.nome, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [arq] })) { try { return await navigator.share({ files: [arq], title: r.nome }); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = h('a', { href: URL.createObjectURL(r.blob), download: r.nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

// ---------- casos e estudo ----------
const jogoOk = j => Array.isArray(j?.eu) && Array.isArray(j.outro) && j.eu.length > 1 && j.outro.length > 1 && j.cel?.length === j.eu.length && j.cel.every(l => l?.length === j.outro.length && l.every(c => Number.isFinite(c?.a) && Number.isFinite(c?.b)));
async function importar(arq) {
  if (!arq) return;
  const c = await lerPDF(arq).catch(() => null);
  const ok = c && c.id && Array.isArray(c.falas) && c.falas.every(f => typeof f?.t === 'string') && (!c.jogo || (c.dados && jogoOk(c.jogo))) && (c.rodadas || []).every(r => r.dados && jogoOk(r.jogo));
  if (!ok) return alert('Não achei os dados do caso neste PDF. Use o arquivo original enviado pelo app, não uma impressão ou foto dele.');
  if (casos.some(x => x.id === c.id) && !confirm('Este caso já está no celular. Trocar pela versão do PDF?')) return;
  casos = [c, ...casos.filter(x => x.id !== c.id)]; abrir(c, c.jogo || c.rodadas?.length ? 'analise' : 'conversar'); salvar();
}
function abrir(c, v = 'conversar') { if (voz.fase !== 'off') voz.encerrar(); fecharParcial(); caso = c; gravar('est_atual', c.id); desenharFalas(); desenharAnalise(); ver(v); }
function desenharCasos() {
  const todas = casos.flatMap(c => [...(c.rodadas || []), c]);
  const conta = (k, quem) => { const n = todas.filter(r => r[k]), q = v => n.filter(r => r[k] === v).length; return n.length ? h('p', h('b', `${quem}: `), `${q('sim')} certas, ${q('parte')} em parte e ${q('nao')} erradas, em ${n.length}.`) : null; };
  const entrada = h('input', { type: 'file', accept: 'application/pdf,.pdf', hidden: true, onchange: e => { importar(e.target.files[0]); e.target.value = ''; } });
  const abrirPDF = [entrada, h('button.bt.l', { onclick: () => entrada.click() }, 'Continuar um caso pelo PDF')];
  $('casos').replaceChildren(...(casos.length ? [
    conta('acertoMeu', 'Seus palpites'), conta('acerto', 'Previsões do app'),
    ...casos.map(c => h('div.item', h('button', { onclick: () => abrir(c, c.jogo ? 'analise' : 'conversar') }, h('b', c.titulo || c.falas[0]?.t.slice(0, 50) || 'Caso'), h('small', `${dataBR(c.criado)}${c.rodadas?.length ? ', rodada ' + nRodada(c) : ''}${c.modo === 'estudo' ? ', estudo' : c.jogo && !c.acerto ? ', falta conferir o resultado' : ''}`)),
      h('button.bt.p', { onclick: () => enviarPDF(c) }, 'PDF'), h('button.bt.p', { onclick: () => { if (confirm('Apagar este caso do celular?')) { casos = casos.filter(z => z !== c); gravar('est_casos', casos); if (caso === c) { caso = novoCaso(); desenharFalas(); desenharAnalise(); } desenharCasos(); } } }, 'Apagar'))),
    h('p.leg', 'Os casos ficam só neste celular. O PDF é a cópia definitiva: envie para o seu e-mail. Ele também serve para continuar o caso em outro aparelho.'),
    ...abrirPDF,
  ].filter(Boolean) : [h('p.vazio', { style: 'margin-top:30vh!important' }, h('b', 'Nenhum caso guardado'), 'Eles aparecem aqui assim que você começa a conversar.'), ...abrirPDF]));
}
function desenharEstudo() {
  const vistas = ler('est_aulas', [1, 2, 3]), prox = AULAS.findIndex((_, i) => !vistas.includes(i + 1));
  $('estudar').replaceChildren(
    h('p', prox >= 0 ? h('b', `Próxima: aula ${prox + 1}. `) : h('b', 'Curso completo. '), `${vistas.length} de 24 assistidas. Toque numa aula para conversar sobre ela.`),
    ...AULAS.map((a, i) => h('div.item', h('button', { onclick: () => abrir(novoCaso('estudo', `Aula ${i + 1}: ${a[0]}`)) }, h('b', `${i + 1}. ${a[0]}`), h('small', a[1])),
      h('input', { type: 'checkbox', checked: vistas.includes(i + 1), 'aria-label': `Aula ${i + 1} assistida`, onchange: e => { gravar('est_aulas', e.target.checked ? [...vistas, i + 1] : vistas.filter(v => v !== i + 1)); desenharEstudo(); } }))));
}
function ver(v) {
  document.querySelectorAll('main section').forEach(s => s.classList.toggle('on', s.id === 's-' + v));
  document.querySelectorAll('#nav button').forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-current', b.dataset.v === v); });
  if (v === 'casos') desenharCasos(); if (v === 'estudar') desenharEstudo(); if (v === 'conversar') scr();
}
$('nav').onclick = e => { const v = e.target.dataset?.v; if (v) ver(v); };
$('novo').onclick = () => abrir(novoCaso());
desenharFalas(); desenharAnalise();
