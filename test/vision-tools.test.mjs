import test from "node:test";
import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import readline from "node:readline";

const serverPath = join(process.cwd(), "build", "index.js");

function startServer(homeDir) {
  const child = spawn(process.execPath, [serverPath], {
    cwd: process.cwd(),
    env: { ...process.env, HOME: homeDir },
    stdio: ["pipe", "pipe", "pipe"],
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
      // Ignore non-protocol output.
    }
  });

  function request(id, method, params = {}) {
    return new Promise((resolve, reject) => {
      responses.set(id, resolve);
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`,
        (error) => {
          if (error) reject(error);
        },
      );
    });
  }

  return { child, request };
}

async function initialize(request) {
  await request(1, "initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "vision-test", version: "1.0.0" },
  });
  return request;
}

async function waitForCommand(commandPath, expectedCommand) {
  const deadline = Date.now() + 2500;
  while (Date.now() < deadline) {
    try {
      const command = JSON.parse(readFileSync(commandPath, "utf8"));
      if (command.command === expectedCommand) return command;
    } catch {
      // The server may be replacing the command file.
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`The MCP server did not write ${expectedCommand}.`);
}

function fixture(t) {
  const homeDir = mkdtempSync(join(tmpdir(), "ae-mcp-vision-"));
  const bridgeDir = join(homeDir, "Documents", "ae-mcp-bridge");
  mkdirSync(bridgeDir, { recursive: true });
  const commandPath = join(bridgeDir, "ae_command.json");
  const resultPath = join(bridgeDir, "ae_mcp_result.json");
  const server = startServer(homeDir);

  t.after(() => {
    server.child.kill();
    rmSync(homeDir, { recursive: true, force: true });
  });

  return { ...server, bridgeDir, commandPath, resultPath };
}

test("exposes the three visual inspection tools", async (t) => {
  const { request } = fixture(t);
  await initialize(request);

  const response = await request(2, "tools/list");
  const names = response.result.tools.map((tool) => tool.name);

  assert.ok(names.includes("see-frame"));
  assert.ok(names.includes("inspect-comp"));
  assert.ok(names.includes("inspect-layer"));
});

test("inspect-comp returns the fresh getCompFull bridge result", async (t) => {
  const { request, commandPath, resultPath } = fixture(t);
  await initialize(request);

  const responsePromise = request(2, "tools/call", {
    name: "inspect-comp",
    arguments: { compName: "Intro" },
  });
  const command = await waitForCommand(commandPath, "getCompFull");
  assert.equal(command.args.compName, "Intro");
  writeFileSync(
    resultPath,
    JSON.stringify({ status: "success", comp: { name: "Intro" }, layers: [] }),
  );

  const response = await responsePromise;
  assert.match(response.result.content[0].text, /"Intro"/);
  assert.equal(response.result.isError, undefined);
});

test("inspect-layer forwards bounded keyframe options", async (t) => {
  const { request, commandPath, resultPath } = fixture(t);
  await initialize(request);

  const responsePromise = request(2, "tools/call", {
    name: "inspect-layer",
    arguments: {
      compName: "Intro",
      layerIndex: 2,
      includeKeyframes: true,
      maxKeyframes: 50,
    },
  });
  const command = await waitForCommand(commandPath, "getLayerFull");
  assert.equal(command.args.layerIndex, 2);
  assert.equal(command.args.maxKeyframes, 50);
  writeFileSync(
    resultPath,
    JSON.stringify({ status: "success", layer: { name: "Title" } }),
  );

  const response = await responsePromise;
  assert.match(response.result.content[0].text, /"Title"/);
});

test("see-frame returns a bridge PNG as MCP image content and removes it", async (t) => {
  const { request, bridgeDir, commandPath, resultPath } = fixture(t);
  await initialize(request);

  const responsePromise = request(2, "tools/call", {
    name: "see-frame",
    arguments: { compName: "Intro", times: [1], maxWidth: 960 },
  });
  const command = await waitForCommand(commandPath, "seeFrame");
  assert.deepEqual(command.args.times, [1]);
  const framePath = join(bridgeDir, "__mcp_seeframe_test_0.png");
  writeFileSync(framePath, Buffer.from("fake-png"));
  writeFileSync(
    resultPath,
    JSON.stringify({
      status: "success",
      compName: "Intro",
      frames: [{ time: 1, path: framePath, w: 960, h: 540 }],
    }),
  );

  const response = await responsePromise;
  const image = response.result.content.find((block) => block.type === "image");
  assert.deepEqual(image, {
    type: "image",
    data: Buffer.from("fake-png").toString("base64"),
    mimeType: "image/png",
  });
  assert.equal(existsSync(framePath), false);
});

test("see-frame refuses to read image paths outside the bridge directory", async (t) => {
  const { request, commandPath, resultPath } = fixture(t);
  await initialize(request);

  const outsidePath = join(tmpdir(), `ae-mcp-outside-${process.pid}.png`);
  writeFileSync(outsidePath, Buffer.from("secret"));
  t.after(() => rmSync(outsidePath, { force: true }));

  const responsePromise = request(2, "tools/call", {
    name: "see-frame",
    arguments: { times: [0] },
  });
  await waitForCommand(commandPath, "seeFrame");
  writeFileSync(
    resultPath,
    JSON.stringify({
      status: "success",
      compName: "Intro",
      frames: [{ time: 0, path: outsidePath }],
    }),
  );

  const response = await responsePromise;
  assert.equal(response.result.content.some((block) => block.type === "image"), false);
  assert.equal(existsSync(outsidePath), true);
  assert.match(response.result.content.map((block) => block.text || "").join("\n"), /refused/i);
});
