import { useTranslation } from "react-i18next";
import { useStocker } from "@/app/StockerContext";
import { MEMBERS } from "@/data/team";
import { useLocalized } from "@/app/useLocalized";

/** Dark snackbar; sits just above its (relative) parent. */
export function Toast() {
  const { t } = useTranslation();
  const L = useLocalized();
  const { toast, undo } = useStocker();
  if (!toast) return null;
  const member = toast.memberId && MEMBERS.find((m) => m.id === toast.memberId);
  const params = { ...toast.params, ...(member ? { name: L(member.name) } : {}) };
  return (
    <div key={toast.id} role="status" className="toast-in absolute inset-x-4 bottom-full z-50 mb-1 flex items-center justify-between gap-3 rounded-ctl bg-ink px-4 py-3 text-[14px] font-medium text-white shadow-lg">
      <span>{t(toast.key, params)}</span>
      {toast.undoable && <button className="font-bold text-lime" onClick={undo}>{t("actions.undo")}</button>}
    </div>
  );
}
