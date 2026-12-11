import { AppProvider, ToastProvider, WriteProvider, SiteHeader, AuthCard, OverviewPage, AnswerTile, ContentBox, WeekBars, ReviewObjectives, EmptyState } from "@/components/betelos";
import { getStrings } from "@/lib/db/context";
import { sharedBoard } from "@/lib/db/shareLinks";
import { fill } from "@/lib/domain/format";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/** F13: the board pack behind an anonymous share link: read-only, company OKRs only, until the link's date. */
export default async function SharedBoardPage({ params }: { params: Promise<{ token: string }> }) {
  const [t, { token }] = await Promise.all([getStrings(), params]);
  const s = await sharedBoard(token);
  if (!s || s.expired) return (<><SiteHeader t={t} appHref={null} /><AuthCard t={t} title={t["shareLink.goneTitle"] ?? ""} sub={t["shareLink.goneSub"] ?? ""} footer={null}><span data-share-gone /></AuthCard></>);
  const d = s.review;
  const behind = d.objectives.filter((o) => o.gap < 0).length;
  const tr = (k: string, v?: Record<string, string | number>) => fill(t[k] ?? k, v);
  return (
    <AppProvider t={t} slug="" prefs={{}}>
      <ToastProvider><WriteProvider>
        <SiteHeader t={t} appHref={null} />
        <main className="mx-auto max-w-(--size-content) px-8 py-8" data-shared-board>
          <OverviewPage kicker={tr("shareLink.pageKicker", { org: s.org, date: s.expiresOn })} title={tr("shareLink.pageTitle")} helpLabel={tr("app.help")}
            tiles={d.weeks ? [
              <AnswerTile key="week" tile={{ id: "week", question: tr("review.q.where"), answer: tr("review.week", { week: d.week, weeks: d.weeks }), tone: "ns", detail: tr("review.a.left", { n: d.weeks - d.week }) }} />,
              <AnswerTile key="expected" tile={{ id: "expected", question: tr("review.expected"), answer: `${d.expected}%`, tone: "ns", detail: tr("review.expectedHelp") }} />,
              <AnswerTile key="behind" tile={{ id: "behind", question: tr("review.q.onPace"), answer: tr("review.a.onOf", { on: d.objectives.length - behind, all: d.objectives.length }), tone: behind ? "risk" : "on", detail: tr("review.a.onPace") }} />,
            ] : []}
            main={d.weeks ? <>
              <ContentBox boxKey="share.confidence" title={tr("review.confidence")}><WeekBars label={tr("review.confidence")} points={d.confidence} /></ContentBox>
              <ReviewObjectives rows={d.objectives} />
            </> : <EmptyState title={tr("review.noPeriod")} />} />
        </main>
      </WriteProvider></ToastProvider>
    </AppProvider>
  );
}
