# GeoSmart Prospecting Desk

CRM manual assistido para descobrir, qualificar e acompanhar empresas que podem contratar serviços da GeoSmart.

## O que mudou

O painel agora começa pela oferta do negócio. Você informa o que vende, região, setor e palavras-chave. O app sugere termos a partir do texto, calcula um score de match sobre a base disponível e ordena os resultados com os sinais encontrados. Os registros podem ser salvos na carteira, editados e acompanhados por status, notas e próximo follow-up.

Cada ficha permite preparar um email ou WhatsApp personalizado. O botão abre um rascunho no aplicativo correspondente; a mensagem não é enviada sem revisão. A carteira pode ser exportada como CSV e todas as alterações ficam no `localStorage` deste navegador.

## Busca externa e envios

Esta versão trabalha sobre os prospects já cadastrados e sobre novas fichas adicionadas manualmente. Ela não finge fazer scraping ou envio automático. Para buscar empresas novas na web, será necessário conectar uma fonte/API autorizada. Para enviar emails automaticamente, será necessário um provedor de email. Para WhatsApp, o número do usuário pode ser salvo em Configurações como identificação do remetente, mas não é suficiente para enviar mensagens: cada prospect precisa ter seu próprio número e o envio automático exige WhatsApp Business API ou serviço equivalente.

## Uso local

O app abre em `public/index.html`. Para testar:

```bash
python3 -m http.server 3000 --bind 0.0.0.0 --directory public
```

Depois, acesse `http://localhost:3000`. O manifesto `public/manus-routes.json` mantém a rota principal do painel.
