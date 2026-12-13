"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Link2,
  Image as ImageIcon,
  Loader2,
  Check,
  Eye,
  EyeOff,
  Share2,
  History,
  Trash2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Lock,
  ShieldCheck,
  Clock,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useScreening } from "@/lib/screening";
import { useSettings } from "@/lib/settings";
import { PREVIEW_MODE_LABEL } from "@/lib/copy";
import {
  buildCheckupShareSnapshot,
  buildShareSnapshot,
  CHECKUP_DIMENSION_LABELS,
  copyToClipboard,
  generateShareImage,
  getShareToneCopy,
  publishErrorMessage,
  publishShare,
  revokeShare,
  shareUrl,
  type ExtendedShareSnapshot,
  type ShareKind,
  type ShareRoastLevel,
  type ShareTtlDays,
} from "@/lib/share";
import { AGENTS } from "@/lib/agents";
import { HrAvatar } from "./HrAvatar";
import {
  deleteLocalShare,
  findLocalShare,
  getLocalShares,
  saveLocalShare,
} from "@/lib/db";
import { cn } from "@/lib/utils";
import { isLegacyShareCode } from "@/lib/share-request-security";
import type { CheckupReport, LocalShareRecord, Resume } from "@/lib/types";

const SHARE_TOASTS = {
  publishOk: "分享链接已生成",
  imageOk: "分享图已生成并下载",
  copyOk: "链接已复制",
  revoked: "已撤回，该链接立即失效",
} as const;

const TTL_OPTIONS: readonly { value: ShareTtlDays; label: string }[] = [
  { value: 7, label: "7 天" },
  { value: 30, label: "30 天（默认）" },
  { value: 90, label: "90 天" },
];

const ROAST_LEVEL_OPTIONS: readonly { value: ShareRoastLevel; label: string }[] = [
  { value: "mild", label: "温和建议" },
  { value: "standard", label: "标准客观" },
  { value: "sharp", label: "犀利点评" },
];

type Phase = "preview" | "publishing" | "published" | "error";

function daysLeft(expiresAt: string): number {
  return Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86400000);
}

export interface ShareDialogProps {
  resume: Resume;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** 可选：本地七维体检报告（传入后可分享「本地体检分报告卡」，无需个人 API 密钥） */
  checkupReport?: CheckupReport | null;
  /** 初始分享类型：有首筛报告默认 screening，仅有体检报告则 checkup */
  initialKind?: ShareKind;
}

export function ShareDialog({
  resume,
  open,
  onOpenChange,
  checkupReport,
  initialKind,
}: ShareDialogProps) {
  const screeningReport = useScreening((s) => s.report);
  const storeIsDemo = useScreening((s) => s.isDemo);
  const settingsRoast = useSettings((s) => s.roastLevel);

  const hasScreening = Boolean(screeningReport && screeningReport.results.length > 0);
  const hasCheckup = Boolean(checkupReport);
  const resolvedDefaultKind: ShareKind =
    initialKind === "checkup" && hasCheckup
      ? "checkup"
      : hasScreening
        ? "screening"
        : "checkup";

  const [shareKind, setShareKind] = useState<ShareKind>(resolvedDefaultKind);
  const [phase, setPhase] = useState<Phase>("preview");
  const [hiddenAgentIds, setHiddenAgentIds] = useState<Set<string>>(new Set());
  const [ttlDays, setTtlDays] = useState<ShareTtlDays>(30);
  const [hideContact, setHideContact] = useState(true);
  const [roastLevel, setRoastLevel] = useState<ShareRoastLevel>(
    screeningReport?.roastLevel ?? settingsRoast ?? "standard"
  );
  const [passwordEnabled, setPasswordEnabled] = useState(false);
  const [password, setPassword] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [publishedSnapshot, setPublishedSnapshot] =
    useState<ExtendedShareSnapshot | null>(null);
  const [reused, setReused] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [generatingImg, setGeneratingImg] = useState(false);
  const [generatingCard, setGeneratingCard] = useState(false);
  const [previewAcked, setPreviewAcked] = useState(false);

  const [shares, setShares] = useState<LocalShareRecord[]>([]);
  const [sharesLoadFailed, setSharesLoadFailed] = useState(false);
  const [revokingCode, setRevokingCode] = useState<string | null>(null);
  const [confirmCode, setConfirmCode] = useState<string | null>(null);

  const isScreeningPreview =
    shareKind === "screening" && (Boolean(screeningReport?.isDemo) || storeIsDemo);
  const isCheckupPreview = shareKind === "checkup" && Boolean(resume.meta.isSample);
  const isPreviewShare = isScreeningPreview || isCheckupPreview;

  const toneCopy = getShareToneCopy({ roastLevel, shareKind });

  const trimmedPassword = password.trim();
  const passwordInvalid =
    passwordEnabled && (trimmedPassword.length < 4 || trimmedPassword.length > 64);

  const loadShares = useCallback(async () => {
    try {
      const all = await getLocalShares();
      setShares(all.filter((r) => r.resumeId === resume.id));
      setSharesLoadFailed(false);
    } catch (err) {
      console.warn("[ShareDialog] 本地分享记录读取失败", err);
      setShares([]);
      setSharesLoadFailed(true);
    }
  }, [resume.id]);

  // 每次打开弹窗时恢复到「预览并选择分享选项」状态
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setShareKind(resolvedDefaultKind);
      setPhase("preview");
      setHiddenAgentIds(new Set());
      setTtlDays(30);
      setHideContact(true);
      setRoastLevel(screeningReport?.roastLevel ?? settingsRoast ?? "standard");
      setPasswordEnabled(false);
      setPassword("");
      setUrl(null);
      setPublishedSnapshot(null);
      setReused(false);
      setPublishError(null);
      setCopiedKey(null);
      setConfirmCode(null);
      setPreviewAcked(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const all = await getLocalShares();
        if (cancelled) return;
        setShares(all.filter((r) => r.resumeId === resume.id));
        setSharesLoadFailed(false);
      } catch (err) {
        console.warn("[ShareDialog] 本地分享记录读取失败", err);
        if (!cancelled) {
          setShares([]);
          setSharesLoadFailed(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, resume.id]);

  const toggleAgent = (agentId: string) => {
    setHiddenAgentIds((prev) => {
      const next = new Set(prev);
      if (next.has(agentId)) next.delete(agentId);
      else next.add(agentId);
      return next;
    });
  };

  const screeningPreviewSnapshot =
    shareKind === "screening" && screeningReport
      ? buildShareSnapshot(screeningReport, resume, {
          isDemo: isScreeningPreview,
          isPreview: isScreeningPreview,
          roastLevel,
          hideContact,
          ttlDays,
        })
      : null;

  const checkupPreviewSnapshot =
    shareKind === "checkup" && checkupReport
      ? buildCheckupShareSnapshot(checkupReport, resume, {
          isPreview: isCheckupPreview,
          hideContact,
          ttlDays,
        })
      : null;

  const previewResults = screeningPreviewSnapshot?.results ?? [];
  const visibleCount = previewResults.filter(
    (result) => !hiddenAgentIds.has(result.agentId)
  ).length;

  const canPublish =
    !passwordInvalid &&
    (!isPreviewShare || previewAcked) &&
    (shareKind === "checkup" ? Boolean(checkupReport) : Boolean(screeningReport && visibleCount > 0));

  const handlePublish = async () => {
    if (!canPublish || phase === "publishing") return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setPublishError(publishErrorMessage(new TypeError("offline")));
      setPhase("error");
      return;
    }

    setPhase("publishing");
    setPublishError(null);
    try {
      const effectivePassword = passwordEnabled ? trimmedPassword : undefined;
      let snapshot: ExtendedShareSnapshot;
      let reportKey: string;
      let allowReuse = false;

      if (shareKind === "checkup" && checkupReport) {
        snapshot = buildCheckupShareSnapshot(checkupReport, resume, {
          isPreview: isCheckupPreview,
          hideContact,
          ttlDays,
        });
        reportKey = `checkup:${checkupReport.computedAt}:${checkupReport.total}:${ttlDays}:${hideContact ? 1 : 0}`;
        allowReuse = !effectivePassword;
      } else if (screeningReport) {
        const exclude = [...hiddenAgentIds];
        snapshot = buildShareSnapshot(screeningReport, resume, {
          excludeAgentIds: exclude,
          isDemo: isScreeningPreview,
          isPreview: isScreeningPreview,
          roastLevel,
          hideContact,
          ttlDays,
        });
        reportKey = `${screeningReport.id}:${roastLevel}:${ttlDays}:${hideContact ? 1 : 0}`;
        allowReuse = exclude.length === 0 && !effectivePassword;
      } else {
        setPhase("preview");
        return;
      }

      const existing = allowReuse
        ? await findLocalShare(resume.id, reportKey).catch(() => undefined)
        : undefined;

      if (existing) {
        setPublishedSnapshot({ ...snapshot, code: existing.code });
        setUrl(shareUrl(existing.code));
        setReused(true);
      } else {
        // publishShare 内部会在成功后自动上报 trackWorkspaceEvent("share_created")
        const code = await publishShare(snapshot, {
          password: effectivePassword,
          ttlDays,
          hideContact,
        });
        setPublishedSnapshot(snapshot);
        setUrl(shareUrl(code));
        setReused(false);
        try {
          await saveLocalShare({
            code,
            resumeId: resume.id,
            reportKey,
            createdAt: snapshot.createdAt,
            expiresAt: snapshot.expiresAt,
          });
        } catch (err) {
          console.warn("[ShareDialog] 本地分享记录写入失败（链接仍可用）", err);
        }
        toast.success(SHARE_TOASTS.publishOk);
      }

      setPhase("published");
      void loadShares();
    } catch (err) {
      console.error(err);
      setPublishError(publishErrorMessage(err));
      setPhase("error");
    }
  };

  const copyLink = async (value: string, key: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedKey(key);
      toast.success(SHARE_TOASTS.copyOk);
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1600);
    } else {
      toast.error("复制失败，请手动复制");
    }
  };

  const handleDownloadImage = async () => {
    if (!publishedSnapshot || !url || generatingImg) return;
    try {
      setGeneratingImg(true);
      const blob = await generateShareImage(publishedSnapshot, url, { roastLevel });
      const filename =
        shareKind === "checkup"
          ? "easy-resume-本地体检报告卡.png"
          : "easy-resume-首筛报告图.png";
      const file = new File([blob], filename, { type: "image/png" });
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({ files: [file], title: toneCopy.imageTitle });
          toast.success(SHARE_TOASTS.imageOk);
          return;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast.success(SHARE_TOASTS.imageOk);
    } catch (err) {
      console.error(err);
      toast.error("生成分享图失败，请稍后再试");
    } finally {
      setGeneratingImg(false);
    }
  };

  const handleDownloadCard = async () => {
    if (!publishedSnapshot || !url || generatingCard) return;
    try {
      setGeneratingCard(true);
      const { generateScreeningCard } = await import("@/lib/screening-card");
      const blob = await generateScreeningCard(publishedSnapshot, {
        url,
        roastLevel,
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download =
        shareKind === "checkup"
          ? "easy-resume-体检分竖版卡.png"
          : "easy-resume-首筛竖版卡.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast.success(SHARE_TOASTS.imageOk);
    } catch (err) {
      console.error(err);
      toast.error("生成竖版分享卡失败，请稍后再试");
    } finally {
      setGeneratingCard(false);
    }
  };

  const handleRevoke = async (rec: LocalShareRecord) => {
    if (revokingCode) return;
    if (confirmCode !== rec.code) {
      setConfirmCode(rec.code);
      window.setTimeout(
        () => setConfirmCode((c) => (c === rec.code ? null : c)),
        3000
      );
      return;
    }
    setConfirmCode(null);
    setRevokingCode(rec.code);
    try {
      await revokeShare(rec.code);
    } catch (err) {
      console.error(err);
      toast.error(
        typeof navigator !== "undefined" && !navigator.onLine
          ? "当前处于离线状态，联网后再撤回服务端链接"
          : "撤回失败，请稍后再试"
      );
      setRevokingCode(null);
      return;
    }
    try {
      await deleteLocalShare(rec.code);
    } catch (err) {
      console.warn("[ShareDialog] 本地分享记录删除失败", err);
    }
    setShares((prev) => prev.filter((r) => r.code !== rec.code));
    if (url === shareUrl(rec.code)) {
      setUrl(null);
      setPublishedSnapshot(null);
      setReused(false);
      setPhase("preview");
    }
    toast.success(SHARE_TOASTS.revoked);
    setRevokingCode(null);
  };

  const inPreview = phase === "preview" || phase === "error";
  const busy =
    phase === "publishing" ||
    generatingImg ||
    generatingCard ||
    revokingCode !== null;

  const handleOpenChange = (next: boolean) => {
    if (!next && busy) return;
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        busy={busy}
        className="max-h-[85vh] overflow-y-auto sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {shareKind === "checkup" ? "分享本地体检报告卡" : "分享 5 种招聘视角首筛报告"}
            {isPreviewShare && (
              <Badge variant="outline" className="border-warning/45 text-[11px] text-warning">
                {PREVIEW_MODE_LABEL} · 示例
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        {hasScreening && hasCheckup && inPreview && (
          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => {
                setShareKind("screening");
                setPreviewAcked(false);
              }}
              className={cn(
                "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                shareKind === "screening"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              5 种招聘视角首筛
            </button>
            <button
              type="button"
              onClick={() => {
                setShareKind("checkup");
                setPreviewAcked(false);
              }}
              className={cn(
                "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                shareKind === "checkup"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              本地体检分报告卡
            </button>
          </div>
        )}

        <p className="text-xs leading-relaxed text-muted-foreground">
          {shareKind === "checkup"
            ? "分享页只包含本地七维体检汇总分与要点摘要，"
            : "分享页只包含各招聘视角的评语、关键词与分数，"}
          <span className="font-medium text-warning">不含你的简历正文与姓名</span>。
        </p>

        {isPreviewShare && inPreview && (
          <div className="rounded-lg border border-warning/35 bg-warning/10 px-3 py-2.5 text-xs leading-relaxed text-warning">
            <p>
              {shareKind === "checkup"
                ? "当前为官方示例简历的本地体检分，分享页与分享图均会醒目标注「效果预览（未调用模型）· 示例」。"
                : "当前为未调用模型的效果预览结果，分享页与分享图均会醒目标注「效果预览（未调用模型）· 示例」，绝不冒充真实模型评估。"}
            </p>
            <label className="mt-2 flex cursor-pointer items-start gap-2 text-foreground">
              <input
                type="checkbox"
                checked={previewAcked}
                onChange={(e) => setPreviewAcked(e.target.checked)}
                className="mt-0.5 size-3.5 shrink-0 cursor-pointer accent-warning"
              />
              <span>我已知悉，公开页面和分享图都会带有「效果预览 · 示例」标识</span>
            </label>
          </div>
        )}

        {inPreview && (
          <div className="space-y-3">
            {/* 分享设置：有效期、脱敏增强、可选访问密码与语气档位 */}
            <div className="space-y-3 rounded-xl border border-border bg-muted/25 p-3">
              <div className="space-y-1.5">
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  <Clock className="size-3.5 text-primary" /> 链接有效期
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {TTL_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTtlDays(opt.value)}
                      className={cn(
                        "rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                        ttlDays === opt.value
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {shareKind === "screening" && (
                <div className="space-y-1.5">
                  <span className="text-xs font-medium">分享页与分享图语气</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {ROAST_LEVEL_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setRoastLevel(opt.value)}
                        className={cn(
                          "rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                          roastLevel === opt.value
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                <Label
                  htmlFor="share-hide-contact"
                  className="flex cursor-pointer items-center gap-1.5 text-xs font-medium"
                >
                  <ShieldCheck className="size-3.5 text-primary" />
                  隐藏联系方式与个人主页
                </Label>
                <Switch
                  id="share-hide-contact"
                  checked={hideContact}
                  onCheckedChange={setHideContact}
                />
              </div>

              <div className="space-y-2 border-t border-border/60 pt-2.5">
                <div className="flex items-center justify-between gap-3">
                  <Label
                    htmlFor="share-password-toggle"
                    className="flex cursor-pointer items-center gap-1.5 text-xs font-medium"
                  >
                    <Lock className="size-3.5 text-primary" />
                    设置访问密码（可选）
                  </Label>
                  <Switch
                    id="share-password-toggle"
                    checked={passwordEnabled}
                    onCheckedChange={(checked) => {
                      setPasswordEnabled(checked);
                      if (!checked) setPassword("");
                    }}
                  />
                </div>
                {passwordEnabled && (
                  <div className="space-y-1">
                    <Input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="输入 4–64 位访问密码，访问者需输入密码解锁"
                      autoComplete="new-password"
                      className="text-xs"
                    />
                    {passwordInvalid && (
                      <p className="text-[11px] text-warning">
                        访问密码长度需在 4 到 64 位之间。
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 预览区：本地体检卡 vs 5 种招聘视角首筛 */}
            {shareKind === "checkup" && checkupPreviewSnapshot?.checkupSummary ? (
              <div className="space-y-2 rounded-xl border border-border bg-card p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">本地七维体检综合分</p>
                    <p className="text-2xl font-bold tabular-nums text-primary">
                      {checkupPreviewSnapshot.checkupSummary.total}
                      <span className="ml-1 text-xs font-normal text-muted-foreground">/ 100</span>
                    </p>
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    {typeof checkupPreviewSnapshot.checkupSummary.atsScore === "number" && (
                      <p>ATS 兼容 {checkupPreviewSnapshot.checkupSummary.atsScore} 分</p>
                    )}
                    <p>待优化 {checkupPreviewSnapshot.checkupSummary.issueCount} 项</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {checkupPreviewSnapshot.checkupSummary.dimensions.map((dim) => (
                    <div
                      key={dim.dimension}
                      className="flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-1.5 text-xs"
                    >
                      <span className="text-muted-foreground">
                        {dim.label || CHECKUP_DIMENSION_LABELS[dim.dimension]}
                      </span>
                      <span className="font-semibold tabular-nums">{dim.score}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : shareKind === "screening" && screeningReport ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  即将公开的视角（点击眼睛可隐藏单条）：
                </p>
                {previewResults.map((r) => {
                  const agent = AGENTS.find((a) => a.id === r.agentId);
                  if (!agent) return null;
                  const hidden = hiddenAgentIds.has(r.agentId);
                  return (
                    <div
                      key={r.agentId}
                      className={cn(
                        "rounded-xl border border-border bg-card p-3",
                        hidden && "opacity-55"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <HrAvatar agentId={agent.id} size={32} className="shrink-0" />
                        <p className="min-w-0 flex-1 truncate text-sm font-medium">
                          {agent.displayName}
                        </p>
                        <span
                          className="text-sm font-bold tabular-nums"
                          style={{ color: agent.accentColor }}
                        >
                          {r.firstImpressionScore}
                        </span>
                        {r.passed ? (
                          <span className="inline-flex items-center gap-1 text-xs text-success">
                            <CheckCircle2 className="size-3.5" /> 过
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-destructive">
                            <XCircle className="size-3.5" /> 未过
                          </span>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          aria-label={hidden ? "恢复公开这条评语" : "隐藏这条评语"}
                          onClick={() => toggleAgent(r.agentId)}
                        >
                          {hidden ? (
                            <EyeOff className="size-3.5" />
                          ) : (
                            <Eye className="size-3.5" />
                          )}
                        </Button>
                      </div>
                      {!hidden && (
                        <>
                          {r.rememberedKeywords.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {r.rememberedKeywords.map((k) => (
                                <span
                                  key={k}
                                  className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-foreground/80"
                                >
                                  {k}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                            「{r.roast}」
                          </p>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : null}

            {phase === "error" && publishError && (
              <div className="rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
                <p>{publishError}</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  disabled={!canPublish}
                  onClick={() => void handlePublish()}
                >
                  <RefreshCw className="size-3.5" /> 重试
                </Button>
              </div>
            )}

            <Button
              onClick={() => void handlePublish()}
              disabled={!canPublish}
              className="w-full"
            >
              <Share2 className="size-4" />
              {shareKind === "checkup"
                ? `发布本地体检分链接（${ttlDays} 天有效）`
                : `发布分享链接（${visibleCount} 种视角 · ${ttlDays} 天有效）`}
            </Button>
            {shareKind === "screening" && visibleCount === 0 && (
              <p className="text-xs text-muted-foreground">
                请至少保留 1 种招聘视角的评语后再发布。
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              发布后链接保留 {ttlDays} 天，可在下方「我的分享」查看有效期或随时提前撤回。
            </p>
          </div>
        )}

        {phase === "publishing" && (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> 正在生成分享链接…
          </div>
        )}

        {phase === "published" && url && (
          <div className="space-y-3">
            <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
              {reused
                ? "这份报告此前已发布过，直接复用原链接。"
                : `分享链接已生成，${publishedSnapshot?.ttlDays ?? ttlDays} 天后自动过期清理${publishedSnapshot?.passwordProtected ? "，已启用密码访问保护" : ""}。`}
            </p>
            <div className="flex gap-2">
              <Input
                value={url}
                readOnly
                onFocus={(e) => e.target.select()}
                className="text-sm"
              />
              <Button
                onClick={() => void copyLink(url, "main")}
                variant="secondary"
                size="icon"
                aria-label="复制链接"
              >
                {copiedKey === "main" ? (
                  <Check className="size-4 text-success" />
                ) : (
                  <Link2 className="size-4" />
                )}
              </Button>
            </div>
            <Button
              onClick={() => void handleDownloadImage()}
              variant="outline"
              className="w-full"
              disabled={generatingImg}
            >
              {generatingImg ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ImageIcon className="size-4" />
              )}
              生成分享长图（含二维码）
            </Button>
            <Button
              onClick={() => void handleDownloadCard()}
              variant="outline"
              className="w-full"
              disabled={generatingCard}
            >
              {generatingCard ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ImageIcon className="size-4" />
              )}
              生成竖版报告卡（{toneCopy.quoteLabel}）
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-xs text-muted-foreground"
              onClick={() => {
                setPhase("preview");
                setUrl(null);
                setPublishedSnapshot(null);
                setReused(false);
              }}
            >
              返回调整分享选项
            </Button>
          </div>
        )}

        {/* 我的分享记录 */}
        <div className="border-t pt-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <History className="size-3.5" /> 我的分享
          </p>
          {sharesLoadFailed ? (
            <p className="text-xs text-muted-foreground">
              当前浏览器本地记录读取失败，不影响本次生成分享链接。
            </p>
          ) : shares.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              暂无已发布的分享链接。首次发布后可在此复制链接或随时撤回。
            </p>
          ) : (
            <ul className="space-y-2">
              {shares.map((rec) => {
                const left = daysLeft(rec.expiresAt);
                const expired = left <= 0;
                const legacy = isLegacyShareCode(rec.code);
                return (
                  <li
                    key={rec.code}
                    className="rounded-lg border border-border bg-muted/40 p-2.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="min-w-0 flex-1 truncate font-mono text-xs">
                        {shareUrl(rec.code)}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label="复制这条链接"
                        onClick={() => void copyLink(shareUrl(rec.code), rec.code)}
                      >
                        {copiedKey === rec.code ? (
                          <Check className="size-3.5 text-success" />
                        ) : (
                          <Link2 className="size-3.5" />
                        )}
                      </Button>
                      {legacy ? (
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          早期链接 · 到期自动清理
                        </span>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          className={cn(
                            "h-7 px-2 text-xs",
                            confirmCode === rec.code
                              ? "text-destructive"
                              : "text-muted-foreground"
                          )}
                          disabled={revokingCode !== null}
                          onClick={() => void handleRevoke(rec)}
                        >
                          {revokingCode === rec.code ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                          {confirmCode === rec.code ? "确认撤回" : "撤回"}
                        </Button>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {expired ? (
                        <span>已到期自动删除</span>
                      ) : legacy ? (
                        <span>早期链接不支持手动撤回，到期自动删除</span>
                      ) : (
                        <span>
                          {new Date(rec.createdAt).toLocaleDateString("zh-CN")}{" "}
                          发布 · 剩余 {left} 天
                        </span>
                      )}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
