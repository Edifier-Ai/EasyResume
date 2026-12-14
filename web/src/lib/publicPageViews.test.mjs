import assert from "node:assert/strict";
import test from "node:test";

import {
  isPublicPageViewKey,
  publicPageViewKey,
} from "./publicPageViews.ts";

test("maps public pages to fixed metric keys without retaining content slugs", () => {
  assert.equal(publicPageViewKey("/"), "home");
  assert.equal(publicPageViewKey("/privacy/"), "privacy");
  assert.equal(publicPageViewKey("/resume-templates/product-manager"), "resume-template");
  assert.equal(publicPageViewKey("/resume-examples/frontend-engineer"), "resume-example");
  assert.equal(publicPageViewKey("/guides"), "guide");
  assert.equal(publicPageViewKey("/guides/work-experience"), "guide");
  assert.equal(publicPageViewKey("/methodology/resume-checkup"), "methodology");
  assert.equal(publicPageViewKey("/tools"), "tools");
  assert.equal(publicPageViewKey("/tools/ats-pdf-checker"), "tool");
  assert.equal(publicPageViewKey("/compare/free-resume-builders"), "compare");
  assert.equal(publicPageViewKey("/compare/zety-resume-io-alternatives"), "compare");
  assert.equal(publicPageViewKey("/examples"), "resume-examples");
  assert.equal(publicPageViewKey("/examples/software-engineer"), "resume-example");
  assert.equal(publicPageViewKey("/en/tools/resume-builder"), "tool");
});

test("rejects malformed or punctuation-polluted dynamic slugs", () => {
  assert.equal(publicPageViewKey("/resume-examples/operations)"), null);
  assert.equal(publicPageViewKey("/guides/work_experience"), null);
  assert.equal(publicPageViewKey("/tools/Resume-Score"), null);
  assert.equal(publicPageViewKey("/tools/a/b"), null);
});

test("excludes local-data, settings and bearer-token share routes", () => {
  assert.equal(publicPageViewKey("/dashboard"), null);
  assert.equal(publicPageViewKey("/editor/private-resume-id"), null);
  assert.equal(publicPageViewKey("/settings"), null);
  assert.equal(publicPageViewKey("/r/private-share-code"), null);
  assert.equal(publicPageViewKey("/api/share/private-share-code"), null);
});

test("accepts only predefined access-log metric keys", () => {
  assert.equal(isPublicPageViewKey("home"), true);
  assert.equal(isPublicPageViewKey("editor"), false);
  assert.equal(isPublicPageViewKey("../../private"), false);
});
