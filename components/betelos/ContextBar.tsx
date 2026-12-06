import Link from "next/link";
import { UnitTag } from "./UnitTag";
import { StrategyChip, type ChipKind } from "./StrategyChip";
import type { UnitType } from "@/lib/domain/enums";

/** Slim bar on strategy pages under a unit: unit tag, the strategy it is part of, its status, links. */
export function ContextBar({ unit, partOf, status, statusLabel, openHref, openLabel, companyHref, companyLabel }: {
  unit: { name: string; type: UnitType; typeLabel: string }; partOf: string; status: ChipKind; statusLabel: string; openHref: string; openLabel: string; companyHref: string; companyLabel: string;
}) {
  return (
    <div data-testid="context-bar" className="-mt-2 mb-5 flex flex-wrap items-center gap-2 rounded-[10px] border px-3.5 py-2 text-[14.5px]" style={{ background: "var(--ctx-bg)", borderColor: "var(--ctx-bd)" }}>
      <UnitTag type={unit.type} typeLabel={unit.typeLabel} name={unit.name} />
      <span className="text-t2">{partOf}</span>
      <StrategyChip kind={status} label={statusLabel} />
      <span className="ml-auto flex gap-4">
        <Link href={openHref} className="font-semibold text-navy hover:underline">{openLabel}</Link>
        <Link href={companyHref} className="font-semibold text-navy hover:underline">{companyLabel}</Link>
      </span>
    </div>
  );
}
