import { PageHeader } from "../PageHeader";
import { HeaderActionsProvider } from "../HeaderActions";
import { SummaryStrip, type SummaryCell } from "../SummaryStrip";

/**
 * The list page wireframe (spec v16): PageHeader (kicker, help, title, actions) → optional SummaryStrip → toolbar and list sections.
 * The tab row and sections come from AppShell; pages fill these slots only.
 */
export function ListPage({ kicker, countdown, title, help, helpLabel, actions, summary, children }: {
  kicker: string; countdown?: string | null; title: string; help?: string | null; helpLabel: string; actions?: React.ReactNode;
  summary?: { label: string; items: SummaryCell[] }; children: React.ReactNode;
}) {
  return (
    <HeaderActionsProvider><div data-template="list-page">
      <PageHeader kicker={kicker} countdown={countdown} title={title} help={help} helpLabel={helpLabel} actions={actions} />
      <div className="flex flex-col gap-4">
        {summary && <SummaryStrip label={summary.label} items={summary.items} />}
        {children}
      </div>
    </div></HeaderActionsProvider>
  );
}
