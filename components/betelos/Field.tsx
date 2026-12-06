"use client";
import { cn } from "./cn";

const box = "h-9 w-full rounded-btn border border-ibd bg-white px-3 text-[15px] text-ink outline-none focus:border-navy focus:ring-2 focus:ring-sel";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-mut">{label}</span>
      {children}
    </label>
  );
}

export function TextInput(p: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cn(box, p.className)} />;
}

export type Option = { value: string; label: string };

/** The one select (dropdown) — used in forms and inline in tables. */
export function Select({ options, value, onChange, className, placeholder, ...rest }: { options: Option[]; value: string; onChange: (v: string) => void; placeholder?: string } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value">) {
  return (
    <select {...rest} value={value} onChange={(e) => onChange(e.target.value)} className={cn(box, "pr-8", className)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
