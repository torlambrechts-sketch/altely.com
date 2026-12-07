import { StrategyChip } from "../StrategyChip";

/** One built-in integration: name, what it does, what is missing, and its state. */
export function IntegrationCard({ id, name, body, missing, ready, stateLabel }: { id: string; name: string; body: string; missing?: string | null; ready: boolean; stateLabel: string }) {
  return (
    <article data-integration={id} className="flex items-start justify-between gap-6 rounded-box border border-bd p-4">
      <div className="flex flex-col gap-1">
        <b className="text-[16px] text-ink">{name}</b>
        <p className="m-0 max-w-[720px] text-[14.5px] text-t2">{body}</p>
        {missing && <p className="m-0 text-[14px] text-mut">{missing}</p>}
      </div>
      <StrategyChip kind={ready ? "approved" : "none"} label={stateLabel} />
    </article>
  );
}
