import { demoApi } from "./engine";

/** One field rule: a plain source path, or a transformation. */
export interface Rule {
  path?: string;
  factor?: string | number;
  multiply_by?: string;
  subtract?: string;
  text?: "" | "strip" | "lower" | "upper";
  format?: string;
  fallback?: string[];
  parts?: string[];
  direction?: string;
  values?: Record<string, unknown>;
  signs?: Record<string, number>;
  constant?: unknown;
  default?: unknown;
  decimal_comma?: boolean;
  required?: boolean;
  guid?: boolean;
}
export type FieldMap = Record<string, string | Rule>;

export interface Items {
  section: string;
  table?: string;
  parent?: string;
  order?: string;
  mapping: FieldMap;
}

export interface Entity {
  entity: string;
  order?: string;
  cursor?: string;
  group_by?: string[];
  consistent?: string[];
  union?: string[];
  json_fields?: string[];
  filters?: Record<string, unknown>;
  lookups?: unknown[];
  mapping: FieldMap;
  items?: Items;
}

export interface Profile {
  source: { type: string; tenant_id: string; source_id: string; interval: number };
  sales_recorder?: string;
  purchase_recorder?: string;
  minimum_rows?: Record<string, number>;
  entities: Record<string, Entity>;
}

/** table → column → SQL type */
export type Schema = Record<string, Record<string, string>>;

export interface Stage {
  inserted: number;
  updated: number;
  duplicates: number;
  failed: number;
  errors: Record<string, number>;
}

export interface LastRun extends Partial<Stage> {
  finished?: string;
  error?: string;
}

export interface SourceInfo {
  name: string;
  active: boolean;
  interval: number;
  last?: LastRun;
}

export interface Listing {
  fields: Record<string, string[]>;
  required: Record<string, string[]>;
  sources: SourceInfo[];
}

export interface Report {
  counts: Record<string, number>;
  preview: Record<string, Record<string, unknown>[]>;
  checks: Record<string, Record<string, unknown> & { differences?: unknown[] }>;
  baseline: Stage;
  replay: Stage;
  reconciliation: Stage;
  issues: string[];
  ready: boolean;
}

/** Typed calls into the in-browser mock engine. */
const call = demoApi as unknown as (name?: string, op?: string, body?: object) => unknown;

export const api = {
  list: () => call() as Listing,
  discover: (name: string) => call(name, "discover", {}) as { profile: Profile; schema: Schema },
  save: (name: string, profile: Profile) => void call(name, "save", { profile }),
  review: (name: string) => call(name, "review", {}) as Report,
  start: (name: string, seconds: number) => void call(name, "start", { seconds }),
  stop: (name: string) => void call(name, "stop", {}),
};
