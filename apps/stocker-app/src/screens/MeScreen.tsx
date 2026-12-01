import { useTranslation } from "react-i18next";
import { LogOut, RotateCcw, Send } from "lucide-react";
import { STOCKER } from "@/data/tasks";
import { MANAGER } from "@/data/team";
import { useStocker } from "@/app/StockerContext";
import { useLocalized } from "@/app/useLocalized";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Logo } from "@/components/Logo";

export function MeScreen({ onGoToTasks }: { onGoToTasks: () => void }) {
  const { t } = useTranslation();
  const L = useLocalized();
  const { role, signOut, sendDemoTask, canSendTask, resetDay } = useStocker();
  const manager = role === "manager";
  const person = manager ? { name: MANAGER.name, initials: MANAGER.initials, id: MANAGER.id } : { name: STOCKER.name, initials: STOCKER.initials, id: STOCKER.id };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-[max(20px,env(safe-area-inset-top))] pb-6 @3xl:px-10 @3xl:pt-8">
      <div className="mx-auto max-w-[480px]">
        <div className="flex flex-col items-center rounded-[24px] border border-line bg-white px-4 py-6 text-center">
          <span className="flex size-20 items-center justify-center rounded-full bg-primary-50 text-[28px] font-extrabold text-primary">{person.initials}</span>
          <h1 className="mt-3 text-[22px] font-extrabold">{L(person.name)}</h1>
          <p className="text-[14px] text-muted">{manager ? t("me.roleManager") : t("me.role")}</p>
        </div>

        <div className="mt-3 divide-y divide-line rounded-[24px] border border-line bg-white">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <span className="text-[14px] text-muted">{t("me.store")}</span>
            <span className="text-right text-[14px] font-bold">{L(STOCKER.store)}</span>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <span className="text-[14px] text-muted">{t("me.employeeId")}</span>
            <span className="text-[14px] font-bold">{person.id}</span>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-[14px] text-muted">{t("me.language")}</span>
            <LanguageSwitch />
          </div>
        </div>

        <p className="mt-3 px-1 text-[12px] text-muted">{t("me.stayNote")}</p>

        <h2 className="mt-5 mb-2 px-1 text-[12px] font-extrabold tracking-[0.06em] text-muted uppercase">{t("me.demo")}</h2>
        <div className="space-y-2">
          {!manager && (
            <button
              disabled={!canSendTask}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-ctl border-[1.5px] border-primary-200 bg-primary-50 text-[14px] font-bold text-primary disabled:opacity-50"
              onClick={() => {
                sendDemoTask();
                onGoToTasks();
              }}
            >
              <Send className="size-4" />
              {canSendTask ? t("me.sendTask") : t("me.noMoreTasks")}
            </button>
          )}
          <button className="flex h-12 w-full items-center justify-center gap-2 rounded-ctl border-[1.5px] border-line bg-white text-[14px] font-bold text-ink-2" onClick={resetDay}>
            <RotateCcw className="size-4" />
            {t("me.reset")}
          </button>
          <p className="px-1 text-[12px] text-muted">{manager ? t("me.switchHintManager") : t("me.switchHintStocker")}</p>
        </div>

        <button className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-ctl bg-bad-bg text-[14px] font-bold text-bad" onClick={signOut}>
          <LogOut className="size-4" />
          {t("me.signOut")}
        </button>

        <div className="mt-8 flex items-center justify-center gap-2.5 text-left">
          <Logo size={30} />
          <span className="leading-tight">
            <b className="block text-[14px] font-extrabold">{t("login.title")}</b>
            <span className="block text-[12px] font-semibold text-primary">{t("login.product")}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
