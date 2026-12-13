import { useSyncExternalStore } from "react";

export interface PreviewFocusTarget {
  sectionId?: string;
  itemId?: string;
  basicField?: string;
}

const DEFAULT_PIN_HOLD_MS = 2800;

let overlayTarget: PreviewFocusTarget | null = null;
let domTarget: PreviewFocusTarget | null = null;
let pinnedTarget: PreviewFocusTarget | null = null;
let pinTimer: ReturnType<typeof setTimeout> | null = null;
let snapshot: PreviewFocusTarget | null = null;

const listeners = new Set<() => void>();

function normalizeTarget(target: PreviewFocusTarget | null): PreviewFocusTarget | null {
  if (!target) return null;
  if (!target.sectionId && !target.itemId && !target.basicField) return null;
  return {
    sectionId: target.sectionId,
    itemId: target.itemId,
    basicField: target.basicField,
  };
}

function sameTarget(a: PreviewFocusTarget | null, b: PreviewFocusTarget | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.sectionId === b.sectionId && a.itemId === b.itemId && a.basicField === b.basicField;
}

function clearPinTimer(): void {
  if (pinTimer !== null) {
    clearTimeout(pinTimer);
    pinTimer = null;
  }
}

function syncSnapshot(): void {
  const next = overlayTarget ?? domTarget ?? pinnedTarget;
  if (sameTarget(snapshot, next)) return;
  snapshot = next;
  for (const listener of listeners) listener();
}

export function setOverlayPreviewTarget(target: PreviewFocusTarget | null): void {
  overlayTarget = normalizeTarget(target);
  syncSnapshot();
}

export function setDomPreviewTarget(target: PreviewFocusTarget | null): void {
  const normalized = normalizeTarget(target);
  if (normalized) {
    clearPinTimer();
    pinnedTarget = null;
  }
  domTarget = normalized;
  syncSnapshot();
}

export function pinPreviewTarget(
  target: PreviewFocusTarget,
  holdMs: number = DEFAULT_PIN_HOLD_MS
): void {
  const normalized = normalizeTarget(target);
  clearPinTimer();
  pinnedTarget = normalized;
  domTarget = normalized;
  if (normalized && holdMs > 0) {
    pinTimer = setTimeout(() => {
      pinTimer = null;
      pinnedTarget = null;
      syncSnapshot();
    }, holdMs);
  }
  syncSnapshot();
}

export function clearPreviewFocus(): void {
  clearPinTimer();
  overlayTarget = null;
  domTarget = null;
  pinnedTarget = null;
  syncSnapshot();
}

export function getPreviewFocusSnapshot(): PreviewFocusTarget | null {
  return snapshot;
}

function subscribePreviewFocus(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getServerPreviewFocusSnapshot(): PreviewFocusTarget | null {
  return null;
}

export function usePreviewFocus(): PreviewFocusTarget | null {
  return useSyncExternalStore(
    subscribePreviewFocus,
    getPreviewFocusSnapshot,
    getServerPreviewFocusSnapshot
  );
}
