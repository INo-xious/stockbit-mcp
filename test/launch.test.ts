import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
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

test("a failed spawn cannot adopt an occupied debugging port", async (t) => {
  let probes = 0;
  const server = createServer((_req, res) => {
    probes++;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ webSocketDebuggerUrl: "ws://127.0.0.1/other-browser" }));
  });
  t.after(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  // Occupy a real port in the launcher's range without relying on a browser being installed.
  let occupiedPort: number | undefined;
  for (let port = 9500; port < 9900; port++) {
    try {
      await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, "127.0.0.1", () => {
          server.removeListener("error", reject);
          resolve();
        });
      });
      occupiedPort = port;
      break;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EADDRINUSE") throw err;
    }
  }
  assert.ok(occupiedPort, "a local test port must be available");
  t.mock.method(Math, "random", () => (occupiedPort! - 9500 + 0.1) / 400);

  await assert.rejects(
    launchDebuggableBrowser({
      bin: "/nonexistent/stockbit-mcp-test-browser",
      profileDir: "/nonexistent/profile",
      startTimeoutMs: 5_000,
    }),
    /Could not start the browser .*ENOENT/,
  );
  assert.equal(probes, 0, "a failed spawn must reject before polling a debugging endpoint");
});
