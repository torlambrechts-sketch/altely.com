import { PageHeader } from "../PageHeader";
import { HeaderActionsProvider } from "../HeaderActions";
import { SideBoxes } from "../ContentBox";
import { SummaryStrip, type SummaryCell } from "../SummaryStrip";

/**
 * The overview page wireframe: PageHeader → optional header card → a row of answer tiles →
 * a grid with a main column (two thirds) and a side column (one third). Pages fill these slots only.
 */
export function OverviewPage({ kicker, countdown, title, help, helpLabel, actions, summary, header, tiles, main, side, row, children }: {
  kicker: string; countdown?: string | null; title: string; help?: string | null; helpLabel: string; actions?: React.ReactNode;
  /** The summary strip under the header (spec v16). */ summary?: { label: string; items: SummaryCell[] };
  header?: React.ReactNode; tiles?: React.ReactNode[]; main?: React.ReactNode; side?: React.ReactNode;
  /** Boxes of equal width in one row, under the main columns (Strategy › Foundation). */ row?: React.ReactNode[];
  /** Page-level extras (e.g. the item drawer). */
  children?: React.ReactNode;
}) {
  return (
    <HeaderActionsProvider><div data-template="overview-page">
      <PageHeader kicker={kicker} countdown={countdown} title={title} help={help} helpLabel={helpLabel} actions={actions} />
      <div className="flex flex-col gap-4">
        {summary && <SummaryStrip label={summary.label} items={summary.items} />}
        {header}
        {tiles && tiles.length > 0 && <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${tiles.length}, minmax(0,1fr))` }} data-tiles>{tiles}</div>}
        {(main || side) && <div className="grid grid-cols-3 items-start gap-6">
          <div className={side ? "col-span-2 flex min-w-0 flex-col gap-6" : "col-span-3 flex min-w-0 flex-col gap-6"}>{main}</div>
          {side && <div className="flex min-w-0 flex-col gap-6" data-side-panel><SideBoxes>{side}</SideBoxes></div>}
        </div>}
        {row && row.length > 0 && <div className="grid items-stretch gap-6" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0,1fr))` }} data-row>{row}</div>}
      </div>
      {children}
    </div></HeaderActionsProvider>
  );
}
