import { useEffect, useRef } from "react";
import { useCopy } from "@/content/CopyProvider";
import { Logo } from "./brand/Logo";

export function Arrow() {
  return <svg className="arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10 10 2M3.5 2H10v6.5" /></svg>;
}

/** Children rise into place the first time the block scrolls into view. */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const watch = new IntersectionObserver(([x]) => { if (x.isIntersecting) { (x.target as HTMLElement).dataset.seen = ""; watch.disconnect(); } }, { threshold: 0.15 });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return ref;
}

/** Letters slide in one after another. Words stay whole, so lines never break inside one. */
function Letters({ text, from = 0 }: { text: string; from?: number }) {
  let n = from;
  return text.split(" ").map((word, i) => (
    <span key={i}>{i > 0 && " "}<span className="word">{[...word].map((x, j) => <span key={j} style={{ "--i": n++ } as React.CSSProperties}>{x}</span>)}</span></span>
  ));
}

export function Home({ hasData, onStart, onDemo }: { hasData: boolean; onStart: () => void; onDemo: () => void }) {
  const t = useCopy();
  const { home } = t;
  const [first, strong, soft] = home.title;
  const cards = useReveal<HTMLUListElement>();
  return (
    <div className="home">
      <section className="hero">
        <p className="badge"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l1.3 3.7L11 8l-3.7 1.3L6 13 4.7 9.3 1 8l3.7-1.3zM12.5 1l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7zM12.5 10l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" /></svg>{home.badge}</p>
        <h1>
          <span className="sr-only">{`${first} ${strong}${soft}`}</span>
          <span className="line" aria-hidden="true"><Letters text={first} /></span>
          <span className="line" aria-hidden="true"><em><Letters text={strong} from={first.length} /></em><i><Letters text={soft} from={first.length + strong.length} /></i></span>
        </h1>
        <p className="lead">{t.description}</p>
        <div className="hero-actions">
          <button className="pill" onClick={onStart}>{hasData ? home.resume : home.start}<Arrow /></button>
          <button className="pill white" onClick={onDemo}>{t.nav.demo}<Arrow /></button>
        </div>
      </section>
      <ul className="intro reveal" ref={cards}>{home.intro.map(([name, text]) => <li key={name}><h2>{name}</h2><p className="muted">{text}</p></li>)}</ul>
    </div>
  );
}

export function Footer({ start, onStart, onDemo, onHistory, onSettings }: { start: string; onStart: () => void; onDemo: () => void; onHistory: () => void; onSettings: () => void }) {
  const t = useCopy();
  const columns = useReveal<HTMLDivElement>();
  return (
    <footer className="foot">
      <div className="foot-in reveal" ref={columns}>
        <div className="foot-about"><Logo tone="dark" /><p className="slogan">{t.footer.slogan}</p><p>{t.footer.about}</p></div>
        <div>
          <h2>{t.footer.use}</h2>
          <ul>
            <li><button onClick={onStart}>{start}</button></li>
            <li><button onClick={onDemo}>{t.nav.demo}</button></li>
            <li><button onClick={onHistory}>{t.nav.history}</button></li>
            <li><button onClick={onSettings}>{t.nav.settings}</button></li>
          </ul>
        </div>
        <div>
          <h2>{t.footer.company}</h2>
          <ul>
            <li><a href={t.site.href} target="_blank" rel="noopener">{t.site.label}</a></li>
            <li><a href={t.lang.href} hrefLang={t.lang.hrefLang} aria-label={t.lang.aria}>{t.lang.label}</a></li>
          </ul>
        </div>
      </div>
      <p className="foot-end">© {new Date().getFullYear()} <span>{t.footer.rights}</span></p>
    </footer>
  );
}
