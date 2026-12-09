import { AppProvider, ToastProvider, WriteProvider, ItemDrawerHost } from "@/components/betelos";
import { providerData } from "@/lib/db/views";

export const dynamic = "force-dynamic";

/** Providers shared by the Betelos app (main) and the new simple app (s/). Each area brings its own shell. */
export default async function OrgLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org } = await params;
  const d = await providerData(org);
  return (
    <AppProvider t={d.ctx.t} slug={org} prefs={d.prefs}>
      <ToastProvider>
        <WriteProvider>
          {children}
          <ItemDrawerHost />
        </WriteProvider>
      </ToastProvider>
    </AppProvider>
  );
}
