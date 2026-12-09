// Live admin data, backed by Firestore (project ksi-app-6ed14).
// Subscribes to the users / organizations / posts collections in real time, so
// moderation actions and (eventually) real app writes show up without a refresh.
// Demo data from sample.ts is used only to seed an empty database on first run.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  collection,
  doc,
  onSnapshot,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  users as seedUsers,
  organizations as seedOrgs,
  posts as seedPosts,
  donationsSeries,
  type User,
  type Organization,
  type Post,
} from "@/data/sample";

type AdminData = {
  users: User[];
  organizations: Organization[];
  posts: Post[];
  donationsSeries: number[];
  loading: boolean;
  /** True once all collections have loaded and all are empty. */
  empty: boolean;
  seeding: boolean;
  seedError: string | null;
  seedDemoData: () => Promise<void>;
  updateOrg: (id: string, patch: Partial<Organization>) => Promise<void>;
  updatePost: (id: string, patch: Partial<Post>) => Promise<void>;
};

const Ctx = createContext<AdminData | null>(null);

function useCollection<T extends { id: string }>(name: string): { rows: T[]; loaded: boolean } {
  const [rows, setRows] = useState<T[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, name),
      (snap) => {
        setRows(snap.docs.map((d) => ({ ...(d.data() as T), id: d.id })));
        setLoaded(true);
      },
      (err) => {
        console.error(`[store] ${name} subscription error`, err);
        setLoaded(true);
      },
    );
    return unsub;
  }, [name]);
  return { rows, loaded };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { rows: users, loaded: uLoaded } = useCollection<User>("users");
  const { rows: organizations, loaded: oLoaded } = useCollection<Organization>("organizations");
  const { rows: posts, loaded: pLoaded } = useCollection<Post>("posts");

  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  const loading = !uLoaded || !oLoaded || !pLoaded;
  const empty = !loading && users.length === 0 && organizations.length === 0 && posts.length === 0;

  const value = useMemo<AdminData>(() => {
    const seedDemoData = async () => {
      setSeeding(true);
      setSeedError(null);
      try {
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
      donationsSeries,
      loading,
      empty,
      seeding,
      seedError,
      seedDemoData,
      updateOrg,
      updatePost,
    };
  }, [users, organizations, posts, loading, empty, seeding, seedError]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdminData(): AdminData {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdminData must be used within DataProvider");
  return v;
}
