const DATABASE_NAME = "mdx-oracle-drafts";
const DATABASE_VERSION = 1;
const DRAFTS_STORE = "drafts";
const databasePromises = new WeakMap<IDBFactory, Promise<IDBDatabase>>();

export interface DraftStore<T extends { submission_id: string }> {
  get(submissionId: string): Promise<T | undefined>;
  put(draft: T): Promise<void>;
  getAll(): Promise<T[]>;
  delete(submissionId: string): Promise<void>;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction failed"));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction was aborted"));
  });
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  const existing = databasePromises.get(factory);
  if (existing) return existing;

  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open(DATABASE_NAME, DATABASE_VERSION);
    let settled = false;

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(DRAFTS_STORE)) {
        database.createObjectStore(DRAFTS_STORE, { keyPath: "submission_id" });
      }
    };

    request.onsuccess = () => {
      const database = request.result;
      if (settled) {
        database.close();
        return;
      }
      settled = true;
      database.onversionchange = () => {
        database.close();
        databasePromises.delete(factory);
      };
      resolve(database);
    };
    request.onerror = () => {
      if (settled) return;
      settled = true;
      reject(request.error ?? new Error("Could not open local draft storage"));
    };
    request.onblocked = () => {
      if (settled) return;
      settled = true;
      reject(new Error("Local draft storage is blocked by another open tab"));
    };
  });

  databasePromises.set(factory, opening);
  void opening.catch(() => {
    if (databasePromises.get(factory) === opening) databasePromises.delete(factory);
  });
  return opening;
}

/**
 * Open the one-store IndexedDB wrapper. The factory parameter keeps the storage
 * boundary replaceable in tests; production uses the browser's IndexedDB.
 */
export async function openDraftStore<T extends { submission_id: string }>(
  factory: IDBFactory = indexedDB,
): Promise<DraftStore<T>> {
  return {
    async get(submissionId) {
      const database = await openDatabase(factory);
      const transaction = database.transaction(DRAFTS_STORE, "readonly");
      const done = transactionComplete(transaction);
      const result = requestResult(
        transaction.objectStore(DRAFTS_STORE).get(submissionId) as IDBRequest<T | undefined>,
      );
      const [draft] = await Promise.all([result, done]);
      return draft;
    },

    async put(draft) {
      const database = await openDatabase(factory);
      const transaction = database.transaction(DRAFTS_STORE, "readwrite");
      const done = transactionComplete(transaction);
      transaction.objectStore(DRAFTS_STORE).put(draft);
      await done;
    },

    async getAll() {
      const database = await openDatabase(factory);
      const transaction = database.transaction(DRAFTS_STORE, "readonly");
      const done = transactionComplete(transaction);
      const result = requestResult(
        transaction.objectStore(DRAFTS_STORE).getAll() as IDBRequest<T[]>,
      );
      const [drafts] = await Promise.all([result, done]);
      return drafts;
    },

    async delete(submissionId) {
      const database = await openDatabase(factory);
      const transaction = database.transaction(DRAFTS_STORE, "readwrite");
      const done = transactionComplete(transaction);
      transaction.objectStore(DRAFTS_STORE).delete(submissionId);
      await done;
    },
  };
}
