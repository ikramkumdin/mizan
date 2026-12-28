import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createUserWithEmailAndPassword, getRedirectResult, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect, signOut, updateProfile, type User } from "firebase/auth";
import { collection, deleteDoc, doc, onSnapshot, setDoc, writeBatch } from "firebase/firestore";
import { auth, fs, google, hasFirebase } from "./firebase";
import { COLS, type Col, type Collections, type Settings } from "./types";
import { demoData, starterData } from "./seed";

type Docs = { [K in Col]: Collections[K][] };
const EMPTY = Object.fromEntries(COLS.map((c) => [c, []])) as unknown as Docs;
export const DEFAULT_SETTINGS: Settings = { id: "me", base: "ETB", rates: { USD: 157, EUR: 170, SAR: 41.8, AED: 42.7, GBP: 199 }, weekStart: 1 };

type Store = Docs & {
  ready: boolean;
  mode: "cloud" | "demo" | "signedOut";
  user?: User | null;
  me: Settings;
  put: <K extends Col>(col: K, d: Collections[K]) => Promise<void>;
  putMany: (docs: { col: Col; d: Collections[Col] }[]) => Promise<void>;
  del: (col: Col, id: string) => Promise<void>;
  signIn: () => Promise<void>;
  signInEmail: (email: string, password: string, create: boolean, name?: string) => Promise<string | undefined>;
  resetPassword: (email: string) => Promise<string | undefined>;
  signOutNow: () => Promise<void>;
  authError?: string;
};
const Ctx = createContext<Store | null>(null);
export const useData = () => useContext(Ctx)!;

/* ── demo mode: everything in this browser's storage ── */
const KEY = "mizan-demo-v1";
type Local = { [K in Col]?: Record<string, Collections[K]> };
const readLocal = (): Local => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } };
const writeLocal = (l: Local) => { localStorage.setItem(KEY, JSON.stringify(l)); window.dispatchEvent(new Event("mizan-local")); };
const localDocs = (l: Local) => Object.fromEntries(COLS.map((c) => [c, Object.values(l[c] ?? {})])) as unknown as Docs;

function friendly(code?: string) {
  switch (code) {
    case "auth/invalid-credential": case "auth/wrong-password": case "auth/user-not-found": return "That email and password don't match. Try again, or reset your password.";
    case "auth/email-already-in-use": return "There's already an account with this email. Sign in instead.";
    case "auth/weak-password": return "Use a password with at least 6 characters.";
    case "auth/invalid-email": return "That doesn't look like an email address.";
    case "auth/too-many-requests": return "Too many tries. Wait a few minutes and try again.";
    case "auth/operation-not-allowed": return "Email sign-in isn't turned on yet in Firebase (Authentication → Sign-in method → Email/Password).";
    case "auth/network-request-failed": return "No internet connection. Try again when you're online.";
    default: return `Something went wrong (${code ?? "unknown"}).`;
  }
}
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

export function DataProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(hasFirebase ? undefined : null);
  const [docs, setDocs] = useState<Docs>(EMPTY);
  const [loaded, setLoaded] = useState<Set<Col>>(new Set());
  const [authError, setAuthError] = useState<string>();
  const [serverChecked, setServerChecked] = useState(!hasFirebase); // settings confirmed by the server, not just the local cache

  // auth
  useEffect(() => {
    if (!auth) return;
    getRedirectResult(auth).catch((e) => setAuthError(String(e?.code ?? e)));
    return onAuthStateChanged(auth, (u) => setUser(u));
  }, []);

  // data
  useEffect(() => {
    if (hasFirebase) {
      if (!user || !fs) { setDocs(EMPTY); setLoaded(new Set()); setServerChecked(false); return; }
      const offs = COLS.map((c) =>
        onSnapshot(collection(fs!, "users", user.uid, c), { includeMetadataChanges: c === "settings" }, (snap) => {
          setDocs((d) => ({ ...d, [c]: snap.docs.map((x) => x.data()) }));
          setLoaded((s) => (s.has(c) ? s : new Set([...s, c])));
          if (c === "settings" && !snap.metadata.fromCache) setServerChecked(true);
        }, (e) => setAuthError(String(e.code ?? e))),
      );
      return () => offs.forEach((o) => o());
    }
    const sync = () => { setDocs(localDocs(readLocal())); setLoaded(new Set(COLS)); };
    sync();
    window.addEventListener("mizan-local", sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("mizan-local", sync); window.removeEventListener("storage", sync); };
  }, [user]);

  const api = useMemo(() => {
    const report = (e: unknown) => setAuthError(`Couldn't save: ${(e as { code?: string }).code ?? String(e)}`);
    const put = async <K extends Col>(col: K, d: Collections[K]) => {
      if (col === "wishes") d = { ...d, updatedAt: new Date().toISOString() }; // Lifolio reads this list too
      // offline-first: the write lands in the local cache at once and syncs later, so don't wait for the server
      if (hasFirebase) { if (user && fs) setDoc(doc(fs, "users", user.uid, col, d.id), d).catch(report); return; }
      const l = readLocal(); l[col] = { ...(l[col] ?? {}), [d.id]: d } as Local[K]; writeLocal(l);
    };
    const putMany = async (list: { col: Col; d: Collections[Col] }[]) => {
      if (hasFirebase) {
        if (!user || !fs) return;
        for (let i = 0; i < list.length; i += 400) {
          const b = writeBatch(fs);
          for (const { col, d } of list.slice(i, i + 400)) b.set(doc(fs, "users", user.uid, col, d.id), d);
          b.commit().catch(report);
        }
        return;
      }
      const l = readLocal();
      for (const { col, d } of list) (l as Record<string, Record<string, unknown>>)[col] = { ...(l[col] ?? {}), [d.id]: d };
      writeLocal(l);
    };
    const del = async (col: Col, id: string) => {
      if (hasFirebase) { if (user && fs) deleteDoc(doc(fs, "users", user.uid, col, id)).catch(report); return; }
      const l = readLocal(); if (l[col]) delete (l[col] as Record<string, unknown>)[id]; writeLocal(l);
    };
    const signIn = async () => {
      if (!auth) return;
      setAuthError(undefined);
      try {
        if (standalone()) await signInWithRedirect(auth, google);
        else await signInWithPopup(auth, google);
      } catch (e) {
        const code = (e as { code?: string }).code ?? String(e);
        if (code === "auth/popup-blocked") await signInWithRedirect(auth, google);
        else if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") setAuthError(code);
      }
    };
    const signOutNow = async () => { if (auth) await signOut(auth); };
    const signInEmail = async (email: string, password: string, create: boolean, name?: string) => {
      if (!auth) return "Sign-in isn't set up yet.";
      try {
        if (create) {
          const c = await createUserWithEmailAndPassword(auth, email.trim(), password);
          if (name?.trim()) await updateProfile(c.user, { displayName: name.trim() });
        } else await signInWithEmailAndPassword(auth, email.trim(), password);
      } catch (e) { return friendly((e as { code?: string }).code); }
    };
    const resetPassword = async (email: string) => {
      if (!auth) return "Sign-in isn't set up yet.";
      try { await sendPasswordResetEmail(auth, email.trim()); } catch (e) { return friendly((e as { code?: string }).code); }
    };
    return { put, putMany, del, signIn, signOutNow, signInEmail, resetPassword };
  }, [user]);

  const ready = hasFirebase ? user === null || (!!user && loaded.has("settings") && loaded.size === COLS.length) : loaded.size === COLS.length;
  const me = (docs.settings.find((s) => s.id === "me") as Settings | undefined) ?? DEFAULT_SETTINGS;

  // first run: starter accounts for everyone; example data in demo mode
  useEffect(() => {
    // never seed from an empty local cache: on a new phone the real data may still be on its way
    if (!ready || (hasFirebase && (!user || !serverChecked))) return;
    if (docs.settings.some((s) => s.id === "me" && s.seeded)) return;
    const data = hasFirebase ? starterData() : demoData();
    api.putMany([{ col: "settings", d: { ...DEFAULT_SETTINGS, ...me, seeded: true, name: me.name ?? user?.displayName?.split(" ")[0] } }, ...data]);
  }, [ready, user, serverChecked, docs.settings, api, me]);

  const value: Store = { ...docs, ...api, ready, user, me, authError, mode: hasFirebase ? (user ? "cloud" : "signedOut") : "demo" };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
