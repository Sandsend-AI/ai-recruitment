// Past analyses, kept in IndexedDB so they do not use up the small localStorage quota.
import type { HistoryRecord } from "./core";
import type { Education } from "./education";

const STORE = "records";

function open() {
  return new Promise<IDBDatabase>((done, fail) => {
    const req = indexedDB.open("recruit-history", 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => done(req.result);
    req.onerror = () => fail(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  try {
    return await new Promise<T>((done, fail) => {
      const tx = db.transaction(STORE, mode);
      const req = action(tx.objectStore(STORE));
      tx.oncomplete = () => done(req.result);
      tx.onerror = tx.onabort = () => fail(tx.error);
    });
  } finally { db.close(); }
}

export const saveRecord = (record: HistoryRecord) => run("readwrite", (s) => s.add(record));
export const deleteRecord = (id: string) => run("readwrite", (s) => s.delete(id));
export const clearRecords = () => run("readwrite", (s) => s.clear());
/** Newest first. */
export const listRecords = async () => (await run<HistoryRecord[]>("readonly", (s) => s.getAll())).sort((a, b) => b.time - a.time);
/** HR corrected the education: keep the latest record of that candidate in step. */
export async function updateEducation(candidateId: string, education: Education[]) {
  const latest = (await listRecords()).find((r) => r.candidateId === candidateId);
  if (latest) await run("readwrite", (s) => s.put({ ...latest, analysis: { ...latest.analysis, education } }));
}
