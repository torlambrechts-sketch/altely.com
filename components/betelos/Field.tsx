"use client";
import { cloneElement, isValidElement, useId } from "react";
import { cn } from "./cn";

const box = "h-9 w-full rounded-control border border-line-input bg-surface px-3 text-sm text-fg outline-none focus:border-accent focus:ring-2 focus:ring-selected";

/** Label + control, linked by id so the control's accessible name is exactly the label. */
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const id = useId();
  const control = isValidElement<{ id?: string }>(children) ? cloneElement(children, { id: children.props.id ?? id }) : children;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={isValidElement<{ id?: string }>(children) ? children.props.id ?? id : undefined} className="text-sm font-semibold text-fg-muted">{label}</label>
      {control}
    </div>
  );
}

/** Multi-line text; `mono` for pasted data such as CSV. */
export function TextArea({ mono = false, ...p }: { mono?: boolean; ref?: React.Ref<HTMLTextAreaElement> } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "className" | "style">) {
  return <textarea rows={3} {...p} className={cn("w-full rounded-control border border-line-input bg-surface p-3 text-fg outline-none focus:border-accent focus:ring-2 focus:ring-selected disabled:bg-soft", mono ? "font-mono text-sm" : "text-sm")} />;
}

export function TextInput(p: Omit<React.InputHTMLAttributes<HTMLInputElement>, "className" | "style">) {
  return <input {...p} className={box} />;
}

export type Option = { value: string; label: string; disabled?: boolean };

const WIDTH = { full: "w-full", auto: "w-auto min-w-50", sm: "w-42", md: "w-58" } as const;

/** The one select (dropdown) — used in forms (width full) and inline in tables (sm / md / auto). */
export function Select({ options, value, onChange, width = "full", placeholder, ...rest }: { options: Option[]; value: string; onChange: (v: string) => void; placeholder?: string; width?: keyof typeof WIDTH } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value" | "className" | "style">) {
  return (
    <select {...rest} value={value} onChange={(e) => onChange(e.target.value)} className={cn(box, "pr-8", WIDTH[width])}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
    </select>
  );
}
