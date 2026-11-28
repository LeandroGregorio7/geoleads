# Plano — GeoSmart Prospecting Desk

## Objetivo
Refazer o painel como um CRM manual assistido para descoberta e acompanhamento de empresas aderentes à oferta da GeoSmart.

## Entregas
- Descoberta por oferta, palavras-chave, setor, região/estado/país e idioma.
- Sugestão local de palavras-chave baseada no texto da oferta, sem alegar conexão com IA externa.
- Ranking de registros existentes por score de match e explicação dos sinais usados.
- Salvamento de empresas na carteira, edição de contato, notas, status, canal e próximo follow-up.
- Rascunhos de email e WhatsApp com links `mailto:` e `wa.me`; não há envio automático nesta versão.
- Configurações locais do telefone do usuário e preferências da operação.

## Limites importantes
A busca atual trabalha sobre registros já importados/manualizados no navegador. Para busca externa real, envio automático de email ou WhatsApp, será necessário integrar uma fonte/API autorizada e credenciais próprias. O número do usuário serve como identificação/preferência; para WhatsApp, cada prospect precisa ter o próprio número e o envio automático exige WhatsApp Business API ou ferramenta equivalente.

## Estrutura
- `public/index.html`: shell do CRM, descoberta, carteira, painel lateral e modais.
- `public/app.js`: estado local, scoring, filtros, CRUD de prospects, mensagens e exportação.
- `public/styles.css`: identidade visual da GeoSmart e layout responsivo.
- `public/data/prospects.json`: base pública inicial já pesquisada.
