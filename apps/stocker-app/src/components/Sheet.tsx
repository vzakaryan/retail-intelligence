import { useEffect, type ReactNode } from "react";

/**
 * Bottom sheet on a phone, centred dialog on a tablet.
 * Esc or a tap outside closes it.
 */
export function Sheet({ onClose, label, children }: { onClose: () => void; label: string; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end @3xl:items-center @3xl:justify-center" role="dialog" aria-modal="true" aria-label={label}>
      <button aria-label="Close" className="fade-in absolute inset-0 cursor-default bg-ink/40" onClick={onClose} tabIndex={-1} />
      <div className="sheet-in relative max-h-[92%] overflow-y-auto rounded-t-[32px] bg-white px-[22px] pt-3 pb-[max(24px,env(safe-area-inset-bottom))] shadow-2xl @3xl:w-[480px] @3xl:rounded-[32px] @3xl:pb-6">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line @3xl:hidden" />
        {children}
      </div>
    </div>
  );
}
