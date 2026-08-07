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

export type SaveStatus = "idle" | "saving" | "saved";

const HISTORY_LIMIT = 60;
const SAVE_DEBOUNCE_MS = 700;
const TEXT_BURST_MS = 800;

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
  loaded: boolean;

  // history coalescing for fast text edits
  _lastEditKey: string | null;
  _lastEditAt: number;
  _saveTimer: ReturnType<typeof setTimeout> | null;

  loadResume: (id: string) => Promise<Resume | null>;
  newResume: (templateId?: TemplateId) => Resume;
  setActive: (resume: Resume) => void;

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
        await saveResume(resume);
        set({ saveStatus: "saved" });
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
    loaded: false,
    _lastEditKey: null,
    _lastEditAt: 0,
    _saveTimer: null,

    loadResume: async (id) => {
      const raw = await getResume(id);
      const resume = raw ? migrateResume(raw) : null;
      if (resume) {
        set({ resume, past: [], future: [], loaded: true, saveStatus: "saved" });
      } else {
        set({ resume: null, loaded: true });
      }
      return resume;
    },

    newResume: (templateId = "classic") => {
      const resume = createResume(templateId);
      set({ resume, past: [], future: [], loaded: true, saveStatus: "saving" });
      void saveResume(resume).then(() => set({ saveStatus: "saved" }));
      return resume;
    },

    setActive: (resume) => {
      const migrated = migrateResume(resume);
      set({ resume: migrated, past: [], future: [], loaded: true, saveStatus: "saving" });
      void saveResume(migrated).then(() => set({ saveStatus: "saved" }));
    },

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

    updateBasics: (patch) =>
      commit((r) => ({ ...r, basics: { ...r.basics, ...patch } })),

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

    updateCustomField: (id, patch) =>
      commit((r) => ({
        ...r,
        basics: {
          ...r.basics,
          customFields: r.basics.customFields.map((c) =>
            c.id === id ? { ...c, ...patch } : c
          ),
        },
      })),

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
      commit((r) =>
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
        await saveResume(resume);
        set({ saveStatus: "saved" });
      }
    },
  };
});

/** Convenience selector for a fresh empty resume id used by the home page. */
export function buildBlankResume(templateId: TemplateId = "classic"): Resume {
  return createResume(templateId);
}

export { createId };
