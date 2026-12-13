import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shellActionViolations, tableActionViolations } from "./check-standards.mjs";

describe("check:ui: table row actions sit on the right as icon-only buttons with Tooltip", () => {
  it("flags text buttons, native title attributes, and non-final action columns", () => {
    const middle = tableActionViolations(`
      const columns: ColumnDef<Row, unknown>[] = [
        { id: "name", header: t.name },
        { id: "view", header: "", cell: ({ row }) => <Button size="sm" variant="outline" onClick={() => act(row.original)}>{t.viewAs}</Button> },
        { id: "lastActive", header: t.lastActive },
      ];
      <DataTable columns={columns} data={rows} />
    `);
    assert.ok(middle.some((entry) => /icon-only/.test(entry)), middle.join("\n"));
    assert.ok(middle.some((entry) => /last column/.test(entry)), middle.join("\n"));

    const nativeTitle = tableActionViolations(`
      <TableCell className="text-right">
        <Button variant="ghost" size="icon-sm" aria-label={t.remove} title={t.remove} onClick={onRemove}>
          <Trash2Icon />
        </Button>
      </TableCell>
    `);
    assert.ok(nativeTitle.some((entry) => /not native title/.test(entry)), nativeTitle.join("\n"));
  });

  it("allows DataTable rowActions and DataTableRowAction", () => {
    assert.deepEqual(
      tableActionViolations(`
        const columns: ColumnDef<Row, unknown>[] = [
          { id: "name", header: t.name },
        ];
        <DataTable columns={columns} data={rows} rowActions={(row) => <DataTableRowAction icon={<Trash2Icon />} label={t.remove} confirm={{ title: t.removeQuestion(row.name) }} onClick={() => remove(row)} />} />
      `),
      [],
    );
    assert.deepEqual(
      tableActionViolations(`
        <TableCell className="text-right">
          <DataTableRowActions>
            <DataTableRowAction icon={<Trash2Icon />} label={t.remove} confirm={{ title: t.removeQuestion }} onClick={onRemove} />
            <DataTableRowAction icon={<PencilIcon />} label={t.rename} onClick={onRename} />
          </DataTableRowActions>
        </TableCell>
      `),
      [],
    );
  });

  it("flags a removal that doesn't ask first", () => {
    for (const action of [
      '<DataTableRowAction icon={<Trash2Icon />} label={t.open} onClick={() => remove(row)} />',
      '<DataTableRowAction icon={<XIcon />} label={t.removeNote} onClick={() => remove(row)} />',
    ]) {
      const found = tableActionViolations(`<DataTable columns={columns} data={rows} rowActions={(row) => ${action}} />`);
      assert.ok(found.some((entry) => /ask first/.test(entry)), action);
    }
  });
});

describe("check:ui: the page's primary action sits in the content, not in the shell header", () => {
  it("flags a labelled button in AppShell actions", () => {
    const found = shellActionViolations(`
      <AppShell
        breadcrumbs={[{ label: t.notes }]}
        actions={
          <Button onClick={create}>
            <PlusIcon /> {t.newNote}
          </Button>
        }
      >
    `);
    assert.ok(found.some((entry) => /toolbarEnd/.test(entry)), found.join("\n"));
  });

  it("flags PreferenceControls inside AppShell actions", () => {
    const found = shellActionViolations(`
      <AppShell
        breadcrumbs={[{ label: t.notes }]}
        actions={<PreferenceControls />}
        footer={<UserMenu name="Lucia" />}
      >
    `);
    assert.ok(found.some((entry) => /UserMenu/.test(entry)), found.join("\n"));
  });

  it("allows icon buttons in the header", () => {
    assert.deepEqual(shellActionViolations(`
      <AppShell breadcrumbs={[{ label: t.notes }]} actions={<Button size="icon-sm" aria-label={t.help}><HelpIcon /></Button>}>
        <DataTable columns={columns} data={rows} toolbarEnd={() => <Button onClick={create}>{t.newNote}</Button>} />
      </AppShell>
    `), []);
  });
});
