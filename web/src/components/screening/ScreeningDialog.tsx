"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Loader2, Crosshair, MapPin, Share2, XCircle, CheckCircle2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AGENTS, AGENT_DISCLAIMER } from "@/lib/agents";
import { useScreening, type AgentSlot } from "@/lib/screening";
import { locateSection } from "@/lib/locate";
import type { AgentPersona, Resume } from "@/lib/types";
import { ShareDialog } from "./ShareDialog";

function AgentCard({
  agent,
  slot,
}: {
  agent: AgentPersona;
  slot: AgentSlot;
}) {
  if (slot.state === "pending") {
    return (
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center gap-3">
          <div
            className="flex size-10 items-center justify-center rounded-full text-xl"
            style={{ backgroundColor: `${agent.accentColor}22` }}
          >
            {agent.avatar}
          </div>
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        </div>
        <Skeleton className="mt-3 h-3 w-full" />
        <Skeleton className="mt-2 h-3 w-4/5" />
      </div>
    );
  }

  if (slot.state === "error") {
    return (
      <div className="rounded-xl border border-destructive/30 bg-card p-4">
        <div className="flex items-center gap-3">
          <div
            className="flex size-10 items-center justify-center rounded-full text-xl"
            style={{ backgroundColor: `${agent.accentColor}22` }}
          >
            {agent.avatar}
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold">{agent.displayName}</p>
            <p className="text-xs text-destructive">{slot.message}</p>
          </div>
        </div>
      </div>
    );
  }

  const r = slot.result;
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <div
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-xl"
          style={{ backgroundColor: `${agent.accentColor}22` }}
        >
          {agent.avatar}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{agent.displayName}</p>
          <p className="text-[11px] text-muted-foreground">
            {agent.scanSeconds} 秒首筛视角
          </p>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold tabular-nums" style={{ color: agent.accentColor }}>
            {r.firstImpressionScore}
          </p>
          {r.passed ? (
            <Badge className="bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/15">
              <CheckCircle2 className="size-3" /> 过初筛
            </Badge>
          ) : (
            <Badge className="bg-destructive/10 text-destructive hover:bg-destructive/10">
              <XCircle className="size-3" /> 未过
            </Badge>
          )}
        </div>
      </div>

      {r.rememberedKeywords.length > 0 && (
        <div className="mt-3 flex items-center gap-1.5">
          <Crosshair className="size-3.5 shrink-0 text-muted-foreground" />
          <div className="flex flex-wrap gap-1">
            {r.rememberedKeywords.map((k) => (
              <span
                key={k}
                className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-foreground/90"
              >
                {k}
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="mt-3 text-sm leading-relaxed text-foreground/95">“{r.roast}”</p>

      <button
        type="button"
        onClick={() => locateSection(r.suggestion.targetSectionId)}
        className="mt-2 flex w-full items-start gap-1.5 rounded-md bg-muted/60 px-2 py-1.5 text-left text-xs hover:bg-muted"
        title="点击定位到对应段落"
      >
        <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <span className="leading-relaxed text-foreground/90">{r.suggestion.text}</span>
      </button>
    </div>
  );
}

export function ScreeningDialog({
  resume,
  open,
  onOpenChange,
}: {
  resume: Resume;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { status, slots, report, isDemo, error } = useScreening();
  const [shareOpen, setShareOpen] = useState(false);

  const passCount = report ? report.results.filter((r) => r.passed).length : 0;
  const total = report ? report.results.length : AGENTS.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            5 位大厂 HR 的六秒首筛
            {isDemo && (
              <Badge variant="outline" className="text-warning">
                演示结果 · 配置 API Key 获得真实评估
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        {status === "error" && (
          <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
        )}

        <div className="grid gap-3">
          {AGENTS.map((agent, i) => (
            <motion.div
              key={agent.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.06, ease: "easeOut" }}
            >
              <AgentCard
                agent={agent}
                slot={slots[agent.id] ?? { state: "pending" }}
              />
            </motion.div>
          ))}
        </div>

        {status === "done" && report && (
          <div className="sticky bottom-0 -mx-1 mt-2 rounded-xl border border-border bg-background/95 p-3 backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm">
                <span className="text-lg font-bold text-primary">{passCount}</span>
                <span className="text-muted-foreground"> / {total} 通过初筛</span>
              </p>
              <Button onClick={() => setShareOpen(true)}>
                <Share2 className="size-4" /> 分享报告
              </Button>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              {AGENT_DISCLAIMER}
            </p>
          </div>
        )}

        <ShareDialog
          resume={resume}
          open={shareOpen}
          onOpenChange={setShareOpen}
        />
      </DialogContent>
    </Dialog>
  );
}
