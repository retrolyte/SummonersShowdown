// Saves that never crash the game. Browser storage can be blocked, full or wiped,
// so every call falls back to memory and get() falls back to your default.
export function createStore(prefix, storage) {
  if (!prefix) throw Error('createStore needs a prefix, one per game, so saves do not collide');
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  const memory = new Map(), full = key => `${prefix}.${key}`;
  return {
    get(key, fallback = null) {
      if (memory.has(key)) return JSON.parse(memory.get(key)) ?? fallback;
      try { const raw = storage.getItem(full(key)); return raw == null ? fallback : JSON.parse(raw) ?? fallback; } catch { return fallback; }
    },
    // Returns false when the value only lives in memory and will be gone after a reload.
    set(key, value) {
      const raw = JSON.stringify(value);
      if (raw === undefined) { this.remove(key); return true; }
      try { storage.setItem(full(key), raw); memory.delete(key); return true; } catch { memory.set(key, raw); return false; }
    },
    remove(key) { memory.delete(key); try { storage.removeItem(full(key)); } catch { /* nothing saved */ } },
  };
}
