// Resume parsing and model calls. Both run in the browser; there is no backend.
import type { Copy } from "@/content/zh";
import { cleanNeeds, jdMessages, parseJson, type Message } from "./core";

export interface Settings { baseUrl: string; model: string; key: string }

const MAX_FILE = 15 * 1024 * 1024;
const MAX_TEXT = 30000;

async function readPdf(buffer: ArrayBuffer, t: Copy) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  // CMaps are required by Chinese PDFs that do not embed their encoding.
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer), cMapUrl: "/cmaps/", cMapPacked: true });
  try {
    const pdf = await task.promise;
    const pages: string[] = []; let hidden = ""; let size = 0;
    for (let i = 1; i <= pdf.numPages; i += 1) {
      const page = await pdf.getPage(i);
      const [left, bottom, right, top] = page.view;
      const content = await page.getTextContent();
      const shown: string[] = [];
      for (const it of content.items) {
        if (!("str" in it)) continue;
        const [, , c, d, x, y] = it.transform;
        const unseen = it.str.trim() && (Math.hypot(c, d) < 3 || x > right || x < left - 5 || y > top || y < bottom - 5);
        if (unseen) hidden += it.str; else shown.push(it.str);
        if (it.hasEOL) (unseen ? (hidden += "\n") : shown.push("\n"));
      }
      pages.push(shown.join("")); size += pages[pages.length - 1].length;
    }
    // A word or two is a layout leftover; mostly "hidden" text means an unusual but honest file.
    const few = hidden.replace(/\s/g, "").length < 15;
    if (!few && hidden.length > size) return { text: `${pages.join("\n")}\n${hidden}` };
    return { text: pages.join("\n"), hidden: few ? undefined : hidden.trim().slice(0, 5000) };
  } catch (e) {
    if (e instanceof Error && e.name === "PasswordException") throw new Error(t.err.pdfPassword);
    console.error(e);
    throw new Error(t.err.pdf);
  } finally {
    void task.destroy();
  }
}

async function readDocx(buffer: ArrayBuffer, t: Copy) {
  const { default: mammoth } = await import("mammoth");
  try { return (await mammoth.extractRawText({ arrayBuffer: buffer })).value; }
  catch (e) { throw new Error(t.err.docx); }
}

function readTxt(buffer: ArrayBuffer) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
  catch (e) { return new TextDecoder('gb18030').decode(buffer); }
}

// Some PDFs map common characters to look-alike radical code points (U+2E80-2FD5).
const RADICALS: Record<string, string> = {
  "\u2ea0": "民",
  "\u2ec5": "见",
  "\u2ec6": "角",
  "\u2ec9": "贝",
  "\u2ecb": "车",
  "\u2ed3": "长",
  "\u2ed4": "门",
  "\u2eda": "页",
  "\u2edb": "风",
  "\u2edc": "飞",
  "\u2edd": "食",
  "\u2ee2": "马",
  "\u2ee3": "骨",
  "\u2ee4": "鬼",
  "\u2ee5": "鱼",
  "\u2ee6": "鸟",
  "\u2ee9": "黄",
  "\u2eec": "齐",
  "\u2eee": "齿",
  "\u2ef0": "龙",
};
const fixRadicals = (text: string) => text.replace(/[\u2e80-\u2fd5]/g, (c) => RADICALS[c] ?? c.normalize("NFKC"));

export async function parseResume(file: File, t: Copy) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!['pdf', 'docx', 'txt'].includes(ext)) throw new Error(t.err.type);
  if (file.size > MAX_FILE) throw new Error(t.err.size);
  const buffer = await file.arrayBuffer();
  let text: string; let hidden: string | undefined;
  if (ext === 'pdf') ({ text, hidden } = await readPdf(buffer, t));
  else if (ext === 'docx') text = await readDocx(buffer, t);
  else text = readTxt(buffer);
  text = fixRadicals(text).replace(/\u0000/g, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (text.replace(/\s/g, '').length < 30) throw new Error(t.err.scan);
  if (text.length > MAX_TEXT) throw new Error(t.err.long);
  return { text, hidden: hidden && fixRadicals(hidden) };
}

function endpoint(baseUrl: string, t: Copy) {
  let url: URL;
  try { url = new URL(baseUrl.trim()); } catch (e) { throw new Error(t.err.url); }
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new Error(t.err.https);
  const base = url.href.replace(/\/+$/, '');
  return base.endsWith('/chat/completions') ? base : base + '/chat/completions';
}

export async function chat(settings: Settings, messages: Message[], t: Copy) {
  if (!settings.key || !settings.model) throw new Error(t.err.setup);
  const url = endpoint(settings.baseUrl, t);
  const send = async (extra: object) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 180000);
    try {
      const res = await fetch(url, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + settings.key },
        body: JSON.stringify({ model: settings.model, messages, ...extra }),
      });
      return { status: res.status, ok: res.ok, body: await res.text() };
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') throw new Error(t.err.timeout);
      throw new Error(t.err.network);
    } finally { clearTimeout(timer); }
  };
  let res = await send({ response_format: { type: 'json_object' } });
  // Some compatible endpoints reject response_format.
  if (res.status === 400 && /response_format|json_object/i.test(res.body)) res = await send({});
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new Error(t.err.auth);
    if (res.status === 402) throw new Error(t.err.balance);
    if (res.status === 429) throw new Error(t.err.rate);
    let detail = '';
    try { const j = JSON.parse(res.body); detail = (j.error && j.error.message) || j.message || ''; } catch (e) { /* ignore */ }
    throw new Error(t.err.api(res.status, String(detail).slice(0, 160)));
  }
  let content: unknown;
  try { content = JSON.parse(res.body).choices[0].message.content; } catch (e) { throw new Error(t.err.format); }
  return parseJson(content, t);
}

export async function splitJdWithAi(settings: Settings, title: string, jd: string, t: Copy) {
  const needs = cleanNeeds((await chat(settings, jdMessages(title, jd), t)).items, 20);
  if (!needs.length) throw new Error(t.err.format);
  return needs;
}
