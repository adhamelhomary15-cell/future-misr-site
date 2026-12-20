import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, signOut as firebaseSignOut, updatePassword } from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { getFirestore } from "firebase/firestore";
import type { Repo } from "./repo";
import { noUndef, phoneEmail, normalizeEgyptianPhone, toInternationalPhone } from "./shared";
import type { Admin, AdminStatus, AuditEntry, ImportedAdmin, ImportedOutlet, Outlet, RepoSnapshot, Session } from "./types";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function activeSession(): Promise<Session | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const snap = await getDoc(doc(db, "admins", user.uid));
  if (!snap.exists()) return null;
  const admin = { id: snap.id, ...snap.data() } as Admin;
  return admin.status === "active" ? { admin } : null;
}

export class FirebaseRepo implements Repo {
  readonly mode = "firebase" as const;
  async signIn(phone: string, password: string): Promise<Session> {
    const normalized = normalizeEgyptianPhone(phone);
    const index = await getDoc(doc(db, "phoneIndex", toInternationalPhone(normalized)));
    if (!index.exists()) throw new Error("رقم الموبايل غير مسجل.");
    const uid = String(index.data().uid);
    await signInWithEmailAndPassword(auth, phoneEmail(normalized), password);
    const snap = await getDoc(doc(db, "admins", uid));
    if (!snap.exists()) throw new Error("الحساب غير موجود.");
    const admin = { id: snap.id, ...snap.data() } as Admin;
    if (admin.status !== "active") throw new Error("الحساب معطل أو محذوف.");
    return { admin };
  }
  async signOut() { await firebaseSignOut(auth); }
  async getSession() { return activeSession(); }
  async load(): Promise<RepoSnapshot> {
    const session = await activeSession();
    if (!session) throw new Error("يجب تسجيل الدخول.");
    const [outlets, admins, audit] = await Promise.all([
      getDocs(collection(db, "outlets")),
      getDocs(collection(db, "admins")),
      getDocs(collection(db, "audit")),
    ]);
    return {
      outlets: outlets.docs.map((item) => ({ id: item.id, ...item.data() } as Outlet)),
      admins: admins.docs.map((item) => ({ id: item.id, ...item.data() } as Admin)),
      audit: audit.docs.map((item) => ({ id: item.id, ...item.data() } as AuditEntry)),
    };
  }
  async saveOutlet(input: Omit<Outlet, "id" | "updatedAt">, id?: string) {
    const session = await activeSession();
    if (!session) throw new Error("يجب تسجيل الدخول.");
    const ref = id ? doc(db, "outlets", id) : doc(collection(db, "outlets"));
    const previous = id ? (await getDoc(ref)).data() as Outlet | undefined : undefined;
    const outlet: Outlet = { ...input, id: ref.id, updatedAt: new Date().toISOString() };
    await setDoc(ref, noUndef(outlet));
    await this.writeAudit(outlet.id, session, `${previous ? "تعديل" : "إضافة"} المنفذ «${outlet.name}»`, {
      collection: "outlets", id: ref.id, restore: previous ?? null,
    }, previous ? "تعديل منفذ" : "إنشاء منفذ");
  }
  private async writeAudit(id: string, session: Session, description: string, undoOp: AuditEntry["undoOp"], action: string) {
    await setDoc(doc(db, "audit", id), noUndef({
      id,
      actorId: session.admin.id,
      actorName: session.admin.name,
      action,
      description,
      createdAt: new Date().toISOString(),
      undoOp,
    }));
  }
  async deleteOutlet(id: string) {
    const session = await activeSession();
    if (!session) throw new Error("يجب تسجيل الدخول.");
    const ref = doc(db, "outlets", id);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error("المنفذ غير موجود.");
    const previous = { id, ...snap.data() } as Outlet;
    await deleteDoc(ref);
    await this.writeAudit(crypto.randomUUID(), session, `حذف المنفذ «${previous.name}»`, { collection: "outlets", id, restore: previous }, "حذف منفذ");
  }
  async addAdmin(_input: ImportedAdmin): Promise<{ phone: string; password: string }> {
    throw new Error("الإضافة بالجملة للأدمنز متاحة في demo حاليًا؛ أعد تهيئة Firebase Auth من لوحة المشروع.");
  }
  async setAdminStatus(_id: string, _status: AdminStatus) { throw new Error("غير متاح في وضع Firebase الحالي."); }
  async deleteAdmin(_id: string) { throw new Error("غير متاح في وضع Firebase الحالي."); }
  async restoreAdmin(_id: string) { throw new Error("غير متاح في وضع Firebase الحالي."); }
  async changeOwnPassword(password: string) {
    if (!auth.currentUser) throw new Error("يجب تسجيل الدخول.");
    await updatePassword(auth.currentUser, password);
  }
  async importOutlets(rows: ImportedOutlet[]) {
    const session = await activeSession();
    if (!session) throw new Error("يجب تسجيل الدخول.");
    let count = 0;
    for (const row of rows) {
      const outlets = await getDocs(collection(db, "outlets"));
      const existing = outlets.docs.find((item) => String(item.data().name).trim().toLocaleLowerCase() === row.name.trim().toLocaleLowerCase());
      await this.saveOutlet(row, existing?.id);
      count += 1;
    }
    return count;
  }
  async undo(entry: AuditEntry) {
    const session = await activeSession();
    if (!session) throw new Error("يجب تسجيل الدخول.");
    if (entry.undoneAt) throw new Error("تم التراجع عن هذا التعديل مسبقًا.");
    const { collection: name, id, restore } = entry.undoOp;
    const ref = doc(db, name, id);
    if (restore) await setDoc(ref, noUndef(restore));
    else await deleteDoc(ref);
    await setDoc(doc(db, "audit", entry.id), noUndef({ ...entry, undoneAt: new Date().toISOString() }));
    await this.writeAudit(crypto.randomUUID(), session, `التراجع عن: ${entry.description}`, { collection: name, id, restore: null }, "تراجع");
  }
}
