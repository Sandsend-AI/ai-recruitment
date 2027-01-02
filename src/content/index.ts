import type { DimId, Job, Need } from "@/lib/core";
import { demoEn } from "./demo.en";
import { demoZh } from "./demo.zh";
import { en } from "./en";
import { zh, type Copy } from "./zh";

export type Locale = "zh" | "en";
export type { Copy };

type DemoNeed = Omit<Need, "id">;

export interface Demo {
  job: Omit<Job, "needs" | "splitFrom"> & { needs: DemoNeed[] };
  items: ({ dim: DimId } | DemoNeed)[];
  candidates: {
    name: string;
    text: string;
    analysis: { summary: string; education: unknown[]; info: object; periods: unknown[]; risks: unknown[]; dims: Partial<Record<DimId, unknown>>; reqs: Record<string, unknown> };
  }[];
}

export const content: Record<Locale, Copy> = { zh, en };
export const demos: Record<Locale, Demo> = { zh: demoZh, en: demoEn };
