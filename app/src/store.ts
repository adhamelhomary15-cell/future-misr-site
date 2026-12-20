import { create } from "zustand";
import type { Repo } from "./data/repo";
import type { Session, RepoSnapshot } from "./data/types";

interface AppState {
  repo: Repo | null;
  session: Session | null;
  snapshot: RepoSnapshot;
  setRepo: (repo: Repo) => void;
  setSession: (session: Session | null) => void;
  setSnapshot: (snapshot: RepoSnapshot) => void;
  refresh: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  repo: null,
  session: null,
  snapshot: { outlets: [], admins: [], audit: [] },
  setRepo: (repo) => set({ repo }),
  setSession: (session) => set({ session }),
  setSnapshot: (snapshot) => set({ snapshot }),
  refresh: async () => {
    const repo = get().repo;
    if (!repo) return;
    set({ snapshot: await repo.load() });
  },
}));
