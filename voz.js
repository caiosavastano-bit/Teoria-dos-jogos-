// Conversa em tempo real com o Gemini. Mesma base que funcionou no Pelúcia Ao Vivo.
const MODELOS = ['gemini-3.8-live', 'gemini-3.1-flash-live-preview'];
const FERRAMENTA = [{ functionDeclarations: [{ name: 'gerar_analise', description: 'Gera na tela a análise completa do caso. Chame quando as cinco perguntas estiverem respondidas e ele confirmar o resumo, ou quando ele pedir a análise.', parameters: { type: 'OBJECT', properties: { palpite_outro: { type: 'STRING', description: 'O que ele acha que o outro lado vai fazer, nas palavras dele. Vazio se não disse.' }, palpite_eu: { type: 'STRING', description: 'O que ele faria. Vazio se não disse.' }, chance: { type: 'NUMBER', description: 'Chance de 0 a 100 que ele deu. Omita se não disse.' } } } }] }];
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));

export class Voz {
  // op: { sistema(), abertura(retomando), pedirPasse(), interromper(), aoFase(fase,msg), aoOuvir(t), aoDizer(t), aoTurno(), aoFerramenta(), aoNivel(n,falando), log(t), aoErro(t) }
  constructor(op) { this.op = op; this.fase = 'off'; this.fontes = new Set(); this.proximo = 0; this.ate = 0; this.quedas = 0; }
  _fase(f, m) { this.fase = f; this.op.aoFase(f, m); }

  async iniciar(retomando = false) {
    this.meu = false;
    this._fase('ligando', retomando ? 'A ligação caiu. Reconectando...' : 'Conectando...');
    try {
      const AC = window.AudioContext || window.webkitAudioContext; // precisa nascer dentro do toque, por causa do iPhone
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state !== 'running') await this.ctx.resume();
      if (!this.stream) this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch { this._desligar(); return this._fase('off', 'Microfone bloqueado. No Safari: menu da barra de endereço, Ajustes do Site, Microfone, Permitir.'); }
    let ws = null, usada = null;
    try {
      const p = await this.op.pedirPasse(), versoes = [p.versao, p.versao === 'v1beta' ? 'v1alpha' : 'v1beta'];
      let lista = []; for (const nivel of [2, 1, 0]) for (const modelo of MODELOS) for (const versao of versoes) lista.push({ modelo, versao, nivel });
      const lembrada = ler('est_combo', null);
      if (lembrada) lista = [lembrada, ...lista.filter(t => JSON.stringify(t) !== JSON.stringify(lembrada))];
      let passe = p.token;
      for (const t of lista) {
        if (this.fase !== 'ligando') return;
        try { if (!passe) passe = (await this.op.pedirPasse()).token; ws = await this._abrir(t, passe); usada = t; break; }
        catch (m) { this.op.log(`${t.modelo} ${t.versao} n${t.nivel}: ${m?.message || m}`); passe = null; }
      }
    } catch (e) { this._desligar(); this._fase('off', 'Não consegui conectar.'); return this.op.aoErro(e.message || String(e)); }
    if (this.fase !== 'ligando') { try { ws?.close(1000); } catch {} return; }
    if (!ws) { this._desligar(); this._fase('off', 'Não consegui conectar.'); return this.op.aoErro('A voz não conectou. Você pode continuar por texto. Toque em "Detalhes da conexão" e me mande um print.'); }
    gravar('est_combo', usada);
    this.ws = ws; this.nivel = usada.nivel; this.desde = Date.now();
    this.op.log(`conectado: ${usada.modelo} ${usada.versao} n${usada.nivel}`);
    if (usada.nivel === 0) this.op.aoErro('A voz conectou sem legendas. Sem o texto da conversa, a análise não sai: me mande um print dos detalhes da conexão.');
    this._microfone();
    this._fase('on', this.op.interromper() ? 'Ao vivo. Pode interromper quando quiser.' : 'Ao vivo. Fale quando ele terminar.');
    navigator.wakeLock?.request('screen').then(w => { this.wake = w; }).catch(() => {});
    this.dizerAoModelo(this.op.abertura(retomando));
  }

  _abrir(t, passe) {
    return new Promise((ok, falha) => {
      const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.${t.versao}.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(passe)}`);
      ws.binaryType = 'arraybuffer'; let pronto = false;
      const relogio = setTimeout(() => { if (!pronto) { try { ws.close(); } catch {} falha('sem resposta em 8 s'); } }, 8000);
      ws.onopen = () => {
        const setup = { model: 'models/' + t.modelo, generationConfig: { responseModalities: ['AUDIO'] }, systemInstruction: { parts: [{ text: this.op.sistema() }] } };
        if (t.nivel >= 1) { setup.inputAudioTranscription = {}; setup.outputAudioTranscription = {}; }
        if (t.nivel >= 2) { setup.contextWindowCompression = { slidingWindow: {} }; if (this.op.comFerramenta()) setup.tools = FERRAMENTA; }
        ws.send(JSON.stringify({ setup }));
      };
      ws.onmessage = ev => {
        let m; try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data)); } catch { return; }
        if (!pronto && m.setupComplete) { pronto = true; clearTimeout(relogio); return ok(ws); }
        if (pronto) this._tratar(m);
      };
      ws.onerror = () => {};
      ws.onclose = ev => { clearTimeout(relogio); const motivo = `código ${ev.code}${ev.reason ? ' ' + ev.reason.slice(0, 140) : ''}`; if (!pronto) falha(motivo); else if (this.ws === ws) this._caiu(motivo); };
    });
  }

  _tratar(m) {
    if (m.toolCall) for (const f of m.toolCall.functionCalls || []) {
      this._enviar({ toolResponse: { functionResponses: [{ id: f.id, name: f.name, response: { resultado: 'A análise está sendo preparada e leva até um minuto. Avise em uma frase curta e aguarde o resultado.' } }] } });
      if (f.name === 'gerar_analise') this.op.aoFerramenta(f.args || {});
    }
    const s = m.serverContent; if (!s) return;
    if (s.interrupted) this.calar();
    if (s.inputTranscription?.text) this.op.aoOuvir(s.inputTranscription.text);
    for (const p of s.modelTurn?.parts || []) if (p.inlineData?.data) this._tocar(p.inlineData.data, p.inlineData.mimeType);
    if (s.outputTranscription?.text) this.op.aoDizer(s.outputTranscription.text);
    if (s.turnComplete) this.op.aoTurno();
  }

  _tocar(d, mime) {
    const u = bytes(d), n = u.length >> 1; if (!n) return;
    const taxa = Number((String(mime || '').match(/rate=(\d+)/) || [])[1]) || 24000, dv = new DataView(u.buffer);
    const buf = this.ctx.createBuffer(1, n, taxa), c = buf.getChannelData(0);
    for (let i = 0; i < n; i++) c[i] = dv.getInt16(i * 2, true) / 0x8000;
    const f = this.ctx.createBufferSource(); f.buffer = buf; f.connect(this.ctx.destination);
    const q = Math.max(this.proximo, this.ctx.currentTime + 0.06); f.start(q); this.proximo = this.ate = q + buf.duration;
    this.fontes.add(f); f.onended = () => this.fontes.delete(f);
  }
  calar() { this.fontes.forEach(f => { try { f.stop(); } catch {} }); this.fontes.clear(); this.proximo = this.ate = 0; }
  get falando() { return !!this.ctx && this.ate > this.ctx.currentTime - 0.35; }

  _microfone() {
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.proc = this.ctx.createScriptProcessor(4096, 1, 1);
    this.mudo = this.ctx.createGain(); this.mudo.gain.value = 0;
    this.proc.onaudioprocess = ev => {
      const e = ev.inputBuffer.getChannelData(0), falando = this.falando;
      let s = 0; for (let i = 0; i < e.length; i += 8) s += e[i] * e[i];
      this.op.aoNivel(Math.min(1, Math.sqrt(s / (e.length / 8)) * 5), falando);
      if (falando && !this.op.interromper()) return; // sem fone, não escuta a própria voz
      const passo = this.ctx.sampleRate / 16000, n = Math.floor(e.length / passo), out = new Int16Array(n);
      for (let i = 0; i < n; i++) { const a = Math.floor(i * passo), b = Math.min(e.length, Math.floor((i + 1) * passo)); let v = 0; for (let j = a; j < b; j++) v += e[j]; v = Math.max(-1, Math.min(1, v / Math.max(1, b - a))); out[i] = v < 0 ? v * 0x8000 : v * 0x7FFF; }
      this._enviar({ realtimeInput: { audio: { data: b64(new Uint8Array(out.buffer)), mimeType: 'audio/pcm;rate=16000' } } });
    };
    this.src.connect(this.proc); this.proc.connect(this.mudo); this.mudo.connect(this.ctx.destination);
  }
  _enviar(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  dizerAoModelo(t) { this._enviar({ realtimeInput: { text: t } }); }

  _soltarMic() { if (this.proc) this.proc.onaudioprocess = null; for (const k of ['proc', 'src', 'mudo']) { try { this[k]?.disconnect(); } catch {} this[k] = null; } }
  _desligar() { this.calar(); this._soltarMic(); this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; try { this.wake?.release(); } catch {} this.wake = null; }
  _caiu(motivo) {
    this.ws = null; this.op.aoTurno(); this.op.log('fim: ' + motivo);
    const durou = Date.now() - this.desde;
    if (this.meu) { this._desligar(); return this._fase('off', 'Conversa encerrada.'); }
    if (durou > 60000) this.quedas = 0;
    // o Google corta cada ligação em cerca de 10 minutos: reconecta sozinho e continua o caso
    if (durou > 15000 && this.quedas < 2 && !/quota|exhaust|429/i.test(motivo)) { this.quedas++; this.calar(); this._soltarMic(); return this.iniciar(true); }
    this._desligar(); this._fase('off', 'A ligação caiu. Toque para reconectar.');
    if (/quota|exhaust|429|1011/i.test(motivo)) this.op.aoErro('O limite gratuito de voz pode ter acabado por agora. Continue por texto ou tente mais tarde.');
  }
  encerrar() { this.meu = true; if (this.ws) { try { this.ws.close(1000); } catch {} } else { this._desligar(); this._fase('off', 'Conversa encerrada.'); } }
}
