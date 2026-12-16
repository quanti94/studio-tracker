export type Currency = "$" | "€" | "zł" | "£" | "tokens";

export type Site = {
  id: string;
  name: string;
  color: string;
  enabled: boolean;
  currency: Currency;
};

export type Shift = {
  id: string;
  date: string;
  timeFrom: string;
  timeTo: string;
  hours: number;
  modelId?: string;
  entries: Record<string, { earnings: number }>;
};

export type ClientNote = {
  id: string;
  name: string;
  notes: string;
  addedAt: string;
};

export type ModelProfile = {
  id: string;
  name: string;
  notes: string;
  addedAt: string;
};

export type TrackerState = {
  shifts: Shift[];
  sites: Site[];
  clients: ClientNote[];
  models: ModelProfile[];
  currency: "$" | "€" | "zł" | "£";
  theme: "theme-neon" | "theme-dark" | "theme-ocean" | "theme-light";
};

export const defaultSites: Site[] = [
  { id: "streamate", name: "Streamate", color: "#2f80ed", enabled: true, currency: "$" },
  { id: "mfc", name: "MyFreeCams", color: "#12b76a", enabled: true, currency: "$" },
  { id: "mdh", name: "MyDirtyHobby", color: "#7a5af8", enabled: true, currency: "€" },
  { id: "xcams", name: "Xcams", color: "#f04438", enabled: true, currency: "€" },
  { id: "big7", name: "Big7", color: "#ee46bc", enabled: true, currency: "€" },
  { id: "livestrip", name: "LiveStrip", color: "#f5a524", enabled: true, currency: "€" },
  { id: "skyprivate", name: "Skyprivate", color: "#0ea5e9", enabled: true, currency: "$" },
  { id: "clubislive", name: "Clubislive", color: "#16a34a", enabled: true, currency: "€" },
  { id: "xlove", name: "Xlove", color: "#dc2626", enabled: true, currency: "€" },
  { id: "cam4", name: "Cam4", color: "#ea580c", enabled: true, currency: "$" },
  { id: "visitx", name: "Visit-X", color: "#4f46e5", enabled: true, currency: "€" },
  { id: "chaturbate", name: "Chaturbate", color: "#f59e0b", enabled: true, currency: "$" },
  { id: "stripchat", name: "Stripchat", color: "#ec4899", enabled: true, currency: "$" },
  { id: "bonga", name: "BongaCams", color: "#fb7185", enabled: true, currency: "$" },
  { id: "livejasmin", name: "LiveJasmin", color: "#a855f7", enabled: true, currency: "$" },
];

export function getDefaultState(): TrackerState {
  return {
    shifts: [],
    sites: defaultSites.map((site) => ({ ...site })),
    clients: [],
    models: [],
    currency: "$",
    theme: "theme-neon",
  };
}

export function isTrackerState(value: unknown): value is TrackerState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<TrackerState>;
  return Array.isArray(state.shifts) && Array.isArray(state.sites) && Array.isArray(state.clients)
    && Array.isArray(state.models)
    && ["$", "€", "zł", "£"].includes(state.currency ?? "")
    && ["theme-neon", "theme-dark", "theme-ocean", "theme-light"].includes(state.theme ?? "");
}
