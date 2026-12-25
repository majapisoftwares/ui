"use client";

import { Fragment, type MouseEvent, type ReactNode } from "react";
import { cn } from "cn";
import { ArrowLeftIcon } from "lucide-react";
import {
  Sidebar,
  SidebarCollapse,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  useSidebar,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  type SidebarMode,
} from "../components/ui/sidebar";
import { Separator } from "../components/ui/separator";
import { TooltipProvider } from "../components/ui/tooltip";
import { buttonVariants } from "../components/ui/button";
import { Skeleton } from "../components/ui/skeleton";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "../components/ui/breadcrumb";
import { useUiMessages } from "../lib/i18n";
import { DocumentTitle } from "./preferences";

export interface NavigationItem {
  id: string;
  label: string;
  /** A second line under the label, for what the row needs read at a glance (a state, who or when). */
  description?: string;
  icon?: ReactNode;
  count?: number;
  /** Native destination; preserves open-in-new-tab and modified clicks. */
  href?: string;
  /** Related views shown under the active tool. One level of contextual navigation. */
  children?: (Omit<NavigationItem, "children"> & { href: string })[];
}
export interface NavigationGroup {
  label?: string;
  items: NavigationItem[];
}

/** One step of the page's breadcrumb. */
export interface ShellBreadcrumb {
  /** `null` while the name loads (a skeleton shows in its place). */
  label: string | null;
  /**
   * A page above this one. Only real parents get an href: on phones the
   * nearest one becomes the header's back arrow. A group that only collects
   * sibling pages (the sidebar opens them) has none.
   */
  href?: string;
}

export interface AppShellProps {
  /** Square logo; stays in place in every sidebar mode. */
  logo: ReactNode;
  /** App name next to the logo; fades out when the sidebar is compact. */
  name: string;
  navigation: NavigationGroup[];
  /** Shows every item's related views, not only the active tool's. */
  expandChildren?: boolean;
  activeId: string;
  onNavigate: (id: string) => void;
  /**
   * Where the page sits, the current page last. The shell owns the page's
   * navigation: from `md` up it shows the whole trail and no back button; on
   * phones it shows the current page, after a back arrow to the nearest
   * linked parent. Pages never add their own back buttons.
   */
  breadcrumbs?: ShellBreadcrumb[];
  /** Client-side navigation for breadcrumb links and the back arrow (e.g. `router.push`). Without it they are plain links. */
  onBreadcrumbNavigate?: (href: string) => void;
  /**
   * @deprecated Pass `breadcrumbs`: the shell draws them the same way in
   * every app. Rendered only when `breadcrumbs` is not set.
   */
  header?: ReactNode;
  /** Rendered at the end of the header for icon-only app actions. Language and theme belong in `UserMenu`, never here. */
  actions?: ReactNode;
  /**
   * Browser tab title. Defaults to `"<current breadcrumb> · <name>"` when
   * `breadcrumbs` are passed; pass a string to customize or `false` to disable.
   */
  documentTitle?: string | false;
  /** Below the logo in the sidebar header, e.g. `WorkspaceSwitcher`. */
  sidebarHeader?: ReactNode;
  /** Sidebar footer, e.g. `UserMenu`. */
  footer?: ReactNode;
  defaultMode?: SidebarMode;
  defaultWidth?: number;
  /**
   * Locks the shell to the viewport height so content (e.g. a `DataTable
   * fillHeight`) fills the remaining space and scrolls internally.
   */
  fillHeight?: boolean;
  children: ReactNode;
}

// Items without an icon still need something to show in compact mode.
function ItemIcon({ item }: { item: NavigationItem }) {
  return (
    item.icon ?? (
      <span
        aria-hidden="true"
        className="flex size-4 items-center justify-center text-xs font-semibold"
      >
        {item.label.charAt(0).toUpperCase()}
      </span>
    )
  );
}

// The collapse control lives inside the sidebar; reopening needs one outside.
// Shown on mobile and, on desktop, only while the sidebar is hidden (CSS, so
// it is right from the first paint).
function HeaderTrigger() {
  return (
    <div className="flex items-center md:hidden md:group-has-data-[collapsible=offcanvas]/sidebar-wrapper:flex">
      <SidebarTrigger className="-ml-1" />
      <Separator
        orientation="vertical"
        className="mr-2 ml-2 h-4 self-center!"
      />
    </div>
  );
}

const plainClick = (event: MouseEvent<HTMLElement>) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

function ShellBreadcrumbs({
  items,
  onNavigate,
}: {
  items: ShellBreadcrumb[];
  onNavigate?: (href: string) => void;
}) {
  const t = useUiMessages();
  const parent = items
    .slice(0, -1)
    .reverse()
    .find((item) => item.href);
  const follow = (href: string) => (event: MouseEvent<HTMLElement>) => {
    if (!onNavigate || !plainClick(event)) return;
    event.preventDefault();
    onNavigate(href);
  };
  const name = (item: ShellBreadcrumb) =>
    item.label ?? <Skeleton className="h-4 w-24" />;
  return (
    <div className="flex min-w-0 items-center gap-1">
      {/* Phones only: one way back, in place of the parents' links. A link
          (it navigates), styled as the ghost icon button. */}
      {parent?.href ? (
        <a
          href={parent.href}
          onClick={follow(parent.href)}
          aria-label={parent.label ? t.backTo(parent.label) : t.back}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon-sm" }),
            "-ml-1.5 shrink-0 md:hidden",
          )}
        >
          <ArrowLeftIcon />
        </a>
      ) : null}
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap">
          {items.map((item, index) => {
            const last = index === items.length - 1;
            return (
              <Fragment key={index}>
                {last ? (
                  <BreadcrumbItem className="min-w-0">
                    <BreadcrumbPage className="truncate">
                      {name(item)}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                ) : (
                  <>
                    <BreadcrumbItem className="hidden max-w-48 min-w-0 shrink-0 md:inline-flex">
                      {item.href ? (
                        <BreadcrumbLink
                          className="truncate"
                          href={item.href}
                          onClick={follow(item.href)}
                        >
                          {name(item)}
                        </BreadcrumbLink>
                      ) : (
                        <span className="truncate">{name(item)}</span>
                      )}
                    </BreadcrumbItem>
                    <BreadcrumbSeparator className="hidden md:block" />
                  </>
                )}
              </Fragment>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
}

function ShellNavigation({
  navigation,
  expandChildren,
  activeId,
  onNavigate,
}: Pick<
  AppShellProps,
  "navigation" | "expandChildren" | "activeId" | "onNavigate"
>) {
  const { isMobile, setOpenMobile } = useSidebar();
  const navigate = (id: string, event: MouseEvent<HTMLElement>) => {
    if (!plainClick(event)) return;
    event.preventDefault();
    onNavigate(id);
    if (isMobile) setOpenMobile(false);
  };
  return navigation.map((group, index) => (
    <SidebarGroup key={group.label ?? index}>
      {group.label ? (
        <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
      ) : null}
      <SidebarMenu>
        {group.items.map((item) => {
          const active =
            item.id === activeId ||
            Boolean(item.children?.some((child) => child.id === activeId));
          return (
            <SidebarMenuItem key={item.id}>
              <div className="relative">
                <SidebarMenuButton
                  isActive={active}
                  tooltip={
                    item.description
                      ? `${item.label} · ${item.description}`
                      : item.label
                  }
                  className={
                    item.description
                      ? "h-auto min-h-11 py-1.5 md:h-auto md:min-h-9"
                      : undefined
                  }
                  aria-current={item.id === activeId ? "page" : undefined}
                  render={item.href ? <a href={item.href} /> : undefined}
                  onClick={(event) => navigate(item.id, event)}
                >
                  <ItemIcon item={item} />
                  {item.description ? (
                    <span className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
                      <span className="truncate">{item.label}</span>
                      <span className="truncate text-xs font-normal text-muted-foreground">
                        {item.description}
                      </span>
                    </span>
                  ) : (
                    <span>{item.label}</span>
                  )}
                </SidebarMenuButton>
                {item.count !== undefined ? (
                  <SidebarMenuBadge>{item.count}</SidebarMenuBadge>
                ) : null}
              </div>
              {(expandChildren || active) && item.children?.length ? (
                <SidebarMenuSub aria-label={item.label}>
                  {item.children.map((child) => (
                    <SidebarMenuSubItem key={child.id}>
                      <SidebarMenuSubButton
                        href={child.href}
                        isActive={child.id === activeId}
                        aria-current={
                          child.id === activeId ? "page" : undefined
                        }
                        onClick={(event) => navigate(child.id, event)}
                      >
                        <span>{child.label}</span>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  ))}
                </SidebarMenuSub>
              ) : null}
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  ));
}

function resolveDocumentTitle(
  name: string,
  breadcrumbs?: ShellBreadcrumb[],
  documentTitle?: string | false,
): string | null {
  if (documentTitle === false) return null;
  if (typeof documentTitle === "string") return documentTitle;
  if (!breadcrumbs?.length) return null;
  const current = [...breadcrumbs]
    .reverse()
    .find((item) => Boolean(item.label))?.label;
  if (!current) return name;
  return current === name ? name : `${current} · ${name}`;
}

export function AppShell({
  logo,
  name,
  navigation,
  expandChildren,
  activeId,
  onNavigate,
  breadcrumbs,
  onBreadcrumbNavigate,
  header,
  actions,
  documentTitle,
  footer,
  sidebarHeader,
  defaultMode,
  defaultWidth,
  fillHeight = false,
  children,
}: AppShellProps) {
  const tabTitle = resolveDocumentTitle(name, breadcrumbs, documentTitle);
  return (
    <TooltipProvider delay={600}>
      {tabTitle ? <DocumentTitle title={tabTitle} /> : null}
      <SidebarProvider defaultMode={defaultMode} defaultWidth={defaultWidth}>
        <Sidebar>
          {/* Top row: fixed h-14 to match the page header with identical vertical alignment in all apps */}
          {/* Keep the mark anchored to the left while the sidebar width animates. */}
          <div className="flex h-14 shrink-0 items-center gap-2 px-2 overflow-hidden">
            <div className="flex size-8 shrink-0 items-center justify-center [&>*]:shrink-0">
              {logo}
            </div>
            <span className="flex-1 truncate font-semibold whitespace-nowrap transition-opacity duration-200 ease-linear group-data-[collapsible=icon]:hidden">
              {name}
            </span>
            <SidebarCollapse className="group-data-[collapsible=icon]:hidden" />
          </div>
          <div className="hidden group-data-[collapsible=icon]:flex justify-center pb-2">
            <SidebarCollapse />
          </div>
          {sidebarHeader ? (
            <div className="p-2 pt-0">{sidebarHeader}</div>
          ) : null}
          <SidebarContent>
            <ShellNavigation
              navigation={navigation}
              expandChildren={expandChildren}
              activeId={activeId}
              onNavigate={onNavigate}
            />
          </SidebarContent>
          {footer ? <SidebarFooter>{footer}</SidebarFooter> : null}
          <SidebarRail />
        </Sidebar>
        <SidebarInset className={fillHeight ? "h-svh min-h-0" : undefined}>
          {/* The page passes under the header, blurred. The blur is its own layer
              below the status bar's zone: iOS draws a backdrop filter that
              covers that zone as a solid white/black slab now and then, and
              the zone must always show the page. */}
          <header className="sticky top-0 z-10 box-content flex h-14 shrink-0 items-center gap-2 border-b px-4 pt-(--safe-top) before:pointer-events-none before:absolute before:inset-x-0 before:top-(--safe-top) before:bottom-0 before:-z-10 before:bg-background/60 before:backdrop-blur-md before:content-[''] md:px-6">
            <HeaderTrigger />
            <div className="min-w-0 flex-1">
              {breadcrumbs?.length ? (
                <ShellBreadcrumbs
                  items={breadcrumbs}
                  onNavigate={onBreadcrumbNavigate}
                />
              ) : (
                header
              )}
            </div>
            {actions ? (
              <div className="flex items-center gap-2">{actions}</div>
            ) : null}
          </header>
          <div
            className={cn(
              // The page's bottom padding covers the home indicator, so what it
              // holds (a chat composer) doesn't add that inset again.
              "flex flex-1 flex-col gap-4 p-4 pb-[max(var(--content-pb),var(--safe-bottom))] *:[--safe-flow-bottom:0px] md:gap-6 md:p-6 md:pb-[max(1.5rem,var(--safe-bottom))]",
              fillHeight && "min-h-0 overflow-hidden",
            )}
          >
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
