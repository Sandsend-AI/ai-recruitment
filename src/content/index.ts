import type { DimId, Form, RoleId } from "@/lib/core";
import { demoEn } from "./demo.en";
import { demoZh } from "./demo.zh";
import { en } from "./en";
import { zh, type Copy } from "./zh";

export type Locale = "zh" | "en";
export type { Copy };

export interface Demo {
  job: { title: string; context: string };
  forms: Record<RoleId, Form>;
  candidates: {
    name: string;
    text: string;
    analysis: { summary: string; dims: Partial<Record<DimId, unknown>>; reqs: Record<string, unknown> };
  }[];
}

export const content: Record<Locale, Copy> = { zh, en };
export const demos: Record<Locale, Demo> = { zh: demoZh, en: demoEn };
