import { readdir, readFile } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { pathToFileURL } from "node:url";
const consumer = process.argv[2];
const root = resolve(consumer ?? "src");
const violations = [];

// A link (or a Button rendering one) that goes back: a left arrow or a
// `back…` label. Inside the AppShell the breadcrumb is the way up, and the
// shell adds the phone's back arrow itself.
const backSign =
  /\b(?:ArrowLeft|ChevronLeft|MoveLeft|CornerUpLeft|Undo2?)Icon\b|\bt\.back(?:[A-Z]\w*)?\b/;
export function backLink(text) {
  for (const match of text.matchAll(/<(Button|Link|a|BreadcrumbLink)\b/g)) {
    const close = text.indexOf(`</${match[1]}>`, match.index);
    const block = text.slice(
      match.index,
      Math.min(close === -1 ? Infinity : close, match.index + 600),
    );
    if (/\bhref=|render=\{\s*<(?:Link|a)\b/.test(block) && backSign.test(block))
      return true;
  }
  return false;
}

/** What a consumer file breaks of the page-navigation rules (docs/STANDARDS.md, "Navegação da página"). */
export function navigationViolations(text) {
  const found = [];
  if (/from\s+["']@majapisoftwares\/ui\/components\/breadcrumb["']/.test(text))
    found.push(
      "pass breadcrumbs to AppShell; the shell draws the page's navigation",
    );
  // Pages outside the shell (AuthLayout) have no breadcrumb; their one way back is theirs to show.
  if (/<AuthLayout\b/.test(text)) return found;
  if (backLink(text) || /\b(?:router|history)\.back\(/.test(text))
    found.push(
      "no back buttons in pages; the AppShell breadcrumb links up (with a back arrow on phones)",
    );
  if (/<h1\b(?![^>]*\bsr-only\b)/.test(text))
    found.push(
      "the breadcrumb names the page; keep its h1 for screen readers (sr-only)",
    );
  if (refreshButton(text))
    found.push(
      "no refresh buttons; keep the screen current with useLiveRefresh (@majapisoftwares/ui/hooks/use-live-refresh)",
    );
  // `() => void load()` drops the promise: the hook can't hold the next ticks while it runs.
  if (/\buseLiveRefresh\(\s*\(\)\s*=>\s*void\b/.test(text))
    found.push(
      "useLiveRefresh: return the load's promise (useLiveRefresh(load) or () => load()), so a slow load isn't requested again while it runs",
    );
  return found;
}

// A native vertical scroll has no edge fade; every inner scroll area is the
// library's ScrollArea. A sideways strip (overflow-x-auto) stays native.
const nativeScrollClass =
  /(?<![\w-])(?:[\w-]+:|\[[^\]\s]+\]:)*!?overflow-(?:y-)?(?:auto|scroll)(?![\w-])/;
const nativeScrollStyle = /\boverflow(?:Y|-y)?\s*:\s*["']?(?:auto|scroll)\b/;
export function nativeScroll(text) {
  return nativeScrollClass.test(text) || nativeScrollStyle.test(text);
}

// A Button that reloads what's on screen: a refresh label, or an icon-only
// button with a rotate icon. A retry after a failure, and actions with their
// own label (Sync now, Reconnect), aren't refresh buttons.
const rotateIcon = /\b(?:Refresh|Rotate)(?:Cw|Ccw)Icon\b/;
export function refreshButton(text) {
  for (const match of text.matchAll(/<Button\b/g)) {
    const close = text.indexOf("</Button>", match.index);
    const block = text.slice(
      match.index,
      Math.min(close === -1 ? Infinity : close, match.index + 600),
    );
    if (/\b(?:t|ui|messages)\.retry\b/.test(block)) continue;
    if (
      /\bt\.refresh\b/.test(block) ||
      (/\bsize="icon[^"]*"/.test(block) && rotateIcon.test(block))
    )
      return true;
  }
  return false;
}

// Row actions of a table: icon-only buttons (DataTableRowAction, with the
// library Tooltip and an aria-label) in the last column, right-aligned. A
// Button in a table cell with a visible label, a native `title`, or in a
// column that isn't the last breaks the pattern. Header/toolbar buttons and
// link-variant buttons aren't row actions.
export function tableActionViolations(text) {
  const found = [];
  const cellStarts = [...text.matchAll(/\bcell:\s*/g)].map((m) => m.index);
  const tableCells = [...text.matchAll(/<TableCell\b[^>]*>/g)];
  for (const match of text.matchAll(/<Button\b/g)) {
    const close = text.indexOf("</Button>", match.index);
    const block = text.slice(
      match.index,
      Math.min(close === -1 ? Infinity : close, match.index + 700),
    );
    if (/\bvariant="link"/.test(block)) continue;
    const before = text.slice(0, match.index);
    // Inside a column definition's cell?
    const cellAt = cellStarts.filter((i) => i < match.index).at(-1);
    let column;
    if (cellAt !== undefined) {
      const between = text.slice(cellAt, match.index);
      if (!/\n\s*\]\s*;|<DataTable\b|\bheader:/.test(between)) {
        const head = text.slice(Math.max(0, cellAt - 400), cellAt);
        const id = [...head.matchAll(/\b(?:id|accessorKey):\s*"([^"]+)"/g)].at(
          -1,
        );
        const arrayAt = Math.max(
          before.lastIndexOf("ColumnDef<"),
          before.lastIndexOf("columns = ["),
          before.lastIndexOf("columns: ["),
        );
        column = { id: id?.[1] };
        if (arrayAt >= 0) {
          const end = text.indexOf("];", match.index);
          const entries = [
            ...text
              .slice(arrayAt, end === -1 ? undefined : end)
              .matchAll(/\{\s*(?:id|accessorKey):\s*"([^"]+)"/g),
          ].map((m) => m[1]);
          column.last = entries.at(-1);
        }
      }
    }
    const cell = tableCells.filter((m) => m.index < match.index).at(-1);
    const inTableCell =
      cell && !text.slice(cell.index, match.index).includes("</TableCell>");
    if (!column && !inTableCell) continue;
    const where = column ? `column "${column.id ?? "?"}"` : "table cell";
    const openTag = block.slice(0, Math.max(block.indexOf("\n>"), 0) || 400);
    if (!/\bsize="icon[^"]*"/.test(openTag))
      found.push(
        `${where}: row actions are icon-only buttons (DataTableRowAction) with a Tooltip, not a text label`,
      );
    if (/\stitle=/.test(openTag))
      found.push(
        `${where}: use the Tooltip, not native title, for the action's name`,
      );
    if (column && column.id && column.last && column.id !== column.last)
      found.push(`${where}: row actions sit in the last column, right-aligned`);
    if (inTableCell) {
      const rowEnd = text.indexOf("</TableRow>", match.index);
      const after = text.slice(match.index, rowEnd === -1 ? undefined : rowEnd);
      if (/<TableCell\b/.test(after))
        found.push(
          `${where}: row actions sit in the last column, right-aligned`,
        );
      if (!/text-right|justify-end/.test(cell[0]))
        found.push(`${where}: right-align the actions cell (text-right)`);
    }
  }
  for (const match of text.matchAll(/<DataTableRowAction\b/g)) {
    const tag = openingTag(text, match.index);
    if (
      /\bicon=\{\s*<(?:Trash2?|Delete|Eraser)\w*Icon\b|\blabel=\{[^}]*\b(?:remove|delete|excluir|remover|apagar)\w*/i.test(
        tag,
      ) &&
      !/\bconfirm=/.test(tag)
    )
      found.push(
        "removals ask first: pass `confirm` to DataTableRowAction (ConfirmDialog)",
      );
  }
  return [...new Set(found)];
}

// JSX attributes hold nested tags (icon={<Trash2Icon />}): the tag ends at
// the first > outside braces.
function openingTag(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") depth--;
    else if (text[i] === ">" && depth === 0) return text.slice(start, i + 1);
  }
  return text.slice(start);
}

// The page's primary action (New note, Invite) sits in the content, right
// above what it acts on (DataTable `toolbarEnd`), the same on every page. The
// shell header holds breadcrumbs and icon-only app actions; language and theme
// belong only in UserMenu (AppShell footer), never repeated in the header.
// Monitoring screens (Sistema / Analytics / Estado do sistema) do not belong
// in app navigation: expose them via API/MCP for the agent instead.
export function shellActionViolations(text) {
  const found = [];
  if (
    /<AppShell\b/.test(text) &&
    /\bhref:\s*["']\/(?:analytics|estado)["']/.test(text)
  )
    found.push(
      "monitoring screens (Sistema, Analytics, Estado do sistema) do not belong in app navigation; expose them via API/MCP for the agent instead",
    );
  for (const match of text.matchAll(/<AppShell\b/g)) {
    const tag = openingTag(text, match.index);
    const at = tag.search(/\sactions=\{/);
    if (at === -1) continue;
    let depth = 0,
      end = tag.indexOf("{", at);
    for (; end < tag.length; end++) {
      if (tag[end] === "{") depth++;
      else if (tag[end] === "}" && --depth === 0) break;
    }
    const value = tag.slice(at, end);
    if (/<PreferenceControls\b/.test(value))
      found.push(
        "language and theme belong only in UserMenu (AppShell footer), never repeated in the AppShell header; keep PreferenceControls for pages without UserMenu",
      );
    for (const button of value.matchAll(/<Button\b[^>]*>/g))
      if (!/\bsize="icon[^"]*"/.test(button[0]))
        found.push(
          "the page's primary action goes in the content above the table (DataTable toolbarEnd), not in the AppShell header",
        );
  }
  return [...new Set(found)];
}

// Next.js metadata.title renders a static <title> that overwrites client titles
// managed by AppShell / DocumentTitle / useDocumentTitle.
export function metadataTitleViolations(text) {
  const found = [];
  for (const match of text.matchAll(
    /\bexport\s+const\s+metadata(?:\s*:\s*[^=]+)?\s*=\s*\{/g,
  )) {
    let depth = 0;
    let i = match.index + match[0].length - 1;
    let topLevel = "";
    for (; i < text.length; i++) {
      const ch = text[i];
      if (ch === "{") {
        depth++;
        if (depth === 1) continue;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) break;
      } else if (depth === 1) {
        topLevel += ch;
      }
    }
    if (/(?:^|[,;\n\s])title\s*:/.test(topLevel))
      found.push(
        "leave title out of Next.js metadata: AppShell sets the tab title from breadcrumbs and name (use DocumentTitle on pages outside AppShell), otherwise Next overwrites client titles",
      );
  }
  return [...new Set(found)];
}

// Apps consume the library's semantic tokens as-is so light and dark themes
// stay in sync. Overriding :root tokens after @import "@majapisoftwares/ui/styles.css"
// clobbers dark mode and creates unreadable light/dark mixes.
const themeTokenPattern =
  /--(?:background|foreground|card(?:-foreground)?|popover(?:-foreground)?|primary(?:-foreground)?|secondary(?:-foreground)?|muted(?:-foreground)?|accent(?:-foreground)?|destructive|border|input|ring|success(?:-foreground)?|warning(?:-foreground)?|sidebar(?:-(?:foreground|primary(?:-foreground)?|accent(?:-foreground)?|border|ring))?|chart-[1-5]|radius)\s*:/;
export function cssViolations(text) {
  const found = [];
  const cleaned = text.replace(/\/\*[\s\S]*?\*\//g, "");
  if (themeTokenPattern.test(cleaned))
    found.push(
      "do not override @majapisoftwares/ui theme tokens in app CSS; theme tokens live in the shared library so light and dark themes stay consistent",
    );
  if (/\[data-slot\s*=/.test(cleaned))
    found.push(
      "do not override @majapisoftwares/ui component internals ([data-slot=...]) in app CSS; contribute variants to the library instead",
    );
  return [...new Set(found)];
}

export function inlineStyleColorViolations(text) {
  const found = [];
  if (/<style(?:\s|>)/i.test(text))
    found.push(
      "do not inject inline <style> blocks in app components; use semantic tokens and library components so light and dark themes stay consistent",
    );
  return found;
}

// The account menu ends with the sign out: identity, then the items (theme,
// language, app entries), a separator, sign out last (docs/STANDARDS.md,
// "Comportamentos de UX"). The shared UserMenu does this when the sign out goes
// through `onSignOut`; an entry passed as `items` lands above theme and
// language, and a hand-built menu can put it in the middle. Both read as a
// menu that signs the person out, so both are flagged.
const signOutSign =
  /\bLogOut(?:Icon)?\b|\bsignOut\b|["'`](?:Sair|Sign out|Log out|Terminar sessão|Encerrar sessão|Sair da conta|Desconectar)["'`]/;
export function userMenuViolations(text) {
  const found = [];
  for (const match of text.matchAll(/<UserMenu\b/g)) {
    const tag = openingTag(text, match.index);
    const at = tag.search(/\sitems=\{/);
    if (at === -1) continue;
    let depth = 0,
      end = tag.indexOf("{", at);
    for (; end < tag.length; end++) {
      if (tag[end] === "{") depth++;
      else if (tag[end] === "}" && --depth === 0) break;
    }
    if (signOutSign.test(tag.slice(at, end)))
      found.push(
        "sign out is the user menu's last item: pass it to UserMenu onSignOut (it renders last, below a separator), never through items",
      );
  }
  for (const match of text.matchAll(/<DropdownMenuContent\b/g)) {
    const end = text.indexOf("</DropdownMenuContent>", match.index);
    const menu = text.slice(match.index, end === -1 ? undefined : end);
    for (const item of menu.matchAll(/<DropdownMenuItem\b/g)) {
      const tag = openingTag(menu, item.index);
      const selfClosing = tag.endsWith("/>");
      const close = selfClosing
        ? item.index + tag.length
        : menu.indexOf("</DropdownMenuItem>", item.index);
      const body = menu.slice(item.index, close === -1 ? undefined : close);
      const after = close === -1 ? "" : menu.slice(close);
      if (
        signOutSign.test(body) &&
        /<(?:DropdownMenuItem|DropdownMenuCheckboxItem|DropdownMenuRadioGroup|DropdownMenuSub)\b/.test(
          after,
        )
      )
        found.push(
          "sign out is the user menu's last item, below a separator (theme, language and app entries come before it)",
        );
    }
  }
  return [...new Set(found)];
}

async function visit(path) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (["node_modules", "dist", ".git"].includes(entry.name)) continue;
    const file = resolve(path, entry.name);
    if (entry.isDirectory()) {
      await visit(file);
      continue;
    }
    if (consumer && entry.name.endsWith(".css")) {
      const text = await readFile(file, "utf8"),
        name = relative(root, file).replaceAll("\\", "/");
      for (const rule of cssViolations(text))
        violations.push(`${name}: ${rule}`);
      continue;
    }
    if (!/\.[jt]sx?$/.test(entry.name)) continue;
    const text = await readFile(file, "utf8"),
      name = relative(root, file).replaceAll("\\", "/");
    // Tooltip is the one Radix exception: its arrow (docs/STANDARDS.md).
    if (
      /from\s+["'](?:radix-ui|@radix-ui\/)/.test(text) &&
      name !== "components/ui/tooltip.tsx"
    )
      violations.push(`${name}: the foundation uses ui-sdk`);
    if (/from\s+["']@base-ui\//.test(text))
      violations.push(
        `${name}: Base UI is gone; use the ui-sdk based components`,
      );
    if (!consumer && name.startsWith("components/ui/")) continue;
    if (consumer && /(?:^|\/)components\/ui\//.test(name))
      violations.push(`${name}: local UI primitive copies are forbidden`);
    if (/components\/native-select|<NativeSelect\b/.test(text))
      violations.push(`${name}: use Select (ui-sdk), not a native select`);
    if (/<(?:button|input|select|table|dialog)(?:\s|>)/.test(text))
      violations.push(`${name}: use the shared UI primitive`);
    if (
      /(?:bg|text|border)-(?:red|blue|green|orange|gray|slate|zinc)-\d|(?:bg|text|border)-\[#[a-f\d]/i.test(
        text,
      )
    )
      violations.push(`${name}: use semantic tokens instead of local colors`);
    if (
      consumer &&
      /from\s+["'](?:sonner|@majapisoftwares\/ui\/components\/(?:sonner|snackbar))["']/.test(
        text,
      )
    )
      violations.push(
        `${name}: notify with toast from @majapisoftwares/ui/components/toast`,
      );
    if (consumer && nativeScroll(text))
      violations.push(
        `${name}: scrolling areas use ScrollArea (@majapisoftwares/ui/components/scroll-area), which has the edge fade`,
      );
    if (consumer)
      for (const rule of tableActionViolations(text))
        violations.push(`${name}: ${rule}`);
    if (consumer)
      for (const rule of shellActionViolations(text))
        violations.push(`${name}: ${rule}`);
    if (consumer)
      for (const rule of userMenuViolations(text))
        violations.push(`${name}: ${rule}`);
    if (consumer)
      for (const rule of navigationViolations(text))
        violations.push(`${name}: ${rule}`);
    if (consumer)
      for (const rule of metadataTitleViolations(text))
        violations.push(`${name}: ${rule}`);
    if (consumer)
      for (const rule of inlineStyleColorViolations(text))
        violations.push(`${name}: ${rule}`);
    if (!consumer && /from ["']@\//.test(text))
      violations.push(`${name}: library internals must use portable imports`);
  }
}

// Imported by its test: only a direct run checks a tree.
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  await visit(root);
  if (violations.length) {
    console.error(violations.join("\n"));
    process.exitCode = 1;
  } else
    console.log(`UI standards passed (${consumer ? "consumer" : "library"}).`);
}
