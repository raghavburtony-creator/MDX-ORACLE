// The phone's farmer key (#77, A12): 128 random bits, made once and kept in IndexedDB.
// Whoever holds it is that farmer, so it is never logged, shown or put in a URL.

// The same spelling the backend accepts (backend/routes/farmer.py).
const KEY_PATTERN = /^[0-9a-f]{32}$/;

// ASSUMPTION: the key has its own database, so adding the drafts database (#81) needs no
// version change here.
const DATABASE = "mdx-oracle-farmer";
const STORE = "farmer";
const RECORD = "key";

export interface FarmerKeyStore {
  /** The stored key if it is a valid one, else `candidate` after storing it. One atomic step. */
  getOrCreate(candidate: string): Promise<string>;
}

export function isFarmerKey(value: unknown): value is string {
  return typeof value === "string" && KEY_PATTERN.test(value);
}

export function randomFarmerKey(): string {
  // getRandomValues, not randomUUID: it also works on a plain-http test address.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function indexedDbKeyStore(): FarmerKeyStore {
  return {
    async getOrCreate(candidate) {
      const database = await openDatabase();
      try {
        return await new Promise<string>((resolve, reject) => {
          // Read and write in one transaction, so two open tabs end up with the same key.
          const transaction = database.transaction(STORE, "readwrite");
          const store = transaction.objectStore(STORE);
          let key = candidate;
          const read = store.get(RECORD);
          read.onsuccess = () => {
            if (isFarmerKey(read.result)) key = read.result;
            else store.put(candidate, RECORD);
          };
          // Only a committed key is handed out: one that was not saved would own reports
          // that nobody can open again.
          transaction.oncomplete = () => resolve(key);
          // `error` is null when the abort has no cause of its own.
          transaction.onabort = () =>
            reject(transaction.error ?? new Error("The farmer key could not be saved."));
        });
      } finally {
        database.close();
      }
    },
  };
}

/** This phone's key, made on first use. Rejects when the phone can't store it. */
export function getFarmerKey(store: FarmerKeyStore = indexedDbKeyStore()): Promise<string> {
  return store.getOrCreate(randomFarmerKey());
}
