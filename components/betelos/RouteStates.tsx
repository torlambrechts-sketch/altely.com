"use client";
import Link from "next/link";
import { useApp, useT } from "./Strings";
import { Button } from "./Button";

const box = "rounded-box border border-line bg-surface shadow-box";

/** Route `loading` file: skeleton rows in a box, never a page spinner (components.md "States"). */
export function RouteLoading() {
  const t = useT();
  return (
    <div className="flex flex-col gap-4" role="status" aria-busy="true" aria-label={t("common.loading")} data-route-state="loading">
      <div className="h-8 w-1/3 rounded-control bg-track" />
      <section className={box}>
        <div className="flex min-h-14 items-center border-b border-line-subtle px-6"><div className="h-4 w-1/4 rounded-control bg-track" /></div>
        <div className="flex flex-col gap-3 p-6">
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-6 rounded-control bg-track motion-safe:animate-pulse" />)}
        </div>
      </section>
    </div>
  );
}

/** Route `error` file: one line saying what failed and Try again, keeping the page (shell) around it. */
export function RouteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  return (
    <section className={box} role="alert" data-route-state="error">
      <div className="flex items-center gap-4 px-6 py-6 text-sm">
        <p className="m-0 flex-1 text-fg">{t("state.error")}</p>
        <Button onClick={() => reset()}>{t("state.tryAgain")}</Button>
      </div>
    </section>
  );
}

/** Route `not-found` file: "This item was deleted or you can't see it" with a link back. */
export function RouteNotFound() {
  const t = useT();
  const { slug } = useApp();
  return (
    <section className={box} data-route-state="not-found">
      <div className="flex flex-col gap-2 px-6 py-6 text-sm">
        <h1 className="m-0 text-lg font-bold text-fg">{t("state.notFound")}</h1>
        <p className="m-0"><Link className="text-accent underline" href={slug ? `/${slug}/home` : "/"}>{t("state.back")}</Link></p>
      </div>
    </section>
  );
}
