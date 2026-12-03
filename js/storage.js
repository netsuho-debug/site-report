/* 보고서 저장소: IndexedDB (사진 포함 용량이 커서 localStorage 대신 사용) */
const Store = (() => {
  const DB_NAME = 'site-report';
  const STORE = 'reports';
  let dbPromise;

  function db() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }

  async function tx(mode, fn) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction(STORE, mode);
      const result = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(result && 'result' in result ? result.result : undefined);
      t.onerror = () => reject(t.error);
    });
  }

  return {
    put: (report) => tx('readwrite', (s) => s.put(report)),
    get: (id) => tx('readonly', (s) => s.get(id)),
    remove: (id) => tx('readwrite', (s) => s.delete(id)),
    async list() {
      const all = await tx('readonly', (s) => s.getAll());
      return (all || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    },
  };
})();

/* 간단한 설정값 (API 키 등) */
const Settings = {
  get(key, def = '') { try { return localStorage.getItem('sr.' + key) ?? def; } catch { return def; } },
  set(key, val) { try { localStorage.setItem('sr.' + key, val); } catch { /* 저장 불가 환경 무시 */ } },
};
