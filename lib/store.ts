import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import * as SQLite from "expo-sqlite";

// Initialize SQLite database
const db = SQLite.openDatabaseSync("receipt-app.db");

// Create table if it doesn't exist
db.execSync(`
  CREATE TABLE IF NOT EXISTS storage (
    key TEXT PRIMARY KEY,
    value TEXT
  );
`);

const sqliteStorage = {
  setItem: (name: string, value: string) => {
    try {
      db.runSync(
        "INSERT OR REPLACE INTO storage (key, value) VALUES (?, ?)",
        [name, value]
      );
    } catch (e) {
      console.error("SQLite setItem error:", e);
    }
  },
  getItem: (name: string) => {
    try {
      const result = db.getFirstSync<{ value: string }>(
        "SELECT value FROM storage WHERE key = ?",
        [name]
      );
      return result?.value ?? null;
    } catch (e) {
      console.error("SQLite getItem error:", e);
      return null;
    }
  },
  removeItem: (name: string) => {
    try {
      db.runSync("DELETE FROM storage WHERE key = ?", [name]);
    } catch (e) {
      console.error("SQLite removeItem error:", e);
    }
  },
};

interface PhotoMetadata {
  title: string;
  location: string;
}

interface AppState {
  // Gallery refresh
  refreshTrigger: number;
  triggerRefresh: () => void;

  // Settings
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;

  // Theme
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;

  // Gallery filters
  groupBy: "monthly" | "weekly";
  setGroupBy: (groupBy: "monthly" | "weekly") => void;

  sortOrder: "asc" | "desc";
  setSortOrder: (sortOrder: "asc" | "desc") => void;

  // Photo metadata (title and location)
  photoMetadata: Record<string, PhotoMetadata>;
  setPhotoMetadata: (photoId: string, metadata: PhotoMetadata) => void;
  getPhotoMetadata: (photoId: string) => PhotoMetadata | undefined;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Gallery refresh
      refreshTrigger: 0,
      triggerRefresh: () =>
        set((state) => ({ refreshTrigger: state.refreshTrigger + 1 })),

      // Settings
      soundEnabled: true,
      setSoundEnabled: (enabled: boolean) => set({ soundEnabled: enabled }),

      // Theme
      theme: "dark",
      setTheme: (theme: "light" | "dark") => set({ theme }),

      // Gallery filters
      groupBy: "monthly",
      setGroupBy: (groupBy: "monthly" | "weekly") => set({ groupBy }),

      sortOrder: "desc",
      setSortOrder: (sortOrder: "asc" | "desc") => set({ sortOrder }),

      // Photo metadata
      photoMetadata: {},
      setPhotoMetadata: (photoId: string, metadata: PhotoMetadata) =>
        set((state) => ({
          photoMetadata: {
            ...state.photoMetadata,
            [photoId]: metadata,
          },
        })),
      getPhotoMetadata: (photoId: string) => {
        return get().photoMetadata[photoId];
      },
    }),
    {
      name: "receipt-app-storage",
      storage: createJSONStorage(() => sqliteStorage),
    }
  )
);
