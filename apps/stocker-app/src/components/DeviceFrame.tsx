import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Smartphone, Tablet } from "lucide-react";
import { useMediaQuery } from "@/app/useMediaQuery";

type Mode = "phone" | "tablet";
const KEY = "ri-stocker-frame";

function savedMode(): Mode {
  try {
    return localStorage.getItem(KEY) === "tablet" ? "tablet" : "phone";
  } catch {
    return "phone";
  }
}

/**
 * On a real phone or tablet the app fills the screen. On a computer it is shown
 * inside a phone or tablet frame (switch above it) so the client can try both.
 * The frame is a size container: layouts switch to the tablet version at ≥768px of
 * frame width (`@3xl:`), and it is the positioning parent of the bottom sheets.
 */
export function DeviceFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const framed = useMediaQuery("(min-width: 640px) and (pointer: fine)");
  const [mode, setMode] = useState<Mode>(savedMode);

  if (!framed) {
    return <div className="@container relative flex h-dvh w-full flex-col overflow-hidden bg-canvas">{children}</div>;
  }

  const pick = (m: Mode) => {
    setMode(m);
    try {
      localStorage.setItem(KEY, m);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6">
      <div className="inline-flex rounded-full border border-line bg-white p-1 shadow-sm" role="group">
        {(["phone", "tablet"] as Mode[]).map((m) => {
          const Icon = m === "phone" ? Smartphone : Tablet;
          return (
            <button key={m} aria-pressed={mode === m} onClick={() => pick(m)} className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-semibold ${mode === m ? "bg-primary text-white" : "text-ink-2"}`}>
              <Icon className="size-4" />
              {t(`frame.${m}`)}
            </button>
          );
        })}
      </div>
      <div
        className={`@container relative flex flex-col overflow-hidden border-ink bg-canvas shadow-[0_24px_60px_rgba(21,24,39,0.28)] ${
          mode === "phone" ? "h-[844px] max-h-[calc(100dvh-100px)] w-[390px] rounded-[48px] border-[10px]" : "h-[min(820px,calc(100dvh-100px))] w-[min(1180px,calc(100vw-48px))] rounded-[34px] border-[12px]"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
