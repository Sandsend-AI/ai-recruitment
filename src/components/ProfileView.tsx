import { useCopy } from "@/content/CopyProvider";
import { findAge, steersAi, type Profile, type Risk } from "@/lib/profile";
import { Line, Note } from "./ui";

const dot = (v: string) => v.replace("-", ".");

/** Facts from the resume. Gender and family status are left out on purpose; age is shown but never scored. */
export function ProfileSection({ profile, text }: { profile?: Profile; text: string }) {
  const t = useCopy();
  const p = t.profile;
  if (!profile) return <><h2>{p.title}</h2><p className="muted">{t.education.missing}</p></>;
  const now = profile.periods.find((x) => x.kind === "work" && x.end === "now");
  const jobs = profile.periods.filter((x) => x.kind !== "study");
  const age = profile.age ?? findAge(text);
  const facts: [string, string][] = [
    [p.now, now ? [now.name, now.title].filter(Boolean).join(" ") : ""], [p.years, profile.years === null ? "" : p.yearsText(profile.years)],
    [p.age, age === null ? "" : p.ageText(age)], [p.city, profile.city], [p.phone, profile.phone], [p.email, profile.email], [p.salary, profile.salary], [p.available, profile.available],
  ];
  return (
    <>
      <h2>{p.title}</h2>
      <dl className="facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd className={value ? "" : "muted"}>{value || t.match.unknown}</dd></div>)}</dl>
      {jobs.length > 0 && <><h3>{p.jobs}</h3><ul className="jobs">{jobs.map((x, i) => <li key={i}><span>{dot(x.start)} - {x.end === "now" ? p.present : dot(x.end)}</span><span><b>{x.name}</b> {x.title}{x.kind === "intern" && <small> {p.intern}</small>}</span></li>)}</ul></>}
    </>
  );
}

/** Points to check, never an accusation. Not part of the score. */
export function RiskSection({ risks }: { risks?: Risk[] }) {
  const t = useCopy();
  const k = t.risk;
  return (
    <>
      <div className="heading"><h2>{k.title}</h2>{risks && risks.length > 0 && <b className={steersAi(risks) ? "bad" : "warn"}>{k.count(risks.length)}</b>}{risks && risks.length > 0 && <Note>{k.note}</Note>}</div>
      {!risks ? <p className="muted">{t.education.missing}</p> : !risks.length ? <p className="muted">{k.none}</p> : (
        <ul className="lines">{risks.map((r, i) => <Line key={i} tag={k.kinds[r.kind]} tone={r.kind === "inject" ? "bad" : "warn"} quote={r.quote}>{r.text || k.say(r)}</Line>)}</ul>
      )}
    </>
  );
}

/** One line for tables. */
export function RiskCell({ risks, full }: { risks?: Risk[]; full?: boolean }) {
  const t = useCopy();
  if (!risks) return <span className="muted">{t.education.missing}</span>;
  if (steersAi(risks)) return <span className="bad">{t.risk.kinds.inject}</span>;
  return risks.length ? <span className="warn">{(full ? t.risk.countFull : t.risk.count)(risks.length)}</span> : <span className="muted">{t.risk.clear}</span>;
}
