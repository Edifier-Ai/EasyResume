#!/usr/bin/env node
import { spawn } from "node:child_process";

const child = spawn(
  process.execPath,
  ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      PLAYWRIGHT_WEB_SERVER_COMMAND: "node .next/standalone/server.js",
      PLAYWRIGHT_REQUIRE_WEB_SERVER: "true",
    },
  }
);

child.once("error", (error) => {
  console.error("Unable to start Playwright:", error);
  process.exitCode = 1;
});
child.once("exit", (code, signal) => {
  if (signal) {
    console.error(`Playwright stopped by ${signal}`);
    process.exitCode = 1;
    return;
  }
  process.exitCode = code ?? 1;
});
