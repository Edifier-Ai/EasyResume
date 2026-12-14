#!/usr/bin/env node
/**
 * Easy Resume · Zero-Dependency Multi-Platform CLI Publisher
 *
 * Publishes a local Markdown article (with YAML frontmatter) via official APIs:
 * - cnblogs  : MetaWeblog XML-RPC (CNBLOGS_API_URL, CNBLOGS_USERNAME, CNBLOGS_TOKEN)
 * - devto    : Forem REST API v1   (DEVTO_API_KEY)
 * - hashnode : Hashnode GraphQL    (HASHNODE_TOKEN, HASHNODE_PUB_ID)
 *
 * Usage:
 *   node web/scripts/publish-cli.mjs --file docs/ops/posts/launch-en.md --targets devto,hashnode --dry-run
 *   DEVTO_API_KEY=... node web/scripts/publish-cli.mjs --file docs/ops/posts/launch-en.md --targets devto
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function parseArgs(argv) {
  const args = { file: "", targets: [], dryRun: false, published: true };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--file" && argv[i + 1]) {
      args.file = argv[++i];
    } else if (a === "--targets" && argv[i + 1]) {
      args.targets = argv[++i]
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
    } else if (a === "--dry-run") {
      args.dryRun = true;
    } else if (a === "--draft") {
      args.published = false;
    }
  }
  return args;
}

function parseMarkdownWithFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error("Markdown file must start with YAML frontmatter (--- ... ---).");
  }
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    meta[key] = val;
  }
  const tags = (meta.tags ?? "")
    .replace(/^\[|\]$/g, "")
    .split(",")
    .map((t) => t.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);

  return {
    title: meta.title || "",
    description: meta.description || "",
    canonicalUrl: meta.canonical_url || "",
    tags,
    bodyMarkdown: match[2].trim(),
  };
}

function escapeXml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function publishDevTo(article, opts) {
  const apiKey = process.env.DEVTO_API_KEY?.trim();
  const payload = {
    article: {
      title: article.title,
      body_markdown: article.bodyMarkdown,
      published: opts.published,
      description: article.description || undefined,
      canonical_url: article.canonicalUrl || undefined,
      tags: article.tags.slice(0, 4).map((t) => t.toLowerCase().replace(/[^a-z0-9]/g, "")),
    },
  };
  if (opts.dryRun) {
    return { target: "devto", status: "dry-run", payload };
  }
  if (!apiKey) throw new Error("Missing DEVTO_API_KEY environment variable.");
  const res = await fetch("https://dev.to/api/articles", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": apiKey,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`DEV.to HTTP ${res.status}: ${JSON.stringify(data)}`);
  }
  return { target: "devto", status: "published", url: data.url, id: data.id };
}

async function publishHashnode(article, opts) {
  const token = process.env.HASHNODE_TOKEN?.trim();
  const pubId = process.env.HASHNODE_PUB_ID?.trim();
  const query = `mutation PublishPost($input: PublishPostInput!) {
    publishPost(input: $input) { post { id url title } }
  }`;
  const variables = {
    input: {
      title: article.title,
      publicationId: pubId || "<HASHNODE_PUB_ID>",
      contentMarkdown: article.bodyMarkdown,
      originalArticleURL: article.canonicalUrl || undefined,
      tags: article.tags.slice(0, 5).map((t) => ({
        name: t,
        slug: t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      })),
    },
  };
  if (opts.dryRun) {
    return { target: "hashnode", status: "dry-run", variables };
  }
  if (!token || !pubId) {
    throw new Error("Missing HASHNODE_TOKEN or HASHNODE_PUB_ID environment variables.");
  }
  const res = await fetch("https://gql.hashnode.com/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
    body: JSON.stringify({ query, variables }),
  });
  const data = await res.json();
  if (!res.ok || data.errors) {
    throw new Error(`Hashnode error: ${JSON.stringify(data.errors ?? data)}`);
  }
  return {
    target: "hashnode",
    status: "published",
    url: data.data?.publishPost?.post?.url,
    id: data.data?.publishPost?.post?.id,
  };
}

async function publishCnblogs(article, opts) {
  const endpoint = process.env.CNBLOGS_API_URL?.trim();
  const username = process.env.CNBLOGS_USERNAME?.trim();
  const token = process.env.CNBLOGS_TOKEN?.trim();

  const categoriesXml = ["[Markdown]", ...article.tags]
    .map((c) => `<value><string>${escapeXml(c)}</string></value>`)
    .join("");

  const xmlBody = `<?xml version="1.0" encoding="UTF-8"?>
<methodCall>
  <methodName>metaWeblog.newPost</methodName>
  <params>
    <param><value><string>default</string></value></param>
    <param><value><string>${escapeXml(username || "<CNBLOGS_USERNAME>")}</string></value></param>
    <param><value><string>${escapeXml(opts.dryRun ? "<REDACTED>" : token || "")}</string></value></param>
    <param>
      <value>
        <struct>
          <member><name>title</name><value><string>${escapeXml(article.title)}</string></value></member>
          <member><name>description</name><value><string>${escapeXml(article.bodyMarkdown)}</string></value></member>
          <member><name>categories</name><value><array><data>${categoriesXml}</data></array></value></member>
        </struct>
      </value>
    </param>
    <param><value><boolean>${opts.published ? 1 : 0}</boolean></value></param>
  </params>
</methodCall>`;

  if (opts.dryRun) {
    return {
      target: "cnblogs",
      status: "dry-run",
      endpoint: endpoint || "https://rpc.cnblogs.com/metaweblog/<your-blog-app>",
      bytes: Buffer.byteLength(xmlBody, "utf8"),
    };
  }
  if (!endpoint || !username || !token) {
    throw new Error(
      "Missing CNBLOGS_API_URL, CNBLOGS_USERNAME, or CNBLOGS_TOKEN environment variables."
    );
  }
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "text/xml; charset=utf-8" },
    body: xmlBody,
  });
  const text = await res.text();
  if (!res.ok || text.includes("<fault>")) {
    throw new Error(`Cnblogs XML-RPC failed (HTTP ${res.status}): ${text.slice(0, 400)}`);
  }
  const idMatch = text.match(/<string>([^<]+)<\/string>/);
  return { target: "cnblogs", status: "published", postId: idMatch?.[1] ?? "ok" };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.file || args.targets.length === 0) {
    console.error(
      "Usage: node web/scripts/publish-cli.mjs --file <article.md> --targets devto,hashnode,cnblogs [--dry-run] [--draft]"
    );
    process.exit(1);
  }

  const raw = readFileSync(resolve(args.file), "utf8");
  const article = parseMarkdownWithFrontmatter(raw);
  if (!article.title || !article.bodyMarkdown) {
    throw new Error("Frontmatter 'title' and Markdown body are required.");
  }

  const handlers = {
    devto: publishDevTo,
    hashnode: publishHashnode,
    cnblogs: publishCnblogs,
  };

  const results = [];
  for (const target of args.targets) {
    const fn = handlers[target];
    if (!fn) {
      results.push({ target, status: "error", message: `Unsupported target: ${target}` });
      continue;
    }
    try {
      results.push(await fn(article, args));
    } catch (err) {
      results.push({
        target,
        status: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  console.log(JSON.stringify({ title: article.title, dryRun: args.dryRun, results }, null, 2));
  if (results.some((r) => r.status === "error")) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
