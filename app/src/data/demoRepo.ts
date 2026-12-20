import type { Repo } from "./repo";
import { normalizeEgyptianPhone, noUndef, toInternationalPhone } from "./shared";
import type { Admin, AuditEntry, ImportedAdmin, ImportedOutlet, Outlet, RepoSnapshot, Session, UndoOperation } from "./types";

const KEY = "mawaqie-almanafez-demo-v1";
const PASSWORD = "MisrDemo2026!";
interface State extends RepoSnapshot { sessionAdminId: string | null }
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();

function initial(): State {
  const phone = "01000000000";
  return {
    sessionAdminId: null,
    admins: [{ id: "demo-admin", name: "مدير النظام", phone, email: `${toInternationalPhone(phone)}@demo.local`, status: "active", createdAt: now() }],
    audit: [],
    outlets: [
      { id: "demo-1", name: "منفذ القاهرة", status: "متاح", lat: 30.0444, lng: 31.2357, updatedAt: now() },
      { id: "demo-2", name: "منفذ الجيزة", status: "متاح", lat: 30.0131, lng: 31.2089, updatedAt: now() },
      { id: "demo-3", name: "منفذ الإسكندرية", status: "متاح", lat: 31.2001, lng: 29.9187, updatedAt: now() },
    ],
  };
}

export class DemoRepo implements Repo {
  readonly mode = "demo" as const;
  private state: State;
  constructor() {
    try { this.state = JSON.parse(localStorage.getItem(KEY) || "null") as State || initial(); }
    catch { this.state = initial(); }
    this.persist();
  }
  private persist() { localStorage.setItem(KEY, JSON.stringify(noUndef(this.state))); }
  private admin() {
    const admin = this.state.admins.find((item) => item.id === this.state.sessionAdminId && item.status === "active");
    if (!admin) throw new Error("انتهت الجلسة. سجّل الدخول مرة أخرى.");
    return admin;
  }
  private audit(action: string, description: string, undoOp: UndoOperation) {
    const actor = this.admin();
    this.state.audit.unshift({ id: id(), actorId: actor.id, actorName: actor.name, action, description, createdAt: now(), undoOp: noUndef(undoOp) });
  }
  async signIn(phone: string, password: string): Promise<Session> {
    const normalized = normalizeEgyptianPhone(phone);
    const admin = this.state.admins.find((item) => item.phone === normalized && item.status === "active");
    if (!admin || password !== PASSWORD) throw new Error("رقم الموبايل أو كلمة المرور غير صحيحة.");
    this.state.sessionAdminId = admin.id; this.persist(); return { admin };
  }
  async signOut() { this.state.sessionAdminId = null; this.persist(); }
  async getSession(): Promise<Session | null> {
    const admin = this.state.admins.find((item) => item.id === this.state.sessionAdminId && item.status === "active");
    return admin ? { admin } : null;
  }
  async load(): Promise<RepoSnapshot> { this.admin(); return { outlets: [...this.state.outlets], admins: [...this.state.admins], audit: [...this.state.audit] }; }
  async saveOutlet(input: Omit<Outlet, "id" | "updatedAt">, outletId?: string) {
    this.admin();
    const previous = outletId ? this.state.outlets.find((item) => item.id === outletId) ?? null : null;
    const outlet: Outlet = { ...input, id: outletId ?? id(), updatedAt: now() };
    this.state.outlets = [outlet, ...this.state.outlets.filter((item) => item.id !== outlet.id)];
    this.audit(outletId ? "تعديل منفذ" : "إنشاء منفذ", `${outletId ? "تعديل" : "إضافة"} المنفذ «${outlet.name}»`, { collection: "outlets", id: outlet.id, restore: previous });
    this.persist();
  }
  async deleteOutlet(outletId: string) {
    this.admin();
    const previous = this.state.outlets.find((item) => item.id === outletId);
    if (!previous) throw new Error("المنفذ غير موجود.");
    this.state.outlets = this.state.outlets.filter((item) => item.id !== outletId);
    this.audit("حذف منفذ", `حذف المنفذ «${previous.name}»`, { collection: "outlets", id: outletId, restore: previous });
    this.persist();
  }
  async addAdmin(input: ImportedAdmin) {
    this.admin();
    const phone = normalizeEgyptianPhone(input.phone);
    if (this.state.admins.some((item) => item.phone === phone && item.status !== "deleted")) throw new Error("هذا الرقم مسجل بالفعل.");
    const password = input.password || `Demo-${crypto.randomUUID().slice(0, 8)}!`;
    const admin: Admin = { id: id(), name: input.name.trim(), phone, email: `${toInternationalPhone(phone)}@demo.local`, status: "active", createdAt: now() };
    this.state.admins.unshift(admin);
    this.audit("إضافة أدمن", `إضافة الأدمن «${admin.name}»`, { collection: "admins", id: admin.id, restore: null });
    this.persist(); return { phone, password };
  }
  async setAdminStatus(adminId: string, status: "active" | "disabled" | "deleted") {
    this.admin();
    if (adminId === this.state.sessionAdminId && status !== "active") throw new Error("لا يمكنك تعطيل حسابك الحالي.");
    const previous = this.state.admins.find((item) => item.id === adminId);
    if (!previous) throw new Error("الأدمن غير موجود.");
    this.state.admins = this.state.admins.map((item) => item.id === adminId ? { ...item, status } : item);
    this.audit("تغيير حالة أدمن", `تغيير حالة «${previous.name}» إلى ${status}`, { collection: "admins", id: adminId, restore: previous });
    this.persist();
  }
  async deleteAdmin(adminId: string) {
    this.admin();
    if (adminId === this.state.sessionAdminId) throw new Error("لا يمكنك حذف حسابك الحالي.");
    const previous = this.state.admins.find((item) => item.id === adminId);
    if (!previous) throw new Error("الأدمن غير موجود.");
    this.state.admins = this.state.admins.map((item) => item.id === adminId ? { ...item, status: "deleted", deletedAt: now() } : item);
    this.audit("حذف أدمن", `حذف الأدمن «${previous.name}» ناعماً`, { collection: "admins", id: adminId, restore: previous });
    this.persist();
  }
  async restoreAdmin(adminId: string) {
    this.admin();
    const previous = this.state.admins.find((item) => item.id === adminId);
    if (!previous || previous.status !== "deleted") throw new Error("الأدمن غير موجود في المحذوفين.");
    const restored: Admin = { ...previous, status: "active", deletedAt: undefined };
    this.state.admins = this.state.admins.map((item) => item.id === adminId ? restored : item);
    this.audit("استرجاع أدمن", `استرجاع الأدمن «${previous.name}»`, { collection: "admins", id: adminId, restore: previous });
    this.persist();
  }
  async changeOwnPassword(password: string) {
    if (password.length < 8) throw new Error("يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.");
    const admin = this.admin();
    this.audit("تغيير كلمة المرور", `تغيير كلمة مرور «${admin.name}»`, { collection: "admins", id: admin.id, restore: admin }); this.persist();
  }
  async importOutlets(rows: ImportedOutlet[]) {
    this.admin(); let count = 0;
    for (const row of rows) {
      const existing = this.state.outlets.find((item) => item.name.trim().toLocaleLowerCase() === row.name.trim().toLocaleLowerCase());
      await this.saveOutlet(row, existing?.id); count += 1;
    } return count;
  }
  async undo(entry: AuditEntry) {
    this.admin();
    const index = this.state.audit.findIndex((item) => item.id === entry.id);
    if (index < 0 || this.state.audit[index].undoneAt) throw new Error("تم التراجع عن هذا التعديل مسبقًا.");
    const { collection, id: itemId, restore } = entry.undoOp;
    const items = this.state[collection];
    const current = items.find((item) => item.id === itemId) ?? null;
    const remaining = items.filter((item) => item.id !== itemId);
    (this.state as unknown as Record<string, unknown>)[collection] = restore ? [restore, ...remaining] : remaining;
    this.state.audit[index] = { ...this.state.audit[index], undoneAt: now() };
    this.audit("تراجع", `التراجع عن: ${entry.description}`, { collection, id: itemId, restore: current });
    this.persist();
  }
}

export const demoCredentials = { phone: "01000000000", password: PASSWORD };
