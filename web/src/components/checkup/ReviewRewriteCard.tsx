"use client";

import { useId, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TextDiffView } from "@/components/shared/TextDiffView";
import { AUTHENTICITY_CONFIRM_LABEL, PREVIEW_MODE_LABEL } from "@/lib/copy";
import { copyToClipboard } from "@/lib/share";
import { cn } from "@/lib/utils";

export interface ReviewRewriteCardProps {
  /** 卡片标题（如「建议改写 · 工作经历」） */
  title?: string;
  /** 原文纯文本 */
  before: string;
  /** 改写后纯文本（预览态为结构化模板） */
  after: string;
  /** true 表示未配置个人 API 密钥时的效果预览，强制模板上下展示且禁止写回 */
  isPreview: boolean;
  /** 改写理由说明 */
  reason?: string;
  /** 原文逐字证据 */
  evidence?: string;
  /** 事实边界风险提醒（非空时应用前必须勾选确认） */
  warnings?: string[];
  /** 生成建议后原文是否已被手动修改 */
  stale?: boolean;
  /** 是否已应用 */
  applied?: boolean;
  /** 一键复制到外部对话模型使用的脱敏提示词 */
  promptToCopy?: string;
  /** 预览态或手动编辑入口：跳转到对应模块/条目 */
  onManualEdit?: () => void;
  /** 打开全局个人 API 密钥配置弹窗 */
  onOpenAiConfig?: () => void;
  /** 真实模式下重新生成一版 */
  onRegenerate?: () => void;
  regenerating?: boolean;
  /** 真实模式下确认并写回简历 */
  onApply?: () => void;
  /** 紧凑排布（适配气泡弹层） */
  compact?: boolean;
  className?: string;
}

/**
 * 全站统一的「审阅改写」卡片：
 * - 统一收敛真实性确认勾选文案（AUTHENTICITY_CONFIRM_LABEL）与「确认并应用 / 核实后应用」按钮口径；
 * - 无密钥预览态强制使用 TextDiffView `mode="preview-template"`，杜绝中文切碎，并提供
 *   「一键复制脱敏提示词」「手动修改原文」「配置个人 API 密钥」三条可执行下一步，消除死路。
 */
export function ReviewRewriteCard({
  title,
  before,
  after,
  isPreview,
  reason,
  evidence,
  warnings = [],
  stale = false,
  applied = false,
  promptToCopy,
  onManualEdit,
  onOpenAiConfig,
  onRegenerate,
  regenerating = false,
  onApply,
  compact = false,
  className,
}: ReviewRewriteCardProps) {
  const checkboxId = useId();
  const [verified, setVerified] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const needsVerification = !isPreview && !applied && warnings.length > 0;
  const applyDisabled =
    isPreview ||
    applied ||
    stale ||
    regenerating ||
    (needsVerification && !verified) ||
    !onApply;

  const handleCopyPrompt = async () => {
    if (!promptToCopy) return;
    const ok = await copyToClipboard(promptToCopy);
    if (ok) {
      setCopiedPrompt(true);
      toast.success("已复制脱敏提示词，可粘贴到常用 AI 工具");
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    } else {
      toast.error("复制失败，请手动复制");
    }
  };

  return (
    <div
      className={cn(
        "rounded-lg border border-primary/20 bg-primary/[0.04]",
        compact ? "space-y-2 p-2.5" : "space-y-2.5 p-3",
        className
      )}
    >
      {(title || applied) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title && <p className="text-xs font-semibold text-primary">{title}</p>}
          {isPreview && title ? (
            <Badge
              variant="outline"
              className="border-warning/45 bg-warning/10 text-[11px] text-warning"
            >
              {PREVIEW_MODE_LABEL}
            </Badge>
          ) : applied ? (
            <Badge variant="secondary" className="text-[11px] text-success">
              <Check className="size-3" /> 已应用
            </Badge>
          ) : null}
        </div>
      )}

      <div className="rounded-md border border-border/70 bg-background/85 p-2.5">
        {!isPreview && (
          <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
            改动对比（红删绿增）
          </p>
        )}
        <div className={cn(compact && "max-h-44 overflow-y-auto pr-0.5")}>
          <TextDiffView
            before={before || "（空）"}
            after={after}
            mode={isPreview ? "preview-template" : "diff"}
            className="text-xs"
          />
        </div>
      </div>

      {reason && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          改写理由：{reason}
        </p>
      )}

      {evidence && (
        <p className="rounded-md bg-muted/60 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
          原文证据：{evidence}
        </p>
      )}

      {needsVerification && (
        <div className="space-y-1.5 rounded-md border border-warning/35 bg-warning/10 p-2.5">
          <p className="flex items-center gap-1 text-xs font-semibold text-warning">
            <AlertTriangle className="size-3.5 shrink-0" /> 应用前请核实事实边界
          </p>
          <ul className="space-y-0.5 text-[11px] leading-relaxed text-warning">
            {warnings.map((warning) => (
              <li key={warning}>• {warning}</li>
            ))}
          </ul>
          <label
            htmlFor={checkboxId}
            className="flex cursor-pointer items-start gap-2 pt-1 text-xs leading-relaxed text-foreground"
          >
            <input
              id={checkboxId}
              type="checkbox"
              checked={verified}
              onChange={(event) => setVerified(event.target.checked)}
              className="mt-0.5 size-3.5 shrink-0 accent-primary"
            />
            <span>{AUTHENTICITY_CONFIRM_LABEL}</span>
          </label>
        </div>
      )}

      {stale && !applied && !isPreview && (
        <p className="rounded-md bg-warning/10 px-2.5 py-2 text-xs text-warning" role="status">
          生成建议后原文已被修改。为避免覆盖你的新内容，请重新生成后再应用。
        </p>
      )}

      {isPreview ? (
        <div className="space-y-2 rounded-md border border-warning/30 bg-warning/10 p-2.5">
          <p className="text-xs leading-relaxed text-foreground/90">
            未配置个人 API 密钥时仅展示改写结构模板，不会直接改写原文。你可以立即选择下方任一步继续：
          </p>
          <div className="flex flex-wrap gap-2">
            {promptToCopy && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="flex-1 bg-background text-xs"
                onClick={() => void handleCopyPrompt()}
              >
                {copiedPrompt ? (
                  <Check className="size-3.5 text-success" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                {copiedPrompt ? "已复制提示词" : "复制脱敏提示词"}
              </Button>
            )}
            {onManualEdit && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="flex-1 bg-background text-xs"
                onClick={onManualEdit}
              >
                <MapPin className="size-3.5 text-primary" /> 手动修改原文
              </Button>
            )}
          </div>
          {onOpenAiConfig && (
            <Button
              type="button"
              size="sm"
              className="w-full text-xs"
              onClick={onOpenAiConfig}
            >
              <KeyRound className="size-3.5" /> 配置个人 API 密钥，生成真实改写
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {onRegenerate && !applied && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-xs"
              onClick={onRegenerate}
              disabled={regenerating}
            >
              {regenerating ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
              换一版
            </Button>
          )}
          {onApply && (
            <Button
              type="button"
              size="sm"
              variant={applied ? "secondary" : "default"}
              className={cn("text-xs", onRegenerate && !applied && "flex-1")}
              disabled={applyDisabled}
              onClick={onApply}
            >
              <Check className="size-3.5" />
              {applied
                ? "已应用"
                : needsVerification
                  ? "核实后应用"
                  : "确认并应用"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
