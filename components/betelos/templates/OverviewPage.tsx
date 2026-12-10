import { PageHeader } from "../PageHeader";
import { PageTabs, type TabItem } from "../PageTabs";

/**
 * The overview page wireframe: PageHeader → optional PageTabs → optional header card → a row of answer tiles →
 * a grid with a main column (two thirds) and a side column (one third). Pages fill these slots only.
 */
export function OverviewPage({ kicker, title, help, helpLabel, actions, tabs, activeTab, header, tiles, main, side, row, children }: {
  kicker: string; title: string; help?: string | null; helpLabel: string; actions?: React.ReactNode;
  tabs?: TabItem[]; activeTab?: string | null;
  header?: React.ReactNode; tiles?: React.ReactNode[]; main?: React.ReactNode; side?: React.ReactNode;
  /** Boxes of equal width in one row, under the main columns (Strategy › Foundation). */ row?: React.ReactNode[];
  /** Page-level extras (e.g. the item drawer). */
  children?: React.ReactNode;
}) {
  return (
    <div data-template="overview-page">
      <PageHeader kicker={kicker} title={title} help={help} helpLabel={helpLabel} actions={actions} />
      {tabs && tabs.length > 1 && <PageTabs items={tabs} activeId={activeTab ?? tabs[0]?.id ?? null} />}
      <div className="flex flex-col gap-6">
        {header}
        {tiles && tiles.length > 0 && <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${tiles.length}, minmax(0,1fr))` }} data-tiles>{tiles}</div>}
        {(main || side) && <div className="grid grid-cols-3 items-start gap-6">
          <div className={side ? "col-span-2 flex min-w-0 flex-col gap-6" : "col-span-3 flex min-w-0 flex-col gap-6"}>{main}</div>
          {side && <div className="flex min-w-0 flex-col gap-6">{side}</div>}
        </div>}
        {row && row.length > 0 && <div className="grid items-stretch gap-6" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0,1fr))` }} data-row>{row}</div>}
      </div>
      {children}
    </div>
  );
}
