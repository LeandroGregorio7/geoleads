# GeoSmart Prospects

Painel privado de prospecção B2B da GeoSmart. Reúne os 15 contatos pesquisados no DF, Goiás, Minas Gerais e região metropolitana de São Paulo, além das páginas e fontes públicas utilizadas no mapeamento.

## Uso

O app abre em `public/index.html`. No ambiente de desenvolvimento, o diretório `public` é servido em `http://localhost:3000` com `python3 -m http.server 3000 --bind 0.0.0.0 --directory public`. O Preview da plataforma usa esse servidor na porta 3000.

A busca e os filtros abrangem empresa, região, categoria, status, confiança da pesquisa e WhatsApp confirmado. É possível adicionar prospects, editar status e rascunhos individualmente, abrir as fontes, exportar a lista visível como CSV e abrir um rascunho no aplicativo de email. O botão de WhatsApp só fica disponível para números marcados como confirmados.

## Dados e privacidade

`public/data/prospects.json` contém os registros comerciais e suas fontes. Os 15 emails da primeira abordagem estão anotados como enviados em 11 nov 2026. Alterações de status, mensagem e novos registros são guardados no `localStorage` do navegador atual; não há conta, banco de dados ou sincronização entre dispositivos nesta versão. Mantenha o repositório privado e não publique o site sem primeiro revisar os dados dos contatos.

O painel abre o aplicativo de email/WhatsApp com um rascunho, mas não envia mensagens automaticamente. A mensagem padrão não promete 99% de acurácia nem uma demonstração de 15 minutos. Confira a fonte e a atualidade dos canais comerciais antes de qualquer novo contato.
