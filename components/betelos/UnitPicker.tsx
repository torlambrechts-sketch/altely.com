"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select, type Option } from "./Field";

/** Page-header unit dropdown (Home › Team/Department). Drives the same switch as the top bar (?unit=). */
export function UnitPicker({ label, options, value }: { label: string; options: Option[]; value: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (
    <Select aria-label={label} className="w-auto min-w-[200px]" options={options} value={value}
      onChange={(v) => { const q = new URLSearchParams(params); q.set("unit", v); router.push(`${path}?${q}`); }} />
  );
}
