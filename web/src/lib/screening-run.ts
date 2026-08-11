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
