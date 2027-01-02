import { useCopy } from "@/content/CopyProvider";

export function Home({ hasData, onStart }: { hasData: boolean; onStart: () => void }) {
  const { home } = useCopy();
  return (
    <div className="home">
      <h1>{home.title.map((line) => <span key={line}>{line}</span>)}</h1>
      <div><button className="btn primary big" onClick={onStart}>{hasData ? home.resume : home.start}</button></div>
      <ul className="intro">{home.intro.map(([name, text]) => <li key={name}><h2>{name}</h2><p className="muted">{text}</p></li>)}</ul>
    </div>
  );
}
