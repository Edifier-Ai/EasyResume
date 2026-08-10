import { create } from "zustand";
import type {
  BasicFieldKey,
  BasicFieldMeta,
  ContentItem,
  CustomField,
  LayoutSettings,
  PhotoConfig,
  Resume,
  Section,
  SectionType,
  TemplateId,
} from "./types";
import {
  createContentItem,
  createCustomField,
  createId,
  createResume,
  createSection,
  migrateResume,
} from "./schema";
import { getResume, saveResume } from "./db";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/** 编辑器移动端三页签（I2：提升进 store，供 CheckupPanel 等跨组件切换） */
export type MobileView = "edit" | "checkup" | "preview";

/** 模块分块导航（E①）：当前选中编辑的模块。"basics" 或分区 id；null=未选中 */
export type SelectedModule = string | null;

const HISTORY_LIMIT = 60;
const SAVE_DEBOUNCE_MS = 700;
const TEXT_BURST_MS = 800;

/** 三栏分隔条拖动（E①）：左栏/中栏宽度，localStorage 持久化 */
const PANEL_W_KEY = "er:editor-panels";
const DEFAULT_PANEL_W = { side: 256, center: 384 };
function readPanelW(): { side: number; center: number } {
  if (typeof window === "undefined") return { ...DEFAULT_PANEL_W };
  try {
    const raw = window.localStorage.getItem(PANEL_W_KEY);
    if (!raw) return { ...DEFAULT_PANEL_W };
    const p = JSON.parse(raw) as Partial<{ side: number; center: number }>;
    return {
      side: typeof p.side === "number" ? p.side : DEFAULT_PANEL_W.side,
      center: typeof p.center === "number" ? p.center : DEFAULT_PANEL_W.center,
    };
  } catch {
    return { ...DEFAULT_PANEL_W };
  }
}
function persistPanelW(w: { side: number; center: number }) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PANEL_W_KEY, JSON.stringify(w));
  } catch {
    /* 忽略持久化失败 */
  }
}

function arrayMove<T>(list: T[], from: number, to: number): T[] {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

interface EditorState {
  resume: Resume | null;
  past: Resume[];
  future: Resume[];
  saveStatus: SaveStatus;
  /** 最近一次成功保存（IndexedDB）的时间戳 ms；null=本次会话尚未保存成功 */
  lastSaved: number | null;
  loaded: boolean;
  /** 移动端三页签当前项（I2：体检定位前可先切回编辑页签） */
  mobileView: MobileView;
   /** 模块分块导航：当前选中编辑的模块（"basics" 或分区 id，null=未选中） */
  selectedModule: SelectedModule;
  /** 选中卡是否折叠收起（true=只保留选中态，隐藏展开编辑器） */
  moduleCollapsed: boolean;
  /** 选中模块时锁定编辑面板滚动（滚动锁定 + 底部填充至高，E①） */
  editLocked: boolean;
  /** 三栏左/中栏宽度（px，分隔条拖动，E①） */
  sidePanelW: number;
  centerPanelW: number;

  // history coalescing for fast text edits
  _lastEditKey: string | null;
  _lastEditAt: number;
  _saveTimer: ReturnType<typeof setTimeout> | null;

  loadResume: (id: string) => Promise<Resume | null>;
  newResume: (templateId?: TemplateId) => Resume;
  setActive: (resume: Resume) => void;
  setMobileView: (view: MobileView) => void;
  setSelectedModule: (id: SelectedModule) => void;
  toggleModuleCollapsed: () => void;
  setEditLocked: (locked: boolean) => void;
  setSidePanelW: (px: number) => void;
  setCenterPanelW: (px: number) => void;

  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;

  updateBasics: (patch: Partial<Resume["basics"]>) => void;
  setPhoto: (dataUrl: string | undefined) => void;
  setPhotoConfig: (patch: Partial<PhotoConfig>) => void;
  setFieldOrder: (order: BasicFieldMeta[]) => void;
  updateFieldMeta: (key: BasicFieldKey, patch: Partial<Omit<BasicFieldMeta, "key">>) => void;
  removeBasicField: (key: BasicFieldKey) => void;
  addCustomField: () => string;
  updateCustomField: (id: string, patch: Partial<CustomField>) => void;
  removeCustomField: (id: string) => void;
  reorderCustomFields: (from: number, to: number) => void;
  setTemplate: (templateId: TemplateId) => void;
  setAccentColor: (color: string) => void;
  setLayout: (patch: Partial<LayoutSettings>) => void;

  addSection: (type: SectionType) => string;
  removeSection: (id: string) => void;
  renameSection: (id: string, title: string) => void;
  reorderSections: (from: number, to: number) => void;
  toggleSectionVisible: (id: string) => void;

  addItem: (sectionId: string) => string;
  updateItem: (sectionId: string, itemId: string, patch: Partial<ContentItem>) => void;
  updateItemText: (sectionId: string, itemId: string, html: string) => void;
  removeItem: (sectionId: string, itemId: string) => void;
  reorderItems: (sectionId: string, from: number, to: number) => void;

  flushSave: () => Promise<void>;
  /** F8：保存失败（saveStatus 为 "error"）后的手动重试 */
  retrySave: () => Promise<void>;
}

export const useEditor = create<EditorState>()((set, get) => {
  // -- internal helpers -----------------------------------------------------

  const scheduleSave = () => {
    const { _saveTimer } = get();
    if (_saveTimer) clearTimeout(_saveTimer);
    set({ saveStatus: "saving" });
    const timer = setTimeout(async () => {
      const { resume } = get();
      if (resume) {
        try {
          await saveResume(resume);
          set({ saveStatus: "saved", lastSaved: Date.now() });
        } catch {
          // F8：IndexedDB 不可用/写满等失败不再静默，落 error 态等待手动重试
          set({ saveStatus: "error" });
        }
      } else {
        set({ saveStatus: "idle" });
      }
    }, SAVE_DEBOUNCE_MS);
    set({ _saveTimer: timer });
  };

  /** Apply a structural change, recording a history snapshot. */
  const commit = (updater: (r: Resume) => Resume) => {
    const { resume, past } = get();
    if (!resume) return;
    const next = updater(resume);
    next.meta = { ...next.meta, updatedAt: new Date().toISOString(), version: next.meta.version + 1 };
    const newPast = [...past, resume].slice(-HISTORY_LIMIT);
    set({ resume: next, past: newPast, future: [], _lastEditKey: null });
    scheduleSave();
  };

  /** Apply a fast text edit with history coalescing (one undo step per burst). */
  const commitText = (key: string, updater: (r: Resume) => Resume) => {
    const { resume, past, _lastEditKey, _lastEditAt } = get();
    if (!resume) return;
    const now = Date.now();
    const sameBurst = _lastEditKey === key && now - _lastEditAt < TEXT_BURST_MS;
    const next = updater(resume);
    next.meta = { ...next.meta, updatedAt: new Date().toISOString(), version: next.meta.version + 1 };
    if (sameBurst) {
      set({ resume: next, _lastEditAt: now });
    } else {
      const newPast = [...past, resume].slice(-HISTORY_LIMIT);
      set({ resume: next, past: newPast, future: [], _lastEditKey: key, _lastEditAt: now });
    }
    scheduleSave();
  };

  const mapSections = (r: Resume, fn: (s: Section) => Section): Resume => ({
    ...r,
    sections: r.sections.map(fn),
  });

  return {
    resume: null,
    past: [],
    future: [],
    saveStatus: "idle",
    lastSaved: null,
    loaded: false,
    mobileView: "edit",
    selectedModule: "basics",
    moduleCollapsed: false,
    editLocked: false,
    sidePanelW: readPanelW().side,
    centerPanelW: readPanelW().center,
    _lastEditKey: null,
    _lastEditAt: 0,
    _saveTimer: null,

    loadResume: async (id) => {
      const raw = await getResume(id);
      const resume = raw ? migrateResume(raw) : null;
      if (resume) {
        set({
          resume,
          past: [],
          future: [],
          loaded: true,
          saveStatus: "saved",
          lastSaved: Date.now(),
          selectedModule: "basics",
          moduleCollapsed: false,
        });
      } else {
        set({ resume: null, loaded: true });
      }
      return resume;
    },

    newResume: (templateId = "classic") => {
      const resume = createResume(templateId);
      set({
        resume,
        past: [],
        future: [],
        loaded: true,
        saveStatus: "saving",
        selectedModule: "basics",
        moduleCollapsed: false,
      });
      void saveResume(resume)
        .then(() => set({ saveStatus: "saved", lastSaved: Date.now() }))
        .catch(() => set({ saveStatus: "error" }));
      return resume;
    },

    setActive: (resume) => {
      const migrated = migrateResume(resume);
      set({
        resume: migrated,
        past: [],
        future: [],
        loaded: true,
        saveStatus: "saving",
        selectedModule: "basics",
        moduleCollapsed: false,
      });
      void saveResume(migrated)
        .then(() => set({ saveStatus: "saved", lastSaved: Date.now() }))
        .catch(() => set({ saveStatus: "error" }));
    },

    setMobileView: (view) => set({ mobileView: view }),

    setSelectedModule: (id) =>
      set((s) => {
        // null：清空。选不同模块：选中并展开。
        // 同一模块：展开中→折叠（保留选中高亮）；已折叠→重新展开。
        if (id === null) return { selectedModule: null, moduleCollapsed: false };
        if (id === s.selectedModule) {
          return s.moduleCollapsed ? { moduleCollapsed: false } : { moduleCollapsed: true };
        }
        return { selectedModule: id, moduleCollapsed: false };
      }),
    toggleModuleCollapsed: () => set((s) => ({ moduleCollapsed: !s.moduleCollapsed })),
    setEditLocked: (locked) => set({ editLocked: locked }),

    setSidePanelW: (px) =>
      set((s) => {
        const sidePanelW = Math.round(px);
        persistPanelW({ side: sidePanelW, center: s.centerPanelW });
        return { sidePanelW };
      }),
    setCenterPanelW: (px) =>
      set((s) => {
        const centerPanelW = Math.round(px);
        persistPanelW({ side: s.sidePanelW, center: centerPanelW });
        return { centerPanelW };
      }),

    undo: () => {
      const { resume, past, future } = get();
      if (!resume || past.length === 0) return;
      const prev = past[past.length - 1];
      set({
        resume: prev,
        past: past.slice(0, -1),
        future: [resume, ...future].slice(0, HISTORY_LIMIT),
        _lastEditKey: null,
      });
      scheduleSave();
    },

    redo: () => {
      const { resume, past, future } = get();
      if (!resume || future.length === 0) return;
      const next = future[0];
      set({
        resume: next,
        past: [...past, resume].slice(-HISTORY_LIMIT),
        future: future.slice(1),
        _lastEditKey: null,
      });
      scheduleSave();
    },

    canUndo: () => get().past.length > 0,
    canRedo: () => get().future.length > 0,

    updateBasics: (patch) => {
      // Q2：字符串文本输入按 burst 合并历史（commitText）；
      // 离散操作（layout 选择/checkbox/数组/对象）保留独立历史步（commit）。
      // 注意 layout 虽是字符串枚举，但属离散选择，不进合并通道。
      const textPatch: Partial<Resume["basics"]> = {};
      const discretePatch: Partial<Resume["basics"]> = {};
      const textKeys: string[] = [];
      for (const [key, value] of Object.entries(patch)) {
        if (typeof value === "string" && key !== "layout") {
          (textPatch as Record<string, unknown>)[key] = value;
          textKeys.push(key);
        } else {
          (discretePatch as Record<string, unknown>)[key] = value;
        }
      }
      if (Object.keys(discretePatch).length > 0) {
        commit((r) => ({ ...r, basics: { ...r.basics, ...discretePatch } }));
      }
      if (textKeys.length > 0) {
        commitText(`basics:${textKeys.join(",")}`, (r) => ({
          ...r,
          basics: { ...r.basics, ...textPatch },
        }));
      }
    },

    setPhoto: (dataUrl) =>
      commit((r) => ({ ...r, basics: { ...r.basics, photo: dataUrl } })),

    setPhotoConfig: (patch) =>
      commit((r) => ({
        ...r,
        basics: {
          ...r.basics,
          photoConfig: { ...r.basics.photoConfig, ...patch },
        },
      })),

    setFieldOrder: (order) =>
      commit((r) => ({ ...r, basics: { ...r.basics, fieldOrder: order } })),

    updateFieldMeta: (key, patch) =>
      commit((r) => ({
        ...r,
        basics: {
          ...r.basics,
          fieldOrder: r.basics.fieldOrder.map((f) =>
            f.key === key ? { ...f, ...patch } : f
          ),
        },
      })),

    removeBasicField: (key) => {
      if (key === "name" || key === "label") return;
      commit((r) => ({
        ...r,
        basics: {
          ...r.basics,
          fieldOrder: r.basics.fieldOrder.filter((f) => f.key !== key),
        },
      }));
    },

    addCustomField: () => {
      const field = createCustomField();
      commit((r) => ({
        ...r,
        basics: { ...r.basics, customFields: [...r.basics.customFields, field] },
      }));
      return field.id;
    },

    updateCustomField: (id, patch) => {
      // Q2：label/value 为连续文本输入 → commitText 合并；
      // icon/visible/displayLabel 等为离散操作 → commit 独立历史步。
      const textPatch: Partial<CustomField> = {};
      const discretePatch: Partial<CustomField> = {};
      const textKeys: string[] = [];
      for (const [key, value] of Object.entries(patch)) {
        if ((key === "label" || key === "value") && typeof value === "string") {
          (textPatch as Record<string, unknown>)[key] = value;
          textKeys.push(key);
        } else {
          (discretePatch as Record<string, unknown>)[key] = value;
        }
      }
      const apply =
        (p: Partial<CustomField>) =>
        (r: Resume): Resume => ({
          ...r,
          basics: {
            ...r.basics,
            customFields: r.basics.customFields.map((c) =>
              c.id === id ? { ...c, ...p } : c
            ),
          },
        });
      if (Object.keys(discretePatch).length > 0) {
        commit(apply(discretePatch));
      }
      if (textKeys.length > 0) {
        commitText(`custom:${id}:${textKeys.join(",")}`, apply(textPatch));
      }
    },

    removeCustomField: (id) =>
      commit((r) => ({
        ...r,
        basics: {
          ...r.basics,
          customFields: r.basics.customFields.filter((c) => c.id !== id),
        },
      })),

    reorderCustomFields: (from, to) =>
      commit((r) => ({
        ...r,
        basics: {
          ...r.basics,
          customFields: arrayMove(r.basics.customFields, from, to),
        },
      })),

    setTemplate: (templateId) =>
      commit((r) => ({ ...r, meta: { ...r.meta, templateId } })),

    setAccentColor: (color) =>
      commit((r) => ({
        ...r,
        meta: { ...r.meta, theme: { ...r.meta.theme, accentColor: color } },
      })),

    setLayout: (patch) =>
      commit((r) => ({
        ...r,
        meta: { ...r.meta, layout: { ...r.meta.layout, ...patch } },
      })),

    addSection: (type) => {
      const section = createSection(type);
      commit((r) => ({ ...r, sections: [...r.sections, section] }));
      return section.id;
    },

    removeSection: (id) =>
      commit((r) => ({ ...r, sections: r.sections.filter((s) => s.id !== id) })),

    renameSection: (id, title) =>
      commitText(`section-title:${id}`, (r) =>
        mapSections(r, (s) => (s.id === id ? { ...s, title } : s))
      ),

    reorderSections: (from, to) =>
      commit((r) => ({ ...r, sections: arrayMove(r.sections, from, to) })),

    toggleSectionVisible: (id) =>
      commit((r) =>
        mapSections(r, (s) =>
          s.id === id ? { ...s, visible: !(s.visible ?? true) } : s
        )
      ),

    addItem: (sectionId) => {
      const item = createContentItem();
      commit((r) =>
        mapSections(r, (s) =>
          s.id === sectionId ? { ...s, items: [...s.items, item] } : s
        )
      );
      return item.id;
    },

    updateItem: (sectionId, itemId, patch) =>
      commit((r) =>
        mapSections(r, (s) =>
          s.id === sectionId
            ? {
                ...s,
                items: s.items.map((it) =>
                  it.id === itemId ? { ...it, ...patch } : it
                ),
              }
            : s
        )
      ),

    updateItemText: (sectionId, itemId, html) =>
      commitText(`${sectionId}:${itemId}`, (r) =>
        mapSections(r, (s) =>
          s.id === sectionId
            ? {
                ...s,
                items: s.items.map((it) =>
                  it.id === itemId ? { ...it, text: html } : it
                ),
              }
            : s
        )
      ),

    removeItem: (sectionId, itemId) =>
      commit((r) =>
        mapSections(r, (s) =>
          s.id === sectionId
            ? { ...s, items: s.items.filter((it) => it.id !== itemId) }
            : s
        )
      ),

    reorderItems: (sectionId, from, to) =>
      commit((r) =>
        mapSections(r, (s) =>
          s.id === sectionId ? { ...s, items: arrayMove(s.items, from, to) } : s
        )
      ),

    flushSave: async () => {
      const { _saveTimer, resume } = get();
      if (_saveTimer) clearTimeout(_saveTimer);
      if (resume) {
        set({ saveStatus: "saving" });
        try {
          await saveResume(resume);
          set({ saveStatus: "saved", lastSaved: Date.now() });
        } catch {
          // F8：失败不再让调用方拿到 unhandled rejection，落 error 态由 UI 引导重试
          set({ saveStatus: "error" });
        }
      }
    },

    retrySave: async () => {
      const { _saveTimer, resume } = get();
      if (_saveTimer) clearTimeout(_saveTimer);
      if (!resume) return;
      set({ saveStatus: "saving", _saveTimer: null });
      try {
        await saveResume(resume);
        set({ saveStatus: "saved", lastSaved: Date.now() });
      } catch {
        set({ saveStatus: "error" });
      }
    },
  };
});

/** Convenience selector for a fresh empty resume id used by the home page. */
export function buildBlankResume(templateId: TemplateId = "classic"): Resume {
  return createResume(templateId);
}

export { createId };
