"use client";

import { useEffect, useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { Mark } from "./brand/Logo";

/** Long enough for the letters to finish, counted from when the page started loading. */
const SHOW_MS = 1500;
const OPEN_MS = 1200;

/** Plays on every full page load. Ring and letters, then four panels narrow like blinds. CSS hides it on its own if the app never starts. */
export function Preloader() {
  const t = useCopy();
  const [phase, setPhase] = useState<"show" | "open" | "gone">("show");
  useEffect(() => {
    const wait = Math.max(0, SHOW_MS - performance.now());
    const open = setTimeout(() => setPhase("open"), wait);
    const gone = setTimeout(() => setPhase("gone"), wait + OPEN_MS);
    return () => { clearTimeout(open); clearTimeout(gone); };
  }, []);
  if (phase === "gone") return null;
  return (
    <div className={`preloader ${phase}`} role="status" aria-label={t.ui.loading}>
      <div className="panels">{[0, 1, 2, 3].map((i) => <i key={i} />)}</div>
      <div className="opening" aria-hidden="true">
        <div className="opening-mark"><Mark tone="dark" /></div>
        <p className="letters">{[..."SANDSEND"].map((x, i) => <span key={i} data-letter={x} style={{ "--i": i } as React.CSSProperties}>{x}</span>)}</p>
        <small>{t.ui.loading}</small>
      </div>
    </div>
  );
}
