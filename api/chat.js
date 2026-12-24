// Conversa por texto, quando a chamada de voz está desligada.
import { liberado, corpo, gerar } from './_gemini.js';
import { CASO, ESTUDO } from '../public/instrucoes.js';
export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  if (!liberado(req, res)) return;
  const { falas = [], modo, contexto = '' } = corpo(req);
  const conteudo = [];
  for (const f of falas.slice(-60)) {
    const role = f.q === 'eu' ? 'user' : 'model', text = String(f.t || '').slice(0, 4000);
    if (!text || (!conteudo.length && role === 'model')) continue;
    const ult = conteudo[conteudo.length - 1];
    if (ult && ult.role === role) ult.parts[0].text += '\n' + text; else conteudo.push({ role, parts: [{ text }] });
  }
  if (!conteudo.length) return res.status(400).json({ error: 'Sem texto' });
  try {
    const r = await gerar({ sistema: (modo === 'estudo' ? ESTUDO : CASO) + '\nEsta conversa é por texto: a ferramenta gerar_analise não existe aqui e o palpite é pedido na tela, não por você.' + (contexto ? '\n\nCONTEXTO\n' + String(contexto).slice(0, 24000) : ''), conteudo, limite: 18000 });
    res.status(200).json({ texto: r.valor });
  } catch (e) { res.status(502).json({ error: e.message }); }
}
