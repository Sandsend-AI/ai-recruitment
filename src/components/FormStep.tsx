import { useRef, useState } from "react";
import { useCopy } from "@/content/CopyProvider";
import { buildStandard, DIMS, hasCriteria, isSensitive, newId, newNeed, normalize, type DimId, type NeedType, type RankItem } from "@/lib/core";
import { Select } from "./Select";
import { SortList } from "./SortList";
import { ActionBar, type StepProps } from "./ui";
import { useSlide } from "./useSlide";

const TYPES: NeedType[] = ["must", "plus", "veto"];

/** What the user wants beyond the job requirements, in order of importance. Starts empty. */
export function FormStep({ state, update, toast, onNext, onBack }: StepProps & { onNext: () => void; onBack: () => void }) {
  const t = useCopy();
  const f = t.form;
  const [draft, setDraft] = useState("");
  const { items } = state;
  const left = DIMS.filter((id) => !items.some((x) => x.dim === id));

  const chips = useRef<HTMLDivElement>(null);
  const snap = useSlide(chips);
  const edit = (fn: (items: RankItem[]) => RankItem[]) => { snap(); update((s) => { s.items = fn(s.items); }); };
  const addDim = (dim: DimId) => edit((all) => (all.some((x) => x.dim === dim) ? all : [...all, { id: newId(), dim }]));
  const addDraft = () => {
    const text = draft.trim();
    const key = normalize(text);
    if (!key) return false;
    setDraft("");
    // Typing the name of a listed ability picks that ability.
    const dim = DIMS.find((id) => normalize(t.dims[id].name) === key);
    if (dim) addDim(dim);
    else edit((all) => (all.some((x) => !x.dim && normalize(x.text) === key) ? all : [...all, newNeed(text, "must")]));
    return Boolean(dim) || !isSensitive(text);
  };
  // Text still in the box counts as added, so nothing typed is lost.
  const leave = (then: () => void) => { addDraft(); then(); };
  const finish = () => {
    if (!addDraft() && !hasCriteria(buildStandard(state))) return toast(t.msg.needAny);
    onNext();
  };

  const rows = items.map((x) => (x.dim ? { id: x.id, name: t.dims[x.dim].name, detail: t.dims[x.dim].hint } : {
    id: x.id, name: x.text,
    detail: isSensitive(x.text) ? <span className="warn">{t.needs.sensitive}</span> : undefined,
    control: (
      <Select label={`${t.needs.type} ${x.text}`} value={x.type} options={TYPES.map((type) => [type, t.types[type]])}
        onChange={(type) => edit((all) => all.map((y) => (y.id === x.id && !y.dim ? { ...y, type } : y)))} />
    ),
  }));

  return (
    <>
      <h1>{f.title}</h1>
        <div className="split even">
          <section>
            <h2>{f.order}</h2>
            <p className="muted">{items.length ? f.orderHint : `${f.empty}${t.htmlLang === "en" ? " " : ""}${f.skip}`}</p>
            <SortList rows={rows} onRemove={(id) => edit((all) => all.filter((x) => x.id !== id))}
              onChange={(ids) => edit((all) => ids.flatMap((id) => all.find((x) => x.id === id) ?? []))} />
          </section>
          <section>
            <h2>{f.add}</h2>
            <form className="write" onSubmit={(e) => { e.preventDefault(); addDraft(); }}>
              <input aria-label={f.write} placeholder={f.writeHint} value={draft} maxLength={200} onChange={(e) => setDraft(e.target.value)} />
              <button className="btn">{f.addButton}</button>
            </form>
            <p className="muted">{left.length ? f.pick : f.allPicked}</p>
            <div className="chips" ref={chips}>{left.map((id) => <button key={id} data-id={id} type="button" className="btn" title={t.dims[id].hint} onClick={() => addDim(id)}>{t.dims[id].name}</button>)}</div>
          </section>
        </div>
      <ActionBar step={2} hint={f.doing} back={{ label: f.backJob, onClick: () => leave(onBack) }}
        label={state.candidates.length ? f.toPeople : f.toResumes} onNext={finish} />
    </>
  );
}
