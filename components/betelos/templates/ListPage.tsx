import { PageHeader, type PageOverview } from "../PageHeader";
import { PageTabs, type TabItem } from "../PageTabs";

/**
 * The list page wireframe: PageHeader (kicker, help, title, actions, optional navy overview) → optional PageTabs → list sections.
 * Pages fill these slots only; the body is one or more ListBox-based lists.
 */
export function ListPage({ kicker, title, help, helpLabel, actions, overview, tabs, activeTab, keepTabs = false, children }: {
  kicker: string; title: string; help?: string | null; helpLabel: string; actions?: React.ReactNode;
  overview?: PageOverview; tabs?: TabItem[]; activeTab?: string | null;
  /** Show the tab row even with one tab (a page whose views will grow, e.g. Execution). */
  keepTabs?: boolean; children: React.ReactNode;
}) {
  return (
    <div data-template="list-page">
      <PageHeader kicker={kicker} title={title} help={help} helpLabel={helpLabel} actions={actions} overview={overview} />
      {tabs && (tabs.length > 1 || (keepTabs && tabs.length > 0)) && <PageTabs items={tabs} activeId={activeTab ?? tabs[0]?.id ?? null} />}
      <div className="flex flex-col gap-6">{children}</div>
    </div>
  );
}
