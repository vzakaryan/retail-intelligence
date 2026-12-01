import { useState } from "react";
import { useTranslation } from "react-i18next";
import { STOCKER } from "@/data/tasks";
import { MANAGER } from "@/data/team";
import { useStocker, type Role } from "@/app/StockerContext";
import { useLocalized } from "@/app/useLocalized";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Logo } from "@/components/Logo";

/**
 * One-time sign-in: after this the phone opens straight to the app, like Instagram.
 * The employee ID decides the view: a store manager gets the team view.
 */
export function LoginScreen() {
  const { t } = useTranslation();
  const L = useLocalized();
  const { signIn } = useStocker();
  const [id, setId] = useState(STOCKER.id);
  const [pin, setPin] = useState(STOCKER.pin);
  const role: Role = id.trim() === MANAGER.id ? "manager" : "stocker";
  const demo = [
    { role: "stocker" as Role, id: STOCKER.id, pin: STOCKER.pin, name: L(STOCKER.name), label: t("login.asStocker"), initials: STOCKER.initials },
    { role: "manager" as Role, id: MANAGER.id, pin: MANAGER.pin, name: L(MANAGER.name), label: t("login.asManager"), initials: MANAGER.initials },
  ];

  return (
    <form
      className="flex flex-1 flex-col overflow-y-auto bg-white px-6 pt-[max(20px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]"
      onSubmit={(e) => {
        e.preventDefault();
        signIn(role);
      }}
    >
      <div className="flex justify-end pt-2">
        <LanguageSwitch />
      </div>

      <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-6">
        {/* Logo beside the name. Brand name stays "Retail Intelligence" in every language; the product name is translated */}
        <div className="flex items-center gap-3">
          <Logo size={60} className="-ml-1 shrink-0 drop-shadow-[0_8px_14px_rgba(74,42,235,0.25)]" />
          <div className="min-w-0">
            <h1 className="text-[26px] leading-tight font-extrabold tracking-tight">{t("login.title")}</h1>
            <p className="text-[16px] leading-snug font-bold text-primary">{t("login.product")}</p>
          </div>
        </div>
        <p className="mt-5 text-[15px] text-ink-2">{t("login.subtitle")}</p>

        <label className="mt-7 block text-[13px] font-bold text-ink-2" htmlFor="emp">{t("login.employeeId")}</label>
        <input id="emp" inputMode="numeric" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} className="mt-1.5 h-13 w-full rounded-ctl border-[1.5px] border-line bg-subtle px-4 text-[16px] outline-none focus:border-primary focus:bg-white" />

        <label className="mt-4 block text-[13px] font-bold text-ink-2" htmlFor="pin">{t("login.pin")}</label>
        <input id="pin" type="password" inputMode="numeric" autoComplete="current-password" value={pin} onChange={(e) => setPin(e.target.value)} className="mt-1.5 h-13 w-full rounded-ctl border-[1.5px] border-line bg-subtle px-4 text-[16px] tracking-[0.3em] outline-none focus:border-primary focus:bg-white" />

        <button type="submit" className="mt-6 h-14 w-full rounded-ctl bg-primary text-[16px] font-extrabold text-white active:bg-primary-600">
          {t("login.submit")}
        </button>

        <p className="mt-6 mb-2 text-[12px] font-extrabold tracking-[0.06em] text-muted uppercase">{t("login.demoAs")}</p>
        <div className="grid grid-cols-2 gap-2">
          {demo.map((d) => {
            const on = id === d.id;
            return (
              <button
                key={d.role}
                type="button"
                onClick={() => {
                  setId(d.id);
                  setPin(d.pin);
                }}
                className={`flex items-center gap-2.5 rounded-ctl border-[1.5px] p-2.5 text-left ${on ? "border-primary bg-primary-50" : "border-line bg-white"}`}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-[12px] font-extrabold text-primary">{d.initials}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-bold">{d.name}</span>
                  <span className="block truncate text-[11px] text-muted">{d.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </form>
  );
}
