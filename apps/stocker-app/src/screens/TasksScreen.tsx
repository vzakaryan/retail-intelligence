import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BellRing, Check, Clock, PartyPopper, Undo2, X } from "lucide-react";
import { STOCKER } from "@/data/tasks";
import { MANAGER } from "@/data/team";
import { useStocker, type Dir, type From } from "@/app/StockerContext";
import { useLocalized } from "@/app/useLocalized";
import { CARD_SHELL, SwipeCard, TaskCardBody } from "@/components/TaskCard";
import { QtySheet } from "@/components/QtySheet";
import { ReasonSheet } from "@/components/ReasonSheet";
import { Toast } from "@/components/Toast";

type Sheet = { kind: "qty" | "cant"; taskId: string } | null;
type Tone = "done" | "cant" | "later" | "undo";

const BTN: Record<Tone, string> = {
  undo: "size-12 border-[1.5px] border-[#e4e1f0] bg-white text-muted",
  cant: "size-[66px] border-2 border-bad bg-white text-bad",
  later: "size-[50px] border-2 border-amber bg-white text-warn",
  done: "size-[78px] bg-lime text-lime-ink shadow-[0_10px_26px_rgba(140,190,20,0.45)]",
};

function RoundButton({ label, onClick, disabled, tone, children }: { label: string; onClick: () => void; disabled?: boolean; tone: Tone; children: ReactNode }) {
  return (
    <div className="flex w-[76px] flex-col items-center gap-1.5">
      <button onClick={onClick} disabled={disabled} aria-label={label} className={`flex items-center justify-center rounded-full transition-transform active:scale-90 disabled:opacity-35 [&_svg]:size-[44%] ${BTN[tone]}`}>
        {children}
      </button>
      <span className="text-center text-[12px] leading-tight font-bold text-ink-2">{label}</span>
    </div>
  );
}

export function TasksScreen() {
  const { t } = useTranslation();
  const L = useLocalized();
  const s = useStocker();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [hint, setHint] = useState(true);

  const top = s.queue[0];
  const stack = s.queue.slice(0, 3);
  const sheetTask = sheet ? s.taskOf(sheet.taskId) : undefined;
  const busy = sheet !== null;

  const reviewed = s.outcomes.length;
  const total = s.tasks.length;
  const doneCount = s.outcomes.filter((o) => o.status === "done").length;
  const cantCount = s.outcomes.filter((o) => o.status === "cant").length;
  const units = s.outcomes.reduce((sum, o) => sum + (o.qty ?? 0), 0);

  // Swipe right / left only opens the next step; the answer is saved when it is confirmed.
  const swipe = (dir: Dir, from: From) => {
    if (!top || busy) return;
    if (dir === "right") setSheet({ kind: "qty", taskId: top.id });
    else if (dir === "left") setSheet({ kind: "cant", taskId: top.id });
    else s.postpone(top.id, from);
  };

  // Desktop shortcuts for trying it out with a keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (busy || !top || tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight") setSheet({ kind: "qty", taskId: top.id });
      else if (e.key === "ArrowLeft") setSheet({ kind: "cant", taskId: top.id });
      else if (e.key === "ArrowUp") s.postpone(top.id);
      else if (e.key === "Backspace" || e.key.toLowerCase() === "z") s.undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // The card that was just answered flies away, then is removed
  const exitNonce = s.exit?.nonce;
  useEffect(() => {
    if (exitNonce === undefined) return;
    const h = setTimeout(() => s.clearExit(exitNonce), 380);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exitNonce]);

  const exitStyle = s.exit ? ({ "--fx": `${s.exit.from.x}px`, "--fy": `${s.exit.from.y}px`, "--fr": `${s.exit.from.r}deg` } as CSSProperties) : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Story-style progress: one segment per task */}
      <div className="flex shrink-0 gap-1 px-5 pt-[max(12px,env(safe-area-inset-top))] @3xl:px-10 @3xl:pt-7" aria-label={t("tasks.progress", { done: reviewed, total })}>
        {s.tasks.map((task, i) => (
          <i key={task.id} className={`h-1 flex-1 rounded-full transition-colors ${i < reviewed ? "bg-primary" : "bg-[#e2dff0]"}`} />
        ))}
      </div>

      <header className="flex shrink-0 items-center justify-between gap-3 px-5 pt-3.5 pb-3 @3xl:px-10">
        <div className="min-w-0">
          <h1 className="text-[22px] leading-tight font-extrabold tracking-tight">{t("tasks.greeting", { name: L(STOCKER.firstName) })}</h1>
          <p className="truncate text-[13px] text-muted">{L(STOCKER.store)} · {t("tasks.date")}</p>
        </div>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-[14px] font-extrabold text-primary @3xl:hidden">{STOCKER.initials}</span>
      </header>

      {s.reminded[STOCKER.memberId] && (
        <div className="mx-4 mb-2 flex shrink-0 items-center gap-2.5 rounded-ctl border border-primary-200 bg-primary-50 px-3 py-2.5 text-[13px] font-semibold text-primary @3xl:mx-10">
          <BellRing className="size-[18px] shrink-0" />
          <span className="flex-1">{t("tasks.reminder", { name: L(MANAGER.name) })}</span>
          <button aria-label={t("tasks.hintClose")} onClick={s.dismissReminder}><X className="size-4" /></button>
        </div>
      )}

      {hint && top && (
        <div className="mx-4 mb-2 flex shrink-0 items-center gap-2 rounded-ctl bg-white px-3 py-1.5 text-[12px] font-medium text-ink-2 shadow-[0_1px_2px_rgba(0,0,0,0.04)] @3xl:mx-10 @3xl:max-w-[500px]">
          <span className="flex-1">{t("tasks.hint")}</span>
          <button className="font-bold text-primary" onClick={() => setHint(false)}>{t("tasks.hintClose")}</button>
        </div>
      )}

      {top ? (
        <div className="flex min-h-0 flex-1 flex-col @3xl:flex-row @3xl:gap-10 @3xl:px-10 @3xl:pb-6">
          <div className="flex min-h-0 flex-1 flex-col @3xl:w-[500px] @3xl:flex-none">
            <div className="relative mx-3.5 mt-1 min-h-0 flex-1 @3xl:mx-0">
              {[...stack].reverse().map((task) => {
                const index = stack.indexOf(task);
                return <SwipeCard key={task.id} task={task} index={index} postponed={s.postponed[task.id]} position={{ n: reviewed + 1, total }} onSwipe={swipe} />;
              })}
              {s.exit && (
                <div key={s.exit.nonce} className={`swipe-card pointer-events-none absolute inset-0 z-[45] ${CARD_SHELL} exit-${s.exit.dir}`} style={exitStyle}>
                  <TaskCardBody task={s.exit.task} />
                </div>
              )}
            </div>

            <div className="relative shrink-0 pt-4 pb-3">
              {!busy && <Toast />}
              <div className="flex items-end justify-center gap-3.5 px-3">
                <RoundButton label={t("actions.undo")} tone="undo" disabled={!s.canUndo || busy} onClick={s.undo}><Undo2 /></RoundButton>
                <RoundButton label={t("actions.cant")} tone="cant" disabled={busy} onClick={() => setSheet({ kind: "cant", taskId: top.id })}><X strokeWidth={3} /></RoundButton>
                <RoundButton label={t("actions.later")} tone="later" disabled={busy || s.queue.length < 2} onClick={() => s.postpone(top.id)}><Clock strokeWidth={2.4} /></RoundButton>
                <RoundButton label={t("actions.done")} tone="done" disabled={busy} onClick={() => setSheet({ kind: "qty", taskId: top.id })}><Check strokeWidth={3} /></RoundButton>
              </div>
            </div>
          </div>

          {/* Tablet only: what comes after this card */}
          <aside className="hidden min-w-0 flex-1 flex-col @3xl:flex">
            <p className="mb-2 px-1 text-[12px] font-extrabold tracking-[0.06em] text-muted uppercase">{t("tasks.upNext", { count: s.queue.length - 1 })}</p>
            <div className="min-h-0 space-y-2 overflow-y-auto">
              {s.queue.slice(1).map((task) => (
                <div key={task.id} className="flex items-center gap-3 rounded-ctl border border-line bg-white px-3 py-2.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-[22px]">{task.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold">{L(task.name)}</p>
                    <p className="text-[12px] text-muted">
                      {task.urgency === "urgent" && <b className="text-bad">{t("card.urgent")} · </b>}
                      {t("card.byTime", { time: task.byTime })} · {t("card.aisle", { aisle: task.aisle })}
                    </p>
                  </div>
                  {s.postponed[task.id] ? <span className="rounded-full bg-warn-bg px-2 py-0.5 text-[11px] font-bold text-warn">{t("card.postponed")}</span> : null}
                </div>
              ))}
              {s.queue.length < 2 && <p className="px-1 text-[13px] text-muted">{t("tasks.upNextEmpty")}</p>}
            </div>
          </aside>
        </div>
      ) : (
        <div className="relative flex flex-1 flex-col items-center justify-center px-8 pb-10 text-center">
          <div className="flex size-20 items-center justify-center rounded-full bg-lime text-lime-ink shadow-[0_10px_26px_rgba(140,190,20,0.4)]">
            <PartyPopper className="size-10" />
          </div>
          <h2 className="mt-5 text-[24px] font-extrabold tracking-tight">{t("tasks.empty.title")}</h2>
          <p className="mt-1.5 max-w-[340px] text-[14px] text-ink-2">{t("tasks.empty.text")}</p>
          <div className="mt-6 flex w-full max-w-[360px] gap-2">
            {[
              { label: t("tasks.empty.done"), value: doneCount },
              { label: t("tasks.empty.units"), value: units },
              { label: t("tasks.empty.cant"), value: cantCount },
            ].map((x) => (
              <div key={x.label} className="flex-1 rounded-2xl border border-line bg-white px-1 py-3.5">
                <div className="text-[26px] leading-none font-extrabold">{x.value}</div>
                <div className="mt-1.5 text-[11px] font-semibold text-muted">{x.label}</div>
              </div>
            ))}
          </div>
          {s.canSendTask && (
            <button className="mt-6 rounded-ctl border-[1.5px] border-primary-200 bg-white px-4 py-2.5 text-[13px] font-bold text-primary" onClick={s.sendDemoTask}>
              {t("tasks.empty.demoSend")}
            </button>
          )}
          <div className="relative mt-16 w-full max-w-[360px]"><Toast /></div>
        </div>
      )}

      {sheet?.kind === "qty" && sheetTask && (
        <QtySheet task={sheetTask} onClose={() => setSheet(null)} onConfirm={(qty) => { s.markDone(sheetTask.id, qty); setSheet(null); }} />
      )}
      {sheet?.kind === "cant" && sheetTask && (
        <ReasonSheet task={sheetTask} onClose={() => setSheet(null)} onConfirm={(reason, note) => { s.markCant(sheetTask.id, reason, note); setSheet(null); }} />
      )}
    </div>
  );
}
