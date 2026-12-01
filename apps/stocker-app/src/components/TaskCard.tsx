import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import { Info, MapPin } from "lucide-react";
import type { ShelfTask } from "@/data/tasks";
import { useLocalized } from "@/app/useLocalized";
import type { Dir, From } from "@/app/StockerContext";

/** How far (px) a card has to be dragged to count as a swipe */
const THRESHOLD = 96;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const CARD_SHELL = "rounded-card border border-line bg-white p-[18px] shadow-[0_18px_40px_rgba(60,40,150,0.10)]";

function Tile({ label, value, tone }: { label: string; value: number; tone?: "suggested" | "low" }) {
  const box = tone === "suggested" ? "bg-lime" : "bg-subtle";
  const num = tone === "suggested" ? "text-lime-ink" : tone === "low" ? "text-bad" : "text-ink";
  const lab = tone === "suggested" ? "text-lime-dark" : "text-muted";
  return (
    <div className={`c-tile flex flex-1 flex-col items-center justify-center rounded-2xl px-1 pt-3 pb-2.5 text-center ${box}`}>
      <span className={`c-stat-num text-[30px] leading-none font-extrabold ${num}`}>{value}</span>
      <span className={`mt-1.5 text-[11px] leading-tight font-semibold ${lab}`}>{label}</span>
    </div>
  );
}

/** Everything the stocker needs to know about one task. */
export function TaskCardBody({ task, postponed, position }: { task: ShelfTask; postponed?: number; position?: { n: number; total: number } }) {
  const { t } = useTranslation();
  const L = useLocalized();
  const urgent = task.urgency === "urgent";
  return (
    <div className="c-body flex h-full flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[12px] font-extrabold tracking-wide uppercase ${urgent ? "bg-bad-bg text-bad" : "bg-info-bg text-info"}`}>
          <span className={`size-2 rounded-full ${urgent ? "bg-bad" : "bg-info"}`} />
          {urgent ? t("card.urgent") : t("card.today")}
        </span>
        <span className="text-[14px] font-bold text-ink-2">{t("card.byTime", { time: task.byTime })}</span>
        <span className="ml-auto flex items-center gap-2">
          {postponed ? <span className="rounded-full bg-warn-bg px-2.5 py-1 text-[11px] font-bold text-warn">{t("card.postponed")}</span> : null}
          {position && <span className="text-[12px] font-semibold text-muted">{t("card.position", position)}</span>}
        </span>
      </div>

      <div className="c-glow flex h-[118px] items-center justify-center self-center bg-[radial-gradient(closest-side,rgba(91,63,224,0.16),transparent)] px-10">
        <span className="c-emoji text-[76px] leading-none">{task.emoji}</span>
      </div>

      <div className="text-center">
        <h2 className="c-name text-[28px] leading-tight font-extrabold tracking-tight">{L(task.name)}</h2>
        <p className="c-sku mt-0.5 text-[12px] text-muted">{task.sku} · {t("card.kind")}</p>
      </div>

      <div className="flex items-center justify-center gap-2 rounded-[14px] bg-subtle px-3 py-2.5 text-[14px] font-bold text-[#2e3245]">
        <MapPin className="size-[18px] shrink-0 text-primary" />
        {t("card.location", { aisle: task.aisle, spot: L(task.spot) })}
      </div>

      <div className="flex gap-2">
        <Tile label={t("card.onShelf")} value={task.onShelf} tone={task.onShelf <= 9 ? "low" : undefined} />
        <Tile label={t("card.backroom")} value={task.backroom} />
        <Tile label={t("card.suggested")} value={task.suggested} tone="suggested" />
      </div>

      <ul className="c-why space-y-1.5 px-1">
        {task.why.map((w, i) => (
          <li key={i} className={`${i > 0 ? "c-why-extra " : ""}flex items-start gap-2 text-[13px] leading-snug text-ink-2`}>
            <Info className="mt-px size-[15px] shrink-0 text-[#8b80e8]" />
            {t(`why.${w.key}`, w.params)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * One card in the stack. Only the top card (index 0) can be dragged:
 * right = done, left = couldn't do, up = later.
 */
export function SwipeCard({ task, index, postponed, position, onSwipe }: { task: ShelfTask; index: number; postponed?: number; position?: { n: number; total: number }; onSwipe: (dir: Dir, from: From) => void }) {
  const { t } = useTranslation();
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const start = useRef<{ x: number; y: number } | null>(null);
  const top = index === 0;

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!top) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY };
    setDrag({ x: 0, y: 0, active: true });
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true });
  };
  const up = () => {
    if (!start.current) return;
    start.current = null;
    const { x, y } = drag;
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    const dir: Dir | null = y < -THRESHOLD && ay > ax ? "up" : x > THRESHOLD ? "right" : x < -THRESHOLD ? "left" : null;
    // the card springs back; the answer (sheet or flying off) is handled by the screen
    setDrag({ x: 0, y: 0, active: false });
    if (dir) onSwipe(dir, { x, y, r: x / 18 });
  };

  const upMode = Math.abs(drag.y) > Math.abs(drag.x);
  const pRight = !upMode ? clamp01(drag.x / THRESHOLD) : 0;
  const pLeft = !upMode ? clamp01(-drag.x / THRESHOLD) : 0;
  const pUp = upMode ? clamp01(-drag.y / THRESHOLD) : 0;

  const style: CSSProperties = {
    transform: top ? `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x / 18}deg)` : `translateY(${index * 10}px) scale(${1 - index * 0.05})`,
    zIndex: 30 - index,
    transition: drag.active ? "none" : "transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1)",
  };

  return (
    <div
      className={`swipe-card absolute inset-0 ${CARD_SHELL} ${top ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"}`}
      style={style}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div className={`h-full transition-opacity duration-200 ${top ? "opacity-100" : "opacity-0"}`}>
        <TaskCardBody task={task} postponed={postponed} position={position} />
      </div>
      {top && (
        <>
          <Stamp text={t("stamp.done")} p={pRight} className="top-14 left-5 -rotate-12 border-[#8cbf14] text-[#5c7f08]" />
          <Stamp text={t("stamp.cant")} p={pLeft} className="top-14 right-5 rotate-12 border-bad text-bad" />
          <Stamp text={t("stamp.later")} p={pUp} className="bottom-24 left-1/2 -translate-x-1/2 border-amber text-warn" />
        </>
      )}
    </div>
  );
}

function Stamp({ text, p, className }: { text: string; p: number; className: string }) {
  return (
    <span className={`pointer-events-none absolute rounded-xl border-[3px] bg-white/90 px-3 py-1 text-[20px] font-extrabold tracking-wide ${className}`} style={{ opacity: p, scale: 0.8 + p * 0.2 }}>
      {text}
    </span>
  );
}
