import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/ui/Card";
import { fmtNumber } from "@/lib/format";

export const th = "whitespace-nowrap border-b border-line bg-subtle px-4 py-2.5 text-left text-xs font-semibold text-muted first:pl-5 last:pr-5";
export const td = "whitespace-nowrap border-b border-line px-4 py-2.5 align-middle first:pl-5 last:pr-5";
export const inputCls =
  "h-9 min-w-0 rounded-ctl border border-line bg-white px-3 text-[13px] text-ink outline-none transition-colors placeholder:text-faint hover:border-primary-200 focus:border-primary-200 focus:ring-2 focus:ring-primary-50 disabled:bg-canvas disabled:text-muted";
export const labelCls = "flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-ink-2";

/** "receipt_items" → "Receipt items" (fallback when there is no translation). */
export const pretty = (k: string) => k.replaceAll("_", " ").replace(/^./, (x) => x.toUpperCase());

/** Translated name of one of our data types (products, receipts, …). */
export function useEntityLabel() {
  const { t } = useTranslation();
  return (k: string) => t(`integrations.entity.${k}`, { defaultValue: pretty(k) });
}

/** Text input that keeps what was typed (e.g. "a, b," while typing a list) and reports every change. */
export function TextField({
  label,
  value,
  onChange,
  error,
  list,
  placeholder,
  mono,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  list?: string;
  placeholder?: string;
  mono?: boolean;
}) {
  const [text, setText] = useState(value);
  const input = (
    <input
      aria-label={label ? undefined : placeholder}
      aria-invalid={!!error}
      className={`${inputCls} w-full ${mono ? "font-mono text-[12.5px]" : ""} ${error ? "border-bad focus:border-bad focus:ring-bad-bg" : ""}`}
      value={text}
      list={list}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value);
      }}
    />
  );
  if (!label) return input;
  return (
    <label className={labelCls}>
      {label}
      {input}
      {error && <span className="text-xs font-medium text-bad">{error}</span>}
    </label>
  );
}

export function SelectField({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <label className={labelCls}>
      {label}
      <select className={`${inputCls} w-full`} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Row of small number cards. */
export function Tiles({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
      {items.map((i) => (
        <Card key={i.label} className="px-4 py-3">
          <div className="text-[13px] font-medium leading-snug text-muted">{i.label}</div>
          <div className="mt-1 text-[24px] font-bold leading-tight tracking-tight">{typeof i.value === "number" ? fmtNumber(i.value, Number.isInteger(i.value) ? 0 : 2) : i.value}</div>
        </Card>
      ))}
    </div>
  );
}

/** Small toggle chips, e.g. which data type to map. */
export function Chip({ on, onClick, children, disabled }: { on?: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        on ? "border-primary-200 bg-primary-50 text-primary" : "border-line bg-white text-ink-2 hover:border-primary-200 hover:text-primary"
      }`}
    >
      {children}
    </button>
  );
}

/** Card section with a title row. */
export function Section({ title, sub, actions, children, flush }: { title: string; sub?: string; actions?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-4">
        <div className="min-w-0">
          <h2 className="text-[16px] font-bold">{title}</h2>
          {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className={flush ? "" : "px-5 pb-5"}>{children}</div>
    </Card>
  );
}

/** "2026-12-18T10:04:05Z" → "14:04:05" in the viewer's time zone (no locale data needed). */
export function clock(iso: string): string {
  const d = new Date(iso);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
}
