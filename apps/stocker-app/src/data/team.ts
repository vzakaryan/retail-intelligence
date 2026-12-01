import type { Localized, ReasonId, ShelfTask } from "./tasks";

/**
 * The shelf team of store 03 (Komitas Ave) for the manager view.
 * Aram H. is the stocker persona — his tasks come live from the stocker side,
 * so what you do as Aram shows up here. Everyone else is static mock data.
 */

export type MemberId = "ah" | "lk" | "ta" | "gm" | "ms";

export interface Member {
  id: MemberId;
  name: Localized;
  initials: string;
  shift: string;
  /** Shift start (24h) */
  start: string;
  area: Localized;
  /** Opened the app today */
  opened: boolean;
  /** Done on time %, the three weeks before this one (oldest first) */
  pastOnTime: [number, number, number];
}

export type TaskStatus = "open" | "done" | "cant";

export interface TeamTask extends ShelfTask {
  assignee: MemberId;
  status: TaskStatus;
  qty?: number;
  reasonId?: ReasonId;
  note?: string;
  /** Time it was answered (24h) */
  at?: string;
  /** Answer order, for history */
  seq?: number;
}

/** "Now" in the manager view (the stocker side runs earlier in the morning). */
export const MANAGER_NOW = "12:40";
export const TEAM_AVG_ON_TIME = 85;
export const PAST_WEEKS: Localized[] = [
  { en: "Oct 19", hy: "19.10" },
  { en: "Oct 26", hy: "26.10" },
  { en: "Nov 2", hy: "02.11" },
];

export const MANAGER = {
  id: "2001",
  pin: "1234",
  name: { en: "Anna M.", hy: "Աննա Մ." } as Localized,
  initials: "AM",
};

export const MEMBERS: Member[] = [
  { id: "ah", name: { en: "Aram H.", hy: "Արամ Հ." }, initials: "AH", shift: "09:00–17:00", start: "09:00", area: { en: "Aisles 1, 3, 7, 11", hy: "Շարքեր 1, 3, 7, 11" }, opened: true, pastOnTime: [80, 85, 88] },
  { id: "lk", name: { en: "Lilit K.", hy: "Լիլիթ Կ." }, initials: "LK", shift: "09:00–17:00", start: "09:00", area: { en: "Aisles 3–4 · dairy", hy: "Շարքեր 3–4 · կաթնամթերք" }, opened: true, pastOnTime: [84, 81, 72] },
  { id: "ta", name: { en: "Tigran A.", hy: "Տիգրան Ա." }, initials: "TA", shift: "09:00–17:00", start: "09:00", area: { en: "Aisles 1–2, 10–11", hy: "Շարքեր 1–2, 10–11" }, opened: false, pastOnTime: [91, 88, 86] },
  { id: "gm", name: { en: "Gor M.", hy: "Գոռ Մ." }, initials: "GM", shift: "08:00–16:00", start: "08:00", area: { en: "Aisles 3, 5–7 · drinks", hy: "Շարքեր 3, 5–7 · ըմպելիքներ" }, opened: true, pastOnTime: [86, 89, 87] },
  { id: "ms", name: { en: "Mane S.", hy: "Մանե Ս." }, initials: "MS", shift: "08:00–14:00", start: "08:00", area: { en: "Aisles 1 and 3", hy: "Շարքեր 1 և 3" }, opened: true, pastOnTime: [93, 95, 94] },
];

const L = (en: string, hy: string): Localized => ({ en, hy });

function tt(
  id: string, assignee: MemberId, sku: string, emoji: string, name: Localized, byTime: string, aisle: number, spot: Localized,
  s: { status: TaskStatus; qty?: number; suggested: number; at?: string; reasonId?: ReasonId; onShelf?: number; backroom?: number; urgent?: boolean; seq?: number },
): TeamTask {
  return {
    id, assignee, sku, emoji, name, byTime, aisle, spot,
    urgency: s.urgent ? "urgent" : "today",
    onShelf: s.onShelf ?? 4, backroom: s.backroom ?? s.suggested + 10, suggested: s.suggested,
    why: [{ key: "runsOut", params: { time: byTime } }],
    status: s.status, qty: s.qty, at: s.at, reasonId: s.reasonId, seq: s.seq,
  };
}

const fridge = (n: number, shelf: string) => L(`Fridge ${n} · Shelf ${shelf}`, `Սառնարան ${n} · դարակ ${shelf}`);
const shelf = (x: string) => L(`Shelf ${x}`, `Դարակ ${x}`);

/** Everyone's tasks except Aram's (his come from INITIAL_TASKS). */
export const TEAM_TASKS: TeamTask[] = [
  // Lilit K. — 4 done, 1 couldn't, 3 overdue
  tt("lk-1", "lk", "EGG-006", "🥚", L("Eggs (6-pack)", "Ձու (6 հատ)"), "10:30", 3, fridge(2, "A"), { status: "done", qty: 24, suggested: 24, at: "09:40", seq: 1 }),
  tt("lk-2", "lk", "DAI-030", "🥛", L("Tan (1L)", "Թան (1 լ)"), "11:00", 3, fridge(1, "D"), { status: "done", qty: 18, suggested: 20, at: "10:05", seq: 2 }),
  tt("lk-3", "lk", "DAI-003", "🥛", L("Milk 1.5% (1L)", "Կաթ 1,5% (1 լ)"), "11:00", 3, fridge(1, "B"), { status: "cant", suggested: 24, at: "10:30", reasonId: "noStock", backroom: 0, seq: 3 }),
  tt("lk-4", "lk", "DAI-021", "🥣", L("Matsun (500g)", "Մածուն (500 գ)"), "11:30", 3, fridge(3, "A"), { status: "done", qty: 12, suggested: 15, at: "11:10", seq: 4 }),
  tt("lk-5", "lk", "CRM-010", "🥛", L("Cream 10% (500ml)", "Սերուցք 10% (500 մլ)"), "12:00", 4, fridge(4, "B"), { status: "done", qty: 10, suggested: 10, at: "11:35", seq: 5 }),
  tt("lk-6", "lk", "BUT-100", "🧈", L("Butter (200g)", "Կարագ (200 գ)"), "12:00", 4, fridge(4, "A"), { status: "open", suggested: 16, urgent: true }),
  tt("lk-7", "lk", "CTG-030", "🥣", L("Cottage cheese (400g)", "Կաթնաշոռ (400 գ)"), "12:15", 4, fridge(4, "C"), { status: "open", suggested: 12 }),
  tt("lk-8", "lk", "CHS-310", "🧀", L("Lori cheese (300g)", "Լոռի պանիր (300 գ)"), "12:30", 4, fridge(5, "A"), { status: "open", suggested: 10 }),
  // Tigran A. — hasn't opened the app
  tt("ta-1", "ta", "DRY-010", "🫒", L("Olive oil (1L)", "Ձիթապտղի յուղ (1 լ)"), "11:30", 10, shelf("B"), { status: "open", suggested: 8, urgent: true }),
  tt("ta-2", "ta", "DRY-040", "🍝", L("Pasta (500g)", "Մակարոն (500 գ)"), "12:00", 10, shelf("D"), { status: "open", suggested: 20 }),
  tt("ta-3", "ta", "DRY-030", "🌽", L("Cornflakes (500g)", "Եգիպտացորեն (500 գ)"), "12:30", 11, shelf("A"), { status: "open", suggested: 12 }),
  tt("ta-4", "ta", "BRD-010", "🍞", L("Bread (rye, 500g)", "Տարեկանի հաց (500 գ)"), "14:00", 1, L("Bakery wall · Shelf 1", "Հացի պատ · դարակ 1"), { status: "open", suggested: 15 }),
  tt("ta-5", "ta", "BRD-030", "🥖", L("Matnakash (500g)", "Մատնաքաշ (500 գ)"), "15:00", 1, L("Bakery wall · Shelf 3", "Հացի պատ · դարակ 3"), { status: "open", suggested: 18 }),
  tt("ta-6", "ta", "BRD-040", "🥐", L("Croissant", "Կրուասան"), "16:00", 2, shelf("A"), { status: "open", suggested: 24 }),
  // Gor M. — 6 done, couldn't fill Milk 2.5% twice
  tt("gm-1", "gm", "BEV-005", "🥤", L("Cola (0.5L)", "Կոլա (0,5 լ)"), "10:00", 7, shelf("B"), { status: "done", qty: 24, suggested: 24, at: "09:30", seq: 1 }),
  tt("gm-2", "gm", "BEV-110", "💧", L("Sparkling water (1L)", "Հանքային ջուր (1 լ)"), "11:00", 7, shelf("C"), { status: "done", qty: 18, suggested: 20, at: "09:55", seq: 2 }),
  tt("gm-3", "gm", "DAI-002", "🥛", L("Milk 2.5% (1L)", "Կաթ 2,5% (1 լ)"), "11:00", 3, fridge(1, "C"), { status: "cant", suggested: 30, at: "10:10", reasonId: "noStock", backroom: 84, seq: 3 }),
  tt("gm-4", "gm", "BEV-202", "🧃", L("Apple juice (1L)", "Խնձորի հյութ (1 լ)"), "12:00", 6, shelf("A"), { status: "done", qty: 12, suggested: 12, at: "10:40", seq: 4 }),
  tt("gm-5", "gm", "BEV-310", "🧋", L("Iced tea (1L)", "Սառը թեյ (1 լ)"), "13:00", 6, shelf("B"), { status: "done", qty: 10, suggested: 12, at: "11:20", seq: 5 }),
  tt("gm-6", "gm", "BEV-401", "⚡", L("Energy drink (0.25L)", "Էներգետիկ ըմպելիք (0,25 լ)"), "14:00", 5, shelf("A"), { status: "done", qty: 16, suggested: 16, at: "11:45", seq: 6 }),
  tt("gm-7", "gm", "DAI-002", "🥛", L("Milk 2.5% (1L)", "Կաթ 2,5% (1 լ)"), "12:30", 3, fridge(1, "C"), { status: "cant", suggested: 30, at: "11:50", reasonId: "noStock", backroom: 84, seq: 7 }),
  tt("gm-8", "gm", "YOG-002", "🥣", L("Yogurt (500g)", "Յոգուրտ (500 գ)"), "13:00", 3, fridge(2, "C"), { status: "done", qty: 8, suggested: 10, at: "12:05", seq: 8 }),
  tt("gm-9", "gm", "BEV-301", "🍋", L("Lemonade (1L)", "Լիմոնադ (1 լ)"), "15:00", 6, shelf("C"), { status: "open", suggested: 12 }),
  // Mane S. — all done
  tt("ms-1", "ms", "BRD-004", "🍞", L("Bread (white, 600g)", "Սպիտակ հաց (600 գ)"), "09:30", 1, L("Bakery wall · Shelf 2", "Հացի պատ · դարակ 2"), { status: "done", qty: 40, suggested: 40, at: "08:50", seq: 1 }),
  tt("ms-2", "ms", "BRD-050", "🥯", L("Buns (6-pack)", "Բուլկի (6 հատ)"), "10:00", 1, L("Bakery wall · Shelf 4", "Հացի պատ · դարակ 4"), { status: "done", qty: 12, suggested: 12, at: "09:20", seq: 2 }),
  tt("ms-3", "ms", "CHS-320", "🧀", L("Chanakh cheese (300g)", "Չանախ պանիր (300 գ)"), "11:00", 3, fridge(3, "C"), { status: "done", qty: 9, suggested: 10, at: "10:20", seq: 3 }),
  tt("ms-4", "ms", "EGG-030", "🥚", L("Eggs (30-pack)", "Ձու (30 հատ)"), "12:00", 3, fridge(2, "D"), { status: "done", qty: 6, suggested: 6, at: "11:00", seq: 4 }),
];

export type AlertKind = "overdue" | "notStarted" | "repeat";
export type ResolveHow = "reminded" | "called" | "reassigned" | "checked";

/** A handled alert, kept for the Resolved tab. */
export interface ResolvedAlert {
  id: string;
  kind: AlertKind;
  memberId: MemberId;
  count?: number;
  product?: Localized;
  how: ResolveHow;
  at: string;
}

/** Alerts the manager handled earlier today, before the demo starts. */
export const EARLIER_RESOLVED: ResolvedAlert[] = [
  { id: "e1", kind: "overdue", memberId: "ms", count: 1, how: "reminded", at: "10:15" },
  { id: "e2", kind: "repeat", memberId: "gm", product: L("Eggs (30-pack)", "Ձու (30 հատ)"), how: "checked", at: "09:40" },
  { id: "e3", kind: "overdue", memberId: "gm", count: 2, how: "reassigned", at: "09:05" },
];

/** Reasons given earlier this week (today's are added live). */
export const WEEK_REASONS: Partial<Record<ReasonId, number>> = { noStock: 6, full: 4, noTime: 3, notFound: 2, damaged: 1 };

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
