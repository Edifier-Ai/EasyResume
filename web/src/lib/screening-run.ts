export interface ScreeningRunToken {
  readonly runId: string;
  readonly resumeId: string;
  readonly controller: AbortController;
  inFlight: boolean;
}

/**
 * Module-local run ownership for screening. A token only owns writes while it
 * is still the coordinator's current token; beginning another run aborts and
 * invalidates the previous owner synchronously.
 */
export class ScreeningRunCoordinator {
  private current: ScreeningRunToken | null = null;

  begin(resumeId: string, runId: string): ScreeningRunToken {
    this.cancel();
    const token: ScreeningRunToken = {
      runId,
      resumeId,
      controller: new AbortController(),
      inFlight: true,
    };
    this.current = token;
    return token;
  }

  isCurrent(token: ScreeningRunToken): boolean {
    return this.current === token && !token.controller.signal.aborted;
  }

  hasInFlightFor(resumeId: string): boolean {
    return Boolean(
      this.current?.resumeId === resumeId &&
        this.current.inFlight &&
        !this.current.controller.signal.aborted
    );
  }

  finish(token: ScreeningRunToken): boolean {
    if (!this.isCurrent(token)) return false;
    token.inFlight = false;
    return true;
  }

  cancel(token?: ScreeningRunToken): boolean {
    if (!this.current || (token && this.current !== token)) return false;
    const current = this.current;
    this.current = null;
    current.inFlight = false;
    current.controller.abort();
    return true;
  }
}

/** 配置个人 API 密钥时的 5 视角首筛并发上限（与 PRD 5 路并发目标一致） */
export const SCREENING_BYOK_CONCURRENCY = 5;

export function getScreeningConcurrency(useByok: boolean, agentCount: number): number {
  const safeCount = Math.max(1, agentCount);
  return useByok ? Math.min(SCREENING_BYOK_CONCURRENCY, safeCount) : safeCount;
}

export interface RunWithConcurrencyOptions<T> {
  signal?: AbortSignal;
  onError?: (item: T, error: unknown, index: number) => void;
}

/**
 * 受控并发执行器：支持 AbortSignal 取消与单任务异常隔离（单个视角异常不影响其他视角继续完成）。
 */
export async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
  options?: RunWithConcurrencyOptions<T>
): Promise<Array<R | null>> {
  const results = new Array<R | null>(items.length).fill(null);
  if (items.length === 0) return results;

  let cursor = 0;
  const workerCount = Math.max(1, Math.min(limit, items.length));

  const runWorker = async () => {
    while (true) {
      if (options?.signal?.aborted) return;
      const idx = cursor;
      cursor += 1;
      if (idx >= items.length) return;
      try {
        results[idx] = await worker(items[idx], idx);
      } catch (error) {
        results[idx] = null;
        options?.onError?.(items[idx], error, idx);
      }
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

export function screeningReportMatchesResume(
  report: { resumeId: string; resumeVersionHash: string } | null | undefined,
  resumeId: string,
  resumeVersionHash: string
): boolean {
  return Boolean(
    report &&
      report.resumeId === resumeId &&
      report.resumeVersionHash === resumeVersionHash
  );
}
