import type { Repo } from "./repo";

export async function createRepo(): Promise<Repo> {
  if (import.meta.env.VITE_FIREBASE_API_KEY?.trim()) {
    const { FirebaseRepo } = await import("./firebaseRepo");
    return new FirebaseRepo();
  }
  const { DemoRepo } = await import("./demoRepo");
  return new DemoRepo();
}
