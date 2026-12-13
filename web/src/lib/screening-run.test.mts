import assert from "node:assert/strict";
import test from "node:test";

const moduleUrl = new URL("./screening-run.ts", import.meta.url);
const {
  getScreeningConcurrency,
  runWithConcurrency,
  SCREENING_BYOK_CONCURRENCY,
  ScreeningRunCoordinator,
  screeningReportMatchesResume,
} = await import(moduleUrl.href) as typeof import("./screening-run");

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test("a superseded deferred run cannot commit after its await resolves", async () => {
  const coordinator = new ScreeningRunCoordinator();
  const first = coordinator.begin("resume-a", "run-a");
  const gate = deferred<void>();
  const committed: string[] = [];

  const oldWork = (async () => {
    await gate.promise;
    if (coordinator.isCurrent(first)) committed.push(first.runId);
  })();

  const second = coordinator.begin("resume-b", "run-b");
  assert.equal(first.controller.signal.aborted, true);
  assert.equal(coordinator.isCurrent(second), true);

  gate.resolve();
  await oldWork;
  assert.deepEqual(committed, []);
});

test("an in-flight run locks duplicate starts until it finishes", () => {
  const coordinator = new ScreeningRunCoordinator();
  const run = coordinator.begin("resume-a", "run-a");

  assert.equal(coordinator.hasInFlightFor("resume-a"), true);
  assert.equal(coordinator.finish(run), true);
  assert.equal(coordinator.hasInFlightFor("resume-a"), false);
});

test("same content hash from another resume id is not the current report", () => {
  const report = {
    resumeId: "resume-a",
    resumeVersionHash: "same-content-hash",
  };

  assert.equal(
    screeningReportMatchesResume(report, "resume-b", "same-content-hash"),
    false
  );
  assert.equal(
    screeningReportMatchesResume(report, "resume-a", "same-content-hash"),
    true
  );
});

test("BYOK screening uses 5-way concurrency matching PRD", async () => {
  assert.equal(SCREENING_BYOK_CONCURRENCY, 5);
  assert.equal(getScreeningConcurrency(true, 5), 5);
  assert.equal(getScreeningConcurrency(false, 5), 5);

  const items = ["a1", "a2", "a3", "a4", "a5"];
  const gates = items.map(() => deferred<void>());
  let active = 0;
  let peak = 0;

  const task = runWithConcurrency(items, getScreeningConcurrency(true, items.length), async (item, idx) => {
    active += 1;
    peak = Math.max(peak, active);
    await gates[idx].promise;
    active -= 1;
    return `${item}:done`;
  });

  // 等待微任务让 5 路全部进入执行态
  await Promise.resolve();
  assert.equal(peak, 5);

  for (const gate of gates) gate.resolve();
  const results = await task;
  assert.deepEqual(results, ["a1:done", "a2:done", "a3:done", "a4:done", "a5:done"]);
});

test("runWithConcurrency isolates single-agent errors and respects AbortSignal cancellation", async () => {
  const errors: string[] = [];
  const isolated = await runWithConcurrency(
    ["ok-1", "boom", "ok-2", "ok-3", "ok-4"],
    5,
    async (item) => {
      if (item === "boom") throw new Error("single agent timeout");
      return item;
    },
    {
      onError: (item) => errors.push(item),
    }
  );
  assert.deepEqual(isolated, ["ok-1", null, "ok-2", "ok-3", "ok-4"]);
  assert.deepEqual(errors, ["boom"]);

  const controller = new AbortController();
  const started: string[] = [];
  const cancelled = await runWithConcurrency(
    ["first", "second", "third"],
    1,
    async (item) => {
      started.push(item);
      controller.abort();
      return item;
    },
    { signal: controller.signal }
  );
  assert.deepEqual(started, ["first"]);
  assert.deepEqual(cancelled, ["first", null, null]);
});
