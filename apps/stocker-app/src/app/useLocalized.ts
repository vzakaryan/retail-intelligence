import { useTranslation } from "react-i18next";
import type { Localized } from "@/data/tasks";

/** Picks the Armenian or English text of a mock-data name. */
export function useLocalized(): (l: Localized) => string {
  const { i18n } = useTranslation();
  return (l) => (i18n.language.startsWith("hy") ? l.hy : l.en);
}
