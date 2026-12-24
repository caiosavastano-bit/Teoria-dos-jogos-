// Cria um passe temporário para o celular falar direto com o Gemini em tempo real (mesma base do Pelúcia Ao Vivo).
import { liberado } from './_gemini.js';
export default async function handler(req, res) {
  if (!liberado(req, res)) return;
  const agora = Date.now(), relato = [];
  const body = JSON.stringify({ uses: 1, expireTime: new Date(agora + 30 * 60000).toISOString(), newSessionExpireTime: new Date(agora + 2 * 60000).toISOString() });
  for (const versao of ['v1beta', 'v1alpha']) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/${versao}/auth_tokens`, { method: 'POST', headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY.trim(), 'Content-Type': 'application/json' }, body, signal: AbortSignal.timeout(8000) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.name) { res.setHeader('Cache-Control', 'no-store'); return res.status(200).json({ token: d.name, versao }); }
      relato.push(`${versao}: erro ${r.status} ${String(d?.error?.message || '').slice(0, 120)}`);
    } catch (e) { relato.push(`${versao}: ${String(e?.message || e).slice(0, 80)}`); }
  }
  res.status(502).json({ error: 'Não consegui abrir a conversa por voz. [' + relato.join(' | ') + ']' });
}
