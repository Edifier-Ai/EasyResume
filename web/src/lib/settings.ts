import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type Provider =
  | "anthropic"
  | "deepseek"
  | "coding-plan"
  | "openai-compatible";

/** 免费配额：上线初期福利每天 10 次（参数化，PRD 7.3） */
export const QUOTA_PER_DAY = Number(
  process.env.NEXT_PUBLIC_QUOTA_PER_DAY ?? "10"
);

interface SettingsState {
  // BYOK：Key 只持久化在本机；预设模型经无状态代理，自定义兼容接口浏览器直连
  byokEnabled: boolean;
  provider: Provider;
  apiKey: string;
  baseUrl: string;
  model: string;

  // 点评犀利度（温和/犀利，风险对策）
  roastLevel: "mild" | "sharp";

  // 配额计数（指纹 + localStorage，E3.7）
  quotaDate: string; // yyyy-mm-dd
  quotaUsed: number;

  // 体检面板折叠状态记忆（E2.1）
  checkupCollapsed: boolean;

  setByok: (patch: Partial<Pick<SettingsState, "byokEnabled" | "provider" | "apiKey" | "baseUrl" | "model">>) => void;
  setRoastLevel: (level: "mild" | "sharp") => void;
  consumeQuota: () => boolean; // 返回是否还有配额
  /** G1-1：首筛全部失败时退还本次已消耗配额（失败不计次；仅同一配额日内退还） */
  refundQuota: () => void;
  remainingQuota: () => number;
  setCheckupCollapsed: (v: boolean) => void;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export const useSettings = create<SettingsState>()(
  persist(
    (set, get) => ({
      byokEnabled: false,
      provider: "anthropic",
      apiKey: "",
      baseUrl: "https://api.anthropic.com/v1",
      model: "claude-sonnet-4-5",
      roastLevel: "sharp",
      quotaDate: today(),
      quotaUsed: 0,
      checkupCollapsed: true,

      setByok: (patch) => set(patch),
      setRoastLevel: (level) => set({ roastLevel: level }),

      consumeQuota: () => {
        const { quotaDate, quotaUsed } = get();
        const d = today();
        const used = quotaDate === d ? quotaUsed : 0;
        if (used >= QUOTA_PER_DAY) {
          set({ quotaDate: d, quotaUsed: used });
          return false;
        }
        set({ quotaDate: d, quotaUsed: used + 1 });
        return true;
      },

      remainingQuota: () => {
        const { quotaDate, quotaUsed } = get();
        return quotaDate === today() ? Math.max(0, QUOTA_PER_DAY - quotaUsed) : QUOTA_PER_DAY;
      },

      // G1-1：配额按 UTC 切日（东八区实际北京时间 08:00 重置）；翻篇后无需退还
      refundQuota: () => {
        const { quotaDate, quotaUsed } = get();
        if (quotaDate === today() && quotaUsed > 0) {
          set({ quotaUsed: quotaUsed - 1 });
        }
      },

      setCheckupCollapsed: (v) => set({ checkupCollapsed: v }),
    }),
    {
      name: "easy-resume-settings",
      storage: createJSONStorage(() => localStorage),
      version: 2,
      migrate: (persisted, version) => {
        const state = persisted as Partial<SettingsState>;
        const next = version < 1 ? { ...state, checkupCollapsed: true } : state;
        if (version < 2) {
          const provider = next.provider ?? "anthropic";
          return {
            ...next,
            baseUrl:
              provider === "deepseek"
                ? "https://api.deepseek.com/v1"
                : "https://api.anthropic.com/v1",
            model: provider === "deepseek" ? "deepseek-chat" : "claude-sonnet-4-5",
          };
        }
        return next;
      },
    }
  )
);
