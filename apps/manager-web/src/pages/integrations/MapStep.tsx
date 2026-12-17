import { useState } from "react";
import { ChevronDown, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Entity, Items, Listing, Profile, Rule, Schema } from "./types";
import { Chip, Section, SelectField, TextField, inputCls, td, th, useEntityLabel } from "./ui";

export type Prefix = "head" | "line";
const split = (v: string) => v.split(",").map((s) => s.trim()).filter(Boolean);
const LINE_TYPES = ["receipt_items", "invoice_items"];

interface Props {
  profile: Profile;
  schema: Schema;
  listing: Listing;
  target: string | undefined;
  setTarget: (k: string) => void;
  /** Change the draft (gets a copy to mutate). */
  edit: (fn: (p: Profile) => void) => void;
  onRule: (prefix: Prefix, key: string) => void;
  /** Mark a JSON input as invalid / valid */
  setInvalid: (field: string, bad: boolean) => void;
  invalid: Record<string, boolean>;
  /** Changes whenever the draft is reloaded, so inputs start from the new values */
  rev: number;
}

export function MapStep({ profile, schema, listing, target, setTarget, edit, onRule, setInvalid, invalid, rev }: Props) {
  const { t } = useTranslation();
  const entityLabel = useEntityLabel();
  const existing = Object.keys(profile.entities);
  const remaining = Object.keys(listing.fields).filter((n) => !existing.includes(n) && !LINE_TYPES.includes(n));
  const [newType, setNewType] = useState("");
  const e = target ? profile.entities[target] : undefined;
  const k = `${rev}-${target}`;

  const editEntity = (fn: (e: Entity) => void) => edit((p) => fn(p.entities[target!]));
  const editItems = (fn: (i: Items) => void) => edit((p) => fn(p.entities[target!].items!));
  const json = (field: "filters" | "lookups") => (v: string) => {
    try {
      const parsed = JSON.parse(v);
      setInvalid(field, false);
      editEntity((x) => (x[field] = parsed));
    } catch {
      setInvalid(field, true);
    }
  };

  function addEntity() {
    const name = remaining.includes(newType) ? newType : remaining[0];
    edit((p) => {
      const ent: Entity = { entity: Object.keys(schema)[0], mapping: Object.fromEntries(listing.required[name].map((x) => [x, x])) };
      if (["receipts", "invoices"].includes(name)) ent.items = { section: "lines", mapping: { product: "product", quantity: "quantity", unit_price: "unit_price", amount: "amount" } };
      p.entities[name] = ent;
    });
    setTarget(name);
  }

  function removeEntity() {
    if (!target || !confirm(t("integrations.notes.removeEntity"))) return;
    const next = existing.find((n) => n !== target);
    edit((p) => {
      delete p.entities[target];
      delete p.minimum_rows?.[target];
      delete p.minimum_rows?.[target.slice(0, -1) + "_items"];
    });
    if (next) setTarget(next);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {existing.map((n) => (
          <Chip key={n} on={n === target} onClick={() => setTarget(n)}>
            {entityLabel(n)}
          </Chip>
        ))}
        {remaining.length > 0 && (
          <span className="ml-1 flex items-center gap-1.5">
            <select aria-label={t("integrations.actions.addEntity")} className={`${inputCls} h-8 w-auto py-0`} value={remaining.includes(newType) ? newType : remaining[0]} onChange={(ev) => setNewType(ev.target.value)}>
              {remaining.map((n) => (
                <option key={n} value={n}>
                  {entityLabel(n)}
                </option>
              ))}
            </select>
            <Button type="button" variant="soft" className="py-1.5" onClick={addEntity}>
              <Plus /> {t("integrations.actions.addEntity")}
            </Button>
          </span>
        )}
      </div>

      {!e || !target ? (
        <Card className="px-5 py-10 text-center text-muted">{t("integrations.map.noEntity")}</Card>
      ) : (
        <>
          <Section
            title={t("integrations.map.settings")}
            sub={t("integrations.map.settingsSub", { entity: entityLabel(target) })}
            actions={
              <Button type="button" onClick={removeEntity}>
                <Trash2 /> {t("integrations.actions.removeEntity")}
              </Button>
            }
          >
            <div key={k} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <SelectField
                  label={t("integrations.map.sourceTable")}
                  value={e.entity}
                  onChange={(v) => editEntity((x) => (x.entity = v))}
                  options={[...new Set([e.entity, ...Object.keys(schema)])].map((v) => ({ value: v, label: v }))}
                />
                <TextField label={t("integrations.map.order")} value={e.order ?? ""} onChange={(v) => editEntity((x) => (x.order = v))} mono />
                <TextField label={t("integrations.map.cursor")} value={e.cursor ?? ""} onChange={(v) => editEntity((x) => (x.cursor = v))} mono />
              </div>
              {e.items && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <TextField label={t("integrations.map.section")} value={e.items.section ?? ""} onChange={(v) => editItems((x) => (x.section = v))} mono />
                  <TextField label={t("integrations.map.table")} value={e.items.table ?? ""} onChange={(v) => editItems((x) => (x.table = v))} mono />
                  <TextField label={t("integrations.map.parent")} value={e.items.parent ?? ""} onChange={(v) => editItems((x) => (x.parent = v))} mono />
                  <TextField label={t("integrations.map.lineOrder")} value={e.items.order ?? ""} onChange={(v) => editItems((x) => (x.order = v))} mono />
                </div>
              )}
              <details className="group rounded-ctl border border-line bg-subtle">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-[13px] font-semibold text-ink-2 [&::-webkit-details-marker]:hidden">
                  <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" />
                  {t("integrations.map.advanced")}
                </summary>
                <div className="space-y-3 border-t border-line bg-white px-4 py-4">
                  <p className="text-[13px] text-muted">{t("integrations.map.listHint")}</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {(["group_by", "consistent", "union", "json_fields"] as const).map((f) => (
                      <TextField key={f} label={t(`integrations.map.${f}`)} value={(e[f] ?? []).join(", ")} onChange={(v) => editEntity((x) => (x[f] = split(v)))} mono />
                    ))}
                    <TextField label={t("integrations.map.salesRecorder")} value={profile.sales_recorder ?? ""} onChange={(v) => edit((p) => (p.sales_recorder = v))} mono />
                    <TextField label={t("integrations.map.purchaseRecorder")} value={profile.purchase_recorder ?? ""} onChange={(v) => edit((p) => (p.purchase_recorder = v))} mono />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <TextField label={t("integrations.map.filters")} value={JSON.stringify(e.filters ?? {})} onChange={json("filters")} error={invalid.filters ? t("integrations.map.invalidJson") : undefined} mono />
                    <TextField label={t("integrations.map.lookups")} value={JSON.stringify(e.lookups ?? [])} onChange={json("lookups")} error={invalid.lookups ? t("integrations.map.invalidJson") : undefined} mono />
                  </div>
                </div>
              </details>
            </div>
          </Section>

          <MappingTable key={`${k}-head`} prefix="head" title={entityLabel(target)} type={target} obj={e} cols={Object.keys(schema[e.entity] ?? {})} {...{ listing, edit, onRule, target }} />
          {e.items && (
            <MappingTable
              key={`${k}-line`}
              prefix="line"
              title={entityLabel(target.slice(0, -1) + "_items")}
              type={target.slice(0, -1) + "_items"}
              obj={e.items}
              cols={Object.keys(schema[e.items.table || e.entity] ?? {})}
              {...{ listing, edit, onRule, target }}
            />
          )}
        </>
      )}
    </div>
  );
}

function MappingTable({
  prefix,
  title,
  type,
  obj,
  cols,
  listing,
  edit,
  onRule,
  target,
}: {
  prefix: Prefix;
  title: string;
  type: string;
  obj: Entity | Items;
  cols: string[];
  listing: Listing;
  edit: Props["edit"];
  onRule: Props["onRule"];
  target: string;
}) {
  const { t } = useTranslation();
  const line = prefix === "line";
  const available = (listing.fields[type] ?? []).filter((f) => !(f in obj.mapping) && !(line && ["id", target.slice(0, -1)].includes(f)));
  const [add, setAdd] = useState("");
  const required = listing.required[type] ?? [];
  const pick = (p: Profile) => (line ? p.entities[target].items! : p.entities[target]);
  const listId = `${prefix}-cols`;

  return (
    <Section title={title} sub={t("integrations.map.fieldsHint")} flush>
      <datalist id={listId}>
        {cols.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr>
              <th className={th}>{t("integrations.map.destination")}</th>
              <th className={th}>{t("integrations.map.sourceField")}</th>
              <th className={th}>{t("integrations.map.transformation")}</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {Object.entries(obj.mapping).map(([key, r]) => {
              const rule = typeof r === "string" ? null : r;
              const extras = rule ? Object.keys(rule).filter((x) => x !== "path") : [];
              return (
                <tr key={key}>
                  <td className={td}>
                    <code className="font-mono text-[12.5px] font-semibold text-ink">{key}</code>
                    {required.includes(key) && <span className="ml-0.5 font-bold text-bad">*</span>}
                  </td>
                  <td className={`${td} w-[40%] min-w-[180px]`}>
                    <TextField
                      value={typeof r === "string" ? r : (r.path ?? "")}
                      placeholder={t("integrations.map.placeholder")}
                      list={listId}
                      mono
                      onChange={(v) =>
                        edit((p) => {
                          const m = pick(p).mapping;
                          if (typeof m[key] === "string") m[key] = v;
                          else (m[key] as Rule).path = v;
                        })
                      }
                    />
                  </td>
                  <td className={td}>
                    <button
                      type="button"
                      onClick={() => onRule(prefix, key)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        extras.length ? "bg-primary-50 text-primary hover:bg-primary-100" : "bg-neutral-bg text-ink-2 hover:bg-[#e6e6ee]"
                      }`}
                    >
                      <SlidersHorizontal className="size-3.5" />
                      {extras.length ? extras.map((x) => t(`integrations.rule.keys.${x}`, { defaultValue: x })).join(" · ") : t("integrations.map.direct")}
                    </button>
                  </td>
                  <td className={`${td} w-px text-right`}>
                    <button
                      type="button"
                      onClick={() => edit((p) => delete pick(p).mapping[key])}
                      className="rounded-lg p-1.5 text-muted transition-colors hover:bg-bad-bg hover:text-bad disabled:cursor-not-allowed disabled:opacity-50"
                      aria-label={`${t("integrations.actions.remove")} ${key}`}
                      title={t("integrations.actions.remove")}
                    >
                      <X className="size-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {available.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-5 py-3.5">
          <select aria-label={t("integrations.actions.addField")} className={`${inputCls} w-auto font-mono text-[12.5px]`} value={available.includes(add) ? add : available[0]} onChange={(ev) => setAdd(ev.target.value)}>
            {available.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="soft"
            onClick={() => {
              const f = available.includes(add) ? add : available[0];
              edit((p) => (pick(p).mapping[f] = f));
            }}
          >
            <Plus /> {t("integrations.actions.addField")}
          </Button>
        </div>
      )}
    </Section>
  );
}
