import type { ReactNode } from "react";
import { CheckCircle2, CircleAlert, Play, RefreshCw, RotateCcw, Table2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconTile } from "@/components/ui/IconTile";
import { Pill } from "@/components/ui/Pill";
import { fmtNumber } from "@/lib/format";
import type { Profile, Report, Schema, SourceInfo } from "./types";
import { Chip, Section, TextField, Tiles, clock, pretty, td, th, useEntityLabel } from "./ui";

const ISSUE_KEYS: Record<string, string> = { "Sales and inventory disagree": "salesMismatch", "Replay changed": "replayChanged" };

export function Banner({ good, children }: { good: boolean; children: ReactNode }) {
  const Icon = good ? CheckCircle2 : CircleAlert;
  return (
    <div className={`flex items-start gap-2.5 rounded-ctl px-4 py-3 text-[13.5px] font-medium ${good ? "bg-good-bg text-good" : "bg-bad-bg text-bad"}`}>
      <Icon className="mt-px size-[18px] shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Step 1 — what the source has. */
export function DiscoverStep({ schema, profile, onRefresh }: { schema: Schema; profile: Profile; onRefresh: () => void }) {
  const { t } = useTranslation();
  const tables = Object.entries(schema);
  return (
    <div className="space-y-5">
      <Tiles
        items={[
          { label: t("integrations.discover.tables"), value: tables.length },
          { label: t("integrations.discover.columns"), value: tables.reduce((a, [, cols]) => a + Object.keys(cols).length, 0) },
          { label: t("integrations.discover.mapped"), value: Object.keys(profile.entities).length },
        ]}
      />
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[16px] font-bold">{t("integrations.discover.schemaTitle")}</h2>
          <Button type="button" onClick={onRefresh}>
            <RefreshCw /> {t("integrations.actions.refresh")}
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map(([name, cols]) => (
            <Card key={name} className="overflow-hidden">
              <div className="flex items-center gap-2.5 border-b border-line bg-subtle px-4 py-3">
                <Table2 className="size-4 text-primary" />
                <code className="min-w-0 flex-1 truncate font-mono text-[13px] font-semibold">{name}</code>
                <span className="text-xs text-muted">{t("integrations.discover.fields", { count: Object.keys(cols).length })}</span>
              </div>
              <ul>
                {Object.entries(cols).map(([col, type]) => (
                  <li key={col} className="flex items-center justify-between gap-3 border-b border-line px-4 py-2 text-[13px] last:border-0">
                    <span className="font-mono text-[12.5px] text-ink">{col}</span>
                    <span className="rounded-md bg-neutral-bg px-1.5 py-px font-mono text-[11px] font-semibold text-ink-2">{type}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ReviewPrompt({ onReview }: { onReview: () => void }) {
  const { t } = useTranslation();
  return (
    <Card className="flex flex-wrap items-center gap-4 px-5 py-5">
      <IconTile icon={Play} tone="primary" size="lg" />
      <div className="min-w-0 flex-1">
        <h2 className="text-[16px] font-bold">{t("integrations.preview.promptTitle")}</h2>
        <p className="mt-0.5 text-[13px] text-muted">{t("integrations.preview.promptText")}</p>
      </div>
      <Button type="button" variant="primary" onClick={onReview}>
        {t("integrations.actions.runPreview")}
      </Button>
    </Card>
  );
}

/** Step 3 — the records after mapping. */
export function PreviewStep({ report, sample, setSample, onReview }: { report: Report | null; sample?: string; setSample: (k: string) => void; onReview: () => void }) {
  const { t } = useTranslation();
  const entityLabel = useEntityLabel();
  if (!report) return <ReviewPrompt onReview={onReview} />;
  const rows = (sample && report.preview[sample]) || [];
  const fields = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return (
    <div className="space-y-5">
      <Tiles items={Object.entries(report.counts).map(([k, v]) => ({ label: entityLabel(k), value: v }))} />
      <Section
        title={t("integrations.preview.title")}
        sub={t("integrations.preview.sub")}
        actions={
          <Button type="button" onClick={onReview}>
            <RotateCcw /> {t("integrations.actions.runAgain")}
          </Button>
        }
        flush
      >
        <div className="flex flex-wrap gap-2 px-5 pb-3">
          {Object.keys(report.preview).map((k) => (
            <Chip key={k} on={k === sample} onClick={() => setSample(k)}>
              {entityLabel(k)}
            </Chip>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr>
                {fields.map((f) => (
                  <th key={f} className={`${th} font-mono`}>
                    {f}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-subtle">
                  {fields.map((f) => (
                    <td key={f} className={`${td} ${typeof r[f] === "number" ? "text-right tabular-nums" : ""}`}>
                      {String(r[f] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

/** Step 4 — do the numbers add up. */
export function ReconcileStep({ report, onReview }: { report: Report | null; onReview: () => void }) {
  const { t } = useTranslation();
  if (!report) return <ReviewPrompt onReview={onReview} />;
  const stages = (["baseline", "replay", "reconciliation"] as const).filter((k) => report[k]);
  const cols = ["inserted", "updated", "duplicates", "failed"] as const;
  return (
    <div className="space-y-5">
      <Banner good={report.ready}>
        {report.ready ? t("integrations.reconcile.ready") : report.issues.map((i) => t(`integrations.issues.${ISSUE_KEYS[i]}`, { defaultValue: i })).join(" · ")}
      </Banner>
      <Section
        title={t("integrations.reconcile.title")}
        actions={
          <Button type="button" onClick={onReview}>
            <RotateCcw /> {t("integrations.actions.runAgain")}
          </Button>
        }
        flush
      >
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr>
                <th className={th}>{t("integrations.reconcile.stage")}</th>
                {cols.map((c) => (
                  <th key={c} className={`${th} text-right`}>
                    {t(`integrations.reconcile.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stages.map((s) => (
                <tr key={s}>
                  <td className={`${td} font-semibold`}>{t(`integrations.reconcile.stages.${s}`)}</td>
                  {cols.map((c) => (
                    <td key={c} className={`${td} text-right tabular-nums ${c === "failed" && report[s][c] > 0 ? "font-semibold text-bad" : ""}`}>
                      {fmtNumber(report[s][c])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {stages.flatMap((s) => Object.entries(report[s].errors)).map(([x, n]) => (
          <p key={x} className="px-5 py-2 text-[13px] text-bad">
            {x} · {n}
          </p>
        ))}
      </Section>
      {Object.entries(report.checks ?? {}).map(([name, v]) => (
        <div key={name} className="space-y-3">
          <h2 className="text-[16px] font-bold">{t(`integrations.checks.${name}.title`, { defaultValue: pretty(name) })}</h2>
          <Tiles
            items={Object.entries(v)
              .filter(([, x]) => typeof x !== "object")
              .map(([k, x]) => ({ label: t(`integrations.checks.${name}.${k}`, { defaultValue: pretty(k) }), value: x as number }))}
          />
          {!!v.differences?.length && (
            <Banner good={false}>
              <div>{t("integrations.reconcile.differences")}</div>
              <code className="mt-1 block whitespace-pre-wrap break-all font-mono text-[12px] font-normal">{JSON.stringify(v.differences)}</code>
            </Banner>
          )}
        </div>
      ))}
    </div>
  );
}

/** Step 5 — run the sync on a timer (simulated in this tab). */
export function ScheduleStep({
  source,
  report,
  seconds,
  setSeconds,
  onStart,
  onReview,
}: {
  source: SourceInfo;
  report: Report | null;
  seconds: string;
  setSeconds: (v: string) => void;
  onStart: () => void;
  onReview: () => void;
}) {
  const { t } = useTranslation();
  const last = source.last;
  return (
    <div className="space-y-5">
      <Section title={t("integrations.schedule.title")} sub={t("integrations.schedule.text")}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full max-w-[260px]">
            <TextField key={source.name} label={t("integrations.schedule.interval")} value={seconds} onChange={setSeconds} />
          </div>
          {source.active ? (
            <Pill tone="good" className="mb-1.5">
              ● {t("integrations.schedule.active")}
            </Pill>
          ) : report?.ready ? (
            <Button type="button" variant="primary" onClick={onStart}>
              <Play /> {t("integrations.actions.start")}
            </Button>
          ) : (
            <p className="mb-2 text-[13px] text-muted">{t("integrations.schedule.needsChecks")}</p>
          )}
        </div>
      </Section>
      {last?.finished && (
        <Section title={t("integrations.schedule.last")} sub={t("integrations.schedule.finished", { time: clock(last.finished) })}>
          <Tiles
            items={[
              { label: t("integrations.reconcile.inserted"), value: last.inserted ?? "—" },
              { label: t("integrations.reconcile.updated"), value: last.updated ?? "—" },
              { label: t("integrations.reconcile.duplicates"), value: last.duplicates ?? "—" },
              { label: t("integrations.reconcile.failed"), value: last.failed ?? "—" },
            ]}
          />
          {last.error && <p className="mt-3 text-[13px] text-bad">{last.error}</p>}
        </Section>
      )}
      {!source.active && !report?.ready && <ReviewPrompt onReview={onReview} />}
    </div>
  );
}
