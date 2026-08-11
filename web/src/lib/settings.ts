import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type Provider =
  | "anthropic"
  | "deepseek"
  | "coding-plan"
  | "openai-compatible";

interface SettingsState {
  // BYOK：Key 只持久化在本机；预设模型经无状态代理，自定义兼容接口浏览器直连
  byokEnabled: boolean;
  provider: Provider;
  apiKey: string;
  baseUrl: string;
  model: string;

  // 点评犀利度（温和/犀利，风险对策）
  roastLevel: "mild" | "sharp";

  // 体检面板折叠状态记忆（E2.1）
  checkupCollapsed: boolean;

  setByok: (patch: Partial<Pick<SettingsState, "byokEnabled" | "provider" | "apiKey" | "baseUrl" | "model">>) => void;
  setRoastLevel: (level: "mild" | "sharp") => void;
  setCheckupCollapsed: (v: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      byokEnabled: false,
      provider: "anthropic",
      apiKey: "",
      baseUrl: "https://api.anthropic.com/v1",
      model: "claude-sonnet-4-5",
      roastLevel: "sharp",
      checkupCollapsed: true,

      setByok: (patch) => set(patch),
      setRoastLevel: (level) => set({ roastLevel: level }),

      setCheckupCollapsed: (v) => set({ checkupCollapsed: v }),
    }),
    {
      name: "easy-resume-settings",
      storage: createJSONStorage(() => localStorage),
      version: 3,
      migrate: (persisted, version) => {
        const next = { ...(persisted as Record<string, unknown>) };
        if (version < 1) next.checkupCollapsed = true;
        if (version < 2) {
          const provider = next.provider ?? "anthropic";
          next.baseUrl = provider === "deepseek"
            ? "https://api.deepseek.com/v1"
            : "https://api.anthropic.com/v1";
          next.model = provider === "deepseek" ? "deepseek-chat" : "claude-sonnet-4-5";
        }
        // v3 removes the never-enforced browser-only quota counters. BYOK and
        // the deterministic preview both remain intentionally unmetered.
        delete next.quotaDate;
        delete next.quotaUsed;
        return next as unknown as SettingsState;
      },
    }
  )
);
