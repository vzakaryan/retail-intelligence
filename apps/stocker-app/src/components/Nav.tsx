import { useTranslation } from "react-i18next";
import { Bell, History, ListChecks, User, Users, type LucideIcon } from "lucide-react";
import { Logo } from "./Logo";

export type Tab = "tasks" | "history" | "me" | "team" | "alerts";

const ICONS: Record<Tab, LucideIcon> = { tasks: ListChecks, history: History, me: User, team: Users, alerts: Bell };

/** Bottom tab bar on a phone, side rail on a tablet. Render both; CSS picks one. */
export function Nav({ tabs, tab, onChange, badges, initials, place }: { tabs: Tab[]; tab: Tab; onChange: (t: Tab) => void; badges: Partial<Record<Tab, number>>; initials: string; place: "rail" | "bar" }) {
  const { t } = useTranslation();
  const item = (id: Tab) => {
    const Icon = ICONS[id];
    const on = tab === id;
    const badge = badges[id];
    return (
      <button key={id} onClick={() => onChange(id)} aria-current={on ? "page" : undefined} className={`relative flex flex-1 flex-col items-center gap-1 text-[11px] font-bold @3xl:flex-none ${on ? "text-primary" : "text-[#9a9eb0]"}`}>
        <span className="relative">
          <Icon className="size-6" strokeWidth={on ? 2.4 : 2} />
          {badge ? <span className="absolute -top-1.5 -right-3 flex min-w-4.5 items-center justify-center rounded-full bg-bad px-1 text-[10px] leading-4.5 font-extrabold text-white">{badge}</span> : null}
        </span>
        {t(`tabs.${id}`)}
      </button>
    );
  };

  if (place === "rail") {
    return (
      <nav className="hidden w-[92px] shrink-0 flex-col items-center gap-6 border-r border-line bg-white pt-6 @3xl:flex">
        <Logo size={40} />
        <span className="mb-2 flex size-11 items-center justify-center rounded-full bg-primary-50 text-[14px] font-extrabold text-primary">{initials}</span>
        {tabs.map(item)}
      </nav>
    );
  }
  return <nav className="flex shrink-0 border-t border-line bg-white pt-2.5 pb-[max(14px,env(safe-area-inset-bottom))] @3xl:hidden">{tabs.map(item)}</nav>;
}
