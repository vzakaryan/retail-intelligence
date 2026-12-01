import { useTranslation } from "react-i18next";
import { LANGUAGES } from "@/i18n";

export function LanguageSwitch() {
  const { i18n } = useTranslation();
  return (
    <div className="inline-flex rounded-full border border-line bg-white p-0.5" role="group" aria-label="Language">
      {LANGUAGES.map((l) => {
        const on = i18n.language.startsWith(l.code);
        return (
          <button key={l.code} aria-pressed={on} onClick={() => void i18n.changeLanguage(l.code)} className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${on ? "bg-primary text-white" : "text-ink-2"}`}>
            {l.label}
          </button>
        );
      })}
    </div>
  );
}
