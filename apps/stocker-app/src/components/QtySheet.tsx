import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Minus, Plus } from "lucide-react";
import type { ShelfTask } from "@/data/tasks";
import { useLocalized } from "@/app/useLocalized";
import { Sheet } from "./Sheet";

const MAX = 999;

export function SheetProduct({ task }: { task: ShelfTask }) {
  const { t } = useTranslation();
  const L = useLocalized();
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-[15px] bg-primary-50 text-[26px]">{task.emoji}</div>
      <div className="min-w-0">
        <p className="truncate text-[15px] font-bold">{L(task.name)}</p>
        <p className="text-[12px] text-muted">{t("card.location", { aisle: task.aisle, spot: L(task.spot) })}</p>
      </div>
    </div>
  );
}

/**
 * Step after swiping right: how many units really went on the shelf.
 * The system's number is only a suggestion, so it starts here but can be changed.
 */
export function QtySheet({ task, onConfirm, onClose }: { task: ShelfTask; onConfirm: (qty: number) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState(String(task.suggested));
  const qty = Math.min(MAX, Math.max(0, parseInt(text, 10) || 0));
  const set = (n: number) => setText(String(Math.min(MAX, Math.max(0, n))));
  const step = "flex size-[58px] shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary active:bg-primary-100";

  return (
    <Sheet onClose={onClose} label={t("qty.title")}>
      <SheetProduct task={task} />
      <h2 className="mt-[18px] text-[22px] leading-tight font-extrabold tracking-tight">{t("qty.title")}</h2>

      <div className="mt-3 flex items-center justify-center gap-4">
        <button aria-label={t("qty.decrease")} className={step} onClick={() => set(qty - 1)}>
          <Minus className="size-[26px]" />
        </button>
        <input
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label={t("qty.title")}
          className="h-[96px] w-[150px] rounded-2xl bg-transparent text-center text-[84px] leading-none font-extrabold tracking-tighter text-primary outline-none focus:bg-primary-50/50"
          value={text}
          onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 3))}
          onFocus={(e) => e.target.select()}
        />
        <button aria-label={t("qty.increase")} className={step} onClick={() => set(qty + 1)}>
          <Plus className="size-[26px]" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <span className="rounded-full bg-lime-soft px-3.5 py-1.5 text-[13px] font-bold text-lime-dark">{t("qty.suggested", { count: task.suggested })}</span>
        {qty !== task.suggested && (
          <button className="rounded-full border-[1.5px] border-line px-3.5 py-1.5 text-[13px] font-bold text-ink-2" onClick={() => set(task.suggested)}>
            {t("qty.useSuggested")}
          </button>
        )}
      </div>
      <p className="mt-2.5 text-center text-[12px] text-muted">{t("qty.note")}</p>
      {qty > task.backroom && <p className="mt-1 text-center text-[12px] font-medium text-warn">{t("qty.backroomNote", { count: task.backroom })}</p>}
      {qty === 0 && <p className="mt-1 text-center text-[12px] font-medium text-bad">{t("qty.zeroHint")}</p>}

      <div className="mt-5 flex gap-2.5">
        <button className="h-14 flex-1 rounded-ctl bg-tint text-[16px] font-extrabold text-ink-2" onClick={onClose}>
          {t("qty.cancel")}
        </button>
        <button disabled={qty === 0} className="h-14 flex-[2.3] rounded-ctl bg-lime text-[16px] font-extrabold text-lime-ink disabled:opacity-40" onClick={() => onConfirm(qty)}>
          {t("qty.confirm")} · {t("card.units", { count: qty })}
        </button>
      </div>
    </Sheet>
  );
}
