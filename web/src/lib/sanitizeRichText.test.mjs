import assert from "node:assert/strict";
import test from "node:test";

import { sanitizeRichTextHtml } from "./sanitizeRichText.ts";

test("removes executable tags and event attributes while preserving text formatting", () => {
  const input =
    '<img src=x onerror="globalThis.pwned=1"><p onclick="globalThis.pwned=2">安全<strong>加粗</strong><em>斜体</em><br></p>';

  assert.equal(
    sanitizeRichTextHtml(input),
    "<p>安全<strong>加粗</strong><em>斜体</em><br></p>"
  );
});

test("rejects script protocols including entity and control-character obfuscation", () => {
  const input = [
    '<a href="java&#x73;cript:alert(1)">numeric</a>',
    '<a href="javascript&colon;alert(1)">named</a>',
    '<a href="java&#x0a;script:alert(1)">control</a>',
  ].join("");

  assert.equal(sanitizeRichTextHtml(input), "<a>numeric</a><a>named</a><a>control</a>");
});

test("keeps safe links and canonicalizes attributes", () => {
  const input =
    '<a href="https://example.com/?a=1&amp;b=2" target="_blank" onclick="alert(1)" class="x">作品</a>';

  assert.equal(
    sanitizeRichTextHtml(input),
    '<a href="https://example.com/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer nofollow">作品</a>'
  );
});

test("allows only the editor's safe style declarations", () => {
  const input =
    '<p style="text-align:center;background:url(javascript:alert(1))">' +
    '<span style="color:#2563eb;position:fixed">正文</span>' +
    '<mark style="background-color:rgb(255, 244, 100);behavior:url(x)">重点</mark></p>';

  assert.equal(
    sanitizeRichTextHtml(input),
    '<p style="text-align: center"><span style="color: #2563eb">正文</span>' +
      '<mark style="background-color: rgb(255, 244, 100)">重点</mark></p>'
  );
});

test("rejects malformed CSS colors instead of widening the style allowlist", () => {
  assert.equal(
    sanitizeRichTextHtml('<span style="color:#12345;background-color:rgb(999, 0, 0)">正文</span>'),
    "<span>正文</span>"
  );
});

test("drops iframe, svg, math and malformed markup without creating a new sink", () => {
  const input =
    '<iframe srcdoc="<img src=x onerror=alert(1)>"></iframe>' +
    '<svg><script>alert(1)</script><a xlink:href="javascript:alert(1)">svg text</a></svg>' +
    '<math><mtext>math text</mtext></math>';

  assert.equal(sanitizeRichTextHtml(input), "alert(1)<a>svg text</a>math text");
  assert.doesNotMatch(sanitizeRichTextHtml(input), /<(?:iframe|svg|math|script|img)\b/i);
});

test("preserves the supported paragraph and list subset", () => {
  const input =
    '<p>经历</p><ul><li><strong>A</strong> 与 <u>B</u></li></ul>' +
    '<ol start="2"><li><s>C</s> <code>D</code></li></ol>';

  assert.equal(sanitizeRichTextHtml(input), input);
});
