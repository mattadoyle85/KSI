/**
 * Fast key-value storage via MMKV (the original app used react-native-mmkv).
 * Used for the auth token + lightweight caches.
 */
import { createMMKV } from "react-native-mmkv";

// react-native-mmkv v4 is factory-based (Nitro): createMMKV() instead of `new MMKV()`.
export const storage = createMMKV({ id: "ksi-app" });

export const tokenStore = {
  get: () => storage.getString("auth.token") ?? null,
  set: (t: string) => storage.set("auth.token", t),
  clear: () => storage.remove("auth.token"),
};
