"use client";

import { useState } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { MetricStrip } from "@majapisoftwares/ui/patterns/page-header";
import type { ColumnDef } from "@tanstack/react-table";
import {
  DataTable,
  DataTableRowAction,
} from "@majapisoftwares/ui/patterns/data-table";
import { Button } from "@majapisoftwares/ui/components/button";
import {
  DetailList,
  DetailsSheet,
} from "@majapisoftwares/ui/patterns/details-sheet";
import { StatusBadge } from "@majapisoftwares/ui/patterns/status-badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@majapisoftwares/ui/components/select";
import { useMessages } from "@majapisoftwares/ui/lib/i18n";
import type { DemoRecord } from "@/lib/demo";
import { messages } from "@/messages";

export function DashboardView({
  records: initialRecords,
}: {
  records: DemoRecord[];
}) {
  const t = useMessages(messages);
  // Demo only: a real app creates and removes on the server, then reloads.
  const [records, setRecords] = useState(initialRecords);
  const create = () =>
    setRecords((current) => [
      ...current,
      {
        id: `environment-${current.length + 1}`,
        name: `environment-${current.length + 1}`,
        region: "sa-east-1",
        state: "stopped",
      },
    ]);
  const [region, setRegion] = useState("all");
  const regions = [
    { value: "all", label: t.allRegions },
    { value: "sa-east-1", label: "sa-east-1" },
    { value: "us-east-1", label: "us-east-1" },
  ];
  const [selected, setSelected] = useState<DemoRecord | null>(null);
  const status = (row: DemoRecord) =>
    row.state === "running" ? t.running : t.stopped;
  const columns: ColumnDef<DemoRecord, unknown>[] = [
    { accessorKey: "name", header: t.name, meta: { label: t.name } },
    {
      accessorKey: "region",
      header: t.region,
      cell: ({ row }) => (
        <span className="font-mono text-xs">{row.original.region}</span>
      ),
      meta: { label: t.region },
    },
    {
      accessorKey: "state",
      header: t.status,
      cell: ({ row }) => (
        <StatusBadge
          tone={row.original.state === "running" ? "success" : "neutral"}
        >
          {status(row.original)}
        </StatusBadge>
      ),
      meta: { label: t.status },
    },
  ];
  return (
    <>
      <MetricStrip
        items={[
          { label: t.environments, value: records.length },
          {
            label: t.running,
            value: records.filter((row) => row.state === "running").length,
          },
          {
            label: t.regions,
            value: new Set(records.map((row) => row.region)).size,
          },
        ]}
      />
      <DataTable
        data={records.filter(
          (row) => region === "all" || row.region === region,
        )}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.name}
        onRowClick={setSelected}
        storageKey="dashboard"
        rowActions={(row) => (
          <DataTableRowAction
            icon={<Trash2Icon />}
            label={t.remove}
            confirm={{ title: t.removeQuestion(row.name) }}
            onClick={() =>
              setRecords((current) =>
                current.filter((record) => record.id !== row.id),
              )
            }
          />
        )}
        toolbarEnd={() => (
          <>
            <Select
              items={regions}
              value={region}
              onValueChange={(value) => setRegion(value as string)}
            >
              <SelectTrigger aria-label={t.region} className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {regions.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={create}>
              <PlusIcon data-icon="inline-start" />
              {t.newEnvironment}
            </Button>
          </>
        )}
      />
      <DetailsSheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={selected?.name ?? ""}
      >
        <DetailList
          items={[
            { label: t.region, value: selected?.region },
            { label: t.status, value: selected ? status(selected) : null },
          ]}
        />
      </DetailsSheet>
    </>
  );
}
