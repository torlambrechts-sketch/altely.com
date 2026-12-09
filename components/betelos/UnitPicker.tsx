"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select, type Option } from "./Field";

/** Page-header unit dropdown. By default it drives the same switch as the top bar (?unit=); `param` points it at a page's own query key (e.g. ?team=, ?scope=). */
export function UnitPicker({ label, options, value, param = "unit" }: { label: string; options: Option[]; value: string; param?: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (
    <Select aria-label={label} width="auto" options={options} value={value}
      onChange={(v) => { const q = new URLSearchParams(params); q.set(param, v); router.push(`${path}?${q}`); }} />
  );
}
