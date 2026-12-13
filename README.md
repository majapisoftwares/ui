# Majapi UI

Biblioteca pública `@majapisoftwares/ui`, base obrigatória de código, interface e experiência de **todos os apps atuais e futuros da Majapi**, baseada em shadcn/ui (**ui-sdk da Vercel / base-luma**), React e Tailwind CSS v4. Repositório: https://github.com/majapisoftwares/ui.

## Regra central

**Contribuir para a biblioteca antes de customizar o app.** Quando um produto precisa de uma variante ou comportamento reutilizável, a mudança deve ser implementada aqui com documentação e exemplo. O produto passa a consumir a versão publicada. Não mantenha cópias, forks ou overrides visuais locais dos componentes.

Composição de páginas, lógica de domínio, dados e permissões pertencem ao app. Primitivos, variantes, tokens e comportamentos reutilizáveis pertencem à biblioteca. Consulte [AGENTS.md](AGENTS.md) e [docs/STANDARDS.md](docs/STANDARDS.md).

## Criar um app Next.js

O starter completo fica em [starters/next-app](starters/next-app), com **Next.js 16.4.3** (versão estável mais recente; mantenha atualizada), React, App Router, TypeScript, Tailwind e esta biblioteca já configurados. A dependência da UI é uma versão npm fixa; não depende de caminhos para este checkout.

Dentro deste repositório:

```sh
npm run create:app -- ../meu-app
cd ../meu-app
npm ci
npm run dev
```

O app gerado é bilíngue (en/pt-BR, textos em `src/messages.ts`) e roda via [portless](https://www.npmjs.com/package/portless) em `https://<nome>.localhost`. O comando não sobrescreve diretórios existentes. Copia dashboard, login, cadastro, carregamento/erro/404, regras de agentes, lockfile e CI, sem node_modules, builds ou secrets. Customize por componentes, props e slots. As telas de autenticação são demonstrativas e devem ser conectadas à autenticação real do produto.

## Catálogo visual

O catálogo em [catalog/](catalog) é um app Next.js com a mesma estrutura do starter, exportado estaticamente para S3 + CloudFront pelo CI próprio do Workbench (`static` em `.majapi/ci.json`) a cada commit na `main` com os checks verdes.

```powershell
npm ci
npm run dev
```

Abra https://majapi-ui.localhost (via portless). O catálogo permite revisar componentes, temas claro/escuro, tabela com busca/ordenação/paginação/filtro, detalhes e estados de vazio/erro/carregamento. Usa dados demonstrativos explícitos, sem AWS ou credenciais.

## Consumir

Pacote público **@majapisoftwares/ui@6.0.0**, publicado na organização npm existente. Instale com `npm install --save-exact @majapisoftwares/ui@6.0.0` e versione o lockfile. O pacote exporta fontes TSX para bundlers React/TypeScript (Vite ou Next.js), não para execução direta em Node sem transformação. O starter e o gerador permanecem neste repositório Git, separados do pacote npm da biblioteca.

O catálogo público está em **https://ui.majapi.com**. A versão 6 muda AppShell, AdminDashboard e os templates de autenticação; veja [docs/MIGRATION-6.0.md](docs/MIGRATION-6.0.md). A versão 5 substitui a base 4.x com uma mudança incompatível de API e a base antes chamada @workbench/ui. Apps existentes em ^4 permanecem nessa linha até migração explícita.

```tsx
import { Button } from "@majapisoftwares/ui/components/button";
import { DataTable } from "@majapisoftwares/ui/patterns/data-table";
import { AdminDashboard } from "@majapisoftwares/ui/templates/admin-dashboard";
import { AuthLayout } from "@majapisoftwares/ui/templates/auth-layout";
import { LoginForm } from "@majapisoftwares/ui/templates/login-form";
import { SignupForm } from "@majapisoftwares/ui/templates/signup-form";
import {
  DocumentTitle,
  Preferences,
} from "@majapisoftwares/ui/patterns/preferences";
import { UserMenu } from "@majapisoftwares/ui/patterns/user-menu";
import { defineMessages, useMessages } from "@majapisoftwares/ui/lib/i18n";
import "@majapisoftwares/ui/styles.css";
```

O CSS inclui os tokens, fontes locais e o Tailwind, com `@source` da biblioteca. O app precisa processar esse CSS com Tailwind v4.

## Contribuir e validar

A sidebar do `AppShell` tem três modos (expandida, compacta e escondida), redimensionável pela borda, com troca de modo pela largura, menu de clique direito e Ctrl/⌘+B. Templates iniciais: **AdminDashboard**, **AuthLayout**, **LoginForm** e **SignupForm**. Configure marca, navegação, textos, dados, ações e conteúdo por props/slots React. Variações de tema são definidas e documentadas na biblioteca. Formulários recebem callbacks tipados; autenticação real, validação no servidor, sessões e autorização pertencem ao app. O catálogo demonstra os templates sem enviar ou persistir senhas.

1. Leia o padrão e procure o primitivo/padrão existente.
2. Adicione uma API reutilizável ou variante oficial, com defaults compatíveis e textos em en/pt-BR.
3. Documente motivos, estados e migração; adicione exemplo no catálogo e atualize o starter no mesmo commit.
4. Valide tipos, lint, padrões, build, teclado e visual desktop/mobile.
5. Publique o commit e atualize o consumidor para esse commit; registre no plano.

```powershell
npm run typecheck
npm run lint
npm run check:standards
npm run build
npm run test:starter
git diff --check
```

Os componentes foram instalados pelo CLI shadcn 4.22.1, preset base-luma; desde a 7.0 o comportamento vem do ui-sdk (`@ui-sdk/react`) em vez do Base UI: veja [docs/MIGRATION-7.0.md](docs/MIGRATION-7.0.md). Atribuição upstream: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). O Cloud Manager é o primeiro consumidor real.
