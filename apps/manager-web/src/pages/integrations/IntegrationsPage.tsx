import { useEffect, useState } from "react";
import { ArrowRight, Check, Database, FlaskConical, Pause, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { IconTile } from "@/components/ui/IconTile";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pill } from "@/components/ui/Pill";
import { MapStep, type Prefix } from "./MapStep";
import { RuleDialog } from "./RuleDialog";
import { DiscoverStep, PreviewStep, ReconcileStep, ScheduleStep } from "./steps";
import { api, type Profile, type Report, type Rule, type Schema } from "./types";

const STEPS = ["discover", "map", "preview", "reconcile", "schedule"] as const;
const FIRST_SOURCE = "normalized";

/**
 * Integrations — connect a sales / stock system, map its fields to ours, check the data, then sync.
 * Built from the standalone page merged from master (public/integrations), restyled to the app.
 * Everything runs on synthetic data in the browser (./engine.ts).
 */
export function IntegrationsPage() {
  const { t } = useTranslation();
  const [listing, setListing] = useState(() => api.list());
  const [name, setName] = useState(() => (listing.sources.some((s) => s.name === FIRST_SOURCE) ? FIRST_SOURCE : listing.sources[0].name));
  const [draft, setDraft] = useState<{ profile: Profile; schema: Schema }>(() => api.discover(name));
  const [target, setTarget] = useState<string | undefined>(() => Object.keys(draft.profile.entities)[0]);
  const [tab, setTab] = useState(0);
  const [report, setReport] = useState<Report | null>(null);
  const [sample, setSample] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [rev, setRev] = useState(0);
  const [invalid, setInvalidMap] = useState<Record<string, boolean>>({});
  const [rule, setRule] = useState<{ prefix: Prefix; key: string } | null>(null);
  const source = listing.sources.find((s) => s.name === name)!;
  const [seconds, setSeconds] = useState(() => String(source.interval));
  const { profile, schema } = draft;
  const hasInvalid = Object.values(invalid).some(Boolean);

  // Warn before reloading with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [dirty]);

  // While a test sync runs, refresh "Latest run".
  useEffect(() => {
    if (!source.active || tab !== 4) return;
    const id = setInterval(() => setListing(api.list()), 2000);
    return () => clearInterval(id);
  }, [source.active, tab]);

  function run(fn: () => void) {
    try {
      fn();
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : String(e), error: true });
    }
  }

  function openSource(n: string) {
    if (n === name) return;
    if (dirty && !confirm(t("integrations.notes.discard"))) return;
    run(() => {
      const d = api.discover(n);
      const fresh = api.list();
      setListing(fresh);
      setName(n);
      setDraft(d);
      setTarget(Object.keys(d.profile.entities)[0]);
      setReport(null);
      setDirty(false);
      setTab(0);
      setNote(null);
      setInvalidMap({});
      setSeconds(String(fresh.sources.find((s) => s.name === n)!.interval));
      setRev((r) => r + 1);
    });
  }

  function edit(fn: (p: Profile) => void) {
    setDraft((d) => {
      const p = structuredClone(d.profile);
      fn(p);
      return { ...d, profile: p };
    });
    setDirty(true);
    setReport(null);
    setNote({ text: t("integrations.notes.changed") });
  }

  function guard(): boolean {
    if (hasInvalid) setNote({ text: t("integrations.notes.badJson"), error: true });
    return !hasInvalid;
  }

  function save() {
    if (!guard()) return;
    run(() => {
      api.save(name, profile);
      setDirty(false);
      setReport(null);
      setNote({ text: t("integrations.notes.saved") });
    });
  }

  function review() {
    if (!guard()) return;
    run(() => {
      if (dirty) {
        api.save(name, profile);
        setDirty(false);
      }
      const r = api.review(name);
      setReport(r);
      setSample(Object.keys(r.preview)[0]);
      setTab(r.ready ? 2 : 3);
      setNote(null);
    });
  }

  function refresh() {
    run(() => {
      const d = api.discover(name);
      setDraft(d);
      setTarget(Object.keys(d.profile.entities)[0]);
      setReport(null);
      setDirty(false);
      setInvalidMap({});
      setRev((r) => r + 1);
      setNote(null);
    });
  }

  function startStop(start: boolean) {
    run(() => {
      if (start) api.start(name, Number(seconds));
      else api.stop(name);
      setListing(api.list());
      setReport(null);
      setTab(4);
      setNote(null);
    });
  }

  function applyRule(r: Rule) {
    const { prefix, key } = rule!;
    edit((p) => {
      const e = p.entities[target!];
      (prefix === "line" ? e.items! : e).mapping[key] = r;
    });
    setRule(null);
  }

  const status = source.active
    ? { tone: "good" as const, text: t("integrations.status.active", { seconds: source.interval }) }
    : dirty
      ? { tone: "warn" as const, text: t("integrations.status.dirty") }
      : { tone: "neutral" as const, text: t("integrations.status.paused") };

  const next = (label: string, to: number, disabled = false) => (
    <Button type="button" variant="primary" disabled={disabled} onClick={() => setTab(to)}>
      {label} <ArrowRight />
    </Button>
  );
  const action = source.active ? (
    <Button type="button" onClick={() => startStop(false)}>
      <Pause /> {t("integrations.actions.pause")}
    </Button>
  ) : tab === 0 ? (
    next(t("integrations.steps.map"), 1)
  ) : tab === 1 ? (
    <>
      <Button type="button" onClick={save} disabled={!dirty}>
        <Save /> {t("integrations.actions.save")}
      </Button>
      <Button type="button" variant="primary" onClick={review}>
        {t("integrations.actions.runPreview")} <ArrowRight />
      </Button>
    </>
  ) : tab === 2 ? (
    next(t("integrations.steps.reconcile"), 3)
  ) : tab === 3 ? (
    next(t("integrations.steps.schedule"), 4, !report?.ready)
  ) : null;

  const ruleTarget = rule && target ? (rule.prefix === "line" ? profile.entities[target].items! : profile.entities[target]).mapping[rule.key] : undefined;

  return (
    <>
      <PageHeader title={t("pages.integrations.title")} subtitle={t("pages.integrations.subtitle")} actions={<Pill tone={status.tone} className="py-1.5 text-[13px]">{status.text}</Pill>} />

      <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-ctl bg-primary-50 px-4 py-2.5 text-[13px] text-ink-2">
        <FlaskConical className="size-4 shrink-0 text-primary" />
        <span className="min-w-[14rem] flex-1">
          <b className="font-semibold text-ink">{t("integrations.demo.title")}</b> · {t("integrations.demo.text")}
        </span>
        <button type="button" className="font-semibold text-primary hover:underline" onClick={() => window.location.reload()}>
          {t("integrations.demo.reset")}
        </button>
      </div>

      <section className="mb-6">
        <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">{t("integrations.sourcesTitle")}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {listing.sources.map((s) => {
            const on = s.name === name;
            return (
              <button
                key={s.name}
                type="button"
                onClick={() => openSource(s.name)}
                aria-pressed={on}
                className={`flex items-center gap-3 rounded-card border bg-white px-4 py-3.5 text-left transition-colors ${
                  on ? "border-primary ring-2 ring-primary-50" : "border-line hover:border-primary-200"
                }`}
              >
                <IconTile icon={Database} tone={on ? "primary" : "neutral"} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold leading-snug text-ink">{t(`integrations.sources.${s.name}.name`, { defaultValue: s.name })}</span>
                  <span className="block text-[12.5px] leading-snug text-muted">{t(`integrations.sources.${s.name}.shape`, { defaultValue: "" })}</span>
                </span>
                {s.active ? <Pill tone="good">● {t("integrations.status.on")}</Pill> : <Pill tone="neutral">{t("integrations.status.off")}</Pill>}
              </button>
            );
          })}
        </div>
      </section>

      <div className="mb-1 text-[13px] text-muted">
        <span className="font-mono">
          {profile.source.tenant_id} / {profile.source.source_id}
        </span>{" "}
        · {t("integrations.sourceType", { type: profile.source.type.toUpperCase() })}
      </div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4 pt-2">
        <ol className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {STEPS.map((s, i) => {
            const done = i < tab;
            const on = i === tab;
            return (
              <li key={s} className="flex items-center gap-3">
                {i > 0 && <span className={`hidden h-0.5 w-8 xl:block ${i <= tab ? "bg-good" : "bg-line"}`} />}
                <button
                  type="button"
                  onClick={() => setTab(i)}
                  aria-current={on ? "step" : undefined}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-full py-0.5 pr-1 font-semibold transition-colors ${on || done ? "text-ink" : "text-muted hover:text-ink-2"}`}
                >
                  <span
                    className={`grid size-[26px] place-items-center rounded-full border-[1.5px] text-[13px] ${
                      done ? "border-good bg-good text-white" : on ? "border-primary bg-primary text-white" : "border-[#c9ccd8] bg-white"
                    }`}
                  >
                    {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                  </span>
                  {t(`integrations.steps.${s}`)}
                </button>
              </li>
            );
          })}
        </ol>
        {action && <div className="flex flex-wrap gap-2.5">{action}</div>}
      </div>

      {note && (
        <div role="status" className={`mb-5 rounded-ctl px-4 py-2.5 text-[13px] font-medium ${note.error ? "bg-bad-bg text-bad" : "bg-info-bg text-info"}`}>
          {note.text}
        </div>
      )}

      {/* While a test sync runs the draft is read-only. */}
      <fieldset disabled={source.active} className="min-w-0">
        {tab === 0 && <DiscoverStep schema={schema} profile={profile} onRefresh={refresh} />}
        {tab === 1 && (
          <MapStep
            profile={profile}
            schema={schema}
            listing={listing}
            target={target}
            setTarget={setTarget}
            edit={edit}
            onRule={(prefix, key) => setRule({ prefix, key })}
            invalid={invalid}
            setInvalid={(f, bad) => setInvalidMap((m) => ({ ...m, [f]: bad }))}
            rev={rev}
          />
        )}
        {tab === 2 && <PreviewStep report={report} sample={sample} setSample={setSample} onReview={review} />}
        {tab === 3 && <ReconcileStep report={report} onReview={review} />}
        {tab === 4 && <ScheduleStep source={source} report={report} seconds={seconds} setSeconds={setSeconds} onStart={() => startStop(true)} onReview={review} />}
      </fieldset>

      {rule && ruleTarget !== undefined && <RuleDialog field={rule.key} rule={ruleTarget} onApply={applyRule} onClose={() => setRule(null)} />}
    </>
  );
}
