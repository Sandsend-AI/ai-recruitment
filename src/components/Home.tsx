import { motion } from "motion/react";
import { useCopy } from "@/content/CopyProvider";
import { EASE, Rise } from "./ui";

export function Home({ hasData, onStart, onSample }: { hasData: boolean; onStart: () => void; onSample: () => void }) {
  const { home, site } = useCopy();
  return (
    <div className="home">
      <div className="home-copy">
        <Rise><p className="kicker">{home.kicker}</p></Rise>
        <h1>
          {home.title.map((line, i) => (
            <span className="line" key={line}>
              <motion.span initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 1.1, delay: 0.1 + i * 0.12, ease: EASE }}>{line}</motion.span>
            </span>
          ))}
        </h1>
        <Rise delay={0.35}><p className="lead">{home.intro}</p></Rise>
        <Rise delay={0.5} className="row">
          <button className="btn primary hero-btn" onClick={onStart}>{hasData ? home.resume : home.start}<span aria-hidden="true">→</span></button>
          <button className="btn hero-btn" onClick={onSample}>{home.sample}</button>
          <a className="btn quiet" href={site.href} target="_blank" rel="noopener">{site.label}<span aria-hidden="true">↗</span></a>
        </Rise>
      </div>
      <ol className="home-steps">
        {home.steps.map((s, i) => (
          <li key={s.title}><Rise delay={0.6 + i * 0.1}><span className="num">{i + 1}</span><h3>{s.title}</h3><p>{s.text}</p></Rise></li>
        ))}
      </ol>
    </div>
  );
}
