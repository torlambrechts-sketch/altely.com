import { AppProvider, ToastProvider, WriteProvider, AppShell, ItemDrawerHost } from "@/components/betelos";
import { shellData } from "@/lib/db/views";
import type { NavItem } from "@/components/betelos/nav";

export const dynamic = "force-dynamic";

export default async function OrgLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org } = await params;
  const d = await shellData(org);
  return (
    <AppProvider t={d.ctx.t} slug={org} prefs={d.prefs}>
      <ToastProvider>
        <WriteProvider>
          <AppShell slug={org} orgName={d.ctx.org.name} nav={d.nav as unknown as NavItem[]} badges={d.badges} widgets={d.widgets} units={d.units} me={d.me} people={d.people} isDemo={d.ctx.org.isDemo}>
            {children}
          </AppShell>
          <ItemDrawerHost />
        </WriteProvider>
      </ToastProvider>
    </AppProvider>
  );
}
