import assert from "node:assert/strict";
import test from "node:test";

const moduleUrl = new URL("./screening-run.ts", import.meta.url);
const {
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
