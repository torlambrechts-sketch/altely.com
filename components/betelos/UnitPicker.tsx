"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select, type Option } from "./Field";

/** Page-header unit dropdown. By default it drives the same switch as the top bar (?unit=); `param` points it at a page's own query key (e.g. ?team=, ?scope=). */
/** `disabled`: kept in place on views it does not apply to, so switching views changes only the content (AC41). */
export function UnitPicker({ label, options, value, param = "unit", disabled }: { label: string; options: Option[]; value: string; param?: string; disabled?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (
    <Select aria-label={label} width="auto" options={options} value={value} disabled={disabled}
      onChange={(v) => { const q = new URLSearchParams(params); q.set(param, v); router.push(`${path}?${q}`); }} />
  );
}
