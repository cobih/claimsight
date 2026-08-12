import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

interface CollapsibleSectionProps {
  index?: string;
  title: string;
  note?: string;
  right?: ReactNode;
  defaultExpanded?: boolean;
  countBadge?: string | number;
  children: ReactNode;
  className?: string;
}

export function CollapsibleSection({
  index,
  title,
  note,
  right,
  defaultExpanded = false,
  countBadge,
  children,
  className = "",
}: CollapsibleSectionProps) {
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);

  return (
    <section className={`border border-rule bg-paper ${className}`}>
      {/* Clickable Header */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-shell px-4 py-3 text-left transition-colors hover:bg-paper cursor-pointer select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-ink-mute transition-transform duration-150">
            {isExpanded ? (
              <ChevronDown className="size-4" strokeWidth={2} />
            ) : (
              <ChevronRight className="size-4" strokeWidth={2} />
            )}
          </span>
          {index && <span className="eyebrow font-mono text-ink-mute">{index}</span>}
          <h3 className="text-sm font-semibold tracking-tight text-ink flex items-center gap-2 truncate">
            {title}
            {countBadge !== undefined && (
              <span className="eyebrow-mute px-1.5 py-0.5 rounded bg-rule/40 font-mono text-[11px] text-ink-soft">
                {countBadge}
              </span>
            )}
          </h3>
          {note && <span className="hidden sm:inline text-xs text-ink-mute truncate">· {note}</span>}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {right}
          <span className="eyebrow-mute text-[11px] text-teal">
            {isExpanded ? "Collapse" : "Expand"}
          </span>
        </div>
      </button>

      {/* Collapsible Content */}
      {isExpanded && <div className="animate-in fade-in duration-150">{children}</div>}
    </section>
  );
}
