# Retail Intelligence — Demo UI

> This file is loaded automatically at the start of every Claude Code session.
> It is the single source of truth for project context. **Keep it up to date**
> whenever scope, decisions, or progress change.

## What this project is

An **interactive, fully mocked demo UI** of our Retail Intelligence product, built
to show our **first client** (a supermarket chain) what the product offers.
The goal is to let the client click through and *explore* the product's
capabilities — not to build a production system.

- **No real backend, no real data.** Everything is mocked (generated or static
  JSON) but must look realistic and internally consistent (same stores, SKUs,
  suppliers, dates across all screens).
- **Hosted on GitHub** (repo: `vzakaryan/retail-intelligence`), deployed as a
  static site (GitHub Pages) so the client can open a link.
- **Visual direction** comes from reference screenshots the user provides.
  Approved target design: `docs/design-references/approved/` (see below).

## The product: deep analytics for supermarket chains

Core modules (each will likely become a section/page in the demo):

1. **Demand forecasting & out-of-stock (OOS)**
   - Demand forecasting model per store / SKU.
   - Tracks out-of-stock products.
   - Recommends replenishment quantities.
   - Shows what was missed in a past period (lost sales due to OOS).
   - Shows KPI improvement vs. previous period(s).
2. **Online order fulfillment**
   - Problem: online orders often don't match live on-shelf availability.
   - Product identifies SKUs that usually stock out and generates
     recommendations so the local store manager can focus on refilling shelves
     from the warehouse/backroom before online orders fail.
3. **Excess inventory (overstock)**
   - Current availability per store per SKU.
   - Helps reduce unnecessary inventory and shorten turnover time
     (days of inventory / stock turnover).
4. **Write-offs**
   - Expired, spoiled, and damaged products; trends and root causes.
5. **Supplier efficiency**
   - Supplier performance (e.g. fill rate, on-time delivery, lead time).
6. **Promotions & recommendations**
   - Promotion performance and recommendations.
7. **More modules TBD** — the user will add them over time; record them here.

## Product principles for the MVP (IMPORTANT — keep the demo realistic)

These come from the user's feedback; the client may reject anything that
assumes automation they don't have.

1. **Primary user = the local store manager.** Default view is *one store*
   ("My store today"): numbers, tasks and suggestions at store level, in plain
   language. **Secondary user = head office / area manager** (they buy the
   product): one chain view to compare stores, see results and see how well
   managers act on suggestions.
2. **Semi-automated helper, not automation.** The client still runs most
   processes manually (ordering, shelf refills, markdowns). The product
   **suggests**; the human **decides and acts outside the system**.
   - Never show buttons like "Create order", "Create transfer", or anything
     implying an ERP/supplier integration.
   - Use human-in-the-loop actions: **Accept / Change / Skip** a suggestion,
     **Mark done** a task, **Download order sheet (Excel)**, **Print list**,
     **Mark as sent to supplier**, **Log call**.
   - Always explain *why* a number is suggested (simple, transparent math:
     expected sales + safety stock − in store − on the way).
   - Feedback loop: skipped/changed suggestions ask for a reason; history shows
     past suggestions vs. what happened. This builds trust.
   - Value story: track task completion and KPI improvement since adoption.
3. **Geography: Yerevan only for now.** 12 stores across Yerevan districts.
   Map = schematic Yerevan district map (not Armenia regions).

### Mock world (keep consistent across all screens)
- Chain: "My Supermarket Chain" (client name TBD), 12 stores in Yerevan.
- Personas: **Anna M., manager of store 03 — Komitas Ave, Arabkir** (avatar "AM",
  primary user); **Davit S., Operations, head office** (avatar "DS", chain view).
- **Store naming (user feedback): never show "#03"-style codes.** A store is
  shown by its street name with the district ("Komitas Ave, Arabkir"); the
  number appears only as a small grey badge (`StoreBadge`) in lists. Use
  `useStoreLabel()` (`name` / `district` / `full`) — don't build names by hand.
- Stores (number · name · district): 01 Mashtots Ave · Kentron, 02 Tumanyan St ·
  Kentron, 03 Komitas Ave · Arabkir, 04 Baghramyan Ave · Arabkir, 05 Gai Ave ·
  Nor Nork, 06 Vilnius St · Nor Nork, 07 Raffi St · Malatia-Sebastia,
  08 Bagratunyats Ave · Shengavit, 09 Erebuni St · Erebuni, 10 Tevosyan St (HY Թևոսյան փողոց) ·
  Davtashen, 11 Khudyakov St · Avan, 12 Halabyan St · Ajapnyak. (No stores in
  Kanaker-Zeytun, Nork-Marash, Nubarashen.)
- Suppliers — **fictional Armenian-style brands chosen by the user** (not real
  companies, because the demo rates them, e.g. one is "Unreliable"):
  Katnashkharh Dairy / Կաթնաշխարհ (id `dairyco`), Arevi Farm / Արևի Ֆերմա
  (`agrieggs`, eggs), Zov Water / Զով Ջուր (`bevco`, drinks), Hatseni / Հացենի
  (`freshbake`, bread), Agrovita / Ագրովիտա (`groceryhub`, dry goods),
  Polaris Food / Պոլարիս Ֆուդ (`coldfoods`, frozen). Internal ids kept
  unchanged. Keep suppliers fictional on the public site; real product names
  are OK (no logos, no negative claims tied to a real brand).
- "Today" in the demo = Tue, Nov 10.

## Working agreement (IMPORTANT)

- Work **step by step**. After each step is implemented, **stop, summarize what
  was done, propose the next step, and wait for the user's confirmation** before
  moving on. The user may modify the proposed next step.
- Don't expand scope beyond the confirmed step.
- After each completed step, update the **Progress log** below.
- Commit/push only when the user asks.

## Decisions

| Topic | Decision | Status |
|---|---|---|
| Hosting | Public GitHub repo + GitHub Pages: https://vzakaryan.github.io/retail-intelligence/ | Live |
| Data | 100% mocked, consistent across screens | Agreed |
| Tech stack | React 19 + TS + Vite 7, Tailwind 4, React Router 7 (hash), react-i18next, Recharts, Lucide | **Agreed 2026-11-10** |
| Client name / branding | — | TBD |
| Target design | `docs/design-references/approved/` (18 screens) | **Approved 2026-11-10** |
| Repo layout | Two separate apps in `apps/manager-web/` and `apps/stocker-app/` (npm workspaces) | **Done 2026-12-01** |
| Language | English + Armenian, EN / Հայ switch in the top bar (remembered per browser) | **Done 2026-11-10** |

## Codebase (how the app is built)

- **Two apps, two folders (npm workspaces, since Step 24):** `apps/manager-web/` (the
  web demo described below) and `apps/stocker-app/` (the stocker mobile prototype, see
  "Stocker app"). They share no code on purpose. **Every `src/...` path in this section
  is relative to `apps/manager-web/`.** `docs/` stays at the repo root.
- Run: `npm install` (root, once) then `npm run dev:manager` →
  http://localhost:5173/retail-intelligence/ or `npm run dev:stocker` →
  http://localhost:5174/retail-intelligence/stocker/. `npm run build` type-checks and
  builds both (each into its own `dist/`). Deploy: push to `main` →
  `.github/workflows/deploy.yml` builds both and publishes one Pages site: manager at
  `/retail-intelligence/`, stocker at `/retail-intelligence/stocker/`.
- Pinned to stable majors on purpose (Vite 7, React Router 7, TS 5.9, i18next 25,
  lucide-react 0.x) — newer majors exist but are avoided for demo stability.
- **`src/app/features.ts` — MVP switches.** The deployed demo shows only the MVP
  (see Step 22). Hidden modules and sections stay in the code; flip a flag there to
  bring one back, or open the demo with `?full=1` (`?full=0` to leave) to see
  everything for that browser tab. Use `pageOn(id)` / `sectionOn(id)` when adding links
  or cards that point at a module. Full pre-MVP version: git tag `full-version-v1`.
- `src/app/navigation.ts` — single source for sidebar items, routes, badges, and
  whether a screen's design is `approved` or `planned`. Add new screens here.
- `src/app/DemoContext.tsx` — selected store. `src/app/useScope.ts` — "chain"
  on head-office routes (`/stores`), else "store"; drives top bar + persona.
- `src/data/world.ts` — the mocked world (stores, KPIs, districts, suppliers,
  managers, `DEMO_NOW`). All numbers come from here; keep consistent with
  `docs/design-references/approved/`.
- `src/i18n/locales/en.json` — all UI text. `hy.json` empty for now (falls back
  to English); the Հայ switch is disabled until translated. Mock-data text uses
  `Localized {en, hy?}` + `useLocalized()`.
- `src/lib/format.ts` — locale-aware number / % / AMD / pp / date formatters.
- Design tokens live in `src/index.css` (`@theme`), copied from
  `docs/design-references/approved/src/styles.css`.
- Pages not built yet render `src/pages/PlaceholderPage.tsx`.
- **Integrations page** (`src/pages/integrations/`, route `#/integrations`, sidebar group
  "Data"): the data-loader demo merged from `master` — pick a source, Discover → Map fields
  → Preview → Reconcile → Schedule (simulated sync). `engine.ts` is the original mock engine,
  moved unchanged (`// @ts-nocheck`, typed via `types.ts`); the UI is rebuilt with our
  components. The old standalone URL `/integrations/` redirects to it.

## Stocker app (new client direction, Step 24)

**Name (chosen by the user, 2026-12-01): "Retail Intelligence" + product line
"Shelf Assistant" / «Դարակների օգնական».** The brand name is never translated; the
product line is (`login.title` / `login.product`). Browser tab:
"Retail Intelligence · Shelf Assistant". In prose and code comments it may still be called
"the stocker app" (folder `apps/stocker-app/`).

**Logo (from the user, 2026-12-01):** purple price tag with a white "R" and a tag hole,
colour **#4A2AEB** (logo only; the app's primary stays #5B3FE0). The user's PNG is
`docs/brand/logo-original.png`; the traced vector is `docs/brand/logo.svg` (+
`logo-white.svg` for dark backgrounds, `logo-512.png`). In the app: `src/components/Logo.tsx`
(same paths; login screen, tablet side rail, profile footer). App icons in
`apps/stocker-app/public/`: `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` (180,
white background), `icon-192/512.png`, `icon-maskable-512.png` (Android, logo inside the
safe zone), and `manifest.webmanifest` ("Shelf Assistant" on the home screen, standalone).

The client asked for **a mobile app that only shows tasks to the person who fills the
shelves**, with a **personal login**. When the backend decides a shelf needs checking, a
task card arrives; the stocker swipes it like a dating app. Prototype in
`apps/stocker-app/` (mock data only, same Komitas Ave world and products as the manager
demo). On a real phone or tablet it fills the screen; on a computer it sits in a
**phone or tablet frame** with a Phone / Tablet switch above it (`DeviceFrame`,
remembered in `ri-stocker-frame`). The frame is a CSS size container: layouts switch to
the tablet version at ≥768px frame width with Tailwind `@3xl:` classes (tab bar → side
rail, second column). Never use `@3xl:` inside the swipe card (it is its own container).

- **Login:** employee ID + PIN. The ID decides the view: **1042 = Aram H., shelf stocker**
  (`STOCKER`, `src/data/tasks.ts`), **2001 = Anna M., store manager** (`MANAGER`,
  `src/data/team.ts`); demo chips on the login screen fill them in. **The demo always
  opens on the login page** (user's choice, 2026-12-01) so the client sees the logo and
  picks a role; nothing about the session is stored. The real app would be a one-time
  login like Instagram; the "you stay signed in" lines were removed from the demo
  (user, 2026-12-01) because they contradicted the login-first start.
- **Swipe right / Done button → quantity sheet:** how many units went on the shelf.
  The number starts at the system's **suggestion** (labelled "Suggested: N", editable,
  "Use suggested" chip); 0 is not allowed (use Couldn't do). A soft note shows when the
  entered number is above the backroom count.
- **Swipe left / Couldn't do button → reason sheet:** common reasons (no stock in the
  backroom, shelf already full, can't find the product, shelf blocked, damaged/expired,
  not enough time) or "Other" with free text. Wording is "Couldn't do", not "Won't do"
  (no blame; the task is personal and logged).
- **Swipe up / Later button:** card goes to the end of the list, marked "Postponed"
  (not in the user's original idea; added so a busy person doesn't have to lie).
- **Undo** (button, toast, desktop keys Backspace/Z) and visible Done / Couldn't do /
  Later buttons next to the swipe (gloves, one hand, accessibility). Desktop keys:
  ← → ↑.
- Tabs: **Tasks** (card stack, progress, empty state with day stats), **History**
  (outcomes with qty vs suggested or reason, Reopen), **Me** (profile, EN/Հայ, demo
  tools: send a new task, start the day again, sign out).
- Each card shows: urgency + "by HH:MM", product, SKU, location (aisle + spot), on shelf /
  in backroom / suggested to add, and "why now" lines (online orders, runs out by,
  selling faster, promotion, "system shows 0 in backroom"). The cola task shows a
  stale-stock case (backroom 0) on purpose.
- Armenian is the default; same i18n pattern (`src/i18n/locales/en.json` + `hy.json`,
  every new string in both).
- **Design = "Blend A" (approved 2026-12-01):** Night shift layout (story-style progress
  bar, big emoji with purple glow, big numbers, glowing lime Done, big quantity number)
  on the light purple app. Purple = the app; **lime (`--color-lime` #C8F25A) only for Done
  and "suggested"**; red = couldn't do / overdue, amber = later. Card radius 30px.
  Mockups: `docs/design-proposals/stocker/v5a-blend-light.png` (+ `m1-manager-view`,
  `t1-tablet`); rejected options v1–v4 and v5b are in the same folder.
- **Manager view (same app):** tabs **Team · Alerts · Me**.
  - Team today: "Needs your attention" (top 3 alerts), team totals (tasks done, done on
    time, couldn't do), people worst first with stacked progress bars; tap → person page
    (tablet: list and person side by side).
  - Person: Call / Send reminder, done · couldn't · overdue · on-time %, today's tasks
    (added vs suggested, reason, "N min late"), weekly on-time bars vs team average 85%.
  - Alerts: Open / Resolved; rules in `src/app/useTeam.ts`: **overdue** (open past its
    time; manager "now" = `MANAGER_NOW` 12:40), **not started** (didn't open the app),
    **same product couldn't-do twice** (likely wrong stock count). Actions: Remind
    (Aram then sees a banner in his app), Call, **Reassign** (moves the tasks; the new
    person gets them as urgent, due in 30 min, "Your manager gave you this task"), Mark as
    checked. Plus "Why tasks weren't done · this week".
  - **Live link:** all state is shared (`StockerContext`), so what you do as Aram shows
    for Anna after Sign out → Sign in (Aram's row is marked LIVE), and tasks reassigned
    to Aram appear in his card stack. Other people (Lilit K., Tigran A., Gor M., Mane S.)
    are static mock data in `src/data/team.ts`. Team task ids are `lk-1`, `ta-1`, …;
    Aram's are `t1`…`t8` and `n1`… — **keep task ids unique across people**.
  - On-time % = tasks done by their time ÷ tasks due by now (couldn't-do excluded).
- **Decided by the user (2026-12-01):**
  - **Manager uses the same app.** When a store manager logs in, the UI switches to a
    manager view: **alerts** when a person didn't do their work (overdue / not started /
    repeated "couldn't do"), and **performance + done tasks for each person** who fills
    shelves. (The manager web demo in `apps/manager-web/` stays as it is.)
  - **Devices: personal phones (Android or iOS) or tablets** — the layout must work on
    both; no shared handhelds.
  - **Design direction:** Night shift (v1) but lighter → **Blend A** (built, see above).
- **Not decided / not built:** how tasks are assigned between several stockers, whether
  a manager reviews tasks before they go out, offline use, photo proof. What the backend
  knows is only as good as the client's data (daily sales, no shelf-level stock), so a
  task really means "probably empty, go look".

## Language / i18n

- **Both English and Armenian are live; Armenian is the default** for new
  visitors (`DEFAULT_LANGUAGE` in `src/i18n/index.ts`). EN / Հայ switch in the
  top bar; the choice is remembered per browser (`localStorage` key `ri-lang`).
- All UI text lives in `src/i18n/locales/en.json` and `hy.json` (same keys;
  missing hy keys fall back to English). **Every new string must be added to
  both files.** Plural keys (`_one` / `_other`) must exist in hy too.
- Armenian wording uses **retail / accounting terms, not literal translations**:
  դուրսգրում (write-off), պահուստային պաշար (safety stock), ավելցուկային
  պաշարներ (overstock), ապրանքի բացակայության ռիսկ (stockout risk), պահեստ (backroom),
  ապրանքի առկայություն (shelf availability), չիրացված վաճառք (lost sales),
  ակցիա (promotion), զեղչ (markdown), պատվերների հավաքում (order picking), պատվերների
  առաջարկներ (order suggestions), տ.կ. (percentage points).
  **Menu / page names approved by the user:** Ապրանքներ և պահանջարկ (group),
  Ապրանքի բացակայության ռիսկ, Պատվերների առաջարկներ, Պաշարների կարգավիճակ
  (group), Ավելցուկային պաշարներ, Ժամկետանց ապրանքներ (Expiry & write-offs).
  **More user-approved terms:** Խանութի մենեջեր (store manager; «մենեջեր», not
  «կառավարիչ»), Չիրացված վաճառք (lost sales; "(գնհ.)" = estimate), Ուշացումների
  պատճառով կորուստներ (cost of late deliveries), Կատարված (completed online
  orders), Բացակա ապրանքներ (missing items), Կարող են ունենալ բացակա ապրանքներ
  (may be incomplete), Ապրանքներ ռիսկային գոտում (products at risk), Հանքային ջուր
  (sparkling water), Եգիպտացորեն (cornflakes).
  Third round (approved): Պահուստային պաշար, Ապրանքի առկայություն, Պատվերների
  հավաքում, Կլրացվի … պատվերով, Վաճառքի մենեջեր, Պաշարը բավարար է (օր),
  Գնումների մենեջեր, Արդարացված / Չարդարացված, «Լավ» button, Զեղչերով խնայված,
  Երեկոյան զեղչ հացաբուլկեղենի համար, Ջուր (still water), Թևոսյան փողոց.
  Decided vs still-open items: `docs/translation-review.md`. Punctuation: «»
  quotes, «։» full stop, «՞» on the stressed vowel for questions. Variables are
  placed so they need no case endings (e.g. «{{supplier}}» մատակարարին,
  Լրացնել դարակը՝ {{product}}). "X of Y" is written «Y-ից X-ը».
- Mock-data names are `Localized { en, hy }` (stores, districts, products,
  suppliers, managers, reps). Use `useLocalized()` in components or `pick()` /
  `supplierName()` / `initials()` from `src/lib/names.ts`.
- **Numbers, money and dates for Armenian are formatted by hand** in
  `src/lib/format.ts` (many browsers have no hy-AM locale data and silently
  fall back to US English): decimal comma, narrow space for thousands
  ("1 234,5"), money "1,42 մլն ֏" / "310 հազ. ֏", dates "երեքշաբթի, նոյեմբերի 10"
  (month in the genitive, then day — approved by the user).
- Layouts are checked for longer Armenian text: sidebar labels wrap, table
  headers wrap, tooltips open toward the page.

## Design references

### Approved target design (SOURCE OF TRUTH — build to match these)

Approved by the user on 2026-11-10 (01–06, 07–10, 11–14, 15–18). Files in `docs/design-references/approved/`.
The HTML/CSS mockup source is in `approved/src/` (`styles.css` holds the design
tokens: colors, radii, type sizes) — reuse it when building the real app.

| File | Screen | User | Key content |
|---|---|---|---|
| `01-my-store-today.png` | My store today (home) | Store manager | 4 store KPIs (this week vs last week), today's tasks with Mark done / Print, online orders at risk, "your results so far", products that may run out today |
| `02-orders-to-place.png` | Order suggestions (list) | Store manager | 3-step "how it works" strip; orders grouped Due today / Coming up / Placed · waiting for delivery; one action per row |
| `03-order-review.png` | One order, step 1: Review quantities | Store manager | Breadcrumb, stepper (Review → Place → Done), needs-review list with quantity box, Why?, Accept / Accept all; reviewed items collapsed; Next disabled until all reviewed |
| `04-order-why-suggestion.png` | "Why?" drawer | Store manager | Transparent math (expected sales + safety stock − in store − on the way), daily sales chart with stockout day, past suggestions vs outcome, Accept / change |
| `05-order-place.png` | One order, step 2: Place the order | Store manager | Final order list; Download Excel / Copy as text / Print; "I've placed the order with <supplier>" + what happens next |
| `06-all-stores-yerevan.png` | All stores · Yerevan | Head office | **Superseded in step 21:** compare stores / managers (sales growth, out-of-stock, write-offs %, extra stock %, acted on, impact), map by measure, adoption vs impact chart, what the platform brought |
| `07-stockout-risk.png` | Stockout risk | Store manager | KPIs (OOS rate, lost sales, sales at risk today, recovered sales — changed in step 15), full-width "products that may run out" grouped Today / Tomorrow with one next step each, OOS-rate trend before vs. with the product, biggest misses last week |
| `08-stockout-product-drawer.png` | Stockout product panel | Store manager | Why it may run out (plain sentence), on shelf / backroom / expected, what-if stock chart, manual steps (refill, call supplier, ask nearby store) → add to today's tasks |
| `09-online-orders.png` | Online orders | Store manager | KPIs, full-width "prepare before picking" checklist, today's delivery slots with at-risk counts, often-missing products with fixes |
| `10-online-orders-slot-drawer.png` | Delivery slot panel | Store manager | Orders at risk in a slot, which fix resolves them, substitute suggestion + "customer contacted" |
| `11-overstock.png` | Overstock | Store manager | KPIs (extra stock value, days of stock vs target, products overstocked, extra stock expiring), full-width "products with too much stock" with one action each, days of stock by category vs target, extra stock value trend |
| `12-overstock-product-drawer.png` | Overstock product panel | Store manager | Why there's too much (plain sentence), sold vs delivered chart, steps: move to another store, order less (order suggestions), promotion |
| `13-expiry-writeoffs.png` | Expiry & write-offs | Store manager | KPIs (write-offs, expiring soon, write-off rate, saved by markdowns), full-width "expiring soon" grouped by day with will-sell / at-risk, write-offs by reason, weekly trend |
| `14-expiry-product-drawer.png` | Expiry product panel | Store manager | Units likely thrown away, normal vs markdown sales chart, steps: markdown (existing task), move to another store, order 0 |
| `15-suppliers.png` | Suppliers | Store manager | KPIs (on time, in full, late deliveries, cost of late deliveries), supplier table least reliable first, recent deliveries, AgriEggs vs others on-time trend |
| `16-supplier-drawer.png` | Supplier panel | Store manager | Late/short summary + cost, last 8 deliveries chart, steps: log call, keep extra safety stock (order-suggestion setting), copy summary for head office |
| `17-promotions.png` | Promotions | Store manager | **Superseded in step 20:** suggested promotions (send to head office / approve / reject) + past promotions found in till data |
| `18-promotion-drawer.png` | Promotion panel | Store manager | **Superseded in step 20:** suggestion panel with the math (normal vs promo units, discount cost, net) + past-promotion panel |

Shell (all screens): **left sidebar** with grouped modules (My store today ·
Stock & demand · Inventory health · Partners & sales · Head office), top bar
with store selector, product search, EN / Հայ switch, notifications, user.

### Original inspiration (from the user — superseded)

Files in `docs/design-references/original/`. The user liked the look but found
them too busy; they also assumed chain-level, automated workflows. Use only for
visual inspiration — the approved designs above win on any conflict (e.g. the
top nav was replaced by a sidebar).

| File | Screen | Key content |
|---|---|---|
| `01-executive-overview.png` | Executive Overview | 5 KPI cards, weekly lost sales + availability chart, store comparison, alerts, top risk SKUs, recommended actions |
| `02-store-performance.png` | Store Performance | KPIs, Armenia map by region, branch ranking, alerts, single-store drill-down |
| `03-replenishment-planner.png` | Replenishment Planner | Filters, KPIs, high-priority products, recommendations table, product panel, 14-day forecast, store coverage |

### Design rules learned from the originals

**Keep:**
- Logo "Retail Intelligence — for Supermarket Chains", icons, notifications, user avatar
  (navigation itself moved to a left sidebar in the approved design).
- **Page header**: big title + one-line subtitle, filters/period selector on the right.
- **KPI cards**: icon, label with info tooltip, big value, delta "vs. prior period".
- **Semantic delta colors by meaning, not direction**: red = bad, green = good
  (e.g. Revenue at Risk ▲ is red; Write-offs ▼ is green).
- **Palette**: white/very light gray background, **purple primary** (~#5B3FE0)
  for active nav, primary buttons, charts; soft red/green/amber/blue for status.
- Pill badges for risk %, categories, coverage days; product thumbnails in tables.
- **Insight → action pattern**: alerts and recommendations with clear CTAs
  (Create Order, Create Transfer, Contact Supplier). This is the core story.
- Lucide-style outline icons; rounded cards (~12px radius), subtle borders.
- Context: Armenia, 24 stores (Yerevan, Gyumri, Vanadzor…), currency AMD.

**Change (make it less busy):**
- **One main question per screen.** At most ~4 KPI cards in a row and
  **max 2 content columns** on desktop (references use 3 dense columns).
- **Progressive disclosure**: show a summary first; details (product
  recommendation, store drill-down, explanation text) open in a **side drawer
  or detail page** on click instead of being always visible.
- **Tables**: ~5–6 columns by default, more via expand/row details; generous
  row height; right-aligned numbers; sortable columns.
- **Less color noise**: KPI cards white/neutral with color only on the icon and
  delta (references tint every card background). Use color to signal status, not decoration.
- **Readable type**: body ≥14px, KPI values large, clear hierarchy, more
  whitespace between sections.
- **Fewer, clearer charts**: one message per chart, direct labels, avoid
  dual-axis charts where a simpler view works.
- **Smooth UX**: instant mocked responses, subtle transitions, skeleton states,
  hover tooltips, clickable rows linking between modules (e.g. alert → SKU → store).
- **Consistent mock data** across screens (the references contradict each other,
  e.g. Store #03 availability is 97.9% on one screen and 98.6% on another).

## Progress log

- **Step 1 (2026-11-10):** Created `CLAUDE.md` (agent context) and `README.md`
  (human overview) to persist project context across sessions.
- **Step 2a (2026-11-10):** Added 3 design references, documented what to keep
  and what to simplify, recorded the language/i18n requirement. Tech stack
  proposed, awaiting approval.
- **Step 2b (2026-11-10):** User asked to agree on the look before building.
  Created 4 mockups in `docs/design-proposals/` (HTML in `src/`, rendered
  PNGs via headless Chrome): executive overview, store performance,
  replenishment planner, and the planner with its product detail drawer open. Key changes:
  left sidebar with grouped modules (instead of the top nav, so 9+ modules fit),
  max 4 KPIs and 2 columns, merged alerts and actions into "Needs your attention",
  details in a side drawer, EN/Հայ switch in the top bar. **Awaiting user approval**;
  once approved, move the PNGs to `docs/design-references/` as the target design.
- **Step 2c (2026-11-10):** Redesigned after feedback (store-manager first,
  semi-automated, Yerevan only). New mockups in `docs/design-proposals/`:
  `01-my-store-today`, `02-order-suggestions`, `03-order-suggestion-explained`
  (drawer with the math behind a suggestion), `04-all-stores-yerevan` (head office,
  schematic district map, "suggestions acted on" adoption metric). Removed all
  automated actions.
- **Step 2d (2026-11-10):** User found the order-suggestions screen confusing
  (stacked supplier tabs + status tabs; unclear "Mark as sent"). Redesigned as a
  two-level flow: **Order suggestions list** (orders sorted by deadline: due today /
  coming up / placed, plus a 3-step "how it works" strip) → **one order** with a
  stepper: 1 Review quantities (needs-review list first, reviewed collapsed,
  "Why?" drawer) → 2 Place the order (download Excel / copy text / print, then
  "I've placed the order with <supplier>") → 3 Done. Current mockups:
  `01-my-store-today`, `02-orders-to-place`, `03-order-review`,
  `04-order-why-suggestion`, `05-order-place`, `06-all-stores-yerevan`.
- **Step 2e (2026-11-10):** **User approved the 6 designs.** Moved them (with HTML
  source) to `docs/design-references/approved/`; the client's originals moved to
  `docs/design-references/original/`. `docs/design-proposals/` removed.
  Next proposed step: confirm tech stack, then build the app shell.
- **Step 3 (2026-11-10):** Tech stack agreed. Built the **app shell**: Vite +
  React + TS + Tailwind project, design tokens, Inter/Noto Sans Armenian fonts,
  i18n (English, Armenian switch disabled), locale formatters, mock world
  (12 Yerevan stores, districts, suppliers, managers), sidebar with grouped nav
  and badges, top bar with store / head-office selector, language switch, user;
  responsive (off-canvas menu on small screens); placeholder pages for all routes;
  GitHub Pages workflow. Verified locally (build + click-through desktop/mobile).
  First commit `43d1acc` pushed to `main` (2026-11-10). Pages was blocked while
  the repo was private (plan limit), so **the user made the repo public** and
  Pages was enabled with GitHub Actions as source.
  **Live demo: https://vzakaryan.github.io/retail-intelligence/** (auto-deploys on
  every push to `main`). Note: the repo is public — never commit client names,
  real data or secrets.
- **Step 4 (2026-11-10):** Built **My store today** (`src/pages/today/`) to match
  `approved/01-my-store-today.png`. Data in `src/data/today.ts` (Store #03
  hand-crafted; other stores derived deterministically) + `src/data/products.ts`.
  Interactive: Mark done / Log call / un-tick tasks (state in `DemoContext`,
  memory only — reload resets the demo), progress + sidebar badge update live,
  refilled products turn green in "Online orders" and "may run out" table,
  Show more tasks, This week / Last 4 weeks switch, Review → Order suggestions,
  Print today's list. Shared UI added in `src/components/ui/` (KpiCard, Pill,
  Tag, Button, IconTile, InfoTip, Progress, Segmented, ProductThumb).
  Small deviation from the mockup: the period dropdowns became one
  This week / Last 4 weeks switch.
- **Step 5 (2026-11-10):** Built the **Order suggestions** flow
  (`src/pages/orders/`) matching approved 02–05. Routes: `/orders` (list),
  `/orders/:orderId` (1 Review), `/orders/:orderId/place` (2 Place),
  `/orders/:orderId/done` (3 Done / view a placed order). Data:
  `src/data/orders.ts` (suggested = expected + safety − in store − on the way;
  Store #03 hand-crafted: DairyCo 14 lines with 6 pre-reviewed, FreshBake,
  BevCo, placed AgriEggs (late) + BevCo; other stores derived) and prices in
  `products.ts`. State in `DemoContext` (line reviews, placed orders, "how it
  works" dismissed) via `useOrders`/`useOrder`. Interactions: edit qty,
  Accept / Accept all, changed qty asks a reason (dialog), Why? drawer with
  calculation + daily sales chart (Recharts) + past suggestions, reviewed list
  with Edit, Next disabled until all reviewed, Download order sheet (CSV that
  opens in Excel), Copy as text, Print, "I've placed the order" → Done.
  Placing an order completes its "Review the … order" task on My store today;
  Log call on a late order completes the call task; sidebar badges update.
- **Step 6 (2026-11-10):** Built **All stores · Yerevan** (`src/pages/stores/`)
  matching approved 06. Chain KPIs computed from `STORES` (`chainKpis`,
  deltas in `CHAIN_DELTAS`), clickable schematic district tile map (filters
  the table), "stores that act on suggestions do better" insight
  (`adoptionInsight`, threshold `HIGH_ADOPTION_PCT` = 85), sortable ranking
  table (lowest availability first), Export (CSV), click a store → its
  "My store today". `fmtAmd(v, { fixed: true })` for aligned table amounts.
  **All 6 approved screens are now built.** Remaining modules (Stockout risk,
  Online orders, Overstock, Expiry & write-offs, Suppliers, Promotions,
  Settings, Help) are placeholders — their designs must be agreed first.
- **Step 6b (2026-11-10):** Fixes from user review: district names kept inside
  map tiles (Nubarashen spans 2 columns, safe wrapping); store names changed
  from "#03 Arabkir – Komitas" to "Komitas Ave, Arabkir" with a number badge.
- **Step 7 (2026-11-10):** Mockups for the next two modules in
  `docs/design-proposals/` (HTML in `src/`, PNGs rendered with headless Chrome):
  `07-stockout-risk`, `08-stockout-product-drawer`, `09-online-orders`,
  `10-online-orders-slot-drawer`. Layout rule applied: the main action table is
  full width; secondary cards sit side by side below (avoids cramped columns).
  **Approved** by the user and moved to `design-references/approved/`.
- **Step 8 (2026-11-10):** Built **Stockout risk** (`src/pages/stockouts/`,
  data `src/data/stockouts.ts`) and **Online orders** (`src/pages/online/`,
  data `src/data/online.ts`) matching approved 07–10.
  - Stockout risk: 3 / 7-day switch, rows grouped Today / Tomorrow / In 2–3 days
    / Later this week, product drawer with plain-language reason, what-if stock
    chart and steps (existing task, log call, add task, covered by order → link).
  - Online orders: Today / Tomorrow switch, "prepare before picking" checklist,
    delivery slots (at-risk counts update live), slot drawer (best fix,
    substitute + "customer contacted"), often-missing with "Add to tasks".
  - **One task per suggestion:** suggestions on these screens map to tasks on
    "My store today" via `useTaskActions` (`find` / `add` / `complete`) with
    deterministic ids (`newTaskId`) or a link to an existing task (e.g. the eggs
    refill). Added tasks live in `DemoContext.addedTasks`; contacted customers
    in `contactedOrders`. New task kinds: askStore, askSupplier, moveToShelf,
    setAside, weekendAside.
  Remaining placeholders: Overstock, Expiry & write-offs, Suppliers, Promotions,
  Settings, Help (designs to be agreed first).
- **Step 9 (2026-11-10):** Mockups for **Overstock** and **Expiry & write-offs**
  in `docs/design-proposals/`: `11-overstock`, `12-overstock-product-drawer`,
  `13-expiry-writeoffs`, `14-expiry-product-drawer`. Same layout rule (full-width
  action table, two cards below), same "one next step + panel with manual
  steps" pattern; mock world extended with dry-goods / frozen products
  (fictional suppliers GroceryHub, ColdFoods). **Approved** and filed in
  `design-references/approved/`.
- **Step 10 (2026-11-10):** Built **Overstock** (`src/pages/overstock/`, data
  `src/data/overstock.ts`) and **Expiry & write-offs** (`src/pages/expiry/`,
  data `src/data/expiry.ts`) matching approved 11–14.
  - Overstock: category filter, KPIs computed from rows (extra value, count,
    expiring extra stock → link to Expiry), table by extra value, days of stock
    by category vs target, extra-value trend, product panel (reason, sold vs
    delivered chart, steps).
  - Expiry: 3 / 7-day switch, rows grouped Today / Tomorrow / In 2 / In 3 days /
    Later, will-sell and at-risk value, handled rows in green, reasons card,
    write-off trend, product panel (normal vs markdown sales, steps).
  - Shared: `StepList` / `StepsFooter` (`src/pages/stockouts/StepList.tsx`) used by
    all product panels; new step kind `orderLess` (links to the supplier order);
    new task kinds sendToStore, promotion, frontOfShelf; `BeforeAfterChart` and
    `HBar` UI components; `fmtAmd(v, { thousands: true })` for table columns.
  - The same suggestion is one task across screens (e.g. yogurt markdown and
    "move 10 yogurt to Baghramyan Ave" on Overstock, Expiry and My store today).
  Overstock KPIs now come from the rows (AMD 0.41M across 10 products) rather
  than the mockup's illustrative AMD 3.4M / 18 products.
  Remaining placeholders: Suppliers, Promotions, Settings, Help.
- **Step 11 (2026-11-10):** Mockups for **Suppliers** and **Promotions** in
  `docs/design-proposals/`: `15-suppliers`, `16-supplier-drawer`,
  `17-promotions`, `18-promotion-drawer`. Suppliers: on-time / in-full / late /
  cost of late deliveries, supplier table (least reliable first), recent
  deliveries, AgriEggs vs others trend; panel with call, extra safety stock,
  copy summary for head office. Promotions: promotions are **set by head
  office**, the store prepares — coming-up table with "Ready?" steps, running
  now, did past promotions pay off; panel with expected uplift chart and
  get-ready steps (order +160 milk already in DairyCo suggestion, price tags
  task, clear fridge space). **Approved** and filed in `design-references/approved/`.
- **Step 12 (2026-11-10):** Built **Suppliers** (`src/pages/suppliers/`, data
  `src/data/suppliers.ts`) and **Promotions** (`src/pages/promotions/`, data
  `src/data/promotions.ts`) matching approved 15–18. **All 6 product modules
  are now built.**
  - Suppliers: KPIs computed from supplier rows, table least reliable first,
    recent deliveries, worst supplier vs others trend; supplier panel with
    log call / ask-for-earlier-delivery task, **"keep 1 extra day of safety
    stock"** (`DemoContext.extraSafety`) which really raises that supplier's
    order suggestions (`useOrders` → `extraSafety` on each line, shown in the
    review reason and the Why? calculation), and "Copy" summary for head office.
  - Promotions: set by head office; coming-up table with live readiness
    (`usePromoReadiness`: order-suggestion steps count as done, task steps when
    ticked off), running now, did past promotions pay off; panel with uplift
    chart and get-ready steps. New step kinds `orderExtra` and `note`; new task
    kind `clearSpace`; `existing` steps may have no product (price tags task).
  Remaining placeholders: Settings, Help.
- **Step 13 (2026-11-10):** **Armenian translation** done (`hy.json`, 811 strings,
  checked key-by-key and placeholder-by-placeholder against `en.json`) with
  retail terminology; Armenian names for stores, districts, products, managers;
  suppliers renamed to fictional Armenian-style brands; hand-made Armenian
  number / money / date formatting; layout fixes for longer text. Switch is
  live and remembered per browser.
- **Step 13b (2026-11-10):** User's terminology corrections applied to menu,
  page titles and related links/text (see "Menu / page names approved" above).
- **Step 13c (2026-11-10):** Suppliers renamed to the user's chosen names (see
  Mock world). One-word names get a two-letter badge from their first letters.
- **Step 13d (2026-11-10):** User's second round of Armenian corrections applied
  everywhere the same term appears; 43 remaining uncertain phrases listed in
  `docs/translation-review.md` for a native speaker to confirm.
- **Step 13e (2026-11-10):** Third round of Armenian corrections (15 items) applied
  everywhere, incl. «հազ.» for thousands and «նոյեմբերի 10» dates. Review list
  split into "Still open" and "Decided".
- **Step 14 (2026-11-15): UX pass — My store today** (agreed with the user point by point,
  then built). Working mode from now on: go page by page; agree the changes, then ask
  before building and again before commit/deploy.
  - **Key numbers:** two labelled rows of 4. Sales: Net sales, Average basket,
    Receipts, Online share of sales. Stock: Out-of-stock rate, Estimated lost sales,
    Excess inventory (+ days of stock vs target), Write-offs. Change vs previous
    period only (user rejected sparklines). Stock cards link to their module page.
    Sales totals live in `DayKpis.sales {now, prev}` (`src/data/today.ts`).
    `KpiCard` (all pages): dark semibold title, optional `sub` line and `to` link;
    2 per row with no icon on phones.
  - **Tasks:** open tasks only, sorted by time, 5 visible + "Show all"; Mark done
    removes the row with an Undo bar; done tasks folded into "N done today".
  - **Online orders today:** 4 numbers (orders + slots, may have missing items
    (live), complete in full, online sales); whole card opens Online orders.
  - **Your results so far** (name kept): headline **Estimated impact of using the
    product** = recovered sales + write-offs avoided, counted **since the store's
    go-live** (`Store.goLive` in `world.ts`, Komitas Ave = Sep 14; others Aug 24 –
    Oct 12). Before → this week rows: OOS rate, lost sales/week, write-offs/week,
    excess inventory (not added to the total: freed cash, not profit), online
    complete, suggestions acted on. No forecast accuracy. Math in
    `src/data/impact.ts`, derived from the Stockout / Expiry / Overstock trend charts,
    whose "before" weeks now follow each store's go-live (`trendWeeksBefore`).
- **Step 15 (2026-11-15): UX pass — Stockout risk.** Key numbers changed (rest of the
  page unchanged, approved by the user): Out-of-stock rate, Lost sales this week,
  **Sales at risk today** (today's expected sales the shelf can't cover × product
  value, with product count and the part fixable from the backroom; updates live
  when a refill task is done) and **Recovered sales this week** (same method as
  "Your results so far", `recoveredWeek` in `impact.ts`). Removed "products at risk"
  and forecast accuracy (data fields dropped). The OOS change now comes from the same
  number as My store today; store 03's trend tweaked so the chart agrees (−0.9 pp).
- **Step 16 (2026-11-15): UX pass — Order suggestions: closing the loop.** The page still
  shows **only suggested orders** (user's choice; no "log an outside order").
  - Placing an order asks **"Check delivery on"** (Tomorrow / In 2 days / Pick a date),
    pre-filled from the order's scheduled delivery — no exact delivery date needed.
  - List sections: Due today · Coming up · **Needs your check** (check day reached) ·
    **Placed · waiting** ("Check on …", small Received) · **Received · last 7 days**
    (folded, Undo). The "how it works" strip became a **How it works** button + panel
    (incl. the line "orders not confirmed within 7 days close automatically" — text
    only, no logic, because the demo date never moves).
  - **Received** opens "Did everything arrive?": all arrived / some items short (edit
    received qty per line) / not yet. **Not yet** moves the check to tomorrow; after 2
    it suggests calling. Order page has 4 steps (Review · Place · Placed · Received) and
    shows ordered vs received.
  - My store today: task **"Did the <supplier> order arrive?"** (kind `checkDelivery`)
    with Received / Not yet / Log call / "Some items short?". Arevi Farm's old
    "call about the late delivery" task became this task; Log call still creates the
    shared `callSupplier` task (`callRef` in `pages/orders/shared.tsx`), so Stockout
    risk and Suppliers stay in sync. Orders placed in the demo with a check day of
    today get the task too. State: `placedOrders[id].checkOn`, `receipts`, `snoozes`
    in `DemoContext`.
  - **Later ideas (agreed, not built):** quality check on receiving (expiry, cold chain,
    damage); per-supplier usual delivery time in Settings; receiving by staff other
    than the manager; feeding received deliveries into Suppliers → recent deliveries.
- **Step 17 (2026-11-15): UX pass — Online orders.** "Often missing" is what the client
  cares about most, so the page now leads with it.
  - Key numbers: **Orders with missing items** (5.9%, "7 of 119 · 94.1% delivered
    complete" — reverse of My store today's "complete"), **Lost online sales** (week,
    items missing), **Orders at risk today** ("6 of 38", live), **Online sales this week**.
  - **Often missing** moved to the top, full width: missing in orders (4 weeks), lost
    online sales, why, suggested fix, Add to tasks; sorted by lost sales.
  - **Prepare before picking** is synced: today's prep items are tasks on My store today
    (`useTasks` adds them with `newTaskId`, linked ones like the eggs refill aren't
    repeated); tomorrow's items keep "Add to tasks". The Today / Tomorrow switch now
    lives on this card only.
  - Delivery slots + slot panel + "customer contacted" removed (cola order #4830 is
    now fixed by the cola set-aside task; substitute stays as a hint). Replaced by
    **Why items go missing** (causes, share, lost sales, links to Stockout risk /
    Suppliers / Order suggestions / Expiry) and a **before vs with the product trend**
    of % orders with missing items (`StoreOnline.reasons`, `.trend`).
- **Step 18 (2026-11-19): UX pass — Overstock.**
  - Category tabs → **dropdown** ("All categories (10)", only categories with extra
    stock, with counts). It filters the key numbers, table and category chart; the
    trend stays store-wide.
  - Key numbers: Extra stock value · **Share of stock that's extra** (9.0% = AMD 0.41M of
    AMD 4.6M; `StoreOverstock.stockValue` per category) · **Extra stock cleared this
    week** (AMD 45K before the demo + live: rows with a completed step add the moved
    units' value, or all extra) · Expiring extra stock. Removed days of stock and
    products overstocked (`daysOfStock`, `countDelta`, `categories` dropped).
  - "Days of stock by category" → **Extra stock by category** (AMD + product count,
    largest first; clicking a bar sets the dropdown). Per-product days vs target stay
    in the table and the product panel.
  - My store today's Excess inventory card now shows "9.0% of all stock" instead of
    days of stock.
  - **"Less stock, same sales"** strip under the extra-stock trend (user's idea): whole
    store, before you started vs this week — extra stock (−33%), out-of-stock rate
    (−2.6 pp), weekly net sales (+4%). Proves less stock didn't cost sales. Uses
    `getImpact` (+ new `results.netSalesBefore` in `today.ts`); `BeforeAfterChart` got a
    `footer` slot.
- **Step 19 (2026-11-20): Chart labels + Suppliers.**
  - Chart x-axis dates: `fmtChartDate` (Armenian "17.08", English "Aug 17"),
    `TwoLineTick` breaks labels in two ("This / week"); narrow trend charts show every
    other date and value. Checked on all pages and panels at desktop / tablet / phone.
  - Overstock category filter is a shared `Dropdown` ("Category: All", no counts).
  - Suppliers: 3 key numbers (On time with "9 of 68 deliveries late", In full, **Cost of
    late and short deliveries** — renamed because it always included short ones);
    "Late deliveries" card removed. "On-time deliveries, by week" replaced by **Cost of
    supplier problems, by supplier** (AMD bars split late / short, `lateShare` per
    supplier, click opens the supplier panel). Arevi Farm stays the unreliable supplier
    (user decided not to swap with Katnashkharh Dairy).
- **Step 20 (2026-11-20): Promotions redesigned.** The client has **no digital promotion
  setup**, so nothing is typed in:
  - **Suggested promotions** are generated from extra stock (Overstock), slow sellers and
    demand peaks (e.g. New Year juice). Flow: **Send to head office** (copies a summary
    for email / Viber) → **Approved / Rejected** (reason dialog); a store that decides
    itself just clicks Approve. Approving adds the store's task (same task as on
    Overstock, so olive oil / ice cream stay in sync). Head office is "most likely" the
    decider — unconfirmed. State: `DemoContext.promoDecisions`.
  - The weekend dairy promotion is a suggestion **already approved by head office on
    Nov 6**, which keeps the price-tag task and the +160 milk order line meaningful.
  - **Past promotions** are **found in the till data** (sold below the regular price):
    lift, extra sales, discount cost, paid off or not; panel with normal vs promo chart.
    Needs the client's **regular price list per product** (to add to the client data
    requirements docs).
  - Key numbers: **Extra stock promotions could clear** (AMD 165K, 4 suggestions; drops as
    they're decided) · Extra sales this week (running promos found in till data) · Paid
    off (4 of 6, last 3 months). Removed: coming up / running now / readiness.
  - Expiry markdowns stay on Expiry & write-offs (store-level), not here.
- **Step 21 (2026-11-20): All stores (head office) redesigned** to compare store managers
  and show the platform's value. Stays at 12 stores (user dropped the 30-store idea).
  - Key numbers (value last, as asked): Net sales (4 weeks) · Out-of-stock rate (vs before
    go-live) · Suggestions acted on (+ stores below 70%) · **Value the platform brought**
    (sum of every store's "Your results so far", AMD 40.8M since Aug 24).
  - **Compare stores** table: sales growth, out-of-stock, write-offs % of sales, extra stock
    %, acted on, impact since start (+ per week); cells coloured vs chain average with
    fixed margins (`compareTone` in `src/data/storeCompare.ts`); sortable, default impact
    per week; chain average row; Export CSV; click opens the store.
  - District map coloured by a chosen measure (impact / sales growth / out-of-stock);
    **"Acting on suggestions pays off"** scatter (acted on vs impact per week, ≈1.4× for
    85%+ stores); **"What the platform brought"** chain before → now.
  - Mock data: derived stores' improvement now scales with adoption
    (`adoptionFactor`, `wasteFactor` in `world.ts`), so stores that act on more
    suggestions show bigger drops in out-of-stock / write-offs and less extra stock.
    Store 03 unchanged. Availability ranking, `chainKpis`, `CHAIN_DELTAS` removed.
- **Step 22 (2026-11-26): MVP cut for the first client meeting.** The client is far from
  technology (they track only daily / average sales), and the full demo was too much
  and looked too finished for "built in 2 weeks". Agreed with the user:
  - **Shown:** My store today, Stockout risk, Order suggestions, Online orders (client
    cares about it), Expiry & write-offs. **Hidden:** Overstock, Suppliers, Promotions,
    All stores / head office (incl. the store-selector entry), Settings, Help, top-bar
    search and notifications.
  - **Inside kept pages:** My store today shows one row of 4 numbers (Net sales,
    Out-of-stock rate, Lost sales, Write-offs) and no "Your results so far"; the
    "before vs with the product" trend charts are hidden (Stockout risk, Online orders,
    Expiry); orders stop at Review → Place → Placed (no delivery check / receiving,
    no "Did the order arrive?" task; a placed order whose delivery day passed shows
    "N days late"); links to hidden pages are removed. Small "MVP" label under the logo.
  - All switches in `src/app/features.ts`; `?full=1` shows the full version; git tag
    `full-version-v1` = state before the cut. New i18n keys (en + hy): `app.mvp`,
    `orders.how.2.textMvp`, `orders.order.subtitleDelivery`, `orders.done.deliveryOn`.
  - Client presentation (Slides artifact, English, 10 slides) rebuilt around the MVP,
    with a "What comes next" slide listing the hidden modules.
  - Online orders: "Orders at risk today" key number hidden (`onlineAtRisk`) — both of
    its numbers are estimates; replaced there by **Online orders yesterday** (store 03:
    41, "3 had missing items"; `StoreOnline.yesterday`) — facts only. Yesterday, not today,
    because the demo clock is 11:00 and picking starts at 12:00. My store today's online
    card is unchanged. Needs the client's delivered online orders with missing items
    (add to data requirements).
- **Step 23 (2026-11-26): Client colours tried and rejected.** The user asked to try the
  client's logo colours (green `#1E7842`, red `#DC0023`) in the demo and the deck. A green
  theme and a green copy of the Armenian deck were built, and the user **preferred the
  current purple look**. The theme code was removed (never deployed); keep purple. The
  Armenian deck stays simplified (shorter text, no all-caps headers, 2×2 card grids).
- **Step 24 (2026-12-01): New client direction — stocker mobile app (prototype).** After
  talking to the client, they want a mobile app that shows tasks only to the shelf
  stocker (personal one-time login), swiped like a dating app: done → enter quantity,
  couldn't do → pick or write a reason. Agreed: Undo + visible buttons, a third "Later"
  option, "Couldn't do" wording, quantity prefilled **as a suggestion**. Repo split into
  `apps/manager-web/` (existing demo, moved unchanged with `git mv`) and
  `apps/stocker-app/` (new); root `package.json` now has npm workspaces
  (`dev:manager`, `dev:stocker`, `build`, `typecheck`); deploy workflow publishes both
  (stocker under `/stocker/`); `.claude/launch.json` has both dev servers. Built the
  prototype end to end (login, swipe stack, quantity and reason sheets, history,
  profile, Armenian + English) and verified in the browser at phone and desktop sizes.
  Not committed or deployed yet.
- **Step 25 (2026-12-01): Stocker app redesign + manager view + tablets.** User found the
  first design weak. Round 1: four directions (`docs/design-proposals/stocker/v1–v4`);
  user liked **v1 Night shift** but asked for lighter colours blended with the current
  app. Round 2: Blend A (light) / Blend B (dark card), manager view and tablet mockups;
  user picked **Blend A**. Built: Blend A styling everywhere, role from login (stocker /
  manager), manager Team / Person / Alerts screens with Remind / Call / Reassign / Mark as
  checked, live link between the two roles, tablet layouts (side rail, two columns,
  "Up next" list), Phone / Tablet frame switch on desktop, all text in EN + HY. Verified
  in the browser: phone and tablet frames, a touch phone without frame, both roles,
  swipe, reassign to Aram, Armenian. Not committed or deployed yet.
- **Step 26 (2026-12-01): Name and logo.** Named **Retail Intelligence · Shelf Assistant**
  («Դարակների օգնական»). User's logo traced to SVG and checked against the original by
  overlay; favicon, iOS / Android icons and web manifest added, so "Add to Home Screen"
  shows the logo and "Shelf Assistant". The demo now always opens on the login page
  (no stored session). Manager web demo: logo in the sidebar (its own copy,
  `src/components/ui/Logo.tsx`), favicon and iPhone icon from the same files.

## Independent ingestion pilot

See [data_loader](data_loader/README.md) for the isolated Python ingestion backend. The static demo remains fully mocked. Keep customer data, credentials and snapshots outside the repository.
- **Step 27 (2026-12-18): Integrations page in our UI.** Merged `master` into `main`
  (fast-forward: `data_loader/` Python ingestion pilot, `examples/1c/`, and a standalone
  integrations demo in `public/integrations/`). That page had its own dark-teal sidebar,
  green buttons and English-only text, so it was rebuilt as a React page inside the manager
  app (our sidebar, purple tokens, cards, stepper like the order flow, EN + HY). Same five
  steps and behaviour; the mock engine is reused as is. `features.ts` → `integrations: true`.
  Old `/integrations/` links redirect to `#/integrations`. Source names (North Market,
  Market Foods, Express Grocer) kept from master.
