"use client";

import { Fragment, useState } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  SparklesIcon,
} from "lucide-react";
import { useUiMessages } from "../lib/i18n";
import { useIsMobile } from "../hooks/use-mobile";
import { ScrollArea } from "../components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "../components/ui/sheet";
import { Button } from "../components/ui/button";
import { cn } from "cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { InputGroupButton } from "../components/ui/input-group";

export interface ModelOption {
  id: string;
  name: string;
  /** What a compact selector's closed button says on phones, where the name doesn't fit. */
  short?: string;
  /** Cannot be picked now (out of limit, unreachable). */
  disabled?: boolean;
  /** Why, shown beside the name. */
  note?: string;
}

export interface ModelProvider {
  name: string;
  models: ModelOption[];
  /** The whole provider cannot be picked now: its row doesn't open. */
  disabled?: boolean;
  note?: string;
}

export interface ModelSelectorProps {
  providers: ModelProvider[];
  /** The selected model's id. */
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  /**
   * For a composer that has little room: a borderless button that shows the
   * option's short name on phones (only an icon without one), and each provider with several models opens inside the menu (a submenu has no
   * room beside it on a phone).
   */
  compact?: boolean;
}

/**
 * Picks the model for the next message (shadcn AI Elements Model Selector),
 * grouped by provider. Put it in the prompt input's `actions`.
 */
export function ModelSelector({
  providers,
  value,
  onValueChange,
  disabled,
  compact,
}: ModelSelectorProps) {
  const messages = useUiMessages();
  const chosen = providers.find((provider) =>
    provider.models.some((model) => model.id === value),
  )?.name;
  // null until the person opens or closes one: the chosen model's provider shows.
  const [expanded, setExpanded] = useState<string | null>(null);
  const open = expanded ?? chosen;
  const mobile = useIsMobile();
  const [sheet, setSheet] = useState(false);
  const current =
    providers
      .flatMap((provider) => provider.models)
      .find((m) => m.id === value) ?? providers[0]?.models[0];
  const trigger = (
    <InputGroupButton
      size="sm"
      variant={compact ? "ghost" : "outline"}
      className={cn(
        compact
          ? "h-11 min-w-11 shrink justify-center rounded-full md:h-8 md:min-w-0"
          : "h-11 min-w-0 shrink rounded-full md:h-8",
        current?.disabled && "text-destructive",
      )}
      aria-label={current ? messages.modelIs(label(current)) : messages.model}
    />
  );
  const face = (
    <>
      {!compact ? null : current?.short ? (
        <span className="max-w-24 truncate md:hidden">{current.short}</span>
      ) : (
        <SparklesIcon className="md:hidden" />
      )}
      <span className={compact ? "truncate max-md:hidden" : "truncate"}>
        {current?.name ?? messages.model}
      </span>
      <ChevronDownIcon className={compact ? "max-md:hidden" : undefined} />
    </>
  );
  const nestedAt = (index: number) =>
    !!compact && providers[index].models.length > 1;

  // A popup anchored to the trigger is placed by the viewport's numbers, which the
  // phone keyboard skews (iOS opened it behind the keyboard). A sheet takes the
  // focus, which closes the keyboard, and needs no placing.
  if (compact && mobile) {
    const row = (option: ModelOption) => (
      <Button
        key={option.id}
        type="button"
        variant="ghost"
        role="radio"
        aria-checked={option.id === value}
        disabled={option.disabled}
        className="h-11 w-full shrink-0 justify-between"
        onClick={() => {
          setSheet(false);
          setExpanded(null);
          onValueChange(option.id);
        }}
      >
        <span className="truncate">{label(option)}</span>
        {option.id === value ? <CheckIcon /> : null}
      </Button>
    );
    return (
      <Sheet
        side="bottom"
        open={sheet}
        onOpenChange={(shown) => {
          setSheet(shown);
          if (!shown) setExpanded(null);
        }}
      >
        <SheetTrigger disabled={disabled} render={trigger}>
          {face}
        </SheetTrigger>
        <SheetContent
          showCloseButton={false}
          className="max-h-[75dvh] rounded-t-3xl"
        >
          <SheetHeader className="shrink-0 px-5 pt-5 pb-2">
            <SheetTitle>{messages.model}</SheetTitle>
          </SheetHeader>
          <ScrollArea className="flex min-h-0 flex-1 flex-col">
            <div
              role="radiogroup"
              aria-label={messages.model}
              className="flex flex-col p-2"
            >
              {providers.map((provider, index) => (
                <Fragment key={provider.name}>
                  {nestedAt(index) ? (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={provider.disabled}
                        aria-expanded={
                          !provider.disabled && open === provider.name
                        }
                        className="h-11 w-full shrink-0 justify-between"
                        onClick={() =>
                          setExpanded(
                            open === provider.name ? "" : provider.name,
                          )
                        }
                      >
                        <span className="truncate">{label(provider)}</span>
                        <span className="flex items-center gap-2">
                          {chosen === provider.name &&
                          open !== provider.name ? (
                            <CheckIcon />
                          ) : null}
                          {provider.disabled ? null : open === provider.name ? (
                            <ChevronDownIcon />
                          ) : (
                            <ChevronRightIcon />
                          )}
                        </span>
                      </Button>
                      {!provider.disabled && open === provider.name ? (
                        <div className="flex flex-col pl-3">
                          {provider.models.map(row)}
                        </div>
                      ) : null}
                    </>
                  ) : (
                    provider.models.map(row)
                  )}
                </Fragment>
              ))}
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <DropdownMenu
      // A reopened menu shows what is selected, not what was last browsed.
      onOpenChange={(shown) => {
        if (!shown) setExpanded(null);
      }}
    >
      <DropdownMenuTrigger disabled={disabled} render={trigger}>
        {face}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={compact ? "top" : "bottom"}
        align={compact ? "end" : "start"}
        className={
          compact ? "max-h-[min(var(--available-height),18rem)] w-56" : "w-56"
        }
      >
        {providers.map((provider, index) => {
          const items = (
            <DropdownMenuRadioGroup
              value={value}
              onValueChange={(next) => onValueChange(String(next))}
            >
              {provider.models.map((model) => (
                <DropdownMenuRadioItem
                  key={model.id}
                  value={model.id}
                  disabled={model.disabled}
                  closeOnSelect
                >
                  {label(model)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          );
          const nested = nestedAt(index);
          const shown = !provider.disabled && open === provider.name;
          // Collapsed rows sit together; a separator only splits them from the flat groups.
          const separated = index > 0 && !(nested && nestedAt(index - 1));
          return (
            <Fragment key={provider.name}>
              {separated ? <DropdownMenuSeparator /> : null}
              {nested ? (
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    closeOnSelect={false}
                    disabled={provider.disabled}
                    aria-expanded={shown}
                    onSelect={() =>
                      setExpanded(open === provider.name ? "" : provider.name)
                    }
                  >
                    {label(provider)}
                    <span className="ml-auto flex items-center gap-2">
                      {chosen === provider.name && !shown ? (
                        <CheckIcon />
                      ) : null}
                      {provider.disabled ? null : shown ? (
                        <ChevronDownIcon />
                      ) : (
                        <ChevronRightIcon />
                      )}
                    </span>
                  </DropdownMenuItem>
                  {shown ? items : null}
                </DropdownMenuGroup>
              ) : (
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{provider.name}</DropdownMenuLabel>
                  {items}
                </DropdownMenuGroup>
              )}
            </Fragment>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** An option's or provider's name, with why it can't be picked when it says. */
const label = (item: { name: string; note?: string }) =>
  item.note ? `${item.name} · ${item.note}` : item.name;

export interface EffortSelectorProps {
  efforts: ModelOption[];
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
}

/** Picks how hard the model thinks (the Model Selector's effort menu). */
export function EffortSelector({
  efforts,
  value,
  onValueChange,
  disabled,
}: EffortSelectorProps) {
  const messages = useUiMessages();
  const current = efforts.find((effort) => effort.id === value) ?? efforts[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <InputGroupButton
            size="sm"
            variant="outline"
            className="h-11 rounded-full md:h-8"
            aria-label={
              current ? messages.effortIs(current.name) : messages.effort
            }
          />
        }
      >
        <span className="text-muted-foreground">{messages.effort}</span>
        {current?.name}
        <ChevronDownIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-40">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{messages.effort}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={value}
            onValueChange={(next) => onValueChange(String(next))}
          >
            {efforts.map((effort) => (
              <DropdownMenuRadioItem
                key={effort.id}
                value={effort.id}
                closeOnSelect
              >
                {effort.name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
