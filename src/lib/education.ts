// School level comes from fixed lists; the admission batch of a major is the model's judgement.

export type Level = "985" | "211" | "double" | "first" | "second" | "third" | "junior" | "overseas" | "unknown";
export type Batch = "first" | "second" | "third" | "unknown";
export type Degree = "doctor" | "master" | "bachelor" | "junior" | "other";
export type Mode = "full" | "topup" | "part" | "unknown";
export interface Education {
  school: string; major: string; degree: Degree; mode: Mode;
  level: Level; batch: Batch; reason: string;
  /** Set once HR corrects it, so a new analysis does not undo the correction. */
  edited?: boolean;
}

export const LEVELS: Level[] = ["985", "211", "double", "first", "second", "third", "junior", "overseas", "unknown"];
export const BATCHES: Batch[] = ["first", "second", "third", "unknown"];
const DEGREES: Degree[] = ["doctor", "master", "bachelor", "junior", "other"];
const MODES: Mode[] = ["full", "topup", "part", "unknown"];

const words = (s: string) => s.trim().split(/\s+/);
export const C985 = words(`清华大学 北京大学 中国人民大学 北京航空航天大学 北京理工大学 中国农业大学 北京师范大学 中央民族大学 南开大学 天津大学
大连理工大学 东北大学 吉林大学 哈尔滨工业大学 复旦大学 同济大学 上海交通大学 华东师范大学 南京大学 东南大学 浙江大学 中国科学技术大学 厦门大学
山东大学 中国海洋大学 武汉大学 华中科技大学 湖南大学 中南大学 国防科技大学 中山大学 华南理工大学 四川大学 重庆大学 电子科技大学 西安交通大学
西北工业大学 西北农林科技大学 兰州大学`);
/** 211 but not 985. */
export const C211 = words(`北京交通大学 北京工业大学 北京科技大学 北京化工大学 北京邮电大学 北京林业大学 北京中医药大学 北京外国语大学 中国传媒大学 中央财经大学
对外经济贸易大学 北京体育大学 中央音乐学院 中国政法大学 华北电力大学 中国矿业大学 中国石油大学 中国地质大学 天津医科大学 河北工业大学 太原理工大学 内蒙古大学
辽宁大学 大连海事大学 延边大学 东北师范大学 哈尔滨工程大学 东北农业大学 东北林业大学 华东理工大学 东华大学 上海外国语大学 上海财经大学 上海大学 海军军医大学
苏州大学 南京航空航天大学 南京理工大学 河海大学 江南大学 南京农业大学 中国药科大学 南京师范大学 安徽大学 合肥工业大学 福州大学 南昌大学 郑州大学 武汉理工大学
华中农业大学 华中师范大学 中南财经政法大学 湖南师范大学 暨南大学 华南师范大学 广西大学 海南大学 西南交通大学 四川农业大学 西南财经大学 西南大学 贵州大学 云南大学
西藏大学 西北大学 西安电子科技大学 长安大学 陕西师范大学 空军军医大学 青海大学 宁夏大学 新疆大学 石河子大学`);
/** In the 2022 Double First-Class list but not 211. */
export const DOUBLE = words(`首都师范大学 外交学院 中国人民公安大学 北京协和医学院 中国音乐学院 中央美术学院 中央戏剧学院 中国科学院大学 天津工业大学 天津中医药大学
山西大学 上海海洋大学 上海中医药大学 上海体育大学 上海音乐学院 上海科技大学 南京邮电大学 南京林业大学 南京信息工程大学 南京医科大学 南京中医药大学 中国美术学院 宁波大学
河南大学 湘潭大学 广州中医药大学 广州医科大学 华南农业大学 南方科技大学 西南石油大学 成都理工大学 成都中医药大学`);
const RENAMED: Record<string, string> = { 第二军医大学: "海军军医大学", 第四军医大学: "空军军医大学", 上海体育学院: "上海体育大学", 国防科学技术大学: "国防科技大学" };

const squash = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s/g, "");

/** Exact names only: an affiliated college such as 浙江大学城市学院 must not pass as 浙江大学. */
export function listedLevel(official: string): "985" | "211" | "double" | null {
  // "(Weihai)" and similar mark a campus of the same university.
  const bare = squash(official).replace(/\((?![^)]*(?:分校|学院))[^)]*\)$/, "");
  const name = RENAMED[bare] ?? bare;
  return C985.includes(name) ? "985" : C211.includes(name) ? "211" : DOUBLE.includes(name) ? "double" : null;
}

const oneOf = <T extends string>(list: T[], v: unknown, other: T) => (list.includes(v as T) ? v as T : other);

export function cleanEducation(raw: unknown, resume: string): Education[] {
  const text = squash(resume);
  return (Array.isArray(raw) ? raw : []).slice(0, 6).flatMap((x): Education[] => {
    const school = String(x?.school || "").trim().slice(0, 80);
    const at = squash(school);
    // The school has to be written in the resume.
    if (at.length < 2 || !text.includes(at)) return [];
    const official = String(x?.official || school);
    const guess = oneOf(LEVELS, x?.level, "unknown");
    const elite = guess === "985" || guess === "211" || guess === "double";
    const listed = listedLevel(official);
    // "浙江大学" cut out of "浙江大学城市学院": if the model also rates it lower, the list does not apply.
    const cut = text.split(at).slice(1).every((rest) => /^[一-龥]{1,10}?(学院|分校)/.test(rest));
    const level = listed && !(cut && !elite && guess !== "unknown") ? listed : elite ? "unknown" : guess;
    const degree = oneOf(DEGREES, x?.degree, "other");
    const mode = oneOf(MODES, x?.mode, "unknown");
    return [{
      school, major: String(x?.major || "").trim().slice(0, 80), degree, mode, level,
      batch: hasBatch({ degree, mode, level }) ? oneOf(BATCHES, x?.batch, "unknown") : "unknown",
      reason: String(x?.reason || "").slice(0, 200),
    }];
  }).sort((a, b) => DEGREES.indexOf(a.degree) - DEGREES.indexOf(b.degree));
}

/** Admission batches only exist for regular bachelor's programmes in mainland China. */
export const hasBatch = (e: Pick<Education, "degree" | "mode" | "level">) =>
  e.degree === "bachelor" && e.mode !== "topup" && e.mode !== "part" && e.level !== "overseas" && e.level !== "junior";

const tier = (v: Level | Batch) => ({ "985": 1, "211": 1, double: 1, first: 1, second: 2, third: 3, junior: 4, overseas: 0, unknown: 0 })[v];
/** The school looks better or worse than the major it was attended for. */
export const mismatch = (e: Education) => hasBatch(e) && tier(e.level) > 0 && tier(e.batch) > 0 && tier(e.level) !== tier(e.batch);

/** Carries HR's corrections over to a new analysis of the same resume. */
export const keepEdits = (next: Education[], prev: Education[] = []) =>
  next.map((e) => prev.find((p) => p.edited && p.school === e.school && p.major === e.major && p.degree === e.degree) ?? e);
