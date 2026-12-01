import { useTranslation } from "react-i18next";
import { Check, X } from "lucide-react";
import { useStocker } from "@/app/StockerContext";
import { useLocalized } from "@/app/useLocalized";

export function HistoryScreen() {
  const { t } = useTranslation();
  const L = useLocalized();
  const { outcomes, reopen } = useStocker();
  const rows = [...outcomes].reverse();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="shrink-0 px-5 pt-[max(20px,env(safe-area-inset-top))] pb-3 @3xl:px-10 @3xl:pt-8">
        <h1 className="text-[22px] font-extrabold tracking-tight">{t("history.title")}</h1>
        <p className="text-[13px] text-muted">{t("history.sub")}</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 @3xl:px-10">
        <div className="space-y-2 @3xl:grid @3xl:max-w-[900px] @3xl:grid-cols-2 @3xl:gap-3 @3xl:space-y-0">
          {rows.length === 0 && <p className="rounded-[20px] border border-dashed border-faint px-5 py-10 text-center text-[14px] text-muted @3xl:col-span-2">{t("history.empty")}</p>}
          {rows.map((task) => {
            const done = task.status === "done";
            return (
              <div key={task.id} className="rounded-[20px] border border-line bg-white p-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-primary-50 text-[24px]">{task.emoji}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-bold">{L(task.name)}</p>
                    <p className="text-[12px] text-muted">{task.at}</p>
                  </div>
                  <span className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold ${done ? "bg-lime-soft text-lime-dark" : "bg-bad-bg text-bad"}`}>
                    {done ? <Check className="size-3.5" strokeWidth={3} /> : <X className="size-3.5" strokeWidth={3} />}
                    {done ? t("history.doneLabel") : t("history.cantLabel")}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-line pt-2.5">
                  <p className="text-[13px] text-ink-2">
                    {done ? (
                      <>
                        <b>{t("history.added", { count: task.qty })}</b> · {t("history.suggestedWas", { count: task.suggested })}
                      </>
                    ) : task.reasonId === "other" ? (
                      <>“{task.note}”</>
                    ) : (
                      t(`cant.reasons.${task.reasonId}`)
                    )}
                  </p>
                  <button className="shrink-0 text-[13px] font-bold text-primary" onClick={() => reopen(task.id)}>
                    {t("history.reopen")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
