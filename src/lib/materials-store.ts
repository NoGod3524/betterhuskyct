import { describeMaterialFile, parseStoredMaterialsIndex, type MaterialFileDetails, type MaterialsStore, type StoredFile } from "@/lib/materials";
import { isRecord } from "@/lib/payload";

/**
 * The materials store in IndexedDB, which holds files as Blobs and can hold a
 * term's worth — hundreds of megabytes — where localStorage holds a few.
 * Everything stays in this browser.
 */
const DB_NAME = "betterhuskyct-materials";
const DB_VERSION = 1;
const FILES = "files";
const META = "meta";
const INDEX_ID = "index";

function promised<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, DB_VERSION);
    open.onupgradeneeded = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES, { keyPath: "key" });
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: "id" });
    };
    open.onsuccess = () => {
      const db = open.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    open.onerror = () => reject(open.error);
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Material storage transaction aborted"));
  });
}

function describeFiles(store: IDBObjectStore): Promise<MaterialFileDetails[]> {
  return new Promise((resolve, reject) => {
    const details: MaterialFileDetails[] = [];
    const request = store.openCursor();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        resolve(details);
        return;
      }
      details.push(describeMaterialFile(cursor.value as StoredFile));
      cursor.continue();
    };
  });
}

export async function openMaterialsStore(): Promise<MaterialsStore> {
  const db = await openDatabase();
  const read = (name: string) => db.transaction(name, "readonly").objectStore(name);
  function write(stores: string | string[], operation: (transaction: IDBTransaction) => void) {
    const transaction = db.transaction(stores, "readwrite");
    operation(transaction);
    return transactionDone(transaction);
  }

  return {
    keys: async () => (await promised(read(FILES).getAllKeys())).map(String),
    files: async () => (await promised(read(FILES).getAll())) as StoredFile[],
    fileDetails: () => describeFiles(read(FILES)),
    getFile: async (key) => ((await promised(read(FILES).get(key))) as StoredFile | undefined) ?? null,
    putFile: (file) => write(FILES, (transaction) => { transaction.objectStore(FILES).put(file); }),
    deleteFile: (key) => write(FILES, (transaction) => { transaction.objectStore(FILES).delete(key); }),
    getIndex: async () => {
      const row: unknown = await promised(read(META).get(INDEX_ID));
      return isRecord(row) ? parseStoredMaterialsIndex(row.index) : null;
    },
    putIndex: (index) => write(META, (transaction) => { transaction.objectStore(META).put({ id: INDEX_ID, index }); }),
    clear: () => write([FILES, META], (transaction) => {
      transaction.objectStore(FILES).clear();
      transaction.objectStore(META).clear();
    }),
    close: () => db.close(),
  };
}
