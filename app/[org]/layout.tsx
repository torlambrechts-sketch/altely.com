import { AppProvider, ToastProvider, WriteProvider, AppShell } from "@/components/betelos";
import { shellData } from "@/lib/db/views";

export const dynamic = "force-dynamic";

export default async function OrgLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org } = await params;
  const d = await shellData(org);
  return (
    <AppProvider t={d.ctx.t} slug={org} prefs={d.prefs} units={d.units.map((u) => ({ id: u.id, name: u.name }))} people={d.people.map((p) => ({ id: p.id, name: p.name }))}>
      <ToastProvider>
        <WriteProvider>
          <AppShell slug={org} orgName={d.ctx.org.name} nav={d.nav} badges={d.badges} units={d.units} me={d.me} people={d.people} isDemo={d.ctx.org.isDemo}>
            {children}
          </AppShell>
        </WriteProvider>
      </ToastProvider>
    </AppProvider>
  );
}
