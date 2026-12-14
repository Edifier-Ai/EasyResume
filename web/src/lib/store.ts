import { create } from "zustand";
import type {
  BasicFieldKey,
  BasicFieldMeta,
  ContentItem,
  CustomField,
  ForkResumeForJdOptions,
  LayoutSettings,
  PhotoConfig,
  Resume,
  ResumeLanguage,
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
  defaultFieldOrder,
  defaultSections,
  diffResumes,
  emptyBasics,
  migrateResume,
} from "./schema";
import {
  forkResumeForJd,
  getResume,
  getResumeJdText,
  getUndoHistory,
  isDbConflict,
  isDbQuotaExceeded,
  PERSISTED_UNDO_LIMIT,
  saveResume,
  saveResumeJdText,
  saveUndoHistory,
} from "./db";
import {
  trackEditorFirstEditOnce,
  trackEditorSavedOnce,
} from "./workspaceEvents";

export type SaveStatus = "idle" | "saving" | "saved" | "error";
export type SaveErrorReason = "quota" | "unavailable" | "conflict" | null;

export type MobileView = "edit" | "design" | "checkup" | "preview";

export type EditorLeftTab = "content" | "design";

export type SelectedModule = string | null;

const HISTORY_LIMIT = 60;
const SAVE_DEBOUNCE_MS = 700;
const JD_SAVE_DEBOUNCE_MS = 400;
const TEXT_BURST_MS = 800;

const PANEL_W_KEY = "er:editor-panels";
export const DEFAULT_EDITOR_PANEL_W = 480;

function readEditorPanelW(): number {
  if (typeof window === "undefined") return DEFAULT_EDITOR_PANEL_W;
  try {
    const raw = window.localStorage.getItem(PANEL_W_KEY);
    if (!raw) return DEFAULT_EDITOR_PANEL_W;
    const parsed = JSON.parse(raw) as Partial<{ editor: number }>;
    return typeof parsed.editor === "number" ? parsed.editor : DEFAULT_EDITOR_PANEL_W;
  } catch {
    return DEFAULT_EDITOR_PANEL_W;
  }
}

function persistEditorPanelW(editor: number) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PANEL_W_KEY, JSON.stringify({ editor }));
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

// ---------------------------------------------------------------------------
// 跨标签页同步（BroadcastChannel）与串行写队列
// ---------------------------------------------------------------------------

const SYNC_CHANNEL_NAME = "easy-resume-sync";
const TAB_ID = createId();

interface SyncMessage {
  type: "saved";
  resumeId: string;
  version: number;
  tabId: string;
}

let syncChannel: BroadcastChannel | null = null;
function getSyncChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  if (!syncChannel) {
    try {
      syncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return syncChannel;
}

function broadcastSaved(resumeId: string, version: number): void {
  try {
    getSyncChannel()?.postMessage({
      type: "saved",
      resumeId,
      version,
      tabId: TAB_ID,
    } satisfies SyncMessage);
  } catch {
    /* 忽略不支持或已关闭的 channel */
  }
}

let writeSeq = 0;
let writeTail: Promise<void> = Promise.resolve();
let loadSeq = 0;

/** 连续输入/拖动归入 burst 合并的条目字段（其余字段保留独立撤销步） */
const ITEM_BURST_KEYS = new Set([
  "heading",
  "subheading",
  "major",
  "degree",
  "gpa",
  "link",
  "linkLabel",
  "photoWidth",
]);

interface EditorState {
  resume: Resume | null;
  past: Resume[];
  future: Resume[];
  saveStatus: SaveStatus;
  saveErrorReason: SaveErrorReason;
  /** 检测到其他标签页写入了更高版本时记录远端版本号，由 UI 引导加载最新或强制覆盖 */
  remoteConflictVersion: number | null;
  /** 最近一次成功保存（IndexedDB）的时间戳 ms；null=本次会话尚未保存成功 */
  lastSaved: number | null;
  loaded: boolean;
  mobileView: MobileView;
  editorLeftTab: EditorLeftTab;
  selectedModule: SelectedModule;
  moduleCollapsed: boolean;
  editLocked: boolean;
  editorPanelW: number;
  activeJdText: string;

  // internal concurrency & coalescing state
  _lastEditKey: string | null;
  _lastEditAt: number;
  _saveTimer: ReturnType<typeof setTimeout> | null;
  _jdSaveTimer: ReturnType<typeof setTimeout> | null;
  _savedVersion: number;
  _previewBaseResume: Resume | null;

  loadResume: (id: string) => Promise<Resume | null>;
  newResume: (templateId?: TemplateId) => Resume;
  setActive: (resume: Resume) => void;
  setActiveJdText: (jdText: string) => void;
  syncJdTextFromStorage: (resumeId: string) => Promise<string>;
  updateTargetMeta: (patch: {
    targetRole?: string;
    targetCompany?: string;
    targetJdText?: string;
    language?: ResumeLanguage;
  }) => void;
  forkCurrentForJd: (
    options?: ForkResumeForJdOptions & { switchToFork?: boolean }
  ) => Promise<Resume | null>;
  setMobileView: (view: MobileView) => void;
  setEditorLeftTab: (tab: EditorLeftTab) => void;
  setSelectedModule: (id: SelectedModule) => void;
  selectModuleForEdit: (id: string) => void;
  toggleModuleCollapsed: () => void;
  setEditLocked: (locked: boolean) => void;
  setEditorPanelW: (px: number) => void;

  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  hasUnsavedChanges: () => boolean;

  updateMetaTitle: (title: string) => void;
  setTags: (tags: string[]) => void;
  clearSampleContent: () => void;

  updateBasics: (patch: Partial<Resume["basics"]>) => void;
  setPhoto: (dataUrl: string | undefined) => void;
  setPhotoConfig: (patch: Partial<PhotoConfig>) => void;
  setFieldOrder: (order: BasicFieldMeta[]) => void;
  updateFieldMeta: (key: BasicFieldKey, patch: Partial<Omit<BasicFieldMeta, "key">>) => void;
  removeBasicField: (key: BasicFieldKey) => void;
  restoreBasicField: (key: BasicFieldKey) => void;
  addCustomField: () => string;
  updateCustomField: (id: string, patch: Partial<CustomField>) => void;
  removeCustomField: (id: string) => void;
  reorderCustomFields: (from: number, to: number) => void;
  setTemplate: (templateId: TemplateId) => void;
  setAccentColor: (color: string) => void;
  setLayout: (patch: Partial<LayoutSettings>) => void;
  /** 滑块拖动期的即时预览（不压入撤销历史，松手后通过 setLayout 落一次历史） */
  previewLayout: (patch: Partial<LayoutSettings>) => void;

  addSection: (type: SectionType) => string;
  removeSection: (id: string) => void;
  renameSection: (id: string, title: string) => void;
  reorderSections: (from: number, to: number) => void;
  toggleSectionVisible: (id: string) => void;

  addItem: (sectionId: string) => string;
  updateItem: (sectionId: string, itemId: string, patch: Partial<ContentItem>) => void;
  updateItemText: (sectionId: string, itemId: string, html: string) => void;
  /** Tiptap 内置 Undo/Redo 回调同步正文到 store，不污染 Zustand 历史与重做栈 */
  syncItemTextWithoutHistory: (sectionId: string, itemId: string, html: string) => void;
  removeItem: (sectionId: string, itemId: string) => void;
  reorderItems: (sectionId: string, from: number, to: number) => void;

  flushSave: () => Promise<void>;
  /** F8：保存失败（saveStatus 为 "error"）后的手动重试 */
  retrySave: () => Promise<void>;
  /** 跨标签页版本冲突处理：放弃本地未保存更改并重新加载最新版本 */
  reloadFromRemote: () => Promise<void>;
  /** 跨标签页版本冲突处理：保留当前编辑并强制覆盖持久化版本 */
  overwriteRemote: () => Promise<void>;
}

export const useEditor = create<EditorState>()((set, get) => {
  // -- internal helpers -----------------------------------------------------

  const clearPendingTimer = () => {
    const { _saveTimer } = get();
    if (_saveTimer) {
      clearTimeout(_saveTimer);
      set({ _saveTimer: null });
    }
  };

  const clearPendingJdTimer = () => {
    const { _jdSaveTimer } = get();
    if (_jdSaveTimer) {
      clearTimeout(_jdSaveTimer);
      set({ _jdSaveTimer: null });
    }
  };

  const flushPendingJd = (resumeId?: string, text?: string) => {
    const state = get();
    const targetId = resumeId ?? state.resume?.id;
    const targetText = text ?? state.activeJdText;
    clearPendingJdTimer();
    if (targetId) {
      void saveResumeJdText(targetId, targetText).catch(() => undefined);
    }
  };

  const enqueuePersist = (
    snapshot: Resume,
    opts?: { force?: boolean; expectedStoredVersion?: number }
  ): Promise<void> => {
    const seq = ++writeSeq;
    const expected = opts?.force
      ? undefined
      : (opts?.expectedStoredVersion ?? get()._savedVersion);

    const run = async () => {
      try {
        await saveResume(snapshot, {
          expectedStoredVersion: expected,
          force: opts?.force,
        });
        void trackEditorSavedOnce();
        broadcastSaved(snapshot.id, snapshot.meta.version);
        const cur = get();
        if (cur.resume?.id === snapshot.id) {
          void saveUndoHistory(
            snapshot.id,
            cur.past.slice(-PERSISTED_UNDO_LIMIT),
            cur.future.slice(0, PERSISTED_UNDO_LIMIT)
          );
        }
        set((state) => {
          const sameDoc = state.resume?.id === snapshot.id;
          const nextSavedVersion = sameDoc
            ? Math.max(state._savedVersion, snapshot.meta.version)
            : state._savedVersion;
          if (!sameDoc) return {};
          // 仅当没有更新的写入排队或防抖挂起时才落为 saved
          if (seq === writeSeq && state._saveTimer === null) {
            return {
              saveStatus: "saved",
              saveErrorReason: null,
              remoteConflictVersion: null,
              lastSaved: Date.now(),
              _savedVersion: nextSavedVersion,
            };
          }
          return { _savedVersion: nextSavedVersion };
        });
      } catch (err) {
        set((state) => {
          if (state.resume?.id !== snapshot.id) return {};
          if (isDbConflict(err)) {
            return {
              saveStatus: "error",
              saveErrorReason: "conflict",
              remoteConflictVersion: err.remoteVersion ?? state._savedVersion + 1,
            };
          }
          if (isDbQuotaExceeded(err)) {
            return {
              saveStatus: "error",
              saveErrorReason: "quota",
            };
          }
          return {
            saveStatus: "error",
            saveErrorReason: "unavailable",
          };
        });
      }
    };

    const next = writeTail.then(run, run);
    writeTail = next;
    return next;
  };

  const scheduleSave = () => {
    clearPendingTimer();
    set({ saveStatus: "saving", saveErrorReason: null });
    const timer = setTimeout(() => {
      set({ _saveTimer: null });
      const { resume, remoteConflictVersion } = get();
      if (!resume) {
        set({ saveStatus: "idle" });
        return;
      }
      if (remoteConflictVersion !== null) {
        // 已有未解决的跨标签页冲突，不自动覆写远端版本
        set({ saveStatus: "error", saveErrorReason: "conflict" });
        return;
      }
      void enqueuePersist(resume);
    }, SAVE_DEBOUNCE_MS);
    set({ _saveTimer: timer });
  };

  /** Apply a structural change, recording a history snapshot. */
  const commit = (updater: (r: Resume) => Resume) => {
    const { resume, past } = get();
    if (!resume) return;
    const next = updater(resume);
    next.meta = {
      ...next.meta,
      updatedAt: new Date().toISOString(),
      version: next.meta.version + 1,
    };
    const newPast = [...past, resume].slice(-HISTORY_LIMIT);
    set({ resume: next, past: newPast, future: [], _lastEditKey: null });
    void trackEditorFirstEditOnce();
    scheduleSave();
  };

  /** Apply a fast text/slider edit with history coalescing (one undo step per burst). */
  const commitText = (key: string, updater: (r: Resume) => Resume) => {
    const { resume, past, _lastEditKey, _lastEditAt } = get();
    if (!resume) return;
    const now = Date.now();
    const sameBurst = _lastEditKey === key && now - _lastEditAt < TEXT_BURST_MS;
    const next = updater(resume);
    next.meta = {
      ...next.meta,
      updatedAt: new Date().toISOString(),
      version: next.meta.version + 1,
    };
    if (sameBurst) {
      set({ resume: next, _lastEditAt: now });
    } else {
      const newPast = [...past, resume].slice(-HISTORY_LIMIT);
      set({
        resume: next,
        past: newPast,
        future: [],
        _lastEditKey: key,
        _lastEditAt: now,
      });
    }
    void trackEditorFirstEditOnce();
    scheduleSave();
  };

  const mapSections = (r: Resume, fn: (s: Section) => Section): Resume => ({
    ...r,
    sections: r.sections.map(fn),
  });

  // 订阅同源其他标签页的保存广播，及时感知版本冲突
  const channel = getSyncChannel();
  if (channel) {
    channel.addEventListener("message", (event: MessageEvent<SyncMessage>) => {
      const data = event.data;
      if (!data || data.type !== "saved" || data.tabId === TAB_ID) return;
      const state = get();
      if (state.resume && state.resume.id === data.resumeId && data.version > state._savedVersion) {
        set({ remoteConflictVersion: data.version });
      }
    });
  }

  return {
    resume: null,
    past: [],
    future: [],
    saveStatus: "idle",
    saveErrorReason: null,
    remoteConflictVersion: null,
    lastSaved: null,
    loaded: false,
    mobileView: "edit",
    editorLeftTab: "content",
    selectedModule: "basics",
    moduleCollapsed: false,
    editLocked: false,
    editorPanelW: readEditorPanelW(),
    activeJdText: "",
    _lastEditKey: null,
    _lastEditAt: 0,
    _saveTimer: null,
    _jdSaveTimer: null,
    _savedVersion: 0,
    _previewBaseResume: null,

    loadResume: async (id) => {
      // 切简历前先清掉挂起定时器并把旧简历未落盘内容刷入持久化
      const prev = get();
      if (prev._jdSaveTimer && prev.resume && prev.resume.id !== id) {
        flushPendingJd(prev.resume.id, prev.activeJdText);
      } else {
        clearPendingJdTimer();
      }
      if (prev._saveTimer && prev.resume && prev.resume.id !== id) {
        clearPendingTimer();
        if (prev.remoteConflictVersion === null) {
          void enqueuePersist(prev.resume, { expectedStoredVersion: prev._savedVersion });
        }
      } else {
        clearPendingTimer();
      }

      const seq = ++loadSeq;
      // 等待之前的串行写入落完再读，避免刚切走再切回读到旧快照
      await writeTail;
      if (seq !== loadSeq) return null;

      const [raw, history, persistedJd] = await Promise.all([
        getResume(id),
        getUndoHistory(id).catch(() => undefined),
        getResumeJdText(id).catch(() => ""),
      ]);
      if (seq !== loadSeq) return null;

      const resume = raw ? migrateResume(raw) : null;
      if (resume) {
        set({
          resume,
          past: history?.past.slice(-PERSISTED_UNDO_LIMIT) ?? [],
          future: history?.future.slice(0, PERSISTED_UNDO_LIMIT) ?? [],
          activeJdText: persistedJd || resume.targetJdText || "",
          loaded: true,
          saveStatus: "saved",
          saveErrorReason: null,
          remoteConflictVersion: null,
          lastSaved: Date.now(),
          editorLeftTab: "content",
          selectedModule: "basics",
          moduleCollapsed: false,
          _lastEditKey: null,
          _savedVersion: resume.meta.version,
        });
      } else {
        set({
          resume: null,
          past: [],
          future: [],
          activeJdText: "",
          loaded: true,
          saveStatus: "idle",
          saveErrorReason: null,
          remoteConflictVersion: null,
          _savedVersion: 0,
        });
      }
      return resume;
    },

    newResume: (templateId = "classic") => {
      clearPendingTimer();
      clearPendingJdTimer();
      loadSeq += 1;
      const resume = createResume(templateId);
      set({
        resume,
        past: [],
        future: [],
        activeJdText: "",
        loaded: true,
        saveStatus: "saving",
        saveErrorReason: null,
        remoteConflictVersion: null,
        editorLeftTab: "content",
        selectedModule: "basics",
        moduleCollapsed: false,
        _lastEditKey: null,
        _savedVersion: 0,
      });
      void enqueuePersist(resume, { force: true });
      return resume;
    },

    setActive: (resume) => {
      clearPendingTimer();
      clearPendingJdTimer();
      loadSeq += 1;
      const migrated = migrateResume(resume);
      const prev = get();
      const baseVersion =
        prev.resume?.id === migrated.id
          ? Math.max(migrated.meta.version, prev.resume.meta.version + 1)
          : migrated.meta.version;
      const stamped: Resume = {
        ...migrated,
        meta: {
          ...migrated.meta,
          version: baseVersion,
          updatedAt: new Date().toISOString(),
        },
      };
      set({
        resume: stamped,
        past: [],
        future: [],
        activeJdText: stamped.targetJdText ?? "",
        loaded: true,
        saveStatus: "saving",
        saveErrorReason: null,
        remoteConflictVersion: null,
        editorLeftTab: "content",
        selectedModule: "basics",
        moduleCollapsed: false,
        _lastEditKey: null,
      });
      void enqueuePersist(stamped, { force: true });
      if (!stamped.targetJdText) {
        void get().syncJdTextFromStorage(stamped.id);
      }
    },

    setActiveJdText: (jdText) => {
      const resumeId = get().resume?.id;
      set({ activeJdText: jdText });
      clearPendingJdTimer();
      if (!resumeId) return;
      const timer = setTimeout(() => {
        set({ _jdSaveTimer: null });
        void saveResumeJdText(resumeId, jdText).catch(() => undefined);
      }, JD_SAVE_DEBOUNCE_MS);
      set({ _jdSaveTimer: timer });
    },

    syncJdTextFromStorage: async (resumeId) => {
      const persisted = await getResumeJdText(resumeId).catch(() => "");
      const current = get().resume;
      const resolved = persisted || (current?.id === resumeId ? current.targetJdText ?? "" : "");
      if (get().resume?.id === resumeId) {
        set({ activeJdText: resolved });
      }
      return resolved;
    },

    updateTargetMeta: (patch) => {
      commit((r) => {
        const next: Resume = { ...r };
        if (patch.targetRole !== undefined) {
          const v = patch.targetRole.trim();
          if (v) next.targetRole = v;
          else delete next.targetRole;
        }
        if (patch.targetCompany !== undefined) {
          const v = patch.targetCompany.trim();
          if (v) next.targetCompany = v;
          else delete next.targetCompany;
        }
        if (patch.targetJdText !== undefined) {
          const v = patch.targetJdText.trim();
          if (v) next.targetJdText = v;
          else delete next.targetJdText;
        }
        if (patch.language !== undefined) {
          next.language = patch.language;
        }
        return next;
      });
      if (patch.targetJdText !== undefined) {
        get().setActiveJdText(patch.targetJdText);
      }
    },

    forkCurrentForJd: async (options = {}) => {
      const current = get().resume;
      if (!current) return null;
      await get().flushSave();
      const { switchToFork, ...forkOptions } = options;
      const effectiveJd =
        forkOptions.targetJdText !== undefined
          ? forkOptions.targetJdText
          : get().activeJdText || current.targetJdText;
      const forked = await forkResumeForJd(current, {
        ...forkOptions,
        targetJdText: effectiveJd,
      });
      if (switchToFork) {
        clearPendingTimer();
        clearPendingJdTimer();
        loadSeq += 1;
        set({
          resume: forked,
          past: [],
          future: [],
          activeJdText: forked.targetJdText ?? "",
          loaded: true,
          saveStatus: "saved",
          saveErrorReason: null,
          remoteConflictVersion: null,
          lastSaved: Date.now(),
          editorLeftTab: "content",
          selectedModule: "basics",
          moduleCollapsed: false,
          _lastEditKey: null,
          _savedVersion: forked.meta.version,
        });
      }
      return forked;
    },

    setMobileView: (view) => set({ mobileView: view }),

    setEditorLeftTab: (tab) => set({ editorLeftTab: tab }),

    setSelectedModule: (id) =>
      set((s) => {
        if (id === null) return { selectedModule: null, moduleCollapsed: false };
        if (id === s.selectedModule) {
          return s.moduleCollapsed ? { moduleCollapsed: false } : { moduleCollapsed: true };
        }
        return { selectedModule: id, moduleCollapsed: false };
      }),

    selectModuleForEdit: (id) =>
      set({
        selectedModule: id,
        moduleCollapsed: false,
        editorLeftTab: "content",
      }),

    toggleModuleCollapsed: () => set((s) => ({ moduleCollapsed: !s.moduleCollapsed })),
    setEditLocked: (locked) => set({ editLocked: locked }),

    setEditorPanelW: (px) =>
      set(() => {
        const editorPanelW = Math.round(px);
        persistEditorPanelW(editorPanelW);
        return { editorPanelW };
      }),

    undo: () => {
      const { resume, past, future } = get();
      if (!resume || past.length === 0) return;
      const prev = past[past.length - 1];
      const next: Resume = {
        ...prev,
        meta: {
          ...prev.meta,
          version: resume.meta.version + 1,
          updatedAt: new Date().toISOString(),
        },
      };
      set({
        resume: next,
        past: past.slice(0, -1),
        future: [resume, ...future].slice(0, HISTORY_LIMIT),
        _lastEditKey: null,
      });
      scheduleSave();
    },

    redo: () => {
      const { resume, past, future } = get();
      if (!resume || future.length === 0) return;
      const target = future[0];
      const next: Resume = {
        ...target,
        meta: {
          ...target.meta,
          version: resume.meta.version + 1,
          updatedAt: new Date().toISOString(),
        },
      };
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
    hasUnsavedChanges: () => {
      const s = get();
      return s._saveTimer !== null || s.saveStatus === "saving" || s.saveStatus === "error";
    },

    updateMetaTitle: (title) =>
      commitText("meta:title", (r) => {
        const trimmed = title.trim();
        const nextMeta = { ...r.meta };
        if (trimmed) nextMeta.title = trimmed;
        else delete nextMeta.title;
        return { ...r, meta: nextMeta };
      }),

    setTags: (tags) =>
      commit((r) => {
        const cleaned = [...new Set(tags.map((t) => t.trim()).filter(Boolean))].slice(0, 8);
        const nextMeta = { ...r.meta };
        if (cleaned.length > 0) nextMeta.tags = cleaned;
        else delete nextMeta.tags;
        return { ...r, meta: nextMeta };
      }),

    clearSampleContent: () =>
      commit((r) => {
        const nextMeta = { ...r.meta };
        delete nextMeta.isSample;
        if (nextMeta.title?.startsWith("示例简历")) delete nextMeta.title;
        return {
          ...r,
          basics: emptyBasics(),
          sections: defaultSections(),
          meta: nextMeta,
        };
      }),

    updateBasics: (patch) => {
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

    restoreBasicField: (key) => {
      const def = defaultFieldOrder().find((f) => f.key === key);
      if (!def) return;
      commit((r) => {
        if (r.basics.fieldOrder.some((f) => f.key === key)) return r;
        return {
          ...r,
          basics: {
            ...r.basics,
            fieldOrder: [...r.basics.fieldOrder, { ...def, visible: true }],
          },
        };
      });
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

    setLayout: (patch) => {
      const { resume, past, _previewBaseResume } = get();
      if (!resume) return;
      const base = _previewBaseResume ?? resume;
      const next: Resume = {
        ...resume,
        meta: {
          ...resume.meta,
          layout: { ...resume.meta.layout, ...patch },
          updatedAt: new Date().toISOString(),
          version: base.meta.version + 1,
        },
      };
      const newPast = [...past, base].slice(-HISTORY_LIMIT);
      set({
        resume: next,
        past: newPast,
        future: [],
        _lastEditKey: null,
        _previewBaseResume: null,
      });
      scheduleSave();
    },

    previewLayout: (patch) =>
      set((s) => {
        if (!s.resume) return s;
        return {
          _previewBaseResume: s._previewBaseResume ?? s.resume,
          resume: {
            ...s.resume,
            meta: {
              ...s.resume.meta,
              layout: { ...s.resume.meta.layout, ...patch },
            },
          },
        };
      }),

    addSection: (type) => {
      const section = createSection(type);
      commit((r) => ({ ...r, sections: [...r.sections, section] }));
      return section.id;
    },

    removeSection: (id) => {
      const { resume, selectedModule } = get();
      let nextSelected = selectedModule;
      if (resume && selectedModule === id) {
        const idx = resume.sections.findIndex((s) => s.id === id);
        const remaining = resume.sections.filter((s) => s.id !== id);
        nextSelected = remaining[idx]?.id ?? remaining[idx - 1]?.id ?? "basics";
      }
      commit((r) => ({ ...r, sections: r.sections.filter((s) => s.id !== id) }));
      if (nextSelected !== selectedModule) {
        set({ selectedModule: nextSelected, moduleCollapsed: false });
      }
    },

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

    updateItem: (sectionId, itemId, patch) => {
      const burstPatch: Partial<ContentItem> = {};
      const discretePatch: Partial<ContentItem> = {};
      const burstKeys: string[] = [];
      for (const [key, value] of Object.entries(patch)) {
        if (ITEM_BURST_KEYS.has(key)) {
          (burstPatch as Record<string, unknown>)[key] = value;
          burstKeys.push(key);
        } else {
          (discretePatch as Record<string, unknown>)[key] = value;
        }
      }
      const apply =
        (p: Partial<ContentItem>) =>
        (r: Resume): Resume =>
          mapSections(r, (s) =>
            s.id === sectionId
              ? {
                  ...s,
                  items: s.items.map((it) =>
                    it.id === itemId ? { ...it, ...p } : it
                  ),
                }
              : s
          );
      if (Object.keys(discretePatch).length > 0) {
        commit(apply(discretePatch));
      }
      if (burstKeys.length > 0) {
        commitText(`item:${sectionId}:${itemId}:${burstKeys.join(",")}`, apply(burstPatch));
      }
    },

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

    syncItemTextWithoutHistory: (sectionId, itemId, html) => {
      const { resume } = get();
      if (!resume) return;
      const next = mapSections(resume, (s) =>
        s.id === sectionId
          ? {
              ...s,
              items: s.items.map((it) =>
                it.id === itemId ? { ...it, text: html } : it
              ),
            }
          : s
      );
      next.meta = {
        ...next.meta,
        updatedAt: new Date().toISOString(),
        version: next.meta.version + 1,
      };
      set({ resume: next, _lastEditKey: null });
      void trackEditorFirstEditOnce();
      scheduleSave();
    },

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
      const { _saveTimer, _jdSaveTimer, resume, activeJdText, remoteConflictVersion } = get();
      if (_jdSaveTimer && resume) {
        flushPendingJd(resume.id, activeJdText);
      }
      if (_saveTimer) {
        clearTimeout(_saveTimer);
        set({ _saveTimer: null });
      }
      if (!resume) return;
      if (remoteConflictVersion !== null) {
        set({ saveStatus: "error", saveErrorReason: "conflict" });
        return;
      }
      if (_saveTimer || get().saveStatus === "saving" || get().saveStatus === "error") {
        set({ saveStatus: "saving", saveErrorReason: null });
        await enqueuePersist(resume);
      } else {
        await writeTail;
      }
    },

    retrySave: async () => {
      clearPendingTimer();
      const { resume, remoteConflictVersion } = get();
      if (!resume) return;
      if (remoteConflictVersion !== null) {
        await get().overwriteRemote();
        return;
      }
      set({ saveStatus: "saving", saveErrorReason: null });
      await enqueuePersist(resume);
    },

    reloadFromRemote: async () => {
      const current = get().resume;
      if (!current) return;
      await get().loadResume(current.id);
    },

    overwriteRemote: async () => {
      clearPendingTimer();
      const { resume, remoteConflictVersion } = get();
      if (!resume) return;
      const bumpedVersion = Math.max(
        resume.meta.version + 1,
        (remoteConflictVersion ?? 0) + 1
      );
      const forced: Resume = {
        ...resume,
        meta: {
          ...resume.meta,
          version: bumpedVersion,
          updatedAt: new Date().toISOString(),
        },
      };
      set({
        resume: forced,
        saveStatus: "saving",
        saveErrorReason: null,
        remoteConflictVersion: null,
      });
      await enqueuePersist(forced, { force: true });
    },
  };
});

/** Convenience selector for a fresh empty resume id used by the home page. */
export function buildBlankResume(templateId: TemplateId = "classic"): Resume {
  return createResume(templateId);
}

export { createId, diffResumes, forkResumeForJd };
