// Live admin data, backed by Firestore (project ksi-app-6ed14).
// Subscribes to the users / organizations / posts collections in real time, so
// moderation actions and (eventually) real app writes show up without a refresh.
// Demo data from sample.ts is used only to seed a confirmed-empty database.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  collection,
  doc,
  onSnapshot,
  updateDoc,
  writeBatch,
  runTransaction,
  getCountFromServer,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  users as seedUsers,
  organizations as seedOrgs,
  posts as seedPosts,
  type User,
  type Organization,
  type Post,
  type ReqStatus,
} from "@/data/sample";

type AdminData = {
  users: User[];
  organizations: Organization[];
  posts: Post[];
  loading: boolean;
  /** A collection subscription failed (e.g. permission denied); data is unreliable. */
  error: string | null;
  /** True once all collections have loaded with no error and all are empty. */
  empty: boolean;
  seeding: boolean;
  seedError: string | null;
  seedDemoData: () => Promise<void>;
  updateOrg: (id: string, patch: Partial<Organization>) => Promise<void>;
  completeRequirement: (id: string, label: string) => Promise<void>;
  updatePost: (id: string, patch: Partial<Post>) => Promise<void>;
};

const Ctx = createContext<AdminData | null>(null);

function useCollection<T extends { id: string }>(
  name: string,
): { rows: T[]; loaded: boolean; error: string | null } {
  const [rows, setRows] = useState<T[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, name),
      (snap) => {
        setRows(snap.docs.map((d) => ({ ...(d.data() as T), id: d.id })));
        setError(null);
        setLoaded(true);
      },
      (err) => {
        console.error(`[store] ${name} subscription error`, err);
        setError(err instanceof Error ? err.message : `Could not load ${name}.`);
        setLoaded(true);
      },
    );
    return unsub;
  }, [name]);
  return { rows, loaded, error };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { rows: users, loaded: uLoaded, error: uErr } = useCollection<User>("users");
  const { rows: organizations, loaded: oLoaded, error: oErr } = useCollection<Organization>("organizations");
  const { rows: posts, loaded: pLoaded, error: pErr } = useCollection<Post>("posts");

  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  const loading = !uLoaded || !oLoaded || !pLoaded;
  const error = uErr || oErr || pErr || null;
  // Only "empty" when every collection loaded cleanly (no error) and is empty.
  const empty = !loading && !error && users.length === 0 && organizations.length === 0 && posts.length === 0;

  const value = useMemo<AdminData>(() => {
    const seedDemoData = async () => {
      setSeeding(true);
      setSeedError(null);
      try {
        // Confirm emptiness against the SERVER (not a possibly-stale offline cache)
        // so seeding can't overwrite real data that a cached snapshot didn't show.
        const counts = await Promise.all([
          getCountFromServer(collection(db, "users")),
          getCountFromServer(collection(db, "organizations")),
          getCountFromServer(collection(db, "posts")),
        ]);
        if (counts.some((c) => c.data().count > 0)) {
          setSeedError("The database already has data — seeding was cancelled so nothing is overwritten.");
          return;
        }
        const batch = writeBatch(db);
        for (const u of seedUsers) batch.set(doc(db, "users", u.id), u);
        for (const o of seedOrgs) batch.set(doc(db, "organizations", o.id), o);
        for (const p of seedPosts) batch.set(doc(db, "posts", p.id), p);
        await batch.commit();
      } catch (e) {
        setSeedError(e instanceof Error ? e.message : "Failed to seed data.");
      } finally {
        setSeeding(false);
      }
    };

    const updateOrg = async (id: string, patch: Partial<Organization>) => {
      await updateDoc(doc(db, "organizations", id), patch);
    };

    // Read-modify-write the requirements array atomically, so concurrent moderator
    // edits can't clobber one another or persist stale funding state.
    const completeRequirement = async (id: string, label: string) => {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, "organizations", id);
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const o = snap.data() as Organization;
        const requirements = (o.requirements ?? []).map((r) =>
          r.label === label ? { ...r, status: "complete" as ReqStatus } : r,
        );
        const allDone = requirements.every((r) => r.status === "complete");
        tx.update(ref, {
          requirements,
          ...(allDone && o.status === "approved"
            ? { payoutsEnabled: true, chargesEnabled: true, stripe: "active", disabledReason: "" }
            : {}),
        });
      });
    };

    const updatePost = async (id: string, patch: Partial<Post>) => {
      await updateDoc(doc(db, "posts", id), patch);
    };

    // Sort for stable display (Firestore returns by document id otherwise).
    const byJoined = [...users].sort((a, b) => (a.joined < b.joined ? 1 : -1));
    const byApplied = [...organizations].sort((a, b) => (a.appliedAt < b.appliedAt ? 1 : -1));
    const byCreated = [...posts].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

    return {
      users: byJoined,
      organizations: byApplied,
      posts: byCreated,
      loading,
      error,
      empty,
      seeding,
      seedError,
      seedDemoData,
      updateOrg,
      completeRequirement,
      updatePost,
    };
  }, [users, organizations, posts, loading, error, empty, seeding, seedError]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdminData(): AdminData {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdminData must be used within DataProvider");
  return v;
}
