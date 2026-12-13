"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { isPositiveNote, runCheckup } from "@/lib/checkup/engine";
import { getCheckupTrend, saveCheckupSnapshot } from "@/lib/db";
import { useReviewSuggestions } from "@/lib/reviewSuggestions";
import { htmlToText } from "@/lib/richtext";
import { hashResumeContent } from "@/lib/schema";
import type { CheckupReport, CheckupTrendPoint, Resume } from "@/lib/types";

const CHECKUP_DEBOUNCE_MS = 450;
const SNAPSHOT_IDLE_MS = 4000;
const MILESTONE_GOOD = 60;
const MILESTONE_GREAT = 80;

export interface LiveCheckupState {
  report: CheckupReport | null;
  computedFor: Resume | null;
  reviewing: boolean;
  delta: number | null;
  trendPoints: CheckupTrendPoint[];
}

/**
 * 编辑器级实时体检 Hook：
 * - 统一在顶层运行本地体检并同步编辑区原文波浪线（useReviewSuggestions）与历史分数快照，
 *   避免桌面端切回「实时预览」卸载 CheckupPanel 导致编辑区建议停滞与快照漏记；
 * - 首次加载与切换简历立即计算，后续编辑按 450ms 防抖。
 */
export function useLiveCheckup(
  resume: Resume | null,
  options: { enabled?: boolean } = {}
): LiveCheckupState {
  const enabled = options.enabled ?? true;
  const replaceReviewSource = useReviewSuggestions((s) => s.replaceSource);

  const [report, setReport] = useState<CheckupReport | null>(null);
  const [computedFor, setComputedFor] = useState<Resume | null>(null);
  const [delta, setDelta] = useState<number | null>(null);
  const [trendPoints, setTrendPoints] = useState<CheckupTrendPoint[]>([]);

  const prevReportRef = useRef<CheckupReport | null>(null);
  const lastResumeIdRef = useRef<string | null>(null);
  const deltaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapMetaRef = useRef<{
    total: number;
    issueCount: number;
    contentHash: string;
  } | null>(null);
  const snapLastWriteRef = useRef(0);
  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resumeId = resume?.id ?? null;

  useEffect(() => {
    if (!enabled || !resumeId) return;
    let alive = true;
    getCheckupTrend(resumeId)
      .then((points) => {
        if (alive) setTrendPoints(points);
      })
      .catch(() => {
        if (alive) setTrendPoints([]);
      });
    return () => {
      alive = false;
    };
  }, [enabled, resumeId]);

  const writeSnapshot = useCallback((target: Resume, rep: CheckupReport) => {
    const contentHash = hashResumeContent(target);
    const dims: Record<string, number> = {};
    let issueCount = 0;
    for (const d of rep.dimensions) {
      dims[d.dimension] = d.score;
      issueCount += d.issues.filter((i) => !isPositiveNote(i)).length;
    }
    snapMetaRef.current = { total: rep.total, issueCount, contentHash };
    snapLastWriteRef.current = Date.now();
    saveCheckupSnapshot(target.id, {
      total: rep.total,
      dims,
      issueCount,
      computedAt: Date.now(),
      contentHash,
      methodologyVersion: rep.methodologyVersion,
    })
      .then(() => getCheckupTrend(target.id))
      .then((points) => {
        if (lastResumeIdRef.current === target.id) {
          setTrendPoints(points);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!enabled || !resume) return;
    const isNewResume = lastResumeIdRef.current !== resume.id;
    const delay = isNewResume ? 0 : CHECKUP_DEBOUNCE_MS;

    const timer = window.setTimeout(() => {
      if (lastResumeIdRef.current !== resume.id) {
        lastResumeIdRef.current = resume.id;
        prevReportRef.current = null;
        setDelta(null);
        snapMetaRef.current = null;
        snapLastWriteRef.current = 0;
      }

      const next = runCheckup(resume);
      setReport(next);
      setComputedFor(resume);

      const prev = prevReportRef.current;
      const comparable =
        prev && prev.methodologyVersion === next.methodologyVersion;
      if (comparable && next.total > prev.total) {
        setDelta(next.total - prev.total);
        if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
        deltaTimerRef.current = setTimeout(() => setDelta(null), 2500);
        if (prev.total < MILESTONE_GOOD && next.total >= MILESTONE_GOOD) {
          toast.success("体检分达到 60 分，基础信息与模块已齐全");
        }
        if (prev.total < MILESTONE_GREAT && next.total >= MILESTONE_GREAT) {
          toast.success("体检分达到 80 分，可以进入 5 种招聘视角首筛");
        }
      } else if (prev && !comparable) {
        setDelta(null);
        if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
      }
      prevReportRef.current = next;

      const contentHash = hashResumeContent(resume);
      const issueCount = next.dimensions.reduce(
        (acc, d) => acc + d.issues.filter((i) => !isPositiveNote(i)).length,
        0
      );
      const meta = snapMetaRef.current;
      const scoreChanged =
        !meta || meta.total !== next.total || meta.issueCount !== issueCount;
      const hashStale = !meta || meta.contentHash !== contentHash;
      if (snapTimerRef.current) {
        clearTimeout(snapTimerRef.current);
        snapTimerRef.current = null;
      }
      if (scoreChanged) {
        writeSnapshot(resume, next);
      } else if (hashStale) {
        const wait = Math.max(
          0,
          SNAPSHOT_IDLE_MS - (Date.now() - snapLastWriteRef.current)
        );
        if (wait === 0) {
          writeSnapshot(resume, next);
        } else {
          const target = resume;
          const rep = next;
          snapTimerRef.current = setTimeout(
            () => writeSnapshot(target, rep),
            wait
          );
        }
      }
    }, delay);

    return () => {
      window.clearTimeout(timer);
      if (snapTimerRef.current) {
        clearTimeout(snapTimerRef.current);
        snapTimerRef.current = null;
      }
    };
  }, [enabled, resume, writeSnapshot]);

  useEffect(
    () => () => {
      if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
    },
    []
  );

  // 体检问题持续同步到编辑区对应原文
  useEffect(() => {
    if (!enabled || !computedFor || !report) return;
    const suggestions = report.dimensions.flatMap((dimension) =>
      dimension.issues.flatMap((issue) => {
        if (isPositiveNote(issue) || !issue.targetSectionId) return [];
        const item = issue.targetItemId
          ? computedFor.sections
              .find((section) => section.id === issue.targetSectionId)
              ?.items.find((candidate) => candidate.id === issue.targetItemId)
          : undefined;
        return [
          {
            id: issue.id,
            sectionId: issue.targetSectionId,
            itemId: issue.targetItemId,
            evidence: issue.highlight ?? "",
            message: issue.message,
            warnings: [],
            isPreview: false,
            baseItemText: item
              ? htmlToText(item.text).replace(/\s+/g, " ").trim()
              : "",
            issue,
          },
        ];
      })
    );
    replaceReviewSource(computedFor.id, "checkup", suggestions);
  }, [computedFor, enabled, report, replaceReviewSource]);

  return {
    report,
    computedFor,
    reviewing: Boolean(resume && resume !== computedFor),
    delta,
    trendPoints,
  };
}
