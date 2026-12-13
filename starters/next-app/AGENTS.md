# Padrão obrigatório do app Workbench

- DataTable gerencia resets de paginação após o commit; não reproduza resets agendados durante render em consumidores Suspense/StrictMode. Preserve paginação, busca e ordenação compartilhadas.

- O app é bilíngue (en e pt-BR). Todo texto de UI fica em `src/messages.ts` via `defineMessages`; nada de texto fixo em componentes. Mantenha o texto mínimo.
- Teste localmente com portless: `npm run dev` publica o app em https://<nome-do-diretório>.localhost. Não use portas fixas.
- Use a versão estável mais recente do Next.js e a versão atual de @majapisoftwares/ui.

- A base de UI/UX é a biblioteca pública @majapisoftwares/ui, já instalada neste projeto. Leia https://github.com/majapisoftwares/workbench-ui/blob/main/docs/STANDARDS.md e o AGENTS.md da biblioteca.
- Não copie primitivas shadcn, não crie components/ui e não use overrides locais. Se faltar capacidade reutilizável, contribua primeiro na biblioteca com documentação/exemplo, publique e atualize o commit fixo deste app.
- A base de comportamento é o ui-sdk (base-luma). Use render, não asChild; links via Button usam render={<Link/>} sem nativeButton.
- App Router: páginas/layout são Server Components por padrão. Interação e callbacks de UI ficam em Client Components; não envie funções comuns pela fronteira servidor/cliente.
- Não coloque secrets ou dados sensíveis no bundle. Os dados e callbacks demonstrativos não são autenticação: implemente sessão, autorização e validação no servidor antes de conectar dados reais.
- Antes de cada push, rode `npm run verify`: tudo o que o CI checa, na mesma ordem e com o ambiente do CI. Corrija as falhas aqui; não use o CI para descobrir falhas. O CI só roda `npm run verify` (depois de instalar e preparar o ambiente) e roda uma vez por mudança: no pull request, e no push só na main. Checagem nova (testes, e2e) entra em `scripts/verify.mjs`, nunca só no workflow.
- Valide também o navegador desktop/mobile antes de publicar.
- Layout igual entre páginas: ação primária da página no conteúdo, acima da tabela (`toolbarEnd` do `DataTable`), nunca no cabeçalho do `AppShell`; ações de linha com `DataTableRowAction` na última coluna (ícone com Tooltip, sem aumentar a altura da linha); toda remoção pede confirmação (`confirm`/`ConfirmDialog`). Compare cada tela nova com outra do mesmo tipo e revise desktop e telefone (390×844) como em docs/STANDARDS.md.
- Menu do usuário (`UserMenu`, no `footer` do `AppShell`): idioma e tema ficam somente aqui (nunca `PreferenceControls` no cabeçalho do `AppShell`); "Sair" é sempre o último item, embaixo, com separador acima, depois de Tema, Idioma e demais itens; passe a saída em `onSignOut`, nunca em `items` (o `check:ui` bloqueia).
- Título da aba (`"Tela · App"`): o `AppShell` define `<title>` automaticamente a partir de `breadcrumbs` e `name` (use `DocumentTitle` em telas fora do `AppShell`); nunca defina `metadata.title` no `layout.tsx` (o `check:ui` bloqueia).
- Sem improviso nem overrides de tema: `globals.css` só importa `@majapisoftwares/ui/styles.css` e `@source "../";` (nunca sobrescreva tokens de tema nem `[data-slot]`, o `check:ui` bloqueia). Telas de monitoramento ("Sistema", "Analytics", "Estado do sistema") não entram na navegação do app (os dados ficam em API/MCP para o agente).
- Publique código e evidências no GitHub, atualizando o plano do projeto. Publicar código não autoriza deploy de produção ou geração de custos.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
