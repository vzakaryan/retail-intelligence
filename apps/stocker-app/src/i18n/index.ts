import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import hy from "./locales/hy.json";

/** All UI text lives in ./locales/*.json. Armenian mirrors en.json key by key. */
export const LANGUAGES = [
  { code: "en", label: "EN" },
  { code: "hy", label: "Հայ" },
] as const;

const STORAGE_KEY = "ri-stocker-lang";
/** The client is Armenian, so Armenian is the default. */
const DEFAULT_LANGUAGE = "hy";

function savedLanguage(): string {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === "hy" || v === "en" ? v : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

i18n.on("languageChanged", (lng) => {
  document.documentElement.lang = lng;
  try {
    localStorage.setItem(STORAGE_KEY, lng);
  } catch {
    /* storage blocked — ignore */
  }
});

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, hy: { translation: hy } },
  lng: savedLanguage(),
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export default i18n;
