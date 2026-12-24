# Estrategista

App pessoal de teoria dos jogos por voz e texto. HTML e JavaScript puros, publicado na Vercel.

## Publicar
1. Repositório **privado** no GitHub com o conteúdo desta pasta (`api`, `public`, `package.json`) na raiz.
2. Na Vercel: Add New, Project, escolher o repositório, Deploy.
3. Settings, Environment Variables: `GEMINI_API_KEY` com a chave do Gemini. Opcional: `APP_SENHA`, para o app pedir senha.
4. Deployments, Redeploy. Abrir o link no Safari e usar Compartilhar, Adicionar à Tela de Início.

## Onde mexer
- `public/instrucoes.js`: jeito de falar e as cinco perguntas.
- `public/aulas.js`: aulas, conceitos e capítulos.
- `public/motor.js`: cálculo exato do jogo (não usa IA).
- `api/_gemini.js` e `public/voz.js`: nomes dos modelos do Gemini.

Os casos ficam no navegador do celular. O PDF é a cópia definitiva e leva os dados do caso dentro dele: em Casos, "Continuar um caso pelo PDF" reabre tudo, com as rodadas.
