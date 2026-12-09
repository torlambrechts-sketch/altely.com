import { AppShell } from "@/components/betelos";
import { shellData } from "@/lib/db/views";
import type { NavItem } from "@/components/betelos/nav";

/** The Betelos app: icon rail, section sidebar, top bar and tabs from nav_items (the simple app's own modules left out). */
export default async function MainLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org } = await params;
  const d = await shellData(org);
  return (
    <AppShell slug={org} orgName={d.ctx.org.name} nav={d.nav as unknown as NavItem[]} badges={d.badges} widgets={d.widgets} units={d.units} me={d.me} people={d.people} isDemo={d.ctx.org.isDemo}>
      {children}
    </AppShell>
  );
}
