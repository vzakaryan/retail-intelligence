import { useTranslation } from "react-i18next";
import { ChevronLeft, Check, Clock, Phone, Send, X } from "lucide-react";
import { MANAGER_NOW, PAST_WEEKS, TEAM_AVG_ON_TIME, toMin, type MemberId } from "@/data/team";
import { useStocker } from "@/app/StockerContext";
import { useLocalized } from "@/app/useLocalized";
import { minutesLate, useTeam, type Alert } from "@/app/useTeam";
import { Avatar, SectionTitle } from "./ui";

export function PersonDetail({ id, onBack, onReassign }: { id: MemberId; onBack: () => void; onReassign: (a: Alert) => void }) {
  const { t } = useTranslation();
  const L = useLocalized();
  const { resolveAlert, notify } = useStocker();
  const team = useTeam();
  const p = team.statsOf(id);
  const alert = team.alerts.find((a) => a.memberId === id && a.kind !== "repeat");

  const answered = p.tasks.filter((x) => x.status !== "open").sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
  const open = p.tasks.filter((x) => x.status === "open").sort((a, b) => a.byTime.localeCompare(b.byTime));
  const weeks = [...p.member.pastOnTime.map((v, i) => ({ v, label: L(PAST_WEEKS[i]) })), { v: p.onTime ?? 0, label: t("mgr.thisWeek"), now: true }];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <button onClick={onBack} className="flex shrink-0 items-center gap-1 self-start px-3.5 pt-[max(14px,env(safe-area-inset-top))] text-[14px] font-bold text-primary @3xl:hidden">
        <ChevronLeft className="size-[18px]" strokeWidth={2.6} />
        {t("mgr.back")}
      </button>
      <div className="flex shrink-0 items-center gap-3.5 px-5 pt-3 pb-3.5 @3xl:px-7 @3xl:pt-7">
        <Avatar p={p} size={56} />
        <div className="min-w-0">
          <h1 className="text-[22px] leading-tight font-extrabold">{L(p.member.name)}</h1>
          <p className="text-[13px] text-muted">{t("mgr.shift", { shift: p.member.shift, area: L(p.member.area) })}</p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2 px-4 pb-3.5 @3xl:max-w-[560px] @3xl:px-7">
        <button
          className="flex h-[46px] flex-1 items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-line bg-white text-[14px] font-extrabold text-[#2e3245]"
          onClick={() => (alert?.kind === "notStarted" ? resolveAlert(alert, "called") : notify("mgr.toast.called", id))}
        >
          <Phone className="size-[17px]" />
          {t("mgr.call")}
        </button>
        <button
          disabled={!alert || alert.kind !== "overdue"}
          className="flex h-[46px] flex-[1.4] items-center justify-center gap-2 rounded-[14px] bg-primary text-[14px] font-extrabold text-white disabled:opacity-40"
          onClick={() => alert && resolveAlert(alert, "reminded")}
        >
          <Send className="size-[17px]" />
          {t("mgr.sendReminder")}
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-5 @3xl:px-7">
        <div className="mb-3.5 grid grid-cols-4 gap-1.5">
          {[
            { v: p.done, k: "done", c: "text-good" },
            { v: p.cant, k: "cant", c: "text-warn" },
            { v: p.overdue.length, k: "overdue", c: "text-bad" },
            { v: p.onTime === null ? "—" : `${p.onTime}%`, k: "onTime", c: "text-ink" },
          ].map((x) => (
            <div key={x.k} className="rounded-[14px] border border-line bg-white px-1 py-2.5 text-center">
              <b className={`block text-[21px] leading-tight font-extrabold ${x.c}`}>{x.v}</b>
              <i className="text-[10.5px] font-bold text-muted not-italic">{t(`mgr.k.${x.k}`)}</i>
            </div>
          ))}
        </div>

        <SectionTitle right={alert ? <button className="font-extrabold text-primary" onClick={() => onReassign(alert)}>{t("mgr.reassign")}</button> : null}>
          {t("mgr.todayTasks", { count: p.total })}
        </SectionTitle>
        <div className="mb-3.5 rounded-[18px] border border-line bg-white px-3">
          {[...answered, ...open].map((x) => {
            const late = x.status === "open" && toMin(x.byTime) < toMin(MANAGER_NOW);
            const icon =
              x.status === "done" ? <span className="flex size-[26px] items-center justify-center rounded-full bg-lime-soft text-lime-dark"><Check className="size-[15px]" strokeWidth={3} /></span>
              : x.status === "cant" ? <span className="flex size-[26px] items-center justify-center rounded-full bg-warn-bg text-warn"><X className="size-[15px]" strokeWidth={3} /></span>
              : <span className={`flex size-[26px] items-center justify-center rounded-full ${late ? "bg-bad-bg text-bad" : "bg-neutral-bg text-muted"}`}><Clock className="size-[15px]" strokeWidth={2.6} /></span>;
            const sub =
              x.status === "done" ? t("mgr.added", { qty: x.qty, suggested: x.suggested })
              : x.status === "cant" ? (x.reasonId === "other" ? `“${x.note}”` : `“${t(`cant.reasons.${x.reasonId}`)}”`)
              : late ? t("mgr.dueLate", { due: x.byTime, min: minutesLate(x) })
              : t("mgr.due", { due: x.byTime });
            return (
              <div key={x.id} className="flex items-center gap-2.5 border-b border-[#f0eff6] py-2.5 last:border-0">
                {icon}
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-[13.5px] font-bold">{x.emoji} {L(x.name)}</b>
                  <small className={`text-[12px] ${late ? "font-bold text-bad" : "text-muted"}`}>{sub}</small>
                </div>
                <span className="shrink-0 text-[12px] font-semibold text-muted">{x.at}</span>
              </div>
            );
          })}
        </div>

        <div className="rounded-[18px] border border-line bg-white px-3.5 py-3">
          <h3 className="text-[13px] font-extrabold">{t("mgr.chartTitle")}</h3>
          <p className="text-[11.5px] text-muted">{t("mgr.chartSub", { name: L(p.member.name), avg: TEAM_AVG_ON_TIME })}</p>
          <div className="relative mt-6 flex h-[110px] items-end gap-3.5">
            <span className="absolute inset-x-0 border-t-2 border-dashed border-good" style={{ bottom: `${TEAM_AVG_ON_TIME * 0.8 + 18}px` }}>
              <span className="absolute -top-4 right-0 text-[10px] font-extrabold text-good">{t("mgr.teamAvg", { avg: TEAM_AVG_ON_TIME })}</span>
            </span>
            {weeks.map((w) => {
              const bad = "now" in w && w.v < TEAM_AVG_ON_TIME - 10;
              return (
                <div key={w.label} className="flex flex-1 flex-col items-center gap-1 text-[11px] font-bold text-ink-2">
                  {w.v}%
                  <i className={`block w-full rounded-t-lg rounded-b ${bad ? "bg-bad" : "now" in w ? "bg-primary" : "bg-primary-200"}`} style={{ height: `${Math.max(4, w.v * 0.8)}px` }} />
                  <span className="text-[10.5px] whitespace-nowrap text-muted">{w.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
