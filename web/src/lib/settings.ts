import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type Provider =
  | "deepseek"
  | "openai"
  | "anthropic"
  | "gemini"
  | "siliconflow"
  | "dashscope"
  | "moonshot"
  | "zhipu"
  | "coding-plan"
  | "openai-compatible";

interface SettingsState {
  // 自备 API Key：仅保存在当前浏览器本地；预设服务商经无状态转发，自定义接口由浏览器直连
  byokEnabled: boolean;
  provider: Provider;
  apiKey: string;
  baseUrl: string;
  model: string;
  /** 按服务商隔离保存各自的 API Key，切换服务商不会串用旧 Key */
  providerKeys: Partial<Record<Provider, string>>;
  /** 按服务商记住最近选用的模型名称 */
  providerModels: Partial<Record<Provider, string>>;
  /** 仅自定义接口记住用户填写的接口地址 */
  customBaseUrl: string;

  // 点评犀利度（温和/犀利）
  roastLevel: "mild" | "sharp";

  // 体检面板折叠状态记忆（E2.1）
  checkupCollapsed: boolean;

  setByok: (
    patch: Partial<
      Pick<SettingsState, "byokEnabled" | "provider" | "apiKey" | "baseUrl" | "model">
    >
  ) => void;
  setRoastLevel: (level: "mild" | "sharp") => void;
  setCheckupCollapsed: (v: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      byokEnabled: false,
      provider: "deepseek",
      apiKey: "",
      baseUrl: "https://api.deepseek.com/v1",
      model: "deepseek-chat",
      providerKeys: {},
      providerModels: {},
      customBaseUrl: "",
      roastLevel: "sharp",
      checkupCollapsed: false,

      setByok: (patch) =>
        set((state) => {
          const nextProvider = patch.provider ?? state.provider;
          const providerChanged =
            patch.provider !== undefined && patch.provider !== state.provider;

          const providerKeys = { ...state.providerKeys };
          const providerModels = { ...state.providerModels };
          let customBaseUrl = state.customBaseUrl;

          // 先把当前服务商的 Key/模型落回隔离映射
          if (state.apiKey) providerKeys[state.provider] = state.apiKey;
          if (state.model) providerModels[state.provider] = state.model;
          if (state.provider === "openai-compatible" && state.baseUrl) {
            customBaseUrl = state.baseUrl;
          }

          const nextApiKey =
            patch.apiKey !== undefined
              ? patch.apiKey
              : providerChanged
                ? providerKeys[nextProvider] ?? ""
                : state.apiKey;
          const nextModel =
            patch.model !== undefined
              ? patch.model
              : providerChanged
                ? providerModels[nextProvider] ?? state.model
                : state.model;
          const nextBaseUrl =
            patch.baseUrl !== undefined
              ? patch.baseUrl
              : providerChanged && nextProvider === "openai-compatible"
                ? customBaseUrl
                : state.baseUrl;

          // 更新新服务商的隔离记录
          providerKeys[nextProvider] = nextApiKey;
          if (nextModel) providerModels[nextProvider] = nextModel;
          if (nextProvider === "openai-compatible") {
            customBaseUrl = nextBaseUrl;
          }

          return {
            byokEnabled: patch.byokEnabled ?? state.byokEnabled,
            provider: nextProvider,
            apiKey: nextApiKey,
            baseUrl: nextBaseUrl,
            model: nextModel,
            providerKeys,
            providerModels,
            customBaseUrl,
          };
        }),
      setRoastLevel: (level) => set({ roastLevel: level }),
      setCheckupCollapsed: (v) => set({ checkupCollapsed: v }),
    }),
    {
      name: "easy-resume-settings",
      storage: createJSONStorage(() => localStorage),
      version: 4,
      migrate: (persisted, version) => {
        const next = { ...(persisted as Record<string, unknown>) };
        if (version < 1) next.checkupCollapsed = false;
        if (version < 2) {
          const provider = next.provider ?? "anthropic";
          next.baseUrl =
            provider === "deepseek"
              ? "https://api.deepseek.com/v1"
              : "https://api.anthropic.com/v1";
          next.model = provider === "deepseek" ? "deepseek-chat" : "claude-sonnet-4-5";
        }
        delete next.quotaDate;
        delete next.quotaUsed;
        if (version < 4) {
          const provider = (next.provider as Provider) ?? "deepseek";
          const apiKey = typeof next.apiKey === "string" ? next.apiKey : "";
          const model = typeof next.model === "string" ? next.model : "";
          const baseUrl = typeof next.baseUrl === "string" ? next.baseUrl : "";
          next.providerKeys = apiKey ? { [provider]: apiKey } : {};
          next.providerModels = model ? { [provider]: model } : {};
          next.customBaseUrl = provider === "openai-compatible" ? baseUrl : "";
        }
        return next as unknown as SettingsState;
      },
    }
  )
);
