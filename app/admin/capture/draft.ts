// Keeps the photos of the current job on the phone, so a reload or a call does not lose them.
export type Draft = { photos: Record<string, Blob>; spin: Blob[] };

const EMPTY: Draft = { photos: {}, spin: [] };

function store<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open("vra-capture", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("draft");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction("draft", mode);
      const request = work(tx.objectStore("draft"));
      tx.oncomplete = () => {
        open.result.close();
        resolve(request.result);
      };
      tx.onerror = tx.onabort = () => {
        open.result.close();
        reject(tx.error);
      };
    };
  });
}

export async function loadDraft(): Promise<Draft> {
  try {
    return ((await store("readonly", (s) => s.get("current"))) as Draft | undefined) ?? EMPTY;
  } catch {
    return EMPTY;
  }
}

// Returns false when the phone could not store it (private mode, no space).
export async function saveDraft(draft: Draft) {
  try {
    await store("readwrite", (s) => s.put(draft, "current"));
    return true;
  } catch {
    return false;
  }
}
