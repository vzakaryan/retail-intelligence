import { useState } from "react";
import { useTranslation } from "react-i18next";
import { REASON_IDS, type ReasonId, type ShelfTask } from "@/data/tasks";
import { Sheet } from "./Sheet";
import { SheetProduct } from "./QtySheet";

/** Step after swiping left: pick a common reason or write your own. */
export function ReasonSheet({ task, onConfirm, onClose }: { task: ShelfTask; onConfirm: (reason: ReasonId, note?: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<ReasonId | null>(null);
  const [note, setNote] = useState("");
  const ready = reason !== null && (reason !== "other" || note.trim().length > 0);

  return (
    <Sheet onClose={onClose} label={t("cant.title")}>
      <SheetProduct task={task} />
      <h2 className="mt-[18px] text-[22px] leading-tight font-extrabold tracking-tight">{t("cant.title")}</h2>
      <p className="mt-1 text-[13px] text-muted">{t("cant.sub")}</p>

      <div className="mt-3 space-y-2" role="radiogroup">
        {REASON_IDS.map((id) => {
          const on = reason === id;
          return (
            <button
              key={id}
              role="radio"
              aria-checked={on}
              onClick={() => setReason(id)}
              className={`flex min-h-[50px] w-full items-center gap-3 rounded-ctl border-[1.5px] px-3.5 py-2.5 text-left text-[15px] font-semibold ${on ? "border-bad bg-bad-bg text-[#b4282d]" : "border-transparent bg-[#f7f6fb] text-ink"}`}
            >
              <span className={`size-[22px] shrink-0 rounded-full border-2 ${on ? "border-bad bg-bad shadow-[inset_0_0_0_4px_#fdeded]" : "border-[#c9c6da] bg-white"}`} />
              {t(`cant.reasons.${id}`)}
            </button>
          );
        })}
      </div>

      {reason === "other" && (
        <textarea
          autoFocus
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("cant.otherPlaceholder")}
          className="mt-2 w-full resize-none rounded-ctl border-[1.5px] border-line p-3 text-[15px] outline-none focus:border-primary"
        />
      )}

      <div className="mt-4 flex gap-2.5">
        <button className="h-14 flex-1 rounded-ctl bg-tint text-[16px] font-extrabold text-ink-2" onClick={onClose}>
          {t("cant.cancel")}
        </button>
        <button disabled={!ready} className="h-14 flex-[2.3] rounded-ctl bg-bad text-[16px] font-extrabold text-white disabled:opacity-40" onClick={() => reason && onConfirm(reason, reason === "other" ? note.trim() : undefined)}>
          {t("cant.confirm")}
        </button>
      </div>
    </Sheet>
  );
}
