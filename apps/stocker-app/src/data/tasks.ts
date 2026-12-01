/**
 * Mocked tasks for the stocker app. Same world as the manager demo:
 * store 03 · Komitas Ave, Arabkir, Tue Nov 10. Product names, stock numbers and
 * "runs out" times match apps/manager-web (Stockout risk and My store today).
 */

export interface Localized {
  en: string;
  hy: string;
}

export interface WhyLine {
  key: "runsOut" | "online" | "fast" | "hot" | "promo" | "backroomZero" | "reassigned";
  params?: Record<string, string | number>;
}

export interface ShelfTask {
  id: string;
  sku: string;
  emoji: string;
  name: Localized;
  urgency: "urgent" | "today";
  /** The shelf should be handled by this time (24h) */
  byTime: string;
  onShelf: number;
  backroom: number;
  /** What the system suggests putting on the shelf */
  suggested: number;
  aisle: number;
  spot: Localized;
  why: WhyLine[];
}

export const STOCKER = {
  id: "1042",
  memberId: "ah" as const,
  pin: "1234",
  firstName: { en: "Aram", hy: "Արամ" } as Localized,
  name: { en: "Aram H.", hy: "Արամ Հ." } as Localized,
  initials: "AH",
  store: { en: "Komitas Ave, Arabkir", hy: "Կոմիտասի պողոտա, Արաբկիր" } as Localized,
  storeNumber: "03",
};

/** Tasks the system has already sent today, in the order they are shown. */
export const INITIAL_TASKS: ShelfTask[] = [
  {
    id: "t1", sku: "EGG-010", emoji: "🥚", name: { en: "Eggs (10-pack)", hy: "Ձու (10 հատ)" },
    urgency: "urgent", byTime: "11:00", onShelf: 9, backroom: 40, suggested: 30, aisle: 3,
    spot: { en: "Fridge 2 · Shelf B", hy: "Սառնարան 2 · դարակ B" },
    why: [{ key: "online", params: { count: 9 } }, { key: "runsOut", params: { time: "11:00" } }],
  },
  {
    id: "t2", sku: "BEV-015", emoji: "🥤", name: { en: "Cola (1.5L)", hy: "Կոլա (1,5 լ)" },
    urgency: "urgent", byTime: "12:00", onShelf: 6, backroom: 0, suggested: 12, aisle: 7,
    spot: { en: "Shelf A", hy: "Դարակ A" },
    why: [{ key: "backroomZero" }, { key: "online", params: { count: 4 } }],
  },
  {
    id: "t3", sku: "SCR-040", emoji: "🫙", name: { en: "Sour cream (400g)", hy: "Թթվասեր (400 գ)" },
    urgency: "today", byTime: "15:00", onShelf: 7, backroom: 12, suggested: 10, aisle: 3,
    spot: { en: "Fridge 1 · Shelf C", hy: "Սառնարան 1 · դարակ C" },
    why: [{ key: "runsOut", params: { time: "15:00" } }],
  },
  {
    id: "t4", sku: "DAI-001", emoji: "🥛", name: { en: "Milk 3.2% (1L)", hy: "Կաթ 3,2% (1 լ)" },
    urgency: "today", byTime: "14:00", onShelf: 18, backroom: 84, suggested: 48, aisle: 3,
    spot: { en: "Fridge 1 · Shelf A", hy: "Սառնարան 1 · դարակ A" },
    why: [{ key: "fast" }],
  },
  {
    id: "t5", sku: "BRD-020", emoji: "🫓", name: { en: "Lavash (pack)", hy: "Լավաշ (տուփ)" },
    urgency: "today", byTime: "13:00", onShelf: 10, backroom: 20, suggested: 15, aisle: 1,
    spot: { en: "Bakery wall · Shelf 2", hy: "Հացի պատ · դարակ 2" },
    why: [{ key: "runsOut", params: { time: "13:00" } }],
  },
  {
    id: "t6", sku: "BEV-101", emoji: "💧", name: { en: "Still water (1.5L)", hy: "Ջուր (1,5 լ)" },
    urgency: "today", byTime: "16:00", onShelf: 24, backroom: 120, suggested: 48, aisle: 7,
    spot: { en: "Pallet", hy: "Պալետ" },
    why: [{ key: "hot" }],
  },
  {
    id: "t7", sku: "CHS-200", emoji: "🧀", name: { en: "Cheese (300g)", hy: "Պանիր (300 գ)" },
    urgency: "today", byTime: "17:00", onShelf: 5, backroom: 9, suggested: 8, aisle: 3,
    spot: { en: "Fridge 3 · Shelf B", hy: "Սառնարան 3 · դարակ B" },
    why: [{ key: "fast" }],
  },
  {
    id: "t8", sku: "DRY-020", emoji: "☕", name: { en: "Coffee (250g)", hy: "Սուրճ (250 գ)" },
    urgency: "today", byTime: "18:00", onShelf: 12, backroom: 36, suggested: 24, aisle: 11,
    spot: { en: "Shelf D", hy: "Դարակ D" },
    why: [{ key: "promo" }],
  },
];

/** Tasks the "backend" sends later (used by the demo button). */
export const INCOMING_TASKS: ShelfTask[] = [
  {
    id: "n1", sku: "DAI-010", emoji: "🍶", name: { en: "Kefir (1L)", hy: "Կեֆիր (1 լ)" },
    urgency: "urgent", byTime: "12:30", onShelf: 6, backroom: 30, suggested: 20, aisle: 3,
    spot: { en: "Fridge 1 · Shelf B", hy: "Սառնարան 1 · դարակ B" },
    why: [{ key: "runsOut", params: { time: "12:30" } }],
  },
  {
    id: "n2", sku: "BEV-201", emoji: "🧃", name: { en: "Orange juice (1L)", hy: "Նարնջի հյութ (1 լ)" },
    urgency: "today", byTime: "16:00", onShelf: 10, backroom: 24, suggested: 16, aisle: 7,
    spot: { en: "Shelf C", hy: "Դարակ C" },
    why: [{ key: "hot" }],
  },
  {
    id: "n3", sku: "FRZ-010", emoji: "🍦", name: { en: "Ice cream (1L)", hy: "Պաղպաղակ (1 լ)" },
    urgency: "today", byTime: "17:00", onShelf: 4, backroom: 18, suggested: 12, aisle: 12,
    spot: { en: "Freezer 2 · Shelf A", hy: "Սառցախցիկ 2 · դարակ A" },
    why: [{ key: "hot" }],
  },
];

/** Common reasons for "Couldn't do" (text lives in i18n under cant.reasons.*) */
export const REASON_IDS = ["noStock", "full", "notFound", "blocked", "damaged", "noTime", "other"] as const;
export type ReasonId = (typeof REASON_IDS)[number];
