import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from "react";
import { INCOMING_TASKS, INITIAL_TASKS, STOCKER, type ReasonId } from "@/data/tasks";
import { MANAGER_NOW, TEAM_TASKS, toMin, type AlertKind, type MemberId, type ResolveHow, type ResolvedAlert, type TeamTask } from "@/data/team";
import type { Localized } from "@/data/tasks";

/**
 * All demo state lives here, for both roles, so the manager view shows what the
 * stocker just did. Memory only: a reload starts the day again.
 */

export type Role = "stocker" | "manager";
export type Task = TeamTask;

/** Where a card was when it was released, so it can fly off from there. */
export interface From {
  x: number;
  y: number;
  r: number;
}
export type Dir = "right" | "left" | "up";

export interface ToastData {
  id: number;
  key: string;
  params?: Record<string, string | number>;
  /** Adds the person's name as {{name}} when shown */
  memberId?: MemberId;
  undoable: boolean;
}

interface Exit {
  nonce: number;
  task: Task;
  dir: Dir;
  from: From;
}

type StackEntry = { type: "done" | "cant" | "later"; taskId: string };

interface State {
  /** Everyone's tasks; Aram's open ones are ordered by `queue` */
  tasks: Task[];
  queue: string[];
  postponed: Record<string, number>;
  stack: StackEntry[];
  /** Stocker demo clock, minutes after midnight */
  minutes: number;
  seq: number;
  incoming: number;
  nonce: number;
  exit: Exit | null;
  toast: ToastData | null;
  resolved: ResolvedAlert[];
  /** Manager sent this person a reminder */
  reminded: Partial<Record<MemberId, boolean>>;
}

export interface AlertSnapshot {
  id: string;
  kind: AlertKind;
  memberId: MemberId;
  count?: number;
  product?: Localized;
}

type Act =
  | { type: "done"; taskId: string; qty: number }
  | { type: "cant"; taskId: string; reasonId: ReasonId; note?: string }
  | { type: "later"; taskId: string; from: From }
  | { type: "undo" }
  | { type: "reopen"; taskId: string }
  | { type: "newTask" }
  | { type: "reset" }
  | { type: "clearExit"; nonce: number }
  | { type: "clearToast"; id: number }
  | { type: "dropToast" }
  | { type: "dismissReminder" }
  | { type: "notify"; key: string; memberId?: MemberId }
  | { type: "resolve"; alert: AlertSnapshot; how: ResolveHow }
  | { type: "reassign"; alert: AlertSnapshot; from: MemberId; to: MemberId };

const ME = STOCKER.memberId;
const ZERO: From = { x: 0, y: 0, r: 0 };
const START_MINUTES = 10 * 60 + 20;

const rank = (t: Task) => (t.urgency === "urgent" ? 0 : 1);
const sortQueue = (tasks: Task[]) => [...tasks].sort((a, b) => rank(a) - rank(b) || a.byTime.localeCompare(b.byTime));

export function fmtClock(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Open and past its time, seen from the manager's "now". */
export const isOverdue = (t: Task) => t.status === "open" && toMin(t.byTime) < toMin(MANAGER_NOW);

const init = (): State => {
  const mine: Task[] = INITIAL_TASKS.map((t) => ({ ...t, assignee: ME, status: "open" }));
  return {
    tasks: [...mine, ...TEAM_TASKS],
    queue: sortQueue(mine).map((t) => t.id),
    postponed: {},
    stack: [],
    minutes: START_MINUTES,
    seq: 100,
    incoming: 0,
    nonce: 0,
    exit: null,
    toast: null,
    resolved: [],
    reminded: {},
  };
};

const reopened = (t: Task): Task => ({ ...t, status: "open", qty: undefined, reasonId: undefined, note: undefined, at: undefined, seq: undefined });

function reducer(s: State, a: Act): State {
  const byId = (id: string) => s.tasks.find((t) => t.id === id);
  const patch = (id: string, f: (t: Task) => Task) => s.tasks.map((t) => (t.id === id ? f(t) : t));
  switch (a.type) {
    case "done":
    case "cant": {
      const task = byId(a.taskId);
      if (!task || !s.queue.includes(a.taskId)) return s;
      const at = fmtClock(s.minutes);
      const nonce = s.nonce + 1;
      const seq = s.seq + 1;
      const tasks = patch(a.taskId, (t) =>
        a.type === "done" ? { ...t, status: "done", qty: a.qty, at, seq } : { ...t, status: "cant", reasonId: a.reasonId, note: a.note, at, seq },
      );
      return {
        ...s,
        tasks,
        seq,
        queue: s.queue.filter((id) => id !== a.taskId),
        stack: [...s.stack, { type: a.type, taskId: a.taskId }],
        minutes: s.minutes + 3,
        nonce,
        exit: { nonce, task, dir: a.type === "done" ? "right" : "left", from: ZERO },
        toast: a.type === "done" ? { id: nonce, key: "toast.done", params: { count: a.qty }, undoable: true } : { id: nonce, key: "toast.cant", undoable: true },
      };
    }
    case "later": {
      const task = byId(a.taskId);
      if (!task || s.queue.length < 2 || !s.queue.includes(a.taskId)) return s;
      const nonce = s.nonce + 1;
      return {
        ...s,
        queue: [...s.queue.filter((id) => id !== a.taskId), a.taskId],
        postponed: { ...s.postponed, [a.taskId]: (s.postponed[a.taskId] ?? 0) + 1 },
        stack: [...s.stack, { type: "later", taskId: a.taskId }],
        nonce,
        exit: { nonce, task, dir: "up", from: a.from },
        toast: { id: nonce, key: "toast.later", undoable: true },
      };
    }
    case "undo": {
      const last = s.stack[s.stack.length - 1];
      if (!last) return s;
      const stack = s.stack.slice(0, -1);
      if (last.type === "later") {
        return {
          ...s,
          stack,
          queue: [last.taskId, ...s.queue.filter((id) => id !== last.taskId)],
          postponed: { ...s.postponed, [last.taskId]: Math.max(0, (s.postponed[last.taskId] ?? 1) - 1) },
          exit: null,
          toast: null,
        };
      }
      const t = byId(last.taskId);
      if (!t || t.assignee !== ME) return { ...s, stack };
      return { ...s, stack, tasks: patch(last.taskId, reopened), queue: [last.taskId, ...s.queue], exit: null, toast: null };
    }
    case "reopen": {
      const t = byId(a.taskId);
      if (!t || t.status === "open" || t.assignee !== ME) return s;
      return { ...s, tasks: patch(a.taskId, reopened), queue: [a.taskId, ...s.queue], stack: s.stack.filter((e) => e.taskId !== a.taskId), toast: null };
    }
    case "newTask": {
      const next = INCOMING_TASKS[s.incoming];
      if (!next) return s;
      const nonce = s.nonce + 1;
      const task: Task = { ...next, assignee: ME, status: "open" };
      // An urgent task goes right behind the card on top, others to the end
      const queue = next.urgency === "urgent" && s.queue.length > 0 ? [s.queue[0], next.id, ...s.queue.slice(1)] : [...s.queue, next.id];
      return { ...s, tasks: [...s.tasks, task], queue, incoming: s.incoming + 1, nonce, toast: { id: nonce, key: "toast.newTask", undoable: false } };
    }
    case "reset":
      return init();
    case "clearExit":
      return s.exit?.nonce === a.nonce ? { ...s, exit: null } : s;
    case "dropToast":
      return { ...s, toast: null };
    case "clearToast":
      return s.toast?.id === a.id ? { ...s, toast: null } : s;
    case "notify": {
      const nonce = s.nonce + 1;
      return { ...s, nonce, toast: { id: nonce, key: a.key, memberId: a.memberId, undoable: false } };
    }
    case "dismissReminder":
      return { ...s, reminded: { ...s.reminded, [ME]: false } };
    case "resolve": {
      const nonce = s.nonce + 1;
      const key = { reminded: "mgr.toast.reminded", called: "mgr.toast.called", checked: "mgr.toast.checked", reassigned: "mgr.toast.checked" }[a.how];
      return {
        ...s,
        nonce,
        resolved: [...s.resolved, { ...a.alert, how: a.how, at: MANAGER_NOW }],
        reminded: a.how === "reminded" ? { ...s.reminded, [a.alert.memberId]: true } : s.reminded,
        toast: { id: nonce, key, memberId: a.alert.memberId, undoable: false },
      };
    }
    case "reassign": {
      const moving = s.tasks.filter((t) => t.assignee === a.from && (a.alert.kind === "notStarted" ? t.status === "open" : isOverdue(t)));
      if (moving.length === 0) return s;
      const ids = new Set(moving.map((t) => t.id));
      // The new person gets a fresh deadline (30 min from now), so the task isn't overdue the moment it arrives
      const due = fmtClock(toMin(MANAGER_NOW) + 30);
      const tasks = s.tasks.map((t) =>
        ids.has(t.id) ? { ...t, assignee: a.to, byTime: due, urgency: "urgent" as const, why: [{ key: "reassigned" as const }] } : t,
      );
      let queue = s.queue.filter((id) => !ids.has(id));
      if (a.to === ME) queue = [...sortQueue(moving).map((t) => t.id), ...queue];
      const nonce = s.nonce + 1;
      return {
        ...s,
        tasks,
        queue,
        nonce,
        resolved: [...s.resolved, { ...a.alert, how: "reassigned", at: MANAGER_NOW }],
        toast: { id: nonce, key: "mgr.toast.reassigned", params: { count: moving.length }, memberId: a.to, undoable: false },
      };
    }
  }
}

/*
 * Demo choice (user, 2026-12-01): the app always opens on the login page, so the client
 * sees the logo and picks who to be (Aram or Anna). The real app would remember the
 * person after the first sign-in ("one-time login, like Instagram").
 */

interface Ctx {
  role: Role | null;
  signIn: (role: Role) => void;
  signOut: () => void;
  /** Aram's tasks */
  tasks: Task[];
  queue: Task[];
  outcomes: Task[];
  /** Everyone's tasks (manager view) */
  allTasks: Task[];
  postponed: Record<string, number>;
  resolved: ResolvedAlert[];
  reminded: Partial<Record<MemberId, boolean>>;
  canUndo: boolean;
  canSendTask: boolean;
  exit: Exit | null;
  toast: ToastData | null;
  taskOf: (id: string) => Task | undefined;
  markDone: (taskId: string, qty: number) => void;
  markCant: (taskId: string, reasonId: ReasonId, note?: string) => void;
  postpone: (taskId: string, from?: From) => void;
  undo: () => void;
  reopen: (taskId: string) => void;
  sendDemoTask: () => void;
  resetDay: () => void;
  clearExit: (nonce: number) => void;
  dismissReminder: () => void;
  notify: (key: string, memberId?: MemberId) => void;
  resolveAlert: (alert: AlertSnapshot, how: ResolveHow) => void;
  reassign: (alert: AlertSnapshot, from: MemberId, to: MemberId) => void;
}

const StockerContext = createContext<Ctx | null>(null);

export function StockerProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role | null>(null);
  const [s, dispatch] = useReducer(reducer, undefined, init);

  const signIn = useCallback((r: Role) => {
    dispatch({ type: "dropToast" });
    setRole(r);
  }, []);
  const signOut = useCallback(() => {
    dispatch({ type: "dropToast" });
    setRole(null);
  }, []);

  // Toast disappears by itself
  useEffect(() => {
    if (!s.toast) return;
    const id = s.toast.id;
    const h = setTimeout(() => dispatch({ type: "clearToast", id }), 4200);
    return () => clearTimeout(h);
  }, [s.toast]);

  const value = useMemo<Ctx>(() => {
    const taskOf = (id: string) => s.tasks.find((t) => t.id === id);
    const mine = s.tasks.filter((t) => t.assignee === ME);
    return {
      role,
      signIn,
      signOut,
      tasks: mine,
      queue: s.queue.map((id) => taskOf(id)).filter((t): t is Task => !!t),
      outcomes: mine.filter((t) => t.status !== "open").sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0)),
      allTasks: s.tasks,
      postponed: s.postponed,
      resolved: s.resolved,
      reminded: s.reminded,
      canUndo: s.stack.length > 0,
      canSendTask: s.incoming < INCOMING_TASKS.length,
      exit: s.exit,
      toast: s.toast,
      taskOf,
      markDone: (taskId, qty) => dispatch({ type: "done", taskId, qty }),
      markCant: (taskId, reasonId, note) => dispatch({ type: "cant", taskId, reasonId, note }),
      postpone: (taskId, from = ZERO) => dispatch({ type: "later", taskId, from }),
      undo: () => dispatch({ type: "undo" }),
      reopen: (taskId) => dispatch({ type: "reopen", taskId }),
      sendDemoTask: () => dispatch({ type: "newTask" }),
      resetDay: () => dispatch({ type: "reset" }),
      clearExit: (nonce) => dispatch({ type: "clearExit", nonce }),
      dismissReminder: () => dispatch({ type: "dismissReminder" }),
      notify: (key, memberId) => dispatch({ type: "notify", key, memberId }),
      resolveAlert: (alert, how) => dispatch({ type: "resolve", alert, how }),
      reassign: (alert, from, to) => dispatch({ type: "reassign", alert, from, to }),
    };
  }, [s, role, signIn, signOut]);

  return <StockerContext.Provider value={value}>{children}</StockerContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStocker(): Ctx {
  const v = useContext(StockerContext);
  if (!v) throw new Error("useStocker must be used inside StockerProvider");
  return v;
}
