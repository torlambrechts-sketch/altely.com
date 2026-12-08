"use client";
import { cn } from "./cn";

/** The one card grid (templates, board packs, committees). Cards share a frame; content comes from renderCard. */
export function CardGrid<C>({ cards, cardKey, renderCard, label, cols = 3, dataAttr, accent }: {
  cards: C[]; cardKey: (c: C) => string; renderCard: (c: C) => React.ReactNode; label: string; cols?: 2 | 3; dataAttr?: (c: C) => string;
  /** A colour (token) for a strip along the top of the card (prototype type / status colour). */
  accent?: (c: C) => string;
}) {
  return (
    <div role="list" aria-label={label} className={cn("grid gap-3 pt-2", cols === 2 ? "grid-cols-2" : "grid-cols-3")}>
      {cards.map((c) => (
        <article role="listitem" key={cardKey(c)} data-card={dataAttr?.(c)} className={cn("flex flex-col gap-2 rounded-box border border-bd p-4", accent && "border-t-4")} style={accent ? { borderTopColor: accent(c) } : undefined}>
          {renderCard(c)}
        </article>
      ))}
    </div>
  );
}

/** Card parts: kicker line, title, body text, footer. */
export const CardKicker = ({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) => <span className="flex items-center justify-between gap-2"><span className="kicker">{children}</span>{right}</span>;
export const CardTitle = ({ children }: { children: React.ReactNode }) => <b className="text-[16px] font-semibold text-ink">{children}</b>;
export const CardText = ({ children }: { children: React.ReactNode }) => <p className="m-0 line-clamp-3 text-[14px] text-t2">{children}</p>;
export const CardFooter = ({ children }: { children: React.ReactNode }) => <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">{children}</div>;
