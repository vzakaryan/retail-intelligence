import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { Rule } from "./types";
import { SelectField, TextField } from "./ui";

const JSON_KEYS = ["values", "signs", "constant", "default"] as const;
const LIST_KEYS = ["fallback", "parts"] as const;
export const RULE_KEYS = ["path", "factor", "multiply_by", "subtract", "text", "format", "fallback", "parts", "direction", ...JSON_KEYS] as const;
const FLAGS = ["decimal_comma", "required", "guid"] as const;
type Key = (typeof RULE_KEYS)[number];

const asText = (k: Key, v: unknown) => (v == null ? "" : (JSON_KEYS as readonly string[]).includes(k) ? JSON.stringify(v) : Array.isArray(v) ? v.join(", ") : String(v));

/** How one of our fields is computed from the source ("Transform field"). */
export function RuleDialog({ field, rule, onApply, onClose }: { field: string; rule: string | Rule; onApply: (r: Rule) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const start: Rule = typeof rule === "string" ? { path: rule } : rule;
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(RULE_KEYS.map((k) => [k, asText(k, start[k])])));
  const [flags, setFlags] = useState<Record<string, boolean>>(() => Object.fromEntries(FLAGS.map((k) => [k, !!start[k]])));
  const [error, setError] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    const out: Record<string, unknown> = {};
    try {
      for (const k of RULE_KEYS) {
        const v = values[k].trim();
        if (!v) continue;
        out[k] = (JSON_KEYS as readonly string[]).includes(k)
          ? JSON.parse(v)
          : (LIST_KEYS as readonly string[]).includes(k)
            ? v.split(",").map((s) => s.trim()).filter(Boolean)
            : v;
      }
    } catch {
      setError(true);
      return;
    }
    for (const k of FLAGS) if (flags[k]) out[k] = true;
    onApply(out as Rule);
  }

  const set = (k: string) => (v: string) => {
    setError(false);
    setValues((s) => ({ ...s, [k]: v }));
  };

  return (
    <Modal open wide onClose={onClose} labelledBy="rule-title">
      <form onSubmit={submit}>
        <h2 id="rule-title" className="text-lg font-bold">
          {t("integrations.rule.title")} · <code className="font-mono text-[15px] text-primary">{field}</code>
        </h2>
        <p className="mt-1 text-[13px] text-muted">{t("integrations.rule.text")}</p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {RULE_KEYS.map((k) =>
            k === "text" ? (
              <SelectField
                key={k}
                label={t("integrations.rule.keys.text")}
                value={values.text}
                onChange={set("text")}
                options={["", "strip", "lower", "upper"].map((v) => ({ value: v, label: t(`integrations.rule.textOptions.${v || "none"}`) }))}
              />
            ) : (
              <TextField key={k} label={t(`integrations.rule.keys.${k}`)} value={values[k]} onChange={set(k)} mono />
            ),
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
          {FLAGS.map((k) => (
            <label key={k} className="flex items-center gap-2 text-[13px] font-medium text-ink-2">
              <input type="checkbox" className="size-4 accent-primary" checked={flags[k]} onChange={(e) => setFlags((s) => ({ ...s, [k]: e.target.checked }))} />
              {t(`integrations.rule.keys.${k}`)}
            </label>
          ))}
        </div>
        {error && <div className="mt-4 rounded-ctl bg-bad-bg px-4 py-2.5 text-[13px] font-medium text-bad">{t("integrations.notes.ruleJson")}</div>}
        <div className="mt-6 flex justify-end gap-2.5">
          <Button type="button" onClick={onClose}>
            {t("integrations.actions.cancel")}
          </Button>
          <Button type="submit" variant="primary">
            {t("integrations.actions.apply")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
