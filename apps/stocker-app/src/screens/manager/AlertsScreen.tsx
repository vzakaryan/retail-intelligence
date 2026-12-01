import { useState } from "react";
import { useTranslation } from "react-i18next";
import { STOCKER, REASON_IDS } from "@/data/tasks";
import { EARLIER_RESOLVED, MANAGER, WEEK_REASONS } from "@/data/team";
import { useStocker } from "@/app/StockerContext";
import { useLocalized } from "@/app/useLocalized";
import { useTeam, type Alert } from "@/app/useTeam";
import { AlertCard, ResolvedCard } from "./AlertCard";
import { ReassignSheet } from "./ReassignSheet";
import { ScreenHeader, SectionTitle } from "./ui";

export function AlertsScreen() {
  const { t } = useTranslation();
  const L = useLocalized();
  const { resolved, allTasks } = useStocker();
  const team = useTeam();
  const [tab, setTab] = useState<"open" | "resolved">("open");
  const [reassign, setReassign] = useState<Alert | null>(null);
  const done = [...resolved].reverse().concat(EARLIER_RESOLVED);

  // Reasons this week = earlier this week + everyone's "couldn't do" today
  const counts = { ...WEEK_REASONS } as Record<string, number>;
  for (const x of allTasks) if (x.status === "cant" && x.reasonId) counts[x.reasonId] = (counts[x.reasonId] ?? 0) + 1;
  const reasons = REASON_IDS.map((id) => ({ id, n: counts[id] ?? 0 })).filter((r) => r.n > 0).sort((a, b) => b.n - a.n);
  const max = Math.max(1, ...reasons.map((r) => r.n));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ScreenHeader
        title={t("mgr.alertsTitle")}
        sub={`${L(STOCKER.store)} · ${t("tasks.date")}`}
        right={<span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-[14px] font-extrabold text-primary @3xl:hidden">{MANAGER.initials}</span>}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-5 @3xl:px-5">
        <div className="@3xl:grid @3xl:grid-cols-[minmax(0,1fr)_360px] @3xl:items-start @3xl:gap-6">
          <div>
            <div className="mb-3.5 flex rounded-xl bg-line p-[3px]">
              {(["open", "resolved"] as const).map((k) => (
                <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-[10px] py-2 text-[13px] font-bold ${tab === k ? "bg-white text-ink shadow-sm" : "text-muted"}`}>
                  {k === "open" ? t("mgr.openTab", { count: team.alerts.length }) : t("mgr.resolvedTab", { count: done.length })}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              {tab === "open" && team.alerts.map((a) => <AlertCard key={a.id} alert={a} onReassign={setReassign} />)}
              {tab === "open" && team.alerts.length === 0 && <p className="rounded-[18px] border border-dashed border-faint bg-white/60 px-4 py-8 text-center text-[14px] text-muted">{t("mgr.noOpen")}</p>}
              {tab === "resolved" && done.map((r, i) => <ResolvedCard key={`${r.id}-${i}`} r={r} />)}
            </div>
          </div>

          <div className="mt-5 @3xl:mt-0">
            <SectionTitle>{t("mgr.reasonsTitle")}</SectionTitle>
            <div className="space-y-2.5 rounded-[18px] border border-line bg-white px-3.5 py-3.5">
              {reasons.map((r) => (
                <div key={r.id} className="flex items-center gap-2.5 text-[13px] font-semibold">
                  <span className="min-w-0 flex-1">{t(`cant.reasons.${r.id}`)}</span>
                  <i className="block h-2 rounded-full bg-amber" style={{ width: `${(r.n / max) * 110}px` }} />
                  <b className="w-5 text-right">{r.n}</b>
                </div>
              ))}
              <p className="pt-1 text-[11.5px] text-muted">{t("mgr.reasonsNote")}</p>
            </div>
          </div>
        </div>
      </div>
      {reassign && <ReassignSheet alert={reassign} onClose={() => setReassign(null)} />}
    </div>
  );
}
