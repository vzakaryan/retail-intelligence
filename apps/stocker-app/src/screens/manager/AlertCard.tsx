import { useTranslation } from "react-i18next";
import { ArrowLeftRight, Clock, Frown, Package, Phone, Send, Check } from "lucide-react";
import { MEMBERS, type ResolvedAlert } from "@/data/team";
import { useStocker } from "@/app/StockerContext";
import { useLocalized } from "@/app/useLocalized";
import type { Alert } from "@/app/useTeam";

const TONE = {
  red: { bar: "border-l-bad", icon: "bg-bad-bg text-bad", Icon: Clock },
  grey: { bar: "border-l-faint", icon: "bg-neutral-bg text-muted", Icon: Frown },
  amber: { bar: "border-l-amber", icon: "bg-warn-bg text-warn", Icon: Package },
};

/** Title + detail line of an alert, in plain words. */
export function useAlertText() {
  const { t } = useTranslation();
  const L = useLocalized();
  const nameOf = (id: string) => L(MEMBERS.find((m) => m.id === id)!.name);
  return (a: Pick<Alert, "kind" | "memberId" | "count" | "product"> & { tasks?: Alert["tasks"]; maxLate?: number }) => {
    const name = nameOf(a.memberId);
    if (a.kind === "overdue") {
      const products = (a.tasks ?? []).slice(0, 3).map((x) => L(x.name)).join(", ");
      return {
        title: t("mgr.alert.overdue", { name, count: a.count }),
        sub: a.tasks ? t("mgr.alert.overdueSub", { products, min: a.maxLate }) : "",
      };
    }
    if (a.kind === "notStarted") {
      const m = MEMBERS.find((x) => x.id === a.memberId)!;
      return { title: t("mgr.alert.notStarted", { name }), sub: t("mgr.alert.notStartedSub", { start: m.start, count: a.count }) };
    }
    const last = a.tasks?.[a.tasks.length - 1];
    return {
      title: t("mgr.alert.repeat", { product: a.product ? L(a.product) : "", count: a.count }),
      sub: last ? t("mgr.alert.repeatSub", { name, reason: t(`cant.reasons.${last.reasonId}`), backroom: last.backroom }) : name,
    };
  };
}

function Action({ onClick, icon, label, primary }: { onClick: () => void; icon: React.ReactNode; label: string; primary?: boolean }) {
  return (
    <button onClick={onClick} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-extrabold ${primary ? "bg-primary-50 text-primary" : "bg-tint text-ink-2"} [&_svg]:size-3.5`}>
      {icon}
      {label}
    </button>
  );
}

/**
 * An open alert with its human actions (remind, call, reassign, mark as checked).
 * `compact` = one action on the right (Team screen); full = action row (Alerts screen).
 */
export function AlertCard({ alert, compact, onReassign, onOpen }: { alert: Alert; compact?: boolean; onReassign: (a: Alert) => void; onOpen?: () => void }) {
  const { t } = useTranslation();
  const { resolveAlert } = useStocker();
  const text = useAlertText()(alert);
  const tone = TONE[alert.tone];

  const actions =
    alert.kind === "overdue"
      ? [
          { key: "remind", icon: <Send />, label: t("mgr.alert.remind"), run: () => resolveAlert(alert, "reminded"), primary: true },
          { key: "reassign", icon: <ArrowLeftRight />, label: t("mgr.alert.reassign"), run: () => onReassign(alert) },
        ]
      : alert.kind === "notStarted"
        ? [
            { key: "call", icon: <Phone />, label: t("mgr.alert.call"), run: () => resolveAlert(alert, "called"), primary: true },
            { key: "reassign", icon: <ArrowLeftRight />, label: t("mgr.alert.reassign"), run: () => onReassign(alert) },
          ]
        : [{ key: "check", icon: <Check />, label: t("mgr.alert.check"), run: () => resolveAlert(alert, "checked"), primary: true }];

  return (
    <div className={`flex gap-3 rounded-[18px] border border-l-4 border-line bg-white p-3 ${tone.bar} ${compact ? "items-center" : "items-start"}`}>
      <span className={`flex size-[38px] shrink-0 items-center justify-center rounded-xl ${tone.icon}`}>
        <tone.Icon className="size-5" />
      </span>
      <div
        className={`min-w-0 flex-1 text-left ${onOpen ? "cursor-pointer" : ""}`}
        role={onOpen ? "button" : undefined}
        tabIndex={onOpen ? 0 : undefined}
        onClick={onOpen}
        onKeyDown={(e) => onOpen && (e.key === "Enter" || e.key === " ") && onOpen()}
      >
        <b className="block text-[14px] leading-snug font-bold">{text.title}</b>
        <span className={`mt-0.5 text-[12px] leading-snug text-muted ${compact ? "line-clamp-2" : "block"}`}>{text.sub}</span>
        {!compact && (
          <span className="mt-2.5 flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
            {actions.map((a) => (
              <Action key={a.key} onClick={a.run} icon={a.icon} label={a.label} primary={a.primary} />
            ))}
          </span>
        )}
      </div>
      {compact && <Action onClick={actions[0].run} icon={null} label={actions[0].label} primary />}
    </div>
  );
}

export function ResolvedCard({ r }: { r: ResolvedAlert }) {
  const { t } = useTranslation();
  const text = useAlertText()(r);
  const Icon = TONE[r.kind === "overdue" ? "red" : r.kind === "notStarted" ? "grey" : "amber"].Icon;
  return (
    <div className="flex items-start gap-3 rounded-[18px] border border-line bg-white/70 p-3">
      <span className="flex size-[38px] shrink-0 items-center justify-center rounded-xl bg-good-bg text-good">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <b className="block text-[14px] leading-snug font-bold text-ink-2">{text.title}</b>
        <span className="mt-0.5 flex items-center gap-1 text-[12px] font-semibold text-good">
          <Check className="size-3.5" strokeWidth={3} />
          {t(`mgr.alert.how.${r.how}`, { at: r.at })}
        </span>
      </div>
    </div>
  );
}
