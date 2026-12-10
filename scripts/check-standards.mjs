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

// Extract a JSX element from its opening `<Tag` through `/>` or `</Tag>`,
// balancing `{...}` expressions and quotes inside the opening tag.
function jsxElementBlock(text, start, tag) {
  let i = start + tag.length + 1;
  let brace = 0;
  let quote = null;
  while (i < text.length) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\" && quote !== "`") {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
    } else if (ch === "{") {
      brace++;
    } else if (ch === "}") {
      brace = Math.max(0, brace - 1);
    } else if (brace === 0 && ch === ">") {
      if (text[i - 1] === "/") return text.slice(start, i + 1);
      const close = text.indexOf(`</${tag}>`, i + 1);
      return text.slice(
        start,
        close === -1 ? Math.min(text.length, i + 800) : close + tag.length + 3,
      );
    }
    i++;
  }
  return text.slice(start, Math.min(text.length, start + 800));
}

// Extract the body of a `cell: (...) => ...` column property in TSX.
function columnCellBody(text, arrowIndex) {
  let i = arrowIndex;
  while (i < text.length && /\s/.test(text[i])) i++;
  let brace = 0;
  let paren = 0;
  let quote = null;
  const blockBody = text[i] === "{";
  const start = i;
  while (i < text.length) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\" && quote !== "`") {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
    } else if (ch === "{") {
      brace++;
    } else if (ch === "}") {
      if (blockBody) {
        brace--;
        if (brace === 0) return { body: text.slice(start, i + 1), end: i + 1 };
      } else if (brace === 0 && paren === 0) {
        return { body: text.slice(start, i), end: i };
      } else {
        brace = Math.max(0, brace - 1);
      }
    } else if (ch === "(") {
      paren++;
    } else if (ch === ")") {
      paren = Math.max(0, paren - 1);
    } else if (!blockBody && brace === 0 && paren === 0 && ch === ",") {
      return { body: text.slice(start, i), end: i };
    }
    i++;
  }
  return { body: text.slice(start), end: text.length };
}

function checkCellButtons(body, found) {
  const buttons = [...body.matchAll(/<Button\b/g)].map((m) =>
    jsxElementBlock(body, m.index, "Button"),
  );
  if (!buttons.length) return false;
  const hasTooltip = /<Tooltip\b/.test(body);
  for (const block of buttons) {
    if (/\btitle=/.test(block))
      found.add(
        "table row actions use Tooltip (DataTableRowAction), not native title",
      );
    if (!/\bsize=["']icon(?:-[a-z]+)?["']/.test(block))
      found.add(
        "table row actions must be icon-only buttons with Tooltip and aria-label (use DataTableRowAction)",
      );
    else if (!hasTooltip)
      found.add(
        "table row action icon buttons must use Tooltip (use DataTableRowAction)",
      );
  }
  return true;
}

// Check if another ColumnDef object follows `pos` inside the same columns array.
function hasFollowingColumn(text, pos) {
  let brace = 0;
  let bracket = 0;
  let quote = null;
  for (let i = pos; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\" && quote !== "`") {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "{") brace++;
    else if (ch === "}") {
      if (brace === 0) {
        // Exited the current column object; look ahead until the enclosing `]`.
        let depth = 0;
        let q = null;
        for (let j = i + 1; j < text.length; j++) {
          const c = text[j];
          if (q) {
            if (c === "\\" && q !== "`") {
              j++;
              continue;
            }
            if (c === q) q = null;
            continue;
          }
          if (c === '"' || c === "'" || c === "`") {
            q = c;
            continue;
          }
          if (c === "[" || c === "{") depth++;
          else if (c === "]") {
            if (depth === 0) return false;
            depth--;
          } else if (c === "}") {
            depth = Math.max(0, depth - 1);
          } else if (depth === 1 && c === ":") {
            const before = text.slice(Math.max(i + 1, j - 20), j);
            if (/\b(?:id|accessorKey|accessorFn)\s*$/.test(before)) return true;
          }
        }
        return false;
      }
      brace--;
    } else if (ch === "[") bracket++;
    else if (ch === "]") {
      if (bracket === 0) return false;
      bracket--;
    }
  }
  return false;
}

/** What a consumer file breaks of the table row-actions rule (docs/STANDARDS.md). */
export function tableActionViolations(text) {
  const found = new Set();

  for (const match of text.matchAll(/<TableCell\b/g)) {
    const block = jsxElementBlock(text, match.index, "TableCell");
    checkCellButtons(block, found);
  }

  if (/\b(?:DataTable|ColumnDef)\b/.test(text)) {
    for (const match of text.matchAll(/\bcell\s*:\s*\([^)]*\)\s*=>/g)) {
      const { body, end } = columnCellBody(
        text,
        match.index + match[0].length,
      );
      const hasAction =
        checkCellButtons(body, found) || /\bDataTableRowAction\b/.test(body);
      if (hasAction && hasFollowingColumn(text, end)) {
        found.add(
          "table actions column must be the last column, on the right (pass rowActions to DataTable)",
        );
      }
    }

    for (const match of text.matchAll(/\bid\s*:\s*["']actions["']/g)) {
      if (hasFollowingColumn(text, match.index + match[0].length)) {
        found.add(
          "table actions column must be the last column, on the right (pass rowActions to DataTable)",
        );
      }
    }
  }

  return [...found];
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

async function visit(path) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (["node_modules", "dist", ".git"].includes(entry.name)) continue;
    const file = resolve(path, entry.name);
    if (entry.isDirectory()) {
      await visit(file);
      continue;
    }
    if (!/\.[jt]sx?$/.test(entry.name)) continue;
    const text = await readFile(file, "utf8"),
      name = relative(root, file).replaceAll("\\", "/");
    if (/from\s+["'](?:radix-ui|@radix-ui\/)/.test(text))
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
    if (consumer) {
      for (const rule of navigationViolations(text))
        violations.push(`${name}: ${rule}`);
      for (const rule of tableActionViolations(text))
        violations.push(`${name}: ${rule}`);
    }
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
