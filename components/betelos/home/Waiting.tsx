"use client";
import { useApp, useT } from "../Strings";
import { useItemProps } from "../drawer/useItem";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";

type Item = { id: string; title: string; why: string; open?: string; href?: string };

/** Home › Me (P10): a box of items that wait on me, or that I follow; each opens its key result or objective. */
export function WaitingList({ boxKey, title, items, empty }: { boxKey: string; title: string; items: Item[]; empty: string }) {
  const t = useT();
  return (
    <ContentBox boxKey={boxKey} title={title} sub={String(items.length)}>
      {items.length ? <ul className="m-0 flex list-none flex-col p-0" aria-label={title}>{items.map((i) => <Line key={i.id} item={i} />)}</ul>
        : <EmptyState title={empty} />}
      <span className="sr-only">{t("waiting.hint")}</span>
    </ContentBox>
  );
}

function Line({ item }: { item: Item }) {
  const { slug } = useApp();
  const props = useItemProps()(item.open ?? "");
  const body = <><span className="truncate text-sm font-semibold text-fg">{item.title}</span><span className="truncate text-xs text-fg-muted">{item.why}</span></>;
  const cls = "flex min-w-0 flex-col gap-1 border-b border-line-subtle px-2 py-3 outline-none last:border-0 hover:bg-page focus-visible:ring-2 focus-visible:ring-accent";
  return <li data-waiting={item.id}>{item.open ? <div {...props} role="button" className={cls}>{body}</div> : <a href={`/${slug}/${item.href}`} className={cls}>{body}</a>}</li>;
}
