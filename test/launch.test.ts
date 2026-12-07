import assert from "node:assert/strict";
import { test } from "node:test";
import { launchDebuggableBrowser } from "../src/auth/launch.ts";

test("a browser binary that cannot be started is a rejection, not an unhandled 'error' event", async () => {
  // spawn() reports ENOENT/EACCES asynchronously on the child. With no listener that event is
  // thrown on the process and takes the whole MCP server down instead of failing the launch.
  await assert.rejects(
    launchDebuggableBrowser({
      bin: "/nonexistent/stockbit-mcp-test-browser",
      profileDir: "/nonexistent/profile",
      startTimeoutMs: 5_000,
    }),
    /Could not start the browser .*ENOENT/,
  );
});
