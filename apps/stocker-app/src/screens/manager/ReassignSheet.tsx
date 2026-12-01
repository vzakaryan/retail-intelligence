import { useTranslation } from "react-i18next";
import { MEMBERS } from "@/data/team";
import { useStocker } from "@/app/StockerContext";
import { useLocalized } from "@/app/useLocalized";
import { useTeam, type Alert } from "@/app/useTeam";
import { Sheet } from "@/components/Sheet";
import { Avatar, StatusChip } from "./ui";

/** Give a person's overdue (or, if they never started, all open) tasks to someone else. */
export function ReassignSheet({ alert, onClose }: { alert: Alert; onClose: () => void }) {
  const { t } = useTranslation();
  const L = useLocalized();
  const { reassign } = useStocker();
  const team = useTeam();
  const from = MEMBERS.find((m) => m.id === alert.memberId)!;
  const others = team.people.filter((p) => p.member.id !== alert.memberId);

  return (
    <Sheet onClose={onClose} label={t("mgr.reassignTitle", { name: L(from.name) })}>
      <h2 className="text-[22px] leading-tight font-extrabold tracking-tight">{t("mgr.reassignTitle", { name: L(from.name) })}</h2>
      <p className="mt-1 text-[13px] text-muted">{t("mgr.reassignSub", { count: alert.tasks.length })}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {alert.tasks.map((x) => (
          <span key={x.id} className="rounded-full bg-subtle px-2.5 py-1 text-[12px] font-semibold text-ink-2">{x.emoji} {L(x.name)}</span>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {others.map((p) => (
          <button
            key={p.member.id}
            onClick={() => {
              reassign(alert, alert.memberId, p.member.id);
              onClose();
            }}
            className="flex w-full items-center gap-3 rounded-ctl border-[1.5px] border-line bg-white px-3 py-2.5 text-left hover:border-primary-200"
          >
            <Avatar p={p} />
            <span className="min-w-0 flex-1">
              <b className="block text-[14px] font-bold">{L(p.member.name)}</b>
              <span className="block text-[12px] text-muted">{t("mgr.openTasks", { count: p.open })} · {L(p.member.area)}</span>
            </span>
            <StatusChip p={p} />
          </button>
        ))}
      </div>
      <button className="mt-4 h-13 w-full rounded-ctl bg-tint text-[15px] font-extrabold text-ink-2" onClick={onClose}>{t("cant.cancel")}</button>
    </Sheet>
  );
}
