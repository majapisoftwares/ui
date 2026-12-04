import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import type { ReactElement } from "react";

// ui-sdk reads the DOM globals at module load, so they exist before the
// components load. jsdom has no matchMedia, scrollIntoView, animations or the
// Popover API the popup tolerates being without; ui-sdk hands its own
// AbortSignal to addEventListener, which jsdom's IDL rejects.
const dom = new JSDOM(`<html lang="en"><body></body></html>`, {
  url: "https://example.test",
  runScripts: "outside-only",
  pretendToBeVisual: true,
});
dom.window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }) as unknown as MediaQueryList;
dom.window.HTMLElement.prototype.scrollIntoView = () => {};
dom.window.HTMLElement.prototype.getAnimations = () => [] as never;
const originalAddEventListener =
  dom.window.EventTarget.prototype.addEventListener;
dom.window.EventTarget.prototype.addEventListener = function (
  type: string,
  listener: unknown,
  options?: AddEventListenerOptions,
) {
  if (
    options &&
    typeof options === "object" &&
    "signal" in options &&
    !(options.signal instanceof dom.window.AbortSignal)
  ) {
    const rest = { ...options };
    delete rest.signal;
    return originalAddEventListener.call(this, type, listener, rest);
  }
  return originalAddEventListener.call(this, type, listener, options);
} as typeof originalAddEventListener;
for (const key of [
  "window",
  "document",
  "navigator",
  "HTMLElement",
  "Element",
  "Node",
  "DocumentFragment",
  "Text",
  "MutationObserver",
  "NodeFilter",
  "HTMLFieldSetElement",
  "HTMLFormElement",
  "HTMLInputElement",
  "HTMLButtonElement",
  "HTMLTextAreaElement",
  "HTMLSelectElement",
  "HTMLAnchorElement",
  "SVGElement",
  "Event",
  "KeyboardEvent",
  "MouseEvent",
  "PointerEvent",
  "FocusEvent",
  "CustomEvent",
  "DOMRect",
  "getComputedStyle",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "localStorage",
]) {
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value:
      key === "localStorage"
        ? dom.window.localStorage
        : (dom.window as never)[key as never],
  });
}
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as Record<string, unknown>).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const { act, createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { UserMenu } = await import("../src/patterns/user-menu");
const { Preferences } = await import("../src/patterns/preferences");
const { SidebarProvider, Sidebar } =
  await import("../src/components/ui/sidebar");
const { DropdownMenuItem } = await import("../src/components/ui/dropdown-menu");
const { userMenuViolations } = await import("./check-standards.mjs");
const { SettingsIcon } = await import("lucide-react");

async function render(element: ReactElement) {
  const container = dom.window.document.createElement("div");
  dom.window.document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(element);
  });
  return {
    container,
    async cleanup() {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

function Account({ locale }: { locale?: string }) {
  return createElement(
    SidebarProvider,
    null,
    createElement(
      Sidebar,
      null,
      createElement(
        Preferences,
        null,
        createElement(UserMenu, {
          name: "Lucia",
          email: "lucia@majapi.com",
          items: createElement(
            DropdownMenuItem,
            null,
            createElement(SettingsIcon, null),
            locale === "pt-BR" ? "Configurações" : "Settings",
          ),
          onSignOut: () => {},
        }),
      ),
    ),
  );
}

for (const locale of ["en", "pt-BR"] as const) {
  test(`the account menu ends with sign out (${locale})`, async () => {
    dom.window.localStorage.setItem("locale", locale);
    const view = await render(createElement(Account, { locale }));
    try {
      const trigger = view.container.querySelector(
        'button[aria-haspopup="menu"]',
      );
      await act(async () => {
        trigger?.dispatchEvent(
          new dom.window.MouseEvent("click", {
            bubbles: true,
            cancelable: true,
          }),
        );
        for (let waited = 0; waited < 5000; waited += 50) {
          await new Promise((resolve) => setTimeout(resolve, 50));
          if (dom.window.document.querySelector('[role="menu"]')) break;
        }
      });
      // ui-sdk's own data-slot wins over the library's, so anchor on the role.
      const content = dom.window.document.querySelector('[role="menu"]');
      assert.ok(content, "the menu opens");

      // Identity first: the label with the account's name and email.
      assert.ok(
        content!.firstElementChild?.textContent?.includes("Lucia") &&
          content!.firstElementChild?.textContent?.includes("lucia@majapi.com"),
        "the identity opens the menu",
      );

      // Then the items (the app's entries, theme, language), sign out last.
      const items = [...content!.querySelectorAll('[role="menuitem"]')].map(
        (item) => item.textContent?.trim(),
      );
      assert.deepEqual(items, [
        locale === "pt-BR" ? "Configurações" : "Settings",
        locale === "pt-BR" ? "Tema" : "Theme",
        locale === "pt-BR" ? "Idioma" : "Language",
        locale === "pt-BR" ? "Sair" : "Sign out",
      ]);

      // With the separator directly above it.
      const signOut = [...content!.querySelectorAll('[role="menuitem"]')].at(
        -1,
      )!;
      const group = signOut.closest('[role="group"]');
      assert.equal(
        group?.previousElementSibling?.getAttribute("role"),
        "separator",
      );
    } finally {
      await view.cleanup();
    }
  });
}

test("check:ui: sign out never travels through UserMenu items", () => {
  // The order a consumer got wrong: the sign out passed as an app entry.
  const found = userMenuViolations(`
    <UserMenu
      name={name}
      email={email}
      items={
        <DropdownMenuItem onSelect={(event) => { event.preventDefault(); form.requestSubmit(); }}>
          <LogOutIcon />
          {t.signOut}
        </DropdownMenuItem>
      }
    />
  `);
  assert.ok(
    found.some((entry) => /onSignOut/.test(entry)),
    found.join("\n"),
  );

  assert.ok(
    userMenuViolations(
      `<UserMenu items={<DropdownMenuItem><LogOutIcon />Sair</DropdownMenuItem>} />`,
    ).length > 0,
  );
  assert.deepEqual(
    userMenuViolations(`
      <UserMenu
        name={name}
        items={<DropdownMenuItem><SettingsIcon />{t.settings}</DropdownMenuItem>}
        onSignOut={signOut}
      />
    `),
    [],
  );
});

test("check:ui: a hand-built menu keeps sign out last", () => {
  const middle = userMenuViolations(`
    <DropdownMenuContent>
      <DropdownMenuLabel>{name}</DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={signOut}><LogOutIcon />Sair</DropdownMenuItem>
      <DropdownMenuSub>...Tema...</DropdownMenuSub>
      <DropdownMenuSub>...Idioma...</DropdownMenuSub>
    </DropdownMenuContent>
  `);
  assert.ok(
    middle.some((entry) => /last item/.test(entry)),
    middle.join("\n"),
  );

  assert.deepEqual(
    userMenuViolations(`
      <DropdownMenuContent>
        <DropdownMenuLabel>{name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuSub>...Tema...</DropdownMenuSub>
        <DropdownMenuSub>...Idioma...</DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut}><LogOutIcon />Sair</DropdownMenuItem>
      </DropdownMenuContent>
    `),
    [],
  );

  // A sign out outside a menu (a page button) isn't an account menu.
  assert.deepEqual(
    userMenuViolations(
      `<Button variant="ghost" onClick={signOut}><LogOutIcon />Sair</Button>`,
    ),
    [],
  );
});

test("check:ui: the library's own menus pass the rule", async () => {
  for (const path of [
    "../src/patterns/user-menu.tsx",
    "../catalog/src/components/sidebar-examples.tsx",
    "../starters/next-app/src/components/sidebar-examples.tsx",
  ]) {
    const source = await readFile(
      fileURLToPath(new URL(path, import.meta.url)),
      "utf8",
    );
    assert.deepEqual(userMenuViolations(source), [], path);
  }
});
