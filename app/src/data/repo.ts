import type {
  AdminStatus,
  AuditEntry,
  ImportedAdmin,
  ImportedOutlet,
  Outlet,
  RepoSnapshot,
  Session,
} from "./types";

export interface Repo {
  readonly mode: "demo" | "firebase";
  signIn(phone: string, password: string): Promise<Session>;
  signOut(): Promise<void>;
  getSession(): Promise<Session | null>;
  load(): Promise<RepoSnapshot>;
  saveOutlet(input: Omit<Outlet, "id" | "updatedAt">, id?: string): Promise<void>;
  deleteOutlet(id: string): Promise<void>;
  addAdmin(input: ImportedAdmin): Promise<{ phone: string; password: string }>;
  setAdminStatus(id: string, status: AdminStatus): Promise<void>;
  deleteAdmin(id: string): Promise<void>;
  restoreAdmin(id: string): Promise<void>;
  changeOwnPassword(password: string): Promise<void>;
  importOutlets(rows: ImportedOutlet[]): Promise<number>;
  undo(entry: AuditEntry): Promise<void>;
}

export function requireAdmin(session: Session | null): asserts session is Session {
  if (!session?.admin || session.admin.status !== "active") {
    throw new Error("يجب تسجيل الدخول بحساب أدمن نشط.");
  }
}

export function can(
  session: Session | null,
  _operation: "outlet:write" | "admin:write" | "audit:undo",
): boolean {
  return session?.admin.status === "active";
}
