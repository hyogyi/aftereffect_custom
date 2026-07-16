import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const bridgePath = join(process.cwd(), "src", "scripts", "mcp-bridge-auto.jsx");

test("bridge implements and dispatches visual inspection commands", () => {
  const source = readFileSync(bridgePath, "utf8");

  for (const functionName of ["seeFrame", "getCompFull", "getLayerFull"]) {
    assert.match(source, new RegExp(`function\\s+${functionName}\\s*\\(`));
  }

  for (const commandName of ["seeFrame", "getCompFull", "getLayerFull"]) {
    assert.match(source, new RegExp(`case\\s+["']${commandName}["']`));
  }

  assert.match(source, /saveFrameToPng/);
});

test("explicit comp and layer selectors never silently fall back", () => {
  const source = readFileSync(bridgePath, "utf8");
  const compResolver = source.slice(
    source.indexOf("function _mcpResolveComp"),
    source.indexOf("function _mcpResolveLayer"),
  );
  const layerResolver = source.slice(
    source.indexOf("function _mcpResolveLayer"),
    source.indexOf("function _mcpLayerType"),
  );

  assert.match(compResolver, /if \(args\.compName\)[\s\S]*return null;/);
  assert.match(compResolver, /if \(args\.compIndex\)[\s\S]*return null;/);
  assert.match(layerResolver, /if \(args\.layerIndex\)[\s\S]*return null;/);
  assert.match(layerResolver, /if \(args\.layerName\)[\s\S]*return null;/);
});
