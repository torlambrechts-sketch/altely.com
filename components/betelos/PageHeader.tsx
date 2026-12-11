"use client";
import * as Popover from "@radix-ui/react-popover";
import { HeaderActionsSlot } from "./HeaderActions";

/**
 * Kicker (organisation · period · week · days left) + help icon, then title and actions on one line (spec v16 page anatomy).
 * No description line, no chips, no summaries: numbers go in a SummaryStrip under the header.
 */
export function PageHeader({ kicker, countdown, title, help, helpLabel, actions }: { kicker: string; /** "24 days left": shown in the kicker, never as a chip. */ countdown?: string | null; title: string; help?: string | null; helpLabel: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6" data-page-header>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="kicker" data-kicker>{[kicker, countdown].filter(Boolean).join(" · ")}</span>
          {help && (
            <Popover.Root>
              <Popover.Trigger className="grid h-5 w-5 place-items-center rounded-full border border-fg-muted text-xs font-bold text-fg-muted hover:bg-soft" aria-label={helpLabel}>?</Popover.Trigger>
              <Popover.Portal>
                <Popover.Content sideOffset={6} align="start" className="z-50 max-w-(--size-popover) rounded-control border border-line bg-surface p-3 text-sm text-fg-2 shadow-pop">{help}</Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          )}
        </div>
        <h1 className="m-0 mt-1 text-xl font-bold leading-tight text-fg">{title}</h1>
      </div>
      <div className="flex shrink-0 items-center gap-3">{actions}<HeaderActionsSlot /></div>
    </div>
  );
}
