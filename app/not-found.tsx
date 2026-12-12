import { AppProvider, RouteNotFound } from "@/components/betelos";
import { UI } from "@/lib/strings";

/** An unknown organisation or address: the same not-found state, outside the app shell. */
export default function NotFound() {
  return (
    <AppProvider t={UI} slug="" prefs={{}}>
      <main className="mx-auto flex max-w-content flex-col gap-4 p-8"><RouteNotFound /></main>
    </AppProvider>
  );
}
