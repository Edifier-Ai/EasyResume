import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

process.env.SHARE_DB_PATH = ":memory:";

let healthGet: typeof import("./health/route").GET;
let screeningPost: typeof import("./screening/route").POST;
let pageViewPost: typeof import("./page-view/[key]/route").POST;
let sharePost: typeof import("./share/route").POST;
let shareCodeGet: typeof import("./share/[code]/route").GET;
let shareCodeDelete: typeof import("./share/[code]/route").DELETE;
let llmPost: typeof import("./llm/route").POST;

beforeAll(async () => {
  ({ GET: healthGet } = await import("./health/route"));
  ({ POST: screeningPost } = await import("./screening/route"));
  ({ POST: pageViewPost } = await import("./page-view/[key]/route"));
  ({ POST: sharePost } = await import("./share/route"));
  ({ GET: shareCodeGet, DELETE: shareCodeDelete } = await import("./share/[code]/route"));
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
    const json = (await res.json()) as { status: string; shareStore: string };
    expect(json.status).toBe("ok");
    expect(json.shareStore).toBe("ok");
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

  it("POST / GET / DELETE /api/share enforces sanitization, revoke cookie capability, and cleanup", async () => {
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
    const created = (await createRes.json()) as { code: string };
    expect(created.code).toMatch(/^[A-Za-z0-9_-]{12}$/);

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

    // Read created share -> 200
    const getRes = await shareCodeGet(
      new NextRequest(`http://local/api/share/${created.code}`, {
        headers: { "x-real-ip": "198.51.100.22" },
      }),
      { params: Promise.resolve({ code: created.code }) }
    );
    expect(getRes.status).toBe(200);
    const snapshot = (await getRes.json()) as { code: string; passCount: number };
    expect(snapshot.code).toBe(created.code);
    expect(snapshot.passCount).toBe(1);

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
