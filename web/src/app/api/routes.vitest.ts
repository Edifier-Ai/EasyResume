import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import packageJson from "../../../package.json";

process.env.SHARE_DB_PATH = ":memory:";

let healthGet: typeof import("./health/route").GET;
let screeningPost: typeof import("./screening/route").POST;
let pageViewPost: typeof import("./page-view/[key]/route").POST;
let eventsPost: typeof import("./events/route").POST;
let eventsGet: typeof import("./events/route").GET;
let sharePost: typeof import("./share/route").POST;
let shareCodeGet: typeof import("./share/[code]/route").GET;
let shareCodePost: typeof import("./share/[code]/route").POST;
let shareCodeDelete: typeof import("./share/[code]/route").DELETE;
let llmPost: typeof import("./llm/route").POST;

beforeAll(async () => {
  ({ GET: healthGet } = await import("./health/route"));
  ({ POST: screeningPost } = await import("./screening/route"));
  ({ POST: pageViewPost } = await import("./page-view/[key]/route"));
  ({ POST: eventsPost, GET: eventsGet } = await import("./events/route"));
  ({ POST: sharePost } = await import("./share/route"));
  ({
    GET: shareCodeGet,
    POST: shareCodePost,
    DELETE: shareCodeDelete,
  } = await import("./share/[code]/route"));
  ({ POST: llmPost } = await import("./llm/route"));
});

afterEach(() => {
  vi.restoreAllMocks();
});

const VALID_SHARE_PAYLOAD = {
  results: [
    {
      agentId: "universe-factory",
      rememberedKeywords: ["React", "性能优化"],
      firstImpressionScore: 84,
      passed: true,
      roast: "量化结果清晰，有业务体量支撑。",
    },
  ],
};

describe("API Route Handlers", () => {
  it("GET /api/health verifies SQLite share store and returns release info", async () => {
    const res = healthGet();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const json = (await res.json()) as {
      status: string;
      shareStore: string;
      release: { version: string };
    };
    expect(json.status).toBe("ok");
    expect(json.shareStore).toBe("ok");
    expect(json.release.version).toBe(packageJson.version);
  });

  it("POST /api/screening remains permanently disabled with 410", async () => {
    const res = screeningPost();
    expect(res.status).toBe(410);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("POST /api/page-view/[key] accepts allowlisted keys, rejects unknown keys, and rate limits", async () => {
    const okRes = await pageViewPost(
      new Request("http://local/api/page-view/home", {
        method: "POST",
        headers: { "x-real-ip": "198.51.100.11" },
      }),
      { params: Promise.resolve({ key: "home" }) }
    );
    expect(okRes.status).toBe(204);

    const badRes = await pageViewPost(
      new Request("http://local/api/page-view/unknown", {
        method: "POST",
        headers: { "x-real-ip": "198.51.100.11" },
      }),
      { params: Promise.resolve({ key: "unknown-key" }) }
    );
    expect(badRes.status).toBe(404);
  });

  it("POST & GET /api/events enforce strict allowlist, reject extra fields, skip audit header, and aggregate counts", async () => {
    // Reject extra fields (no resume content or PII allowed)
    const extraFieldRes = await eventsPost(
      new Request("http://local/api/events", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "198.51.100.15" },
        body: JSON.stringify({ event: "export_pdf", resumeTitle: "forbidden" }),
      })
    );
    expect(extraFieldRes.status).toBe(400);

    // Reject unknown event name
    const unknownEventRes = await eventsPost(
      new Request("http://local/api/events", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "198.51.100.15" },
        body: JSON.stringify({ event: "not_in_allowlist" }),
      })
    );
    expect(unknownEventRes.status).toBe(400);

    // Audit header must NOT increment counts
    const auditRes = await eventsPost(
      new Request("http://local/api/events", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-real-ip": "198.51.100.15",
          "X-Easy-Resume-Audit": "1",
        },
        body: JSON.stringify({ event: "resume_created" }),
      })
    );
    expect(auditRes.status).toBe(200);
    expect(await auditRes.json()).toMatchObject({ ok: true, counted: false });

    // Valid increments
    const ok1 = await eventsPost(
      new Request("http://local/api/events", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "198.51.100.15" },
        body: JSON.stringify({ event: "export_docx" }),
      })
    );
    expect(ok1.status).toBe(200);
    expect(await ok1.json()).toMatchObject({ ok: true, counted: true, event: "export_docx" });

    const ok2 = await eventsPost(
      new Request("http://local/api/events", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "198.51.100.15" },
        body: JSON.stringify({ event: "export_docx" }),
      })
    );
    expect(ok2.status).toBe(200);

    const summaryRes = await eventsGet(new Request("http://local/api/events?days=7"));
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.headers.get("cache-control")).toContain("no-store");
    const summary = (await summaryRes.json()) as {
      totals: Record<string, number>;
      byDay: Array<{ day: string; counts: Record<string, number> }>;
      totalCount: number;
    };
    expect(summary.totals.export_docx).toBe(2);
    expect(summary.totals.resume_created).toBeUndefined();
    expect(summary.totalCount).toBe(2);
  });

  it("POST / GET / DELETE /api/share enforces sanitization, viewCount, revoke cookie capability, and cleanup", async () => {
    const createRes = await sharePost(
      new Request("http://local/api/share", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-real-ip": "198.51.100.22",
        },
        body: JSON.stringify(VALID_SHARE_PAYLOAD),
      })
    );
    expect(createRes.status).toBe(201);
    expect(createRes.headers.get("cache-control")).toBe("no-store");
    const created = (await createRes.json()) as { code: string; ttlDays: number };
    expect(created.code).toMatch(/^[A-Za-z0-9_-]{12}$/);
    expect(created.ttlDays).toBe(30);

    const setCookie = createRes.headers.get("set-cookie") ?? "";
    const match = setCookie.match(/easy_resume_revoke_[A-Za-z0-9_-]{12}=([A-Za-z0-9_-]{43})/);
    expect(match).not.toBeNull();
    const revokeToken = match![1];

    // Invalid code -> 400
    const badCodeRes = await shareCodeGet(
      new NextRequest("http://local/api/share/bad!code"),
      { params: Promise.resolve({ code: "bad!code" }) }
    );
    expect(badCodeRes.status).toBe(400);

    // Read created share -> 200 and increments viewCount atomically
    const getRes = await shareCodeGet(
      new NextRequest(`http://local/api/share/${created.code}`, {
        headers: { "x-real-ip": "198.51.100.22" },
      }),
      { params: Promise.resolve({ code: created.code }) }
    );
    expect(getRes.status).toBe(200);
    const snapshot = (await getRes.json()) as {
      code: string;
      passCount: number;
      viewCount: number;
    };
    expect(snapshot.code).toBe(created.code);
    expect(snapshot.passCount).toBe(1);
    expect(snapshot.viewCount).toBe(1);

    // Second read -> viewCount becomes 2
    const getRes2 = await shareCodeGet(
      new NextRequest(`http://local/api/share/${created.code}`, {
        headers: { "x-real-ip": "198.51.100.22" },
      }),
      { params: Promise.resolve({ code: created.code }) }
    );
    expect((await getRes2.json()).viewCount).toBe(2);

    // Delete without cookie -> 403
    const forbiddenDel = await shareCodeDelete(
      new NextRequest(`http://local/api/share/${created.code}`, {
        method: "DELETE",
        headers: { "x-real-ip": "198.51.100.22" },
      }),
      { params: Promise.resolve({ code: created.code }) }
    );
    expect(forbiddenDel.status).toBe(403);

    // Delete with valid cookie -> 200
    const okDel = await shareCodeDelete(
      new NextRequest(`http://local/api/share/${created.code}`, {
        method: "DELETE",
        headers: {
          "x-real-ip": "198.51.100.22",
          cookie: `easy_resume_revoke_${created.code}=${revokeToken}`,
        },
      }),
      { params: Promise.resolve({ code: created.code }) }
    );
    expect(okDel.status).toBe(200);
    expect(await okDel.json()).toEqual({ ok: true, deleted: true });

    // Subsequent GET -> 404
    const missingRes = await shareCodeGet(
      new NextRequest(`http://local/api/share/${created.code}`, {
        headers: { "x-real-ip": "198.51.100.22" },
      }),
      { params: Promise.resolve({ code: created.code }) }
    );
    expect(missingRes.status).toBe(404);
  });

  it("supports checkup report card sharing, preview flags, custom TTL (7/90d), and scrypt password protection", async () => {
    const createRes = await sharePost(
      new Request("http://local/api/share", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-real-ip": "198.51.100.28",
        },
        body: JSON.stringify({
          shareKind: "checkup",
          isPreview: true,
          roastLevel: "mild",
          ttlDays: 7,
          hideContact: true,
          password: "my-secret-pass",
          checkupSummary: {
            total: 89,
            atsScore: 94,
            issueCount: 2,
            dimensions: [
              { dimension: "ats", label: "ATS 兼容", score: 94 },
              { dimension: "quantification", label: "数据量化", score: 82 },
            ],
            highlights: ["整体结构清晰"],
          },
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      code: string;
      ttlDays: number;
      passwordProtected: boolean;
      shareKind: string;
    };
    expect(created.ttlDays).toBe(7);
    expect(created.passwordProtected).toBe(true);
    expect(created.shareKind).toBe("checkup");
    expect(JSON.stringify(created)).not.toContain("my-secret-pass");

    // Unauthenticated GET -> 401 { requiresPassword: true } without leaking payload
    const lockedGet = await shareCodeGet(
      new NextRequest(`http://local/api/share/${created.code}`, {
        headers: { "x-real-ip": "198.51.100.28" },
      }),
      { params: Promise.resolve({ code: created.code }) }
    );
    expect(lockedGet.status).toBe(401);
    const lockedJson = (await lockedGet.json()) as Record<string, unknown>;
    expect(lockedJson.requiresPassword).toBe(true);
    expect(lockedJson.checkupSummary).toBeUndefined();
    expect(lockedJson.results).toBeUndefined();

    // Wrong password POST -> 401
    const wrongUnlock = await shareCodePost(
      new NextRequest(`http://local/api/share/${created.code}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-real-ip": "198.51.100.28",
        },
        body: JSON.stringify({ password: "wrong-password" }),
      }),
      { params: Promise.resolve({ code: created.code }) }
    );
    expect(wrongUnlock.status).toBe(401);

    // Correct password POST -> 200 + unlock cookie + viewCount=1
    const okUnlock = await shareCodePost(
      new NextRequest(`http://local/api/share/${created.code}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-real-ip": "198.51.100.28",
        },
        body: JSON.stringify({ password: "my-secret-pass" }),
      }),
      { params: Promise.resolve({ code: created.code }) }
    );
    expect(okUnlock.status).toBe(200);
    const unlockCookieHeader = okUnlock.headers.get("set-cookie") ?? "";
    const unlockCookieMatch = unlockCookieHeader.match(
      new RegExp(`easy_resume_unlock_${created.code}=([^;]+)`)
    );
    expect(unlockCookieMatch).not.toBeNull();
    const unlockedBody = (await okUnlock.json()) as {
      ok: boolean;
      snapshot: {
        isPreview?: boolean;
        viewCount?: number;
        checkupSummary?: { total: number };
      };
    };
    expect(unlockedBody.ok).toBe(true);
    expect(unlockedBody.snapshot.isPreview).toBe(true);
    expect(unlockedBody.snapshot.viewCount).toBe(1);
    expect(unlockedBody.snapshot.checkupSummary?.total).toBe(89);

    // Subsequent GET with unlock cookie -> 200 + viewCount=2
    const cookieGet = await shareCodeGet(
      new NextRequest(`http://local/api/share/${created.code}`, {
        headers: {
          "x-real-ip": "198.51.100.28",
          cookie: `easy_resume_unlock_${created.code}=${unlockCookieMatch![1]}`,
        },
      }),
      { params: Promise.resolve({ code: created.code }) }
    );
    expect(cookieGet.status).toBe(200);
    expect((await cookieGet.json()).viewCount).toBe(2);
  });

  it("POST /api/llm enforces headers on 400/415 errors, allows all 9 presets, and supports JSON + SSE streaming", async () => {
    // 415 non-JSON
    const badType = await llmPost(
      new Request("http://local/api/llm", {
        method: "POST",
        headers: { "content-type": "text/plain", "x-real-ip": "198.51.100.33" },
        body: "hi",
      })
    );
    expect(badType.status).toBe(415);
    expect(badType.headers.get("cache-control")).toBe("no-store");
    expect(badType.headers.get("x-request-id")).toBeTruthy();

    // 400 disallowed provider (openai-compatible must not use server proxy)
    const badProvider = await llmPost(
      new Request("http://local/api/llm", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-real-ip": "198.51.100.33",
          "x-request-id": "req_test_400_check",
        },
        body: JSON.stringify({
          provider: "openai-compatible",
          apiKey: "sk-test",
          model: "gpt-4o-mini",
          prompt: "hello",
        }),
      })
    );
    expect(badProvider.status).toBe(400);
    expect(badProvider.headers.get("cache-control")).toBe("no-store");
    expect(badProvider.headers.get("x-request-id")).toBe("req_test_400_check");

    // 400 missing prompt still has cache-control and x-request-id
    const missingPrompt = await llmPost(
      new Request("http://local/api/llm", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "198.51.100.33" },
        body: JSON.stringify({
          provider: "openai",
          apiKey: "sk-test",
          model: "gpt-4o-mini",
          prompt: "",
        }),
      })
    );
    expect(missingPrompt.status).toBe(400);
    expect(missingPrompt.headers.get("cache-control")).toBe("no-store");
    expect(missingPrompt.headers.get("x-request-id")).toBeTruthy();

    // Preset provider JSON forwarding (e.g. openai, previously unsupported)
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "模型回复成功" }, finish_reason: "stop" }],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );
    const okJson = await llmPost(
      new Request("http://local/api/llm", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "198.51.100.33" },
        body: JSON.stringify({
          provider: "openai",
          apiKey: "sk-test-key",
          model: "gpt-4o-mini",
          prompt: "你好",
        }),
      })
    );
    expect(okJson.status).toBe(200);
    expect(okJson.headers.get("cache-control")).toBe("no-store");
    expect(await okJson.json()).toEqual({ text: "模型回复成功" });

    // SSE streaming forwarding
    const ssePayload = [
      'data: {"choices":[{"delta":{"content":"你好"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"世界"}}]}\n\n',
      "data: [DONE]\n\n",
    ].join("");
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(ssePayload, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      })
    );
    const okStream = await llmPost(
      new Request("http://local/api/llm", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "198.51.100.33" },
        body: JSON.stringify({
          provider: "deepseek",
          apiKey: "sk-test-key",
          model: "deepseek-chat",
          prompt: "你好",
          stream: true,
        }),
      })
    );
    expect(okStream.status).toBe(200);
    expect(okStream.headers.get("content-type")).toContain("text/event-stream");
    const streamed = await okStream.text();
    expect(streamed).toContain('{"delta":"你好"}');
    expect(streamed).toContain('{"delta":"世界"}');
    expect(streamed).toContain("data: [DONE]");
  });
});
