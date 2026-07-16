import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import readline from "node:readline";

const serverPath = join(process.cwd(), "build", "index.js");

function startServer(homeDir) {
  const child = spawn(process.execPath, [serverPath], {
    cwd: process.cwd(),
    env: { ...process.env, HOME: homeDir },
    stdio: ["pipe", "pipe", "pipe"]
  });

  const output = readline.createInterface({ input: child.stdout });
  const responses = new Map();
  output.on("line", (line) => {
    try {
      const message = JSON.parse(line);
      if (message.id !== undefined) {
        const resolve = responses.get(message.id);
        if (resolve) {
          responses.delete(message.id);
          resolve(message);
        }
      }
    } catch {
      // Ignore non-JSON output so the test only observes MCP responses.
    }
  });

  function request(id, method, params) {
    return new Promise((resolve, reject) => {
      responses.set(id, resolve);
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`, (error) => {
        if (error) reject(error);
      });
    });
  }

  return { child, request };
}

async function waitForCommand(commandPath) {
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    try {
      const command = JSON.parse(readFileSync(commandPath, "utf8"));
      if (command.command === "listCompositions") return;
    } catch {
      // The server may be between clearing and writing the command file.
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error("The MCP server did not write the listCompositions command.");
}

test("accepts a fresh valid bridge result without command metadata", async (t) => {
  const homeDir = mkdtempSync(join(tmpdir(), "ae-mcp-result-compat-"));
  const bridgeDir = join(homeDir, "Documents", "ae-mcp-bridge");
  const commandPath = join(bridgeDir, "ae_command.json");
  const resultPath = join(bridgeDir, "ae_mcp_result.json");
  const { child, request } = startServer(homeDir);

  t.after(() => {
    child.kill();
    rmSync(homeDir, { recursive: true, force: true });
  });

  await request(1, "initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "compat-test", version: "1.0.0" }
  });
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);

  const responsePromise = request(2, "resources/read", {
    uri: "aftereffects://compositions"
  });
  await waitForCommand(commandPath);
  writeFileSync(resultPath, JSON.stringify({ compositions: [] }));

  const response = await responsePromise;
  const text = response.result.contents[0].text;
  assert.deepEqual(JSON.parse(text), { compositions: [] });
});
