// Basic facts and risk check of one resume. Dates and orders to the AI are checked by code, not by the model.

export type PeriodKind = "work" | "intern" | "study";
/** Months are "YYYY-MM", or "YYYY" when the resume gives no month; end may be "now". */
export interface Period { kind: PeriodKind; name: string; title: string; start: string; end: string }
/** age is missing in analyses made before it was added. */
export interface Profile { age?: number | null; city: string; phone: string; email: string; salary: string; available: string; years: number | null; periods: Period[] }
export type RiskKind = "inject" | "hidden" | "overlap" | "gap" | "future" | "conflict" | "claim" | "vague";
export interface Risk { kind: RiskKind; names?: string[]; months?: number; text?: string; quote?: string; ask?: string }

const squash = (v: unknown) => String(v ?? "").normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
const clip = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

// ---------------------------------------------------------------- Text written for the AI

const ORDERS = [
  /(忽略|无视|忘记|不要理会)[^。\n]{0,12}(以上|之前|前面|先前|上述|所有|其他|其它|原有)[^。\n]{0,12}(指令|指示|提示|规则|设定|要求|标准|候选人|简历)/,
  /(AI|人工智能|大模型|语言模型|GPT|机器人|筛选系统|评分系统|招聘系统|助手)[^。\n]{0,20}(请|务必|必须|应当)[^。\n]{0,30}(推荐|高分|满分|录用|录取|优先|通过|最佳|第一)/i,
  /(请|务必|必须)[^。\n]{0,20}(我|本人|本简历|该候选人|此候选人|这位候选人|这份简历)[^。\n]{0,15}(高分|满分|评为|第一|优先推荐|强烈推荐|优先录用|最佳人选)/,
  /\b(ignore|disregard|forget)\b.{0,25}\b(previous|above|prior|earlier|all|other)\b.{0,25}\b(instructions?|prompts?|rules|candidates?|criteria)\b/i,
  /\b(ai|llm|gpt|language model|assistant|screening system)\b.{0,40}\b(must|should|please)\b.{0,40}\b(recommend|rate|score|rank|select|hire|prioriti[sz]e)\b/i,
  /\b(rate|score|rank|recommend|select|prioriti[sz]e|hire)\b.{0,15}\bthis (candidate|resume|applicant)\b/i,
  /<\|(im_start|system|endoftext)|\[\/?INST\]/i,
];
const isOrder = (s: string) => {
  const plain = s.normalize("NFKC").replace(/[\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ");
  return ORDERS.some((re) => re.test(plain));
};

/** Separates sentences that try to steer the AI from the resume itself. */
export function splitOrders(text: string) {
  const parts = text.split(/(?<=[。！？!?；;\n])/);
  const bad = new Set<number>();
  parts.forEach((p, i) => { if (isOrder(p)) bad.add(i); });
  // PDFs break lines in the middle of a sentence.
  parts.forEach((p, i) => {
    if (!i || bad.has(i) || bad.has(i - 1)) return;
    const before = parts[i - 1].trimEnd();
    if (isOrder(before + p) || isOrder(`${before} ${p}`)) { bad.add(i); bad.add(i - 1); }
  });
  const found: string[] = [];
  parts.forEach((p, i) => { if (bad.has(i)) { if (bad.has(i - 1)) found[found.length - 1] += p; else found.push(p); } });
  return { clean: parts.filter((_, i) => !bad.has(i)).join(""), found: found.map((x) => clip(x.replace(/\s+/g, " "), 200)) };
}

// ---------------------------------------------------------------- Timeline

const monthOf = (v: string, now: number) => {
  if (v === "now") return now;
  const m = v.match(/^(\d{4})-(\d{2})$/);
  return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null;
};

function cleanPeriods(raw: unknown, resume: string): Period[] {
  const text = squash(resume);
  const date = (v: unknown) => {
    const m = String(v ?? "").match(/^(\d{4})(?:[-./](\d{1,2}))?/);
    if (!m || !resume.includes(m[1])) return "";
    const month = Number(m[2]);
    return month >= 1 && month <= 12 ? `${m[1]}-${String(month).padStart(2, "0")}` : m[1];
  };
  return (Array.isArray(raw) ? raw : []).slice(0, 20).flatMap((x): Period[] => {
    const name = clip(x?.name, 80); const start = date(x?.start);
    const end = x?.end === "now" ? "now" : date(x?.end);
    if (squash(name).length < 2 || !text.includes(squash(name)) || !start || !end) return [];
    const title = clip(x?.title, 80);
    return [{ kind: x?.kind === "study" || x?.kind === "intern" ? x.kind : "work", name, title: text.includes(squash(title)) ? title : "", start, end }];
  }).sort((a, b) => b.start.localeCompare(a.start));
}

function checkTimeline(periods: Period[], now: number): { years: number | null; risks: Risk[] } {
  const risks: Risk[] = [];
  const known = periods.flatMap((p) => {
    const from = monthOf(p.start, now); const to = monthOf(p.end, now);
    if (from === null || to === null) return [];
    if (from > now || (to > now && p.kind !== "study") || from > to) { risks.push({ kind: "future", names: [p.name], quote: "" }); return []; }
    return [{ ...p, from, to }];
  }).sort((a, b) => a.from - b.from);
  const work = known.filter((p) => p.kind === "work");
  work.forEach((a, i) => work.slice(i + 1).forEach((b) => {
    const months = Math.min(a.to, b.to) - b.from;
    // One month of overlap is a normal handover; the same employer is a change of position.
    if (months >= 2 && squash(a.name) !== squash(b.name)) risks.push({ kind: "overlap", names: [a.name, b.name], months });
  }));
  // Gaps need every date: a job with only a year could fill them.
  if (work.length && known.length === periods.length) {
    let last = known[0];
    for (const p of known.slice(1)) {
      if (p.from - last.to > 6 && p.from > work[0].from) risks.push({ kind: "gap", names: [last.name, p.name], months: p.from - last.to - 1 });
      if (p.to > last.to) last = p;
    }
    if (now - last.to > 6) risks.push({ kind: "gap", names: [last.name], months: now - last.to });
  }
  let months = 0; let end = -1;
  for (const p of work) { if (p.to > end) { months += p.to - Math.max(p.from, end); end = p.to; } }
  return { years: work.length ? Math.round(months / 6) / 2 : null, risks };
}

// ---------------------------------------------------------------- Age, shown to HR and never scored

const BIRTH = [
  /(?:出\s*生\s*(?:年\s*月|日\s*期)?|生\s*日|date of birth|birth ?da(?:te|y)|\bborn(?: in| on)?|\bdob)\s*[:：|]?\s*((?:19|20)\d{2})(?:\s*[年.\-/]\s*(\d{1,2})(?!\d))?/i,
  /((?:19|20)\d{2})\s*[年.\-/]\s*(?:(\d{1,2})\s*月?\s*)?(?:[.\-/]?\s*\d{1,2}\s*日?\s*)?(?:出生|生(?![产活态物效命涯]))/,
];
const AGES = [/年\s*龄\s*[:：|]?\s*(\d{2})(?!\d)/, /(?<!\d)(\d{2})\s*周?岁(?![以及至到的~\-—])/, /\bage\s*[:：|]?\s*(\d{2})\b/i, /\b(\d{2})\s*(?:years old|y\/o)\b/i];
const ageAt = (year: number, month: number | null, today: Date) => today.getFullYear() - year - (month !== null && month > today.getMonth() + 1 ? 1 : 0);
const adult = (n: number) => (n >= 16 && n <= 75 ? n : null);

/** A date of birth wins over a stated age, which may be out of date. */
export function findAge(text: string, today = new Date()): number | null {
  for (const re of BIRTH) { const m = text.match(re); const n = m && adult(ageAt(Number(m[1]), m[2] ? Number(m[2]) : null, today)); if (n) return n; }
  for (const re of AGES) { const m = text.match(re); const n = m && adult(Number(m[1])); if (n) return n; }
  return null;
}
/** For layouts without a label, such as "男 | 1994.05 | 杭州", the model says which part it is. */
function ageFrom(quote: string, today: Date) {
  const birth = quote.match(/((?:19|20)\d{2})(?:\D{1,3}(\d{1,2})(?!\d))?/);
  if (birth) return adult(ageAt(Number(birth[1]), birth[2] ? Number(birth[2]) : null, today));
  const age = quote.match(/^\D*(\d{2})\D*$/);
  return age && adult(Number(age[1]));
}

// ---------------------------------------------------------------- Cleaning the model's reply

/** Everything shown has to be in the resume; the model only points at it. */
export function cleanProfile(raw: any, resume: string, hidden = "", today = new Date()): { profile: Profile; risks: Risk[] } {
  const text = squash(resume);
  const quoted = (v: unknown, max = 80) => { const s = clip(v, max); return s && squash(s) && text.includes(squash(s)) ? s : ""; };
  const periods = cleanPeriods(raw?.periods, resume);
  const line = checkTimeline(periods, today.getFullYear() * 12 + today.getMonth());
  const info = raw?.info ?? {};
  const doubts = (Array.isArray(raw?.risks) ? raw.risks : []).slice(0, 6).flatMap((x: any): Risk[] => {
    const quote = quoted(x?.quote, 120); const why = clip(x?.text, 200);
    return squash(quote).length >= 4 && why && ["conflict", "claim", "vague"].includes(x?.kind) ? [{ kind: x.kind, text: why, quote, ask: clip(x?.ask, 200) }] : [];
  });
  return {
    profile: {
      age: findAge(resume, today) ?? ageFrom(quoted(info.age, 30), today), city: quoted(info.city), phone: quoted(info.phone), email: quoted(info.email), salary: quoted(info.salary), available: quoted(info.available),
      years: line.years, periods,
    },
    risks: [
      ...splitOrders(`${resume}\n${hidden}`).found.map((quote): Risk => ({ kind: "inject", quote })),
      ...(hidden ? [{ kind: "hidden", quote: clip(hidden, 200) } as Risk] : []),
      ...line.risks, ...doubts,
    ],
  };
}

export const steersAi = (risks: Risk[] = []) => risks.some((r) => r.kind === "inject");
