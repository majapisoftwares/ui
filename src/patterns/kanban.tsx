"use client";

import { useId, useState, type ReactNode } from "react";
import { useLocale } from "../lib/i18n";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { GripVerticalIcon } from "lucide-react";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";

type Item = { id: string; label: string; content: ReactNode };
type Column = { id: string; label: string; items: Item[] };

export function Kanban({
  columns,
  trailing = [],
  empty,
  onMove,
  moveLabel,
}: {
  columns: Column[];
  /** Columns shown below the board at full width, such as closed stages. */
  trailing?: Column[];
  /** Shown in a column without items. */
  empty?: ReactNode;
  onMove: (itemId: string, columnId: string) => void;
  moveLabel: (label: string) => string;
}) {
  const all = [...columns, ...trailing];
  const [active, setActive] = useState<string | null>(null);
  const id = useId();
  const pt = useLocale() === "pt-BR";
  const itemLabel = (id: string | number) =>
    all
      .flatMap((column) => column.items)
      .find((item) => item.id === String(id))?.label ?? String(id);
  const columnLabel = (id: string | number) =>
    all.find((column) => column.id === String(id))?.label ?? String(id);
  const accessibility = {
    screenReaderInstructions: {
      draggable: pt
        ? "Para mover, pressione espaço. Use as setas e pressione espaço para soltar ou Escape para cancelar."
        : "To move, press space. Use the arrow keys, then press space to drop or Escape to cancel.",
    },
    announcements: {
      onDragStart: ({ active }: DragEndEvent) =>
        pt
          ? `Movendo ${itemLabel(active.id)}.`
          : `Moving ${itemLabel(active.id)}.`,
      onDragOver: ({ active, over }: DragEndEvent) =>
        over
          ? pt
            ? `${itemLabel(active.id)} sobre ${columnLabel(over.id)}.`
            : `${itemLabel(active.id)} over ${columnLabel(over.id)}.`
          : undefined,
      onDragEnd: ({ active, over }: DragEndEvent) =>
        over
          ? pt
            ? `${itemLabel(active.id)} movido para ${columnLabel(over.id)}.`
            : `${itemLabel(active.id)} moved to ${columnLabel(over.id)}.`
          : pt
            ? "Movimento cancelado."
            : "Move cancelled.",
      onDragCancel: () => (pt ? "Movimento cancelado." : "Move cancelled."),
    },
  };
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
    useSensor(KeyboardSensor),
  );
  function end(event: DragEndEvent) {
    setActive(null);
    if (event.over && event.active.data.current?.column !== event.over.id)
      onMove(String(event.active.id), String(event.over.id));
  }
  return (
    <DndContext
      id={id}
      accessibility={accessibility}
      sensors={sensors}
      onDragStart={({ active: item }) => setActive(String(item.id))}
      onDragCancel={() => setActive(null)}
      onDragEnd={end}
    >
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 gap-4 overflow-x-auto pb-4">
          {columns.map((column) => (
            <KanbanColumn
              key={column.id}
              column={column}
              active={active}
              empty={empty}
              moveLabel={moveLabel}
            />
          ))}
        </div>
        {trailing.map((column) => (
          <KanbanColumn
            key={column.id}
            column={column}
            active={active}
            empty={empty}
            moveLabel={moveLabel}
            wide
          />
        ))}
      </div>
    </DndContext>
  );
}

function KanbanColumn({
  column,
  active,
  empty,
  moveLabel,
  wide = false,
}: {
  column: Column;
  active: string | null;
  empty: ReactNode;
  moveLabel: (label: string) => string;
  wide?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  return (
    <section
      ref={setNodeRef}
      aria-label={column.label}
      className={`${wide ? "w-full" : "w-72 shrink-0"} rounded-2xl border bg-muted/40 p-3 ${isOver ? "ring-2 ring-ring" : ""}`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 text-sm font-medium">
        <span>{column.label}</span>
        <span className="text-muted-foreground">{column.items.length}</span>
      </div>
      <div
        className={
          wide
            ? "grid min-h-20 grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] items-start gap-2"
            : "flex min-h-20 flex-col gap-2"
        }
      >
        {column.items.length === 0 && empty ? (
          <p className="px-1 text-sm text-muted-foreground">{empty}</p>
        ) : null}
        {column.items.map((item) => (
          <KanbanItem
            key={item.id}
            item={item}
            column={column.id}
            active={active === item.id}
            moveLabel={moveLabel(item.label)}
          />
        ))}
      </div>
    </section>
  );
}

function KanbanItem({
  item,
  column,
  active,
  moveLabel,
}: {
  item: Item;
  column: string;
  active: boolean;
  moveLabel: string;
}) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: item.id,
    data: { column },
  });
  return (
    <Card
      size="sm"
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        position: active ? "relative" : undefined,
        zIndex: active ? 10 : undefined,
      }}
    >
      <CardContent className="flex items-start gap-1 p-3">
        <div className="min-w-0 flex-1">{item.content}</div>
        <Button
          variant="ghost"
          size="icon"
          className="touch-none shrink-0"
          aria-label={moveLabel}
          {...attributes}
          {...listeners}
        >
          <GripVerticalIcon />
        </Button>
      </CardContent>
    </Card>
  );
}
