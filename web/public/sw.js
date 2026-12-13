/* Easy Resume · Local-First Offline Shell Service Worker */
const SHELL_CACHE = "easy-resume-shell-v3";
const ASSET_CACHE = "easy-resume-assets-v3";
const EDITOR_SHELL_KEY = "/editor";
const NAV_NETWORK_TIMEOUT_MS = 2500;
const CORE_SHELL_URLS = [
  "/",
  "/dashboard",
  "/editor/offline",
];
// 仅预缓存小体积图标，大体积中文字体在进入编辑器后按需命中运行时缓存。
const CORE_ASSET_URLS = [
  "/brand/easy-resume-icon-96.webp",
  "/icon-192.png",
];

function isCacheableStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/fonts/") ||
    pathname.startsWith("/ocr/") ||
    pathname.startsWith("/brand/") ||
    pathname === "/icon.png" ||
    pathname === "/icon-192.png" ||
    pathname === "/apple-icon.png" ||
    pathname === "/favicon.ico" ||
    /\.(?:js|css|woff2?|otf|ttf|svg|png|webp|ico)$/i.test(pathname)
  );
}

function offlineFallbackResponse() {
  const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>离线模式 · Easy Resume</title>
    <style>
      body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f172a;color:#e2e8f0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;padding:24px}
      main{max-width:420px;text-align:center;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:28px}
      h1{margin:0 0 10px;font-size:20px}
      p{margin:0 0 18px;font-size:14px;line-height:1.6;color:#94a3b8}
      a,button{display:inline-block;padding:10px 18px;border-radius:10px;border:none;background:#2563eb;color:#fff;font-size:14px;font-weight:600;text-decoration:none;cursor:pointer;margin:4px}
      .secondary{background:rgba(255,255,255,.1);color:#e2e8f0}
    </style>
  </head>
  <body>
    <main>
      <h1>当前处于离线状态</h1>
      <p>你的简历仍安全保存在当前浏览器本地。请恢复网络后刷新，或先返回工作台查看已缓存页面。</p>
      <button onclick="location.reload()">重新加载</button>
      <a class="secondary" href="/dashboard">打开我的简历</a>
    </main>
  </body>
</html>`;
  return new Response(html, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

async function precacheUrl(cache, url, aliasKey) {
  try {
    const res = await fetch(url, { credentials: "same-origin" });
    if (!res || !res.ok) return;
    await cache.put(url, res.clone());
    if (aliasKey) {
      await cache.put(aliasKey, res.clone());
    }
  } catch {
    // 单项预缓存失败不阻断 Service Worker 安装
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(SHELL_CACHE).then((cache) =>
        Promise.allSettled(
          CORE_SHELL_URLS.map((url) =>
            precacheUrl(cache, url, url === "/editor/offline" ? EDITOR_SHELL_KEY : undefined)
          )
        )
      ),
      caches.open(ASSET_CACHE).then((cache) =>
        Promise.allSettled(CORE_ASSET_URLS.map((url) => precacheUrl(cache, url)))
      ),
    ]).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  const valid = new Set([SHELL_CACHE, ASSET_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => !valid.has(key)).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 严格禁止缓存任何 /api/* 或 /r/* 分享接口与页面
  if (url.pathname.startsWith("/api/") || url.pathname === "/api" || url.pathname.startsWith("/r/")) {
    return;
  }

  // 静态 JS / CSS / 字体 / OCR 资源 / Next 构建产物：缓存优先并自动回填
  if (isCacheableStaticAsset(url.pathname)) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response && response.ok) {
          cache.put(request, response.clone()).catch(() => undefined);
        }
        return response;
      })
    );
    return;
  }

  // 页面导航：网络优先并在弱网超时或断网时回退本地壳缓存，同时后台更新缓存。
  if (request.mode === "navigate") {
    const isEditorRoute =
      url.pathname === "/editor" || url.pathname.startsWith("/editor/");
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        const cachedMatch = async () => {
          const exact = await cache.match(request, { ignoreSearch: true });
          if (exact) return exact;
          if (isEditorRoute) {
            const editorShell =
              (await cache.match(EDITOR_SHELL_KEY)) ||
              (await cache.match("/editor/offline"));
            if (editorShell) return editorShell;
          }
          return (
            (await cache.match("/dashboard")) ||
            (await cache.match("/")) ||
            offlineFallbackResponse()
          );
        };

        const networkPromise = fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            const editorCopy = isEditorRoute ? response.clone() : null;
            cache.put(request, copy).catch(() => undefined);
            if (editorCopy) {
              cache.put(EDITOR_SHELL_KEY, editorCopy).catch(() => undefined);
            }
          }
          return response;
        });

        const exactCached = await cache.match(request, { ignoreSearch: true });
        if (!exactCached) {
          return networkPromise.catch(() => cachedMatch());
        }

        let timeoutId;
        const timeoutPromise = new Promise((resolve) => {
          timeoutId = setTimeout(() => resolve(null), NAV_NETWORK_TIMEOUT_MS);
        });
        try {
          const raced = await Promise.race([
            networkPromise.catch(() => null),
            timeoutPromise,
          ]);
          clearTimeout(timeoutId);
          return raced || exactCached;
        } catch {
          clearTimeout(timeoutId);
          return exactCached;
        }
      })()
    );
  }
});
