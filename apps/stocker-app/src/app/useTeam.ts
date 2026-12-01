import { useMemo } from "react";
import { MANAGER_NOW, MEMBERS, toMin, type AlertKind, type Member, type MemberId } from "@/data/team";
import type { Localized } from "@/data/tasks";
import { isOverdue, useStocker, type AlertSnapshot, type Task } from "./StockerContext";

export type MemberStatus = "overdue" | "notStarted" | "cant" | "onTrack" | "allDone";

export interface MemberStats {
  member: Member;
  tasks: Task[];
  total: number;
  done: number;
  cant: number;
  open: number;
  overdue: Task[];
  /** Done on time ÷ tasks that were due by now (couldn't-do not counted); null if nothing was due yet */
  onTime: number | null;
  onTimeCount: number;
  dueCount: number;
  status: MemberStatus;
}

export interface Alert extends AlertSnapshot {
  tone: "red" | "grey" | "amber";
  tasks: Task[];
  maxLate: number;
}

const ORDER: Record<MemberStatus, number> = { overdue: 0, notStarted: 1, cant: 2, onTrack: 3, allDone: 4 };
const NOW = toMin(MANAGER_NOW);

function stats(member: Member, all: Task[]): MemberStats {
  const tasks = all.filter((t) => t.assignee === member.id);
  const done = tasks.filter((t) => t.status === "done");
  const cant = tasks.filter((t) => t.status === "cant").length;
  const open = tasks.filter((t) => t.status === "open").length;
  const overdue = tasks.filter(isOverdue);
  const dueCount = tasks.filter((t) => t.status !== "cant" && (t.status === "done" || toMin(t.byTime) <= NOW)).length;
  const onTimeCount = done.filter((t) => t.at && toMin(t.at) <= toMin(t.byTime)).length;
  const started = member.opened || done.length + cant > 0;
  const status: MemberStatus = !started ? "notStarted" : overdue.length ? "overdue" : cant ? "cant" : open === 0 ? "allDone" : "onTrack";
  return {
    member, tasks, total: tasks.length, done: done.length, cant, open, overdue,
    onTime: dueCount ? Math.round((onTimeCount / dueCount) * 100) : null, onTimeCount, dueCount, status,
  };
}

/** Team numbers and alerts for the manager, computed from the live demo state. */
export function useTeam() {
  const { allTasks, resolved } = useStocker();
  return useMemo(() => {
    const people = MEMBERS.map((m) => stats(m, allTasks)).sort(
      (a, b) => ORDER[a.status] - ORDER[b.status] || b.overdue.length - a.overdue.length || a.member.name.en.localeCompare(b.member.name.en),
    );
    const done = people.reduce((n, p) => n + p.done, 0);
    const total = people.reduce((n, p) => n + p.total, 0);
    const cant = people.reduce((n, p) => n + p.cant, 0);
    const due = people.reduce((n, p) => n + p.dueCount, 0);
    const onTime = people.reduce((n, p) => n + p.onTimeCount, 0);

    const handled = new Set(resolved.map((r) => r.id));
    const alerts: Alert[] = [];
    for (const p of people) {
      if (p.status === "notStarted") {
        const openTasks = p.tasks.filter((t) => t.status === "open");
        if (openTasks.length) alerts.push({ id: `notStarted:${p.member.id}`, kind: "notStarted", memberId: p.member.id, count: openTasks.length, tone: "grey", tasks: openTasks, maxLate: 0 });
      } else if (p.overdue.length) {
        const maxLate = Math.max(...p.overdue.map((t) => NOW - toMin(t.byTime)));
        alerts.push({ id: `overdue:${p.member.id}:${p.overdue.map((t) => t.id).join(",")}`, kind: "overdue", memberId: p.member.id, count: p.overdue.length, tone: "red", tasks: p.overdue, maxLate });
      }
    }
    // The same product couldn't be filled twice or more today → probably the stock count is wrong
    const byProduct = new Map<string, Task[]>();
    for (const t of allTasks.filter((x) => x.status === "cant")) byProduct.set(t.sku, [...(byProduct.get(t.sku) ?? []), t]);
    for (const [sku, list] of byProduct) {
      if (list.length < 2) continue;
      const last = [...list].sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""))[list.length - 1];
      alerts.push({ id: `repeat:${sku}`, kind: "repeat", memberId: last.assignee, count: list.length, product: last.name as Localized, tone: "amber", tasks: list, maxLate: 0 });
    }
    const toneOrder = { red: 0, grey: 1, amber: 2 };
    const open = alerts.filter((a) => !handled.has(a.id)).sort((a, b) => toneOrder[a.tone] - toneOrder[b.tone] || b.count! - a.count!);

    return {
      people,
      kpis: { done, total, cant, onTime: due ? Math.round((onTime / due) * 100) : null },
      alerts: open,
      statsOf: (id: MemberId) => people.find((p) => p.member.id === id)!,
    };
  }, [allTasks, resolved]);
}

export const kindTone = (k: AlertKind) => (k === "overdue" ? "red" : k === "notStarted" ? "grey" : "amber");
export const minutesLate = (t: Task) => NOW - toMin(t.byTime);
