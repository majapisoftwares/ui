import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { createElement, act, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Trash2Icon } from "lucide-react";
import {
  DataTable,
  DataTableRowAction,
  DATA_TABLE_ACTIONS_COLUMN_ID,
} from "../src/patterns/data-table";
// @ts-expect-error plain ESM script, no types
import { tableActionViolations } from "./check-standards.mjs";

function mountDom() {
  const dom = new JSDOM('<html><body><div id="root"></div></body></html>', {
    url: "https://example.test",
    pretendToBeVisual: true,
  });
  const descriptors = new Map<string, PropertyDescriptor | undefined>();
  for (const key of [
    "window",
    "document",
    "navigator",
    "HTMLElement",
    "Element",
    "Node",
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
    "ResizeObserver",
    "IntersectionObserver",
    "CSS",
    "getComputedStyle",
    "requestAnimationFrame",
    "cancelAnimationFrame",
    "IS_REACT_ACT_ENVIRONMENT",
  ]) {
    descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    let value =
      key === "IS_REACT_ACT_ENVIRONMENT"
        ? true
        : dom.window[key as keyof typeof dom.window];
    if (
      typeof value === "function" &&
      ["getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"].includes(
        key,
      )
    )
      value = value.bind(dom.window);
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  // jsdom has no ResizeObserver; the table's ScrollArea needs one.
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
  return {
    dom,
    cleanup() {
      dom.window.close();
      for (const [key, descriptor] of descriptors) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else Reflect.deleteProperty(globalThis, key);
      }
    },
  };
}

test("a concurrently mounted table preserves paging and resets after committed data replacement", async (t) => {
  const { dom, cleanup } = mountDom();
  const errors: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]) =>
    errors.push(args.map(String).join(" ")),
  );
  const root = createRoot(dom.window.document.getElementById("root")!);
  const columns = [{ accessorKey: "name", header: "Name" }];
  const records = Array.from({ length: 25 }, (_, i) => ({
    name: `Record ${i}`,
  }));
  const render = (data: typeof records, manualPagination = false) =>
    createElement(
      StrictMode,
      null,
      createElement(
        Suspense,
        { fallback: null },
        createElement(DataTable, {
          columns,
          data,
          getRowId: (row) => row.name,
          initialPageSize: 10,
          manualPagination,
          rowCount: manualPagination ? 25 : undefined,
        }),
      ),
    );
  try {
    await act(async () => {
      root.render(render(records));
    });
    const next = [...dom.window.document.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Next page"),
    );
    assert.ok(next);
    await act(async () => {
      next.click();
    });
    assert.ok(dom.window.document.body.textContent?.includes("Page 2 of 3"));
    await act(async () => {
      root.render(render(records.slice(0, 5)));
    });
    assert.ok(dom.window.document.body.textContent?.includes("Page 1 of 1"));
    await act(async () => {
      root.render(render(records, true));
    });
    const manualNext = [...dom.window.document.querySelectorAll("button")].find(
      (b) => b.textContent?.includes("Next page"),
    )!;
    await act(async () => {
      manualNext.click();
    });
    await act(async () => {
      root.render(render(records.slice(0, 5), true));
    });
    assert.ok(
      dom.window.document.body.textContent?.includes("Page 2 of 3"),
      "server-controlled pagination must not reset on a new page of data",
    );
    assert.equal(
      errors.filter((e) =>
        /hasn't mounted|not.*mounted|state update.*render/i.test(e),
      ).length,
      0,
      errors.join("\n"),
    );
  } finally {
    await act(async () => root.unmount());
    cleanup();
  }
});

test("rowActions pins icon-only tooltip actions to the rightmost column and stops row click", async () => {
  const { dom, cleanup } = mountDom();
  const root = createRoot(dom.window.document.getElementById("root")!);
  const rowClicks: string[] = [];
  const actionClicks: string[] = [];
  const rows = [
    { id: "1", name: "Alpha", updated: "today" },
    { id: "2", name: "Beta", updated: "yesterday" },
  ];
  const columns = [
    { id: "name", accessorKey: "name", header: "Name" },
    { id: "updated", accessorKey: "updated", header: "Updated" },
  ];
  try {
    await act(async () => {
      root.render(
        createElement(DataTable, {
          columns,
          data: rows,
          getRowId: (row) => row.id,
          // Even if an old column order puts actions first, it stays pinned to the right.
          initialColumnOrder: [DATA_TABLE_ACTIONS_COLUMN_ID, "name", "updated"],
          onRowClick: (row) => rowClicks.push(row.id),
          rowActions: (row) =>
            createElement(DataTableRowAction, {
              label: `Remove ${row.name}`,
              icon: createElement(Trash2Icon),
              onClick: () => actionClicks.push(row.id),
            }),
        }),
      );
    });
    const headers = [...dom.window.document.querySelectorAll("thead th")];
    assert.equal(headers.length, 3);
    assert.match(headers[2]!.className, /\btext-right\b/);
    assert.equal(headers[2]!.textContent?.trim(), "Actions");

    const firstRowCells = [
      ...dom.window.document.querySelectorAll("tbody tr:first-child td"),
    ];
    assert.equal(firstRowCells.length, 3);
    assert.match(firstRowCells[2]!.className, /\btext-right\b/);

    const button = firstRowCells[2]!.querySelector("button");
    assert.ok(button, "action icon button rendered in the last cell");
    assert.equal(button.getAttribute("aria-label"), "Remove Alpha");
    assert.equal(button.getAttribute("title"), null);
    assert.equal(button.textContent?.trim(), "");

    await act(async () => {
      button.click();
    });
    assert.deepEqual(actionClicks, ["1"]);
    assert.deepEqual(rowClicks, [], "clicking an action must not trigger onRowClick");
  } finally {
    await act(async () => root.unmount());
    cleanup();
  }
});

test("check:standards enforces icon-only Tooltip actions on the right in tables", () => {
  const flagged = (source: string) => tableActionViolations(source) as string[];

  // Text button in the middle of a DataTable column list (the original bug).
  const badMiddleText = `
    const columns: ColumnDef<User, unknown>[] = [
      { id: "name", header: t.name },
      { id: "view", header: "", cell: ({ row }) => <Button size="sm" variant="outline" onClick={() => viewAs(row.original)}>{t.viewAs}</Button> },
      { id: "lastActive", header: t.lastActive },
    ];
    <DataTable columns={columns} data={rows} />
  `;
  const middleErrors = flagged(badMiddleText);
  assert.ok(middleErrors.some((e) => /icon-only/.test(e)), middleErrors.join("\n"));
  assert.ok(middleErrors.some((e) => /last column/.test(e)), middleErrors.join("\n"));

  // Native title attribute on an icon button in a TableCell.
  const badNativeTitle = `
    <TableCell className="text-right">
      <Button variant="ghost" size="icon-sm" aria-label={t.remove} title={t.remove} onClick={onRemove}>
        <Trash2Icon />
      </Button>
    </TableCell>
  `;
  const titleErrors = flagged(badNativeTitle);
  assert.ok(titleErrors.some((e) => /not native title/.test(e)), titleErrors.join("\n"));
  assert.ok(titleErrors.some((e) => /must use Tooltip/.test(e)), titleErrors.join("\n"));

  // Compliant: DataTable rowActions + DataTableRowAction.
  assert.deepEqual(
    flagged(`
      const columns: ColumnDef<Row, unknown>[] = [
        { id: "name", header: t.name },
        { id: "updated", header: t.updated },
      ];
      <DataTable columns={columns} data={rows} rowActions={(row) => <DataTableRowAction label={t.remove} icon={<Trash2Icon />} onClick={() => remove(row)} />} />
    `),
    [],
  );

  // Compliant: plain Table with DataTableRowActions + DataTableRowAction.
  assert.deepEqual(
    flagged(`
      <TableCell className="text-right">
        <DataTableRowActions>
          <DataTableRowAction label={t.remove} icon={<Trash2Icon />} onClick={onRemove} />
        </DataTableRowActions>
      </TableCell>
    `),
    [],
  );

  // Compliant: manual icon Button wrapped in Tooltip on the last column.
  assert.deepEqual(
    flagged(`
      const columns: ColumnDef<Row, unknown>[] = [
        { id: "name", header: t.name },
        { id: "actions", header: "", cell: ({ row }) => <Tooltip><TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t.remove} />}><Trash2Icon /></TooltipTrigger><TooltipContent>{t.remove}</TooltipContent></Tooltip> },
      ];
      <DataTable columns={columns} data={rows} />
    `),
    [],
  );
});
