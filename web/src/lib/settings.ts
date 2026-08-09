import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type Provider = "anthropic" | "deepseek";

/** 免费配额：上线初期福利每天 10 次（参数化，PRD 7.3） */
export const QUOTA_PER_DAY = Number(
  process.env.NEXT_PUBLIC_QUOTA_PER_DAY ?? "10"
);

interface SettingsState {
  // BYOK（E5.3）：用户自己的 API Key，请求直连模型商，不经 Easy Resume 服务器
  byokEnabled: boolean;
  provider: Provider;
  apiKey: string;

  // 点评犀利度（温和/犀利，风险对策）
  roastLevel: "mild" | "sharp";

  // 配额计数（指纹 + localStorage，E3.7）
  quotaDate: string; // yyyy-mm-dd
  quotaUsed: number;

  // 体检面板折叠状态记忆（E2.1）
  checkupCollapsed: boolean;

  setByok: (patch: Partial<Pick<SettingsState, "byokEnabled" | "provider" | "apiKey">>) => void;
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
      // v1：智能体检默认收起。旧版本持久化的 checkupCollapsed:false 一次性翻成 true，
      // 之后用户手动展开的偏好以 v1 落库，不再被默认覆盖
      version: 1,
      migrate: (persisted, version) => {
        const state = persisted as { checkupCollapsed?: boolean };
        if (version < 1) return { ...state, checkupCollapsed: true };
        return state;
      },
    }
  )
);
