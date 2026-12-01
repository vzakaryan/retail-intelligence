import { useState } from "react";
import { useTranslation } from "react-i18next";
import { STOCKER } from "@/data/tasks";
import { MANAGER, MANAGER_NOW, type MemberId } from "@/data/team";
import { useLocalized } from "@/app/useLocalized";
import { useTeam, type Alert } from "@/app/useTeam";
import { AlertCard } from "./AlertCard";
import { PersonDetail } from "./PersonDetail";
import { ReassignSheet } from "./ReassignSheet";
import { Avatar, ProgressBar, ScreenHeader, SectionTitle, StatusChip } from "./ui";

/**
 * Manager home. Phone: list → tap a person → their page.
 * Tablet: list and the selected person side by side.
 */
export function TeamScreen({ onAllAlerts }: { onAllAlerts: () => void }) {
  const { t } = useTranslation();
  const L = useLocalized();
  const team = useTeam();
  const [selected, setSelected] = useState<MemberId | null>(null);
  const [reassign, setReassign] = useState<Alert | null>(null);
  const current = selected ?? team.people[0].member.id;
  const { kpis } = team;

  return (
    <div className="flex min-h-0 flex-1">
      <div className={`${selected ? "hidden" : "flex"} min-h-0 w-full flex-col @3xl:flex @3xl:w-[420px] @3xl:shrink-0 @3xl:border-r @3xl:border-line`}>
        <ScreenHeader
          title={t("mgr.teamTitle")}
          sub={`${L(STOCKER.store)} · ${t("tasks.date")} · ${MANAGER_NOW}`}
          right={<span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-[14px] font-extrabold text-primary @3xl:hidden">{MANAGER.initials}</span>}
        />
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          <SectionTitle right={team.alerts.length > 0 ? <button className="text-bad" onClick={onAllAlerts}>{team.alerts.length}</button> : null}>{t("mgr.attention")}</SectionTitle>
          <div className="space-y-2">
            {team.alerts.slice(0, 3).map((a) => (
              <AlertCard key={a.id} alert={a} compact onReassign={setReassign} onOpen={() => setSelected(a.memberId)} />
            ))}
            {team.alerts.length === 0 && <p className="rounded-[18px] border border-dashed border-faint bg-white/60 px-4 py-5 text-center text-[13px] text-muted">{t("mgr.allGood")}</p>}
            {team.alerts.length > 3 && <button className="w-full py-1 text-[13px] font-bold text-primary" onClick={onAllAlerts}>{t("mgr.moreAlerts", { count: team.alerts.length - 3 })}</button>}
          </div>

          <div className="my-4 flex gap-2">
            <div className="flex-1 rounded-2xl border border-line bg-white px-2.5 py-2.5">
              <b className="block text-[22px] leading-tight font-extrabold">{kpis.done}<small className="text-[13px] font-bold text-muted"> / {kpis.total}</small></b>
              <i className="text-[11px] font-semibold text-muted not-italic">{t("mgr.kpiDone")}</i>
            </div>
            <div className="flex-1 rounded-2xl border border-line bg-white px-2.5 py-2.5">
              <b className={`block text-[22px] leading-tight font-extrabold ${kpis.onTime !== null && kpis.onTime >= 80 ? "text-good" : "text-bad"}`}>{kpis.onTime === null ? "—" : `${kpis.onTime}%`}</b>
              <i className="text-[11px] font-semibold text-muted not-italic">{t("mgr.kpiOnTime")}</i>
            </div>
            <div className="flex-1 rounded-2xl border border-line bg-white px-2.5 py-2.5">
              <b className="block text-[22px] leading-tight font-extrabold">{kpis.cant}</b>
              <i className="text-[11px] font-semibold text-muted not-italic">{t("mgr.kpiCant")}</i>
            </div>
          </div>

          <SectionTitle right={<span>{t("mgr.worstFirst")}</span>}>{t("mgr.people", { count: team.people.length })}</SectionTitle>
          <div className="space-y-2">
            {team.people.map((p) => {
              const on = p.member.id === current;
              return (
                <button
                  key={p.member.id}
                  onClick={() => setSelected(p.member.id)}
                  className={`flex w-full items-center gap-3 rounded-[18px] border bg-white px-3 py-2.5 text-left ${on ? "border-line @3xl:border-2 @3xl:border-primary @3xl:shadow-[0_6px_18px_rgba(91,63,224,0.12)]" : "border-line"}`}
                >
                  <Avatar p={p} />
                  <span className="min-w-0 flex-1">
                    <b className="text-[14px] font-bold">{L(p.member.name)}{p.member.id === STOCKER.memberId && <span className="ml-1.5 rounded bg-primary-50 px-1 py-px text-[10px] font-extrabold text-primary">{t("mgr.live")}</span>}</b>
                    <ProgressBar p={p} />
                    <span className="mt-1 block text-[12px] font-semibold text-muted">
                      {t("mgr.personLine", { done: p.done, total: p.total })}
                      {p.cant ? ` · ${t("mgr.cantPart", { count: p.cant })}` : ""}
                      {p.overdue.length ? ` · ${t("mgr.overduePart", { count: p.overdue.length })}` : ""}
                    </span>
                  </span>
                  <StatusChip p={p} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className={`${selected ? "flex" : "hidden"} min-h-0 min-w-0 flex-1 flex-col @3xl:flex @3xl:bg-[#fafafd]`}>
        <PersonDetail key={current} id={current} onBack={() => setSelected(null)} onReassign={setReassign} />
      </div>

      {reassign && <ReassignSheet alert={reassign} onClose={() => setReassign(null)} />}
    </div>
  );
}
