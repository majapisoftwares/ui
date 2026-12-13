import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  cssViolations,
  inlineStyleColorViolations,
  metadataTitleViolations,
  shellActionViolations,
} from "./check-standards.mjs";

const styles = readFileSync("src/styles.css", "utf8");

function extractVars(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(match, `expected block for ${selector} in src/styles.css`);
  const vars = new Map();
  for (const [, name, value] of match[1].matchAll(
    /(--[a-z0-9-]+)\s*:\s*([^;]+);/g,
  )) {
    vars.set(name, value.trim());
  }
  return vars;
}

// Convert oklch(L C H) (without alpha) to sRGB relative luminance (WCAG 2.x).
function oklchToLuminance(raw) {
  const m = raw.match(
    /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*[\d.%]+)?\s*\)$/,
  );
  assert.ok(m, `expected oklch() color, got: ${raw}`);
  const L = Number(m[1]);
  const C = Number(m[2]);
  const H = (Number(m[3]) * Math.PI) / 180;
  const a = C * Math.cos(H);
  const b = C * Math.sin(H);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m3 = m_ ** 3;
  const s = s_ ** 3;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const r = clamp(+4.0767416621 * l - 3.3077115913 * m3 + 0.2309699292 * s);
  const g = clamp(-1.2684380046 * l + 2.6097574011 * m3 - 0.3413193965 * s);
  const bl = clamp(-0.0041960863 * l - 0.7034186147 * m3 + 1.707614701 * s);
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

function contrast(fg, bg) {
  const l1 = oklchToLuminance(fg);
  const l2 = oklchToLuminance(bg);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

const SEMANTIC_TOKENS = [
  "--background",
  "--foreground",
  "--card",
  "--card-foreground",
  "--popover",
  "--popover-foreground",
  "--primary",
  "--primary-foreground",
  "--secondary",
  "--secondary-foreground",
  "--muted",
  "--muted-foreground",
  "--accent",
  "--accent-foreground",
  "--destructive",
  "--border",
  "--input",
  "--ring",
  "--success",
  "--success-foreground",
  "--warning",
  "--warning-foreground",
  "--sidebar",
  "--sidebar-foreground",
  "--sidebar-primary",
  "--sidebar-primary-foreground",
  "--sidebar-accent",
  "--sidebar-accent-foreground",
  "--sidebar-border",
  "--sidebar-ring",
  "--chart-1",
  "--chart-2",
  "--chart-3",
  "--chart-4",
  "--chart-5",
];

test("styles.css binds dark variant to .dark class and keeps :root.dark higher specificity than :root", () => {
  assert.match(
    styles,
    /@custom-variant\s+dark\s+\(&:is\(\.dark,\s*\.dark \*\)\);/,
  );
  assert.doesNotMatch(
    styles,
    /prefers-color-scheme/,
    "CSS must never switch colors directly on prefers-color-scheme; Preferences toggles .dark",
  );
  assert.match(styles, /:root\.dark\s*\{[\s\S]*?--background:/);
  assert.match(styles, /:root\s*\{\s*color-scheme:\s*light;\s*\}/);
  assert.match(styles, /:root\.dark\s*\{\s*color-scheme:\s*dark;\s*\}/);
});

test("light (:root) and dark (:root.dark) define every semantic color token with readable contrast", () => {
  const light = extractVars(styles, ":root");
  const dark = extractVars(styles, ":root.dark");

  for (const token of SEMANTIC_TOKENS) {
    assert.ok(light.has(token), `light theme missing ${token}`);
    assert.ok(dark.has(token), `dark theme missing ${token}`);
  }

  // Every paired foreground/background token must remain clearly readable in both themes,
  // including UserMenu's muted email over sidebar-accent on hover.
  const pairs = [
    ["--foreground", "--background", 7],
    ["--card-foreground", "--card", 7],
    ["--popover-foreground", "--popover", 7],
    ["--primary-foreground", "--primary", 7],
    ["--secondary-foreground", "--secondary", 7],
    ["--accent-foreground", "--accent", 7],
    ["--muted-foreground", "--background", 4.5],
    ["--muted-foreground", "--card", 4.5],
    ["--muted-foreground", "--popover", 4.5],
    ["--muted-foreground", "--muted", 4.0],
    ["--success-foreground", "--success", 4.5],
    ["--warning-foreground", "--warning", 4.5],
    ["--sidebar-foreground", "--sidebar", 7],
    ["--sidebar-accent-foreground", "--sidebar-accent", 7],
    ["--muted-foreground", "--sidebar-accent", 4.0],
    ["--destructive", "--background", 3.5],
    ["--destructive", "--card", 3.5],
    ["--destructive", "--popover", 3.5],
  ];

  for (const [themeName, tokens] of [
    ["light", light],
    ["dark", dark],
  ]) {
    for (const [fg, bg, min] of pairs) {
      const ratio = contrast(tokens.get(fg), tokens.get(bg));
      assert.ok(
        ratio >= min,
        `${themeName} contrast for ${fg} on ${bg} is ${ratio.toFixed(2)}, expected >= ${min}`,
      );
    }
    // Light and dark backgrounds must never accidentally match.
    const bgLum = oklchToLuminance(tokens.get("--background"));
    const cardLum = oklchToLuminance(tokens.get("--card"));
    const popoverLum = oklchToLuminance(tokens.get("--popover"));
    const sidebarLum = oklchToLuminance(tokens.get("--sidebar"));
    if (themeName === "light") {
      assert.ok(
        bgLum > 0.8 && cardLum > 0.8 && popoverLum > 0.8 && sidebarLum > 0.8,
      );
    } else {
      assert.ok(
        bgLum < 0.1 && cardLum < 0.1 && popoverLum < 0.1 && sidebarLum < 0.1,
      );
    }
  }
});

test("library components never hardcode prefers-color-scheme CSS rules", () => {
  for (const dir of ["src/components/ui", "src/patterns", "src/templates"]) {
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".tsx"))) {
      if (dir === "src/patterns" && file === "preferences.tsx") continue;
      const source = readFileSync(join(dir, file), "utf8");
      assert.doesNotMatch(
        source,
        /prefers-color-scheme/,
        `${dir}/${file} must use .dark tokens, not prefers-color-scheme`,
      );
    }
  }
});

test("check:standards blocks app CSS theme overrides, inline style colors, PreferenceControls in AppShell, and metadata.title", () => {
  // Consumer CSS overriding :root theme tokens (the exact bug that mixed light & dark in adm.persint.ai).
  const css = cssViolations(`
    @import "@majapisoftwares/ui/styles.css";
    :root { --background: #ffffff; --sidebar-accent: #1e2124; }
    [data-slot="tabs-tab"][data-selected] { background-color: var(--primary); }
  `);
  assert.ok(
    css.some((m) => /theme tokens/.test(m)),
    css.join("\n"),
  );
  assert.ok(
    css.some((m) => /data-slot/.test(m)),
    css.join("\n"),
  );

  assert.deepEqual(
    cssViolations(
      `@import "@majapisoftwares/ui/styles.css";\n@source "../";\n`,
    ),
    [],
  );

  // Inline <style> block injecting light-only hex colors.
  const styleBlock = inlineStyleColorViolations(
    `<style>{\`section{background-color:#f2f2f2}\`}</style>`,
  );
  assert.ok(
    styleBlock.some((m) => /inline <style>/.test(m)),
    styleBlock.join("\n"),
  );

  // PreferenceControls in AppShell header (duplicates UserMenu).
  const headerPrefs = shellActionViolations(
    `<AppShell breadcrumbs={[{ label: t.home }]} actions={<PreferenceControls />} footer={<UserMenu name="A" />} />`,
  );
  assert.ok(
    headerPrefs.some((m) => /UserMenu/.test(m)),
    headerPrefs.join("\n"),
  );

  // Monitoring routes (Sistema / Analytics / Estado) do not belong in AppShell navigation.
  const monitoring = shellActionViolations(
    `const systemRoutes = [{ id: "analytics", href: "/analytics" }, { id: "status", href: "/estado" }];\n<AppShell navigation={[]} />`,
  );
  assert.ok(
    monitoring.some((m) => /monitoring screens/i.test(m)),
    monitoring.join("\n"),
  );

  // Next.js metadata.title conflicts with AppShell / DocumentTitle.
  const meta = metadataTitleViolations(
    `export const metadata: Metadata = { title: "Beskow", icons: { icon: "/favicon.ico" } };`,
  );
  assert.ok(
    meta.some((m) => /metadata/.test(m)),
    meta.join("\n"),
  );

  assert.deepEqual(
    metadataTitleViolations(
      `export const metadata: Metadata = { icons: { icon: "/favicon.svg" } };`,
    ),
    [],
  );
});
