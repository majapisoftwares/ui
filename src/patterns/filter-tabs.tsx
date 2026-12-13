"use client";

import * as React from "react";

import { Tabs, TabsList, TabsTrigger } from "../components/ui/tabs";
import { cn } from "cn";

export type FilterTabOption = {
  count?: number;
  label: React.ReactNode;
  value: string;
};

/**
 * Compact tabs that filter a list, each with an optional count. One line that
 * scrolls sideways on phones and wraps from `md` up; every tab keeps a fixed
 * height, so a wrapped list never stretches its tabs over the content below.
 */
export function FilterTabs({
  className,
  onValueChange,
  options,
  value,
}: {
  className?: string;
  onValueChange: (value: string) => void;
  options: FilterTabOption[];
  value: string;
}) {
  const list = React.useRef<HTMLDivElement>(null);
  // Scrolls only the strip: scrollIntoView would also move the page.
  React.useEffect(() => {
    const strip = list.current;
    const selected = strip?.querySelector<HTMLElement>("[data-selected]");
    if (!strip || !selected || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollLeft =
      selected.offsetLeft - (strip.clientWidth - selected.offsetWidth) / 2;
  }, [value]);
  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next);
      }}
      className={cn("min-w-0 max-w-full", className)}
    >
      <TabsList
        ref={list}
        variant="line"
        className="no-scrollbar scroll-fade-x max-w-full justify-start gap-0.5 overflow-x-auto overscroll-x-contain p-0 group-data-[orientation=horizontal]/tabs:h-auto md:flex-wrap"
      >
        {options.map((option) => (
          <TabsTrigger
            key={option.value}
            value={option.value}
            className="h-7 flex-none gap-1.5 px-2.5 after:hidden group-data-[variant=line]/tabs-list:data-selected:bg-muted"
          >
            {option.label}
            {typeof option.count === "number" && (
              <span className="text-xs tabular-nums opacity-70">
                {option.count}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
