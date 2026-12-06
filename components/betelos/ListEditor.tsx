"use client";
import { TextInput } from "./Field";
import { IconButton } from "./IconButton";
import { Button } from "./Button";
import { useT } from "./Strings";

export type EditRow = { id?: string; key: string; text: string; value: string };
export type EditField = { name: "key" | "text" | "value"; label: string; width?: string };

/** Edit a list of rows (foundation sections): change, add and remove rows. */
export function ListEditor({ rows, onChange, fields, label }: { rows: EditRow[]; onChange: (r: EditRow[]) => void; fields: EditField[]; label: string }) {
  const t = useT();
  const set = (i: number, k: EditField["name"], v: string) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="flex flex-col gap-2" aria-label={label} role="group">
      <div className="grid gap-2 text-[13px] font-semibold text-mut" style={{ gridTemplateColumns: `${fields.map((f) => f.width ?? "1fr").join(" ")} 32px` }}>
        {fields.map((f) => <span key={f.name}>{f.label}</span>)}<span />
      </div>
      {rows.map((r, i) => (
        <div key={r.id ?? `new-${i}`} className="grid items-center gap-2" style={{ gridTemplateColumns: `${fields.map((f) => f.width ?? "1fr").join(" ")} 32px` }}>
          {fields.map((f) => <TextInput key={f.name} aria-label={`${f.label} ${i + 1}`} value={r[f.name]} onChange={(e) => set(i, f.name, e.target.value)} />)}
          <IconButton icon="trash" danger label={`${t("common.remove")} ${r.key || i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))} />
        </div>
      ))}
      <div><Button variant="ghost" onClick={() => onChange([...rows, { key: "", text: "", value: "" }])}>{t("fnd.addRow")}</Button></div>
    </div>
  );
}
