import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { MemberStats, MemberStatus } from "@/app/useTeam";

export const AVATAR: Record<MemberStatus, string> = {
  overdue: "bg-bad-bg text-bad",
  notStarted: "bg-neutral-bg text-muted",
  cant: "bg-warn-bg text-warn",
  onTrack: "bg-primary-50 text-primary",
  allDone: "bg-good-bg text-good",
};
const CHIP: Record<MemberStatus, string> = {
  overdue: "bg-bad-bg text-bad",
  notStarted: "bg-neutral-bg text-muted",
  cant: "bg-warn-bg text-warn",
  onTrack: "bg-good-bg text-good",
  allDone: "bg-good-bg text-good",
};

export function Avatar({ p, size = 40 }: { p: MemberStats; size?: number }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full font-extrabold ${AVATAR[p.status]}`} style={{ width: size, height: size, fontSize: size * 0.33 }}>
      {p.member.initials}
    </span>
  );
}

export function StatusChip({ p }: { p: MemberStats }) {
  const { t } = useTranslation();
  const count = p.status === "overdue" ? p.overdue.length : p.cant;
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap ${CHIP[p.status]}`}>{t(`mgr.status.${p.status}`, { count })}</span>;
}

/** Stacked bar: done (purple) · couldn't do (amber) · overdue (red) */
export function ProgressBar({ p }: { p: MemberStats }) {
  const w = (n: number) => `${p.total ? (n / p.total) * 100 : 0}%`;
  return (
    <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-[#eeedf5]">
      <i className="block bg-primary" style={{ width: w(p.done) }} />
      <i className="block bg-amber" style={{ width: w(p.cant) }} />
      <i className="block bg-bad" style={{ width: w(p.overdue.length) }} />
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mx-1 mt-1 mb-2 flex items-center justify-between gap-2 text-[12px] font-extrabold tracking-[0.06em] text-muted uppercase">
      <span>{children}</span>
      {right}
    </div>
  );
}

export function ScreenHeader({ title, sub, right }: { title: string; sub: string; right?: ReactNode }) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-3 px-5 pt-[max(20px,env(safe-area-inset-top))] pb-3 @3xl:pt-7">
      <div className="min-w-0">
        <h1 className="text-[22px] leading-tight font-extrabold tracking-tight">{title}</h1>
        <p className="truncate text-[13px] text-muted">{sub}</p>
      </div>
      {right}
    </header>
  );
}
