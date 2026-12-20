export type AdminStatus = "active" | "disabled" | "deleted";

export interface Admin {
  id: string;
  name: string;
  phone: string;
  email: string;
  status: AdminStatus;
  createdAt: string;
  deletedAt?: string;
}

export interface Outlet {
  id: string;
  name: string;
  status: string;
  lat: number;
  lng: number;
  image?: string;
  updatedAt: string;
}

export type UndoCollection = "outlets" | "admins";

export interface UndoOperation {
  collection: UndoCollection;
  id: string;
  restore: Outlet | Admin | null;
}

export interface AuditEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  description: string;
  createdAt: string;
  undoOp: UndoOperation;
  undoneAt?: string;
}

export interface Session {
  admin: Admin;
}

export interface RepoSnapshot {
  outlets: Outlet[];
  admins: Admin[];
  audit: AuditEntry[];
}

export interface ImportedOutlet {
  name: string;
  status: string;
  lat: number;
  lng: number;
  image?: string;
}

export interface ImportedAdmin {
  name: string;
  phone: string;
  password?: string;
}
