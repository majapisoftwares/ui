"use client";

import { Fragment, useState } from "react";
import { ChevronDownIcon, ChevronRightIcon, SparklesIcon } from "lucide-react";
import { useUiMessages } from "../lib/i18n";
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
}

export interface ModelProvider {
  name: string;
  models: ModelOption[];
}

export interface ModelSelectorProps {
  providers: ModelProvider[];
  /** The selected model's id. */
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  /**
   * For a composer that has little room: a borderless button that is only an
   * icon on phones, and each provider with several models opens inside the menu (a submenu has no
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
  const current =
    providers
      .flatMap((provider) => provider.models)
      .find((m) => m.id === value) ?? providers[0]?.models[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <InputGroupButton
            size="sm"
            variant={compact ? "ghost" : "outline"}
            className={
              compact
                ? "h-11 min-w-11 shrink justify-center rounded-full md:h-8 md:min-w-0"
                : "h-11 min-w-0 shrink rounded-full md:h-8"
            }
            aria-label={
              current ? messages.modelIs(current.name) : messages.model
            }
          />
        }
      >
        {compact ? <SparklesIcon className="md:hidden" /> : null}
        <span className={compact ? "truncate max-md:hidden" : "truncate"}>
          {current?.name ?? messages.model}
        </span>
        <ChevronDownIcon className={compact ? "max-md:hidden" : undefined} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={compact ? "end" : "start"} className="w-56">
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
                  closeOnSelect
                >
                  {model.name}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          );
          const nested = compact && provider.models.length > 1;
          // Collapsed rows sit together; a separator only splits them from the flat groups.
          const separated =
            index > 0 && !(nested && providers[index - 1].models.length > 1);
          return (
            <Fragment key={provider.name}>
              {separated ? <DropdownMenuSeparator /> : null}
              {nested ? (
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    closeOnSelect={false}
                    aria-expanded={open === provider.name}
                    onSelect={() =>
                      setExpanded(open === provider.name ? "" : provider.name)
                    }
                  >
                    {provider.name}
                    {open === provider.name ? (
                      <ChevronDownIcon className="ml-auto" />
                    ) : (
                      <ChevronRightIcon className="ml-auto" />
                    )}
                  </DropdownMenuItem>
                  {open === provider.name ? items : null}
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
