"use client";
import * as Popover from "@radix-ui/react-popover";
import { OverviewBox, OverviewControls } from "./overview/OverviewBox";

/** The page's navy overview: its hide/show and double-size controls sit in the heading, the box right under it. */
export type PageOverview = { boxKey: string; label: string; summary: string; double?: boolean; children: React.ReactNode };

/** Kicker + help icon, title and actions on one line, then the optional overview box. No description under the title (it lives in the help icon). */
export function PageHeader({ kicker, title, help, helpLabel, actions, meta, overview, summary }: { kicker: string; title: string; help?: string | null; helpLabel: string; actions?: React.ReactNode; meta?: React.ReactNode; overview?: PageOverview; summary?: React.ReactNode }) {
  return (
    <>
    <div className="mb-6 flex items-end justify-between gap-6">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="kicker">{kicker}</span>
          {help && (
            <Popover.Root>
              <Popover.Trigger className="grid h-5 w-5 place-items-center rounded-full border border-mut text-[12px] font-bold text-mut hover:bg-soft" aria-label={helpLabel}>?</Popover.Trigger>
              <Popover.Portal>
                <Popover.Content sideOffset={6} align="start" className="z-50 max-w-[320px] rounded-btn border border-bd bg-white p-3 text-[14px] text-t2 shadow-pop">{help}</Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          )}
        </div>
        <h1 className="m-0 mt-1 text-[28px] font-bold leading-tight text-ink">{title}</h1>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {meta}
        {actions}
        {summary && !overview && <span className="text-[13.5px] text-t2" data-testid="page-summary">{summary}</span>}
        {overview && <OverviewControls boxKey={overview.boxKey} summary={overview.summary} more={!!overview.double} />}
      </div>
    </div>
    {overview && <OverviewBox boxKey={overview.boxKey} label={overview.label}>{overview.children}</OverviewBox>}
    </>
  );
}
