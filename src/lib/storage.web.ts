/**
 * Web implementation of storage (Metro picks this over storage.ts on web).
 * MMKV is native-only, so on web we back the same tiny API with localStorage,
 * falling back to an in-memory map where localStorage isn't available.
 */
const mem = new Map<string, string>();

const backend = {
  get(key: string): string | null {
    try {
      return typeof localStorage !== "undefined"
        ? localStorage.getItem(key)
        : mem.get(key) ?? null;
    } catch {
      return mem.get(key) ?? null;
    }
  },
  set(key: string, value: string) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(key, value);
      else mem.set(key, value);
    } catch {
      mem.set(key, value);
    }
  },
  remove(key: string) {
    try {
      if (typeof localStorage !== "undefined") localStorage.removeItem(key);
      else mem.delete(key);
    } catch {
      mem.delete(key);
    }
  },
};

export const storage = {
  getString: (key: string) => backend.get(key) ?? undefined,
  set: (key: string, value: string) => backend.set(key, value),
  remove: (key: string) => backend.remove(key),
};

export const tokenStore = {
  get: () => backend.get("auth.token"),
  set: (t: string) => backend.set("auth.token", t),
  clear: () => backend.remove("auth.token"),
};
