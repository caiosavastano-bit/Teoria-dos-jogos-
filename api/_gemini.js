// Peças comuns do servidor. A chave GEMINI_API_KEY fica só na Vercel.
export const MODELOS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];

export function liberado(req, res) {
  const senha = (process.env.APP_SENHA || '').trim(); // opcional
  if (senha && req.headers['x-senha'] !== encodeURIComponent(senha)) { res.status(401).json({ error: 'senha' }); return false; }
  if (!(process.env.GEMINI_API_KEY || '').trim()) { res.status(500).json({ error: 'Falta a chave GEMINI_API_KEY na Vercel. Depois de cadastrar, faça Redeploy.' }); return false; }
  return true;
}
export function corpo(req) {
  let b = req.body || {};
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  return b;
}
// Tenta os modelos em ordem. json=true exige resposta em JSON válido.
export async function gerar({ sistema, conteudo, json = false, modelos = MODELOS, limite = 25000 }) {
  const relato = [];
  for (const [k, modelo] of modelos.entries()) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: 'POST',
        headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY.trim(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sistema }] }, contents: conteudo,
          generationConfig: { maxOutputTokens: 16000, ...(json ? { responseMimeType: 'application/json' } : {}) },
        }),
        signal: AbortSignal.timeout(Array.isArray(limite) ? limite[k] ?? 15000 : limite),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { relato.push(`${modelo}: erro ${r.status}`); if (r.status === 401 || r.status === 403) break; continue; }
      const txt = (d.candidates?.[0]?.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
      if (!txt) { relato.push(`${modelo}: resposta vazia`); continue; }
      if (!json) return { valor: txt, modelo };
      try { return { valor: JSON.parse((txt.match(/\{[\s\S]*\}/) || [txt])[0]), modelo }; } catch { relato.push(`${modelo}: formato inválido`); }
    } catch (e) { relato.push(`${modelo}: ${e?.name === 'TimeoutError' ? 'demorou demais' : 'sem resposta'}`); }
  }
  const cota = relato.some(x => x.includes('429'));
  throw new Error((cota ? 'O limite gratuito do Gemini pode ter acabado por agora. Tente mais tarde. ' : 'O Gemini não respondeu. Tente de novo. ') + '[' + relato.join(' | ') + ']');
}
