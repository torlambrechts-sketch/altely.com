"use client";
import * as Popover from "@radix-ui/react-popover";
import { Icon } from "./Icon";
import { useT } from "./Strings";
import { cn } from "./cn";
import type { Option } from "./Field";

export type FilterDef = { key: string; label: string; options: Option[] };
/**
 * A filter shown on the search line; `all` adds an "All …" choice with the value "". With `menu` it is a dropdown button
 * (label, value, chevron) whose menu can describe each choice (`desc`) under an optional `title`, instead of a plain select.
 */
export type InlineFilter = Omit<FilterDef, "options"> & { options: (Option & { desc?: string })[]; all?: string; menu?: boolean; title?: string; icon?: string;
  /** Menu: show only the label while the "all" choice is picked (e.g. "Compare ▾" until a unit is chosen). */
  compact?: boolean };
export type FilterValues = Record<string, string>;
/** An on/off switch on the search line (value "1" when on). */
export type FilterToggle = { key: string; label: string; icon?: string };

/** Search + Filter + count + action on one line. Each list owns its own FilterBar state (filterSetId). */
export function FilterBar({ filterSetId, placeholder, q, onQ, filters = [], inline = [], toggles = [], values = {}, onValues, count, action }: {
  filterSetId: string; placeholder: string; q: string; onQ: (q: string) => void;
  filters?: FilterDef[]; inline?: InlineFilter[]; toggles?: FilterToggle[]; values?: FilterValues; onValues?: (v: FilterValues) => void; count?: React.ReactNode; action?: React.ReactNode;
}) {
  const t = useT();
  const active = filters.filter((f) => values[f.key]).length;
  return (
    <div className="flex h-12 items-center gap-3" data-filterset={filterSetId}>
      <label className="flex min-w-[150px] flex-1 items-center gap-2 text-mut">
        <Icon name="search" size={17} />
        <span className="sr-only">{t("common.search")}</span>
        <input value={q} onChange={(e) => onQ(e.target.value)} placeholder={placeholder} className="h-9 w-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-mut" />
      </label>
      {onValues && inline.map((f) => f.menu ? <InlineMenu key={f.key} f={f} value={values[f.key] ?? ""} onChange={(v) => onValues({ ...values, [f.key]: v })} /> : (
        <label key={f.key} className="flex items-center gap-2 whitespace-nowrap text-[13.5px] font-semibold text-mut">
          {f.label}
          <select value={values[f.key] ?? ""} onChange={(e) => onValues({ ...values, [f.key]: e.target.value })}
            className="h-9 max-w-[240px] rounded-btn border border-ibd bg-white px-2.5 text-[14.5px] font-normal text-ink outline-none focus:border-navy focus:ring-2 focus:ring-sel">
            {f.all !== undefined && <option value="">{f.all}</option>}
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      ))}
      {onValues && toggles.map((x) => { const on = values[x.key] === "1"; return (
        <button key={x.key} type="button" role="switch" aria-checked={on} onClick={() => onValues({ ...values, [x.key]: on ? "" : "1" })} className="flex items-center gap-2 whitespace-nowrap text-[13.5px] font-semibold text-t2 hover:text-navy">
          {x.icon && <Icon name={x.icon} size={15} />}{x.label}
          <span aria-hidden className={cn("relative h-[18px] w-8 rounded-full transition-colors", on ? "bg-navy" : "bg-[var(--track)]")}><i className={cn("absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white transition-all", on ? "left-[16px]" : "left-[2px]")} /></span>
        </button>); })}
      {filters.length > 0 && onValues && <FilterMenu filters={filters} values={values} onValues={onValues} active={active} />}
      {count && <span className="whitespace-nowrap text-[13px] text-mut">{count}</span>}
      {action}
    </div>
  );
}

/** A filter as a dropdown button: "Unit Company ▾"; the menu lists each choice (with its description) and ticks the current one. */
function InlineMenu({ f, value, onChange }: { f: InlineFilter; value: string; onChange: (v: string) => void }) {
  const choices = [...(f.all !== undefined ? [{ value: "", label: f.all }] : []), ...f.options] as (Option & { desc?: string })[];
  const cur = choices.find((o) => o.value === value) ?? choices[0];
  return (
    <Popover.Root>
      <Popover.Trigger data-menu={f.key} className="flex h-9 max-w-[260px] items-center gap-1.5 whitespace-nowrap rounded-btn border border-ibd bg-white px-2.5 text-[14px] font-semibold text-ink outline-none hover:border-navy focus-visible:ring-2 focus-visible:ring-sel">
        {f.icon && <span className="text-navy"><Icon name={f.icon} size={15} /></span>}
        <span className={cn(f.compact && !value ? "text-ink" : "font-normal text-t2")}>{f.label}</span>{!(f.compact && !value) && <span className="truncate">{cur?.label}</span>}<Icon name="chevron-down" size={15} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} className={cn("z-50 max-h-[70vh] overflow-y-auto rounded-box border border-bd bg-white p-2 shadow-pop", choices.some((o) => o.desc) ? "w-[420px]" : "min-w-[220px]")}>
          <p className="kicker m-0 px-2 pb-1 pt-1.5">{f.title ?? f.label}</p>
          <div role="menu" aria-label={f.label}>
            {choices.map((o) => (
              <Popover.Close key={o.value || "all"} asChild>
                <button type="button" role="menuitemradio" aria-checked={o.value === value} onClick={() => onChange(o.value)} data-choice={o.value}
                  className={cn("flex w-full items-start gap-2 rounded-btn px-2.5 py-2 text-left hover:bg-soft", o.value === value && "bg-[var(--sel)]")}>
                  <span className="flex-1"><b className="block text-[14.5px] text-ink">{o.label}</b>{o.desc && <span className="text-[13px] text-t2">{o.desc}</span>}</span>
                  {o.value === value && <span className="text-navy"><Icon name="check" size={16} /></span>}
                </button>
              </Popover.Close>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Dropdown with one select per filter, and Clear all. */
export function FilterMenu({ filters, values, onValues, active }: { filters: FilterDef[]; values: FilterValues; onValues: (v: FilterValues) => void; active: number }) {
  const t = useT();
  return (
    <Popover.Root>
      <Popover.Trigger className={cn("flex h-9 items-center gap-2 border-l border-bd pl-4 pr-1 text-[15px] font-semibold text-ink hover:text-navy", active > 0 && "text-navy")}>
        <Icon name="filter" size={16} />
        {t("common.filter")}
        {active > 0 && <span className="rounded-full bg-navy px-1.5 text-[12px] text-white">{active}</span>}
        <Icon name="chevron-down" size={15} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="z-50 flex w-[280px] flex-col gap-3 rounded-box border border-bd bg-white p-4 shadow-pop">
          {filters.map((f) => (
            <label key={f.key} className="flex flex-col gap-1 text-[13px] font-semibold text-mut">
              {f.label}
              <select
                aria-label={f.label}
                value={values[f.key] ?? ""}
                onChange={(e) => onValues({ ...values, [f.key]: e.target.value })}
                className="h-9 rounded-btn border border-ibd bg-white px-2 text-[14.5px] font-normal text-ink"
              >
                <option value="">{t("common.all")}</option>
                {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          ))}
          <button className="self-start text-[14px] font-semibold text-navy hover:underline" onClick={() => onValues({})}>{t("common.clearAll")}</button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
