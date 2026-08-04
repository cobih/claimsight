/*
 * ClaimSight application shell.
 * Design direction: "Loss Adjuster's Ledger" (see /ideas.md).
 *   - Fixed left rail (220px) of hairline-separated nav; content is never centred.
 *   - Top strip carries the claim identity and the policy version — provenance is always on screen.
 *   - Cmd+K palette; keyboard-initiated, so it must be instant (no entrance animation).
 */

import { CURRENT_USER } from "@/lib/fixtures";
import { cn } from "@/lib/utils";
import { useClaims } from "@/contexts/ClaimsContext";
import { formatPct } from "@/lib/policy";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import { FileStack, GitBranch, LayoutGrid, Search, SlidersHorizontal, Upload } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";

const LOGO = "/evidence/logo-claimsight_9f7c65dd.png";

const NAV = [
  { href: "/", label: "Claims queue", icon: LayoutGrid, hint: "Portfolio and routing outcomes" },
  { href: "/pipeline", label: "Assessment pipeline", icon: GitBranch, hint: "How an assessment is produced" },
  { href: "/policy", label: "Routing policy", icon: SlidersHorizontal, hint: "Thresholds owned by Operations" },
  { href: "/intake", label: "New submission", icon: Upload, hint: "Policyholder image intake" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [location, navigate] = useLocation();
  const { claims, policy } = useClaims();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex min-h-screen bg-paper">
      {/* Left rail */}
      <aside className="fixed left-0 top-0 z-30 hidden h-screen w-[220px] flex-col border-r border-rule bg-white lg:flex">
        <div className="flex h-[52px] items-center gap-2.5 border-b border-rule px-4">
          <img src={LOGO} alt="" className="h-[26px] w-[26px]" />
          <div className="min-w-0">
            <p className="font-display text-[14px] font-semibold leading-none tracking-[-0.01em] text-ink">
              ClaimSight
            </p>
            <p className="mt-[3px] text-[9.5px] font-medium uppercase tracking-[0.1em] text-ink-mute">
              Motor damage assessment
            </p>
          </div>
        </div>

        <nav className="flex-1 py-2">
          {NAV.map((item) => {
            const active =
              item.href === "/" ? location === "/" || location.startsWith("/claims") : location === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group relative flex items-center gap-2.5 px-4 py-[9px] text-[12.5px] transition-colors",
                  active ? "bg-teal-tint font-medium text-teal-deep" : "text-ink-soft hover:bg-shell",
                )}
              >
                {active && <span className="absolute inset-y-0 left-0 w-[2px] bg-teal" />}
                <Icon className="h-[15px] w-[15px] shrink-0" strokeWidth={1.9} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-rule px-4 py-3">
          <button
            onClick={() => setPaletteOpen(true)}
            className="mb-3 flex w-full items-center gap-2 rounded-sm border border-rule bg-shell px-2 py-1.5 text-left text-[11.5px] text-ink-mute transition-colors hover:border-rule-strong hover:text-ink-soft"
          >
            <Search className="h-3 w-3" strokeWidth={2.2} />
            <span className="flex-1">Find a claim</span>
            <Kbd className="border-rule bg-white text-[9.5px] text-ink-mute">⌘K</Kbd>
          </button>
          <div className="space-y-1 border-t border-rule pt-2.5">
            <Row label="Policy" value={policy.version} />
            <Row label="Threshold" value={formatPct(policy.confidenceThreshold)} />
            <Row label="Vision model" value="cs-vision-2.3.1" />
            <Row label="Cost DB" value="v2026.07-SE" />
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-rule pt-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-sm bg-teal-deep text-[9.5px] font-semibold text-white">
              {CURRENT_USER.initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11.5px] font-medium leading-tight text-ink">
                {CURRENT_USER.name}
              </p>
              <p className="text-[10px] leading-tight text-ink-mute">{CURRENT_USER.role}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-[52px] items-center gap-3 border-b border-rule bg-white px-4 lg:hidden">
        <img src={LOGO} alt="" className="h-[24px] w-[24px]" />
        <p className="font-display text-[14px] font-semibold text-ink">ClaimSight</p>
        <div className="ml-auto flex items-center gap-1 overflow-x-auto">
          {NAV.map((item) => {
            const active =
              item.href === "/" ? location === "/" || location.startsWith("/claims") : location === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-sm border p-1.5",
                  active ? "border-teal/30 bg-teal-tint text-teal-deep" : "border-transparent text-ink-mute",
                )}
                aria-label={item.label}
              >
                <Icon className="h-4 w-4" strokeWidth={1.9} />
              </Link>
            );
          })}
        </div>
      </div>

      <main className="w-full min-w-0 flex-1 pt-[52px] lg:pl-[220px] lg:pt-0">{children}</main>

      <CommandDialog open={paletteOpen} onOpenChange={setPaletteOpen} className="rounded-sm">
        <CommandInput placeholder="Search claims by reference, customer, or vehicle…" />
        <CommandList>
          <CommandEmpty>No claims match.</CommandEmpty>
          <CommandGroup heading="Claims">
            {claims.map((c) => (
              <CommandItem
                key={c.id}
                value={`${c.reference} ${c.customer} ${c.vehicle.make} ${c.vehicle.model}`}
                onSelect={() => {
                  navigate(`/claims/${c.id}`);
                  setPaletteOpen(false);
                }}
                className="gap-3 rounded-sm text-[12.5px]"
              >
                <FileStack className="h-3.5 w-3.5 text-ink-mute" />
                <span className="fig text-[11.5px] font-medium">{c.reference}</span>
                <span className="text-ink-soft">
                  {c.vehicle.make} {c.vehicle.model}
                </span>
                <span className="ml-auto text-[11px] text-ink-mute">{c.customer}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Go to">
            {NAV.map((item) => (
              <CommandItem
                key={item.href}
                value={item.label}
                onSelect={() => {
                  navigate(item.href);
                  setPaletteOpen(false);
                }}
                className="gap-3 rounded-sm text-[12.5px]"
              >
                <item.icon className="h-3.5 w-3.5 text-ink-mute" />
                {item.label}
                <span className="ml-auto text-[11px] text-ink-mute">{item.hint}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-[10px] uppercase tracking-[0.07em] text-ink-mute">{label}</span>
      <span className="fig text-[10px] text-ink-soft">{value}</span>
    </div>
  );
}

/** Page header used by every route. Keeps the identity strip consistent. */
export function PageHeader({
  eyebrow,
  title,
  description,
  right,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  right?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="border-b border-rule bg-white">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4 xl:px-8">
        <div className="min-w-0 max-w-3xl">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-1.5 font-display text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
            {title}
          </h1>
          {description && (
            <p className="mt-2 text-[13px] leading-[1.55] text-ink-soft">{description}</p>
          )}
        </div>
        {right && <div className="flex shrink-0 flex-wrap items-center gap-2">{right}</div>}
      </div>
      {children}
    </header>
  );
}
