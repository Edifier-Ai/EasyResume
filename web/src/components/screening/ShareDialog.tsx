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
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useScreening } from "@/lib/screening";
import {
  buildShareSnapshot,
  publishShare,
  revokeShare,
  publishErrorMessage,
  shareUrl,
  copyToClipboard,
  generateShareImage,
} from "@/lib/share";
import { AGENTS } from "@/lib/agents";
import { HrAvatar } from "./HrAvatar";
import {
  saveLocalShare,
  getLocalShares,
  findLocalShare,
  deleteLocalShare,
} from "@/lib/db";
import { cn } from "@/lib/utils";
import { isLegacyShareCode } from "@/lib/share-request-security";
import type { LocalShareRecord, Resume, ShareSnapshot } from "@/lib/types";

/** S4-4：成功 toast 轻度人格调味，集中常量维护避免漂移 */
const SHARE_TOASTS = {
  publishOk: "分享链接已就绪，去晒一下",
  imageOk: "战报已生成，去晒一下",
  copyOk: "链接已复制",
  revoked: "已撤回，这条链接立刻失效",
} as const;

const SHARE_IMAGE_FILENAME = "easy-resume-首筛战报.png";

type Phase = "preview" | "publishing" | "published" | "error";

function daysLeft(expiresAt: string): number {
  return Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86400000);
}

export function ShareDialog({
  resume,
  open,
  onOpenChange,
}: {
  resume: Resume;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const report = useScreening((s) => s.report);
  const storeIsDemo = useScreening((s) => s.isDemo);
  // S3：报告持久化字段优先（历史报告），运行时状态兜底（S3-1 落地前的现状）
  const isDemo = Boolean(report?.isDemo) || storeIsDemo;

  const [phase, setPhase] = useState<Phase>("preview");
  const [hiddenAgentIds, setHiddenAgentIds] = useState<Set<string>>(new Set());
  const [url, setUrl] = useState<string | null>(null);
  // S2：发布成功的快照留在 state，生成分享图时复用，勿重造（重造会指向 404）
  const [publishedSnapshot, setPublishedSnapshot] =
    useState<ShareSnapshot | null>(null);
  const [reused, setReused] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [generatingImg, setGeneratingImg] = useState(false);
  const [generatingCard, setGeneratingCard] = useState(false);
  // S3-4：演示态发布前确认门——勾选知悉后才允许发布，避免演示结果以真实面貌外传
  const [demoAcked, setDemoAcked] = useState(false);

  // 「我的分享」本地记录（S1-4）
  const [shares, setShares] = useState<LocalShareRecord[]>([]);
  const [sharesLoadFailed, setSharesLoadFailed] = useState(false);
  const [revokingCode, setRevokingCode] = useState<string | null>(null);
  const [confirmCode, setConfirmCode] = useState<string | null>(null);

  const loadShares = useCallback(async () => {
    try {
      const all = await getLocalShares();
      setShares(all.filter((r) => r.resumeId === resume.id));
      setSharesLoadFailed(false);
    } catch (err) {
      // 存储库不可用（F8-1 契约）：列表降级为空 + 提示，不阻塞发布流程
      console.warn("[ShareDialog] 本地分享记录读取失败", err);
      setShares([]);
      setSharesLoadFailed(true);
    }
  }, [resume.id]);

  // 打开时回到「预览→勾选」状态（不再打开即自动发布，S1-3）。
  // 用渲染期重置而非 effect：避免 setState-in-effect 的级联渲染。
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && report) {
      setPhase("preview");
      setHiddenAgentIds(new Set());
      setUrl(null);
      setPublishedSnapshot(null);
      setReused(false);
      setPublishError(null);
      setCopiedKey(null);
      setConfirmCode(null);
      setDemoAcked(false);
    }
  }

  useEffect(() => {
    if (!open || !report) return;
    let cancelled = false;
    (async () => {
      // 「我的分享」列表：setState 均在 await 之后，随异步回调发生
      try {
        const all = await getLocalShares();
        if (cancelled) return;
        setShares(all.filter((r) => r.resumeId === resume.id));
        setSharesLoadFailed(false);
      } catch (err) {
        // 存储库不可用（F8-1 契约）：列表降级为空 + 提示，不阻塞发布流程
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
  }, [open, report, resume.id]);

  const toggleAgent = (agentId: string) => {
    setHiddenAgentIds((prev) => {
      const next = new Set(prev);
      if (next.has(agentId)) next.delete(agentId);
      else next.add(agentId);
      return next;
    });
  };

  // Preview the exact minimized DTO used by publishShare, not the private
  // ScreeningResult (which also contains suggestion/evidence fields).
  const previewResults = report
    ? buildShareSnapshot(report, resume, { isDemo }).results
    : [];
  const visibleCount = previewResults.filter(
    (result) => !hiddenAgentIds.has(result.agentId)
  ).length;

  const handlePublish = async () => {
    if (!report || phase === "publishing") return;
    // S3-4：演示态须先勾选知悉，双保险（按钮本身也已 disabled）
    if (isDemo && !demoAcked) return;
    // F8-6：离线先判，给出针对性提示
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setPublishError(publishErrorMessage(new TypeError("offline")));
      setPhase("error");
      return;
    }
    setPhase("publishing");
    setPublishError(null);
    try {
      const reportKey = report.id;
      const exclude = [...hiddenAgentIds];
      let existing: LocalShareRecord | undefined;
      // S1-5：同一份报告复用已发布 code，避免孤儿快照。
      // 有隐藏条目时不复用——隐藏组合改变了公开内容，需新快照。
      if (exclude.length === 0) {
        existing = await findLocalShare(resume.id, reportKey).catch(
          () => undefined // 存储库不可用时放弃复用，正常发布
        );
      }
      const snapshot = buildShareSnapshot(report, resume, {
        excludeAgentIds: exclude,
        isDemo,
      });
      if (existing) {
        setPublishedSnapshot({ ...snapshot, code: existing.code });
        setUrl(shareUrl(existing.code));
        setReused(true);
      } else {
        const code = await publishShare(snapshot);
        setPublishedSnapshot(snapshot);
        setUrl(shareUrl(code));
        setReused(false);
        // S1-4：发布成功存本地记录；失败不影响链接可用，只损失「我的分享」管理能力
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
      // S1-2/F8-6：失败文案内联渲染 +「重试」，不依赖 toast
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
      toast.error("复制失败，请手动长按复制");
    }
  };

  const handleDownloadImage = async () => {
    // S2：只用已发布快照 + 已发布 url，不重造快照
    if (!publishedSnapshot || !url || generatingImg) return;
    try {
      setGeneratingImg(true);
      const blob = await generateShareImage(publishedSnapshot, url);
      const file = new File([blob], SHARE_IMAGE_FILENAME, { type: "image/png" });
      // 可选增强：系统级分享（移动端），不支持或失败则降级下载
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({ files: [file], title: "Easy Resume 首筛战报" });
          toast.success(SHARE_TOASTS.imageOk);
          return;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return; // 用户取消
          // 其他失败降级走下载
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = SHARE_IMAGE_FILENAME;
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

  /** 竖版战报卡：复用已发布快照 + 真实 url（二维码指向分享页） */
  const handleDownloadCard = async () => {
    if (!publishedSnapshot || !url || generatingCard) return;
    try {
      setGeneratingCard(true);
      const { generateScreeningCard } = await import("@/lib/screening-card");
      const blob = await generateScreeningCard(publishedSnapshot, { url });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "easy-resume-首筛战报卡.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast.success(SHARE_TOASTS.imageOk);
    } catch (err) {
      console.error(err);
      toast.error("生成战报卡失败，请稍后再试");
    } finally {
      setGeneratingCard(false);
    }
  };

  const handleRevoke = async (rec: LocalShareRecord) => {
    if (revokingCode) return;
    // 轻量两步确认（弹窗内不嵌套第三层 Dialog）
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
      await revokeShare(rec.code); // DELETE /api/share/[code]，幂等
    } catch (err) {
      console.error(err);
      toast.error(
        typeof navigator !== "undefined" && !navigator.onLine
          ? "当前离线，服务端快照暂时撤不了，联网后再试"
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
      // 撤回的正是当前链接：退回预览，可重新发布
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
      <DialogContent busy={busy} className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>分享首筛报告</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          分享页只含各 HR 的评语、关键词与分数，
          <span className="text-warning">不含你的简历正文与姓名</span>。
        </p>

        {isDemo && report && inPreview && (
          <div className="rounded-lg bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning">
            <p>
              当前为演示兜底结果，发布出去的分享页与分享图都会带「演示结果」标注。
            </p>
            {/* S3-4：发布前确认门——不勾选不发布 */}
            <label className="mt-2 flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={demoAcked}
                onChange={(e) => setDemoAcked(e.target.checked)}
                className="mt-0.5 size-3.5 shrink-0 cursor-pointer accent-warning"
              />
              <span>我已知悉，分享出去的这份结果会标注「演示」</span>
            </label>
          </div>
        )}

        {/* S1-3：发布前预览将公开内容，逐条可隐藏 */}
        {report && inPreview && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              即将公开的内容，不想露的条目点眼睛隐藏：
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
                    <span className="text-sm font-bold tabular-nums" style={{ color: agent.accentColor }}>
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
                        “{r.roast}”
                      </p>
                    </>
                  )}
                </div>
              );
            })}

            {/* S1-2/F8-6：失败文案内联渲染 + 弹窗内重试，不依赖 toast */}
            {phase === "error" && publishError && (
              <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                <p>{publishError}</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  disabled={isDemo && !demoAcked}
                  onClick={handlePublish}
                >
                  <RefreshCw className="size-3.5" /> 重试
                </Button>
              </div>
            )}

            <Button
              onClick={handlePublish}
              disabled={visibleCount === 0 || (isDemo && !demoAcked)}
              className="w-full"
            >
              <Share2 className="size-4" /> 发布分享链接（{visibleCount} 位 HR
              可见）
            </Button>
            {visibleCount === 0 && (
              <p className="text-xs text-muted-foreground">
                全隐藏就没得分享了——至少留一位 HR 的评语吧。
              </p>
            )}
            {visibleCount > 0 && isDemo && !demoAcked && (
              <p className="text-xs text-muted-foreground">
                先在上面勾选「已知悉演示标注」，才能发布——演示结果不能冒充真实首筛。
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              发布后链接 30 天有效，可随时在下方「我的分享」提前撤回。
            </p>
          </div>
        )}

        {phase === "publishing" && (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> 正在发布脱敏快照…
          </div>
        )}

        {phase === "published" && url && (
          <div className="space-y-3">
            {reused ? (
              <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                这份报告之前发布过，直接复用原链接——不产生新的孤儿快照。
              </p>
            ) : (
              <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                快照已发布，30 天后自动删除。
              </p>
            )}
            <div className="flex gap-2">
              <Input
                value={url}
                readOnly
                onFocus={(e) => e.target.select()}
                className="text-sm"
              />
              <Button
                onClick={() => copyLink(url, "main")}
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
              onClick={handleDownloadImage}
              variant="outline"
              className="w-full"
              disabled={generatingImg}
            >
              {generatingImg ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ImageIcon className="size-4" />
              )}
              生成分享图（带二维码，发朋友圈 / 社群）
            </Button>
            <Button
              onClick={handleDownloadCard}
              variant="outline"
              className="w-full"
              disabled={generatingCard}
            >
              {generatingCard ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ImageIcon className="size-4" />
              )}
              生成竖版战报卡（徽章横排 + 最毒点评）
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
              返回调整公开内容
            </Button>
          </div>
        )}

        {/* S1-4：「我的分享」记录（复制 / 剩余有效期 / 提前撤回） */}
        <div className="border-t pt-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <History className="size-3.5" /> 我的分享
          </p>
          {sharesLoadFailed ? (
            <p className="text-xs text-muted-foreground">
              本地记录读取失败（浏览器存储暂不可用），不影响本次分享。
            </p>
          ) : shares.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              还没有已发布的分享链接。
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
                        onClick={() => copyLink(shareUrl(rec.code), rec.code)}
                      >
                        {copiedKey === rec.code ? (
                          <Check className="size-3.5 text-success" />
                        ) : (
                          <Link2 className="size-3.5" />
                        )}
                      </Button>
                      {legacy ? (
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          旧版·不可提前撤回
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
                          onClick={() => handleRevoke(rec)}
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
                        <span>已过期 · 快照已按 30 天承诺清理</span>
                      ) : legacy ? (
                        <span>
                          历史 6 位链接未生成独立撤回凭证，只能等待 30 天到期删除
                        </span>
                      ) : (
                        <span>
                          {new Date(rec.createdAt).toLocaleDateString("zh-CN")}{" "}
                          发布 · 剩 {left} 天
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
