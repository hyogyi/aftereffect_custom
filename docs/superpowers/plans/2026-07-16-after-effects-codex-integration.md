# After Effects–Codex MCP Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Install Dakkshin’s After Effects MCP bridge for Adobe After Effects 2026 and register it as a persistent MCP server in the current Codex installation.

**Architecture:** The upstream Node MCP server communicates over stdio with Codex and writes commands to ~/Documents/ae-mcp-bridge/ae_command.json. After Effects runs the installed mcp-bridge-auto.jsx ScriptUI panel, executes the command, and writes ae_mcp_result.json; Codex reads the result through the MCP server. The server will use Codex’s bundled Node.js runtime so no system Node.js installation is required.

**Tech Stack:** Dakkshin/after-effects-mcp, TypeScript bundled with esbuild, ExtendScript/ScriptUI, Codex MCP CLI, Codex bundled Node.js v24.14.0, pnpm 11.9.0, Adobe After Effects 2026.

## Global Constraints

- Target application: /Applications/Adobe After Effects 2026.
- Use the upstream implementation without modifying its MCP behavior.
- Use /Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node; do not install system Node.js or Homebrew packages.
- Use /Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/pnpm for dependency installation and build commands.
- Register the MCP server globally through /Applications/ChatGPT.app/Contents/Resources/codex mcp add.
- Do not open, save, create, or modify a user’s After Effects project during verification.
- Keep the bridge command/result directory at /Users/hyog/Documents/ae-mcp-bridge.
- After Effects must have Allow Scripts to Write Files and Access Network enabled before bridge verification.

---

## File and Configuration Map

- Create/merge in workspace: upstream repository files from https://github.com/Dakkshin/after-effects-mcp.git.
- Keep: docs/superpowers/specs/2026-07-16-after-effects-codex-integration-design.md as the approved design record.
- Create during build: build/index.js and build/scripts/mcp-bridge-auto.jsx; these are generated artifacts and remain governed by upstream ignore rules.
- Install outside workspace: /Applications/Adobe After Effects 2026/Scripts/ScriptUI Panels/mcp-bridge-auto.jsx.
- Modify through Codex CLI: /Users/hyog/.codex/config.toml, adding the aftereffects MCP server entry.
- Runtime state outside workspace: /Users/hyog/Documents/ae-mcp-bridge/ae_command.json and /Users/hyog/Documents/ae-mcp-bridge/ae_mcp_result.json.

---

### Task 1: Import the upstream repository into the prepared workspace

**Files:**
- Create/merge: all tracked files from https://github.com/Dakkshin/after-effects-mcp.git into the current workspace
- Preserve: docs/superpowers/specs/2026-07-16-after-effects-codex-integration-design.md

**Interfaces:**
- Consumes: the already approved design commit d239cef
- Produces: upstream package.json, package-lock.json, src/index.ts, src/scripts/, install-bridge.js, and build configuration available at the workspace root

- [ ] **Step 1: Add the upstream remote**

Run from /Users/hyog/Documents/Codex/2026-07-16/dakkshin-after-effects-mcp-https-github:

~~~bash
/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/git remote add upstream https://github.com/Dakkshin/after-effects-mcp.git
~~~

Expected: command exits 0; git remote -v shows the Dakkshin repository for upstream.

- [ ] **Step 2: Fetch the upstream main branch**

~~~bash
/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/git fetch upstream main
~~~

Expected: a remote-tracking ref upstream/main is created. If the sandbox reports a DNS or network denial, rerun this exact fetch with scoped escalation.

- [ ] **Step 3: Merge upstream files without removing the approved design**

~~~bash
/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/git merge --allow-unrelated-histories upstream/main -m "chore: import upstream After Effects MCP"
~~~

Expected: the merge completes without conflicts because the design file is under docs/superpowers/ and upstream does not own that path.

- [ ] **Step 4: Verify the imported project shape**

~~~bash
test -f package.json
test -f package-lock.json
test -f src/index.ts
test -f src/scripts/mcp-bridge-auto.jsx
test -f install-bridge.js
~~~

Expected: all five tests exit 0. Do not edit upstream source files in this task.

- [ ] **Step 5: Commit the import**

~~~bash
/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/git add package.json package-lock.json src install-bridge.js tsconfig.json .mcp.json .gitignore .npmignore LICENSE README.md
/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/git commit -m "chore: import upstream After Effects MCP"
~~~

Expected: a new commit records the upstream implementation while the earlier design commit remains in history.

### Task 2: Install dependencies and build the MCP server and bridge panel

**Files:**
- Read: package.json scripts build, start, and install-bridge
- Create/ignore: node_modules/
- Create: build/index.js
- Create: build/scripts/mcp-bridge-auto.jsx

**Interfaces:**
- Consumes: upstream package.json and package-lock.json from Task 1
- Produces: a runnable stdio server at build/index.js and the panel script at build/scripts/mcp-bridge-auto.jsx

- [ ] **Step 1: Install upstream dependencies with the bundled pnpm**

~~~bash
export PATH="/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/pnpm install --no-frozen-lockfile
~~~

Expected: dependency installation completes and node_modules/@modelcontextprotocol/sdk exists. If registry access is denied by the sandbox, rerun the install with scoped escalation.

- [ ] **Step 2: Build the upstream server and copied scripts**

~~~bash
export PATH="/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/pnpm run build
~~~

Expected: esbuild completes and the copyfiles step creates both build artifacts.

- [ ] **Step 3: Verify build artifacts and server startup**

~~~bash
test -s build/index.js
test -s build/scripts/mcp-bridge-auto.jsx
/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node --check build/index.js
~~~

Expected: all commands exit 0. node --check validates JavaScript syntax without starting a long-lived MCP process.

- [ ] **Step 4: Commit only tracked build/dependency metadata if upstream created any**

~~~bash
/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/git status --short
~~~

Expected: node_modules/ and build/ are ignored by the upstream repository. If pnpm created a new lockfile, review it and commit it only if it is tracked by the repository’s existing policy; otherwise leave generated dependency state uncommitted.

### Task 3: Install the ScriptUI bridge into After Effects 2026

**Files:**
- Read: build/scripts/mcp-bridge-auto.jsx
- Create/replace: /Applications/Adobe After Effects 2026/Scripts/ScriptUI Panels/mcp-bridge-auto.jsx

**Interfaces:**
- Consumes: the built bridge script from Task 2
- Produces: an After Effects Window menu panel named mcp-bridge-auto.jsx

- [ ] **Step 1: Create the ScriptUI Panels directory and copy the bridge**

Because the application bundle is owned by root, run the following as a scoped elevated filesystem operation; preserve the exact target path:

~~~bash
mkdir -p "/Applications/Adobe After Effects 2026/Scripts/ScriptUI Panels"
cp build/scripts/mcp-bridge-auto.jsx "/Applications/Adobe After Effects 2026/Scripts/ScriptUI Panels/mcp-bridge-auto.jsx"
~~~

Expected: both commands exit 0. If macOS requests administrator authorization, approve the copy; the command must not delete any existing user project files.

- [ ] **Step 2: Verify the installed file matches the build output**

~~~bash
cmp -s build/scripts/mcp-bridge-auto.jsx "/Applications/Adobe After Effects 2026/Scripts/ScriptUI Panels/mcp-bridge-auto.jsx"
~~~

Expected: exit 0 with no output.

- [ ] **Step 3: Record the installed bridge path**

~~~bash
ls -l "/Applications/Adobe After Effects 2026/Scripts/ScriptUI Panels/mcp-bridge-auto.jsx"
~~~

Expected: one readable JSX file with a current modification time.

### Task 4: Configure After Effects scripting permissions and open the bridge panel

**Files:**
- Modify in application UI: After Effects 2026 scripting preference
- Open in application UI: mcp-bridge-auto.jsx

**Interfaces:**
- Consumes: the installed panel from Task 3
- Produces: a running bridge poller that can read ~/Documents/ae-mcp-bridge/ae_command.json

- [ ] **Step 1: Open After Effects 2026**

Use the running application at /Applications/Adobe After Effects 2026 and keep it open for the remaining verification tasks.

Expected: After Effects reaches its normal workspace without opening or changing a project.

- [ ] **Step 2: Enable scripting file and network access**

In After Effects, choose After Effects > Settings > Scripting & Expressions, enable Allow Scripts to Write Files and Access Network, and confirm the preference.

Expected: the checkbox remains enabled after closing the settings dialog.

- [ ] **Step 3: Restart After Effects if the preference requests it**

Quit and reopen After Effects only when the application requests a restart for the scripting preference.

Expected: After Effects reopens with the preference retained.

- [ ] **Step 4: Open the bridge panel**

Choose Window > mcp-bridge-auto.jsx. Enable Auto-run commands in the panel if it is not already enabled.

Expected: the panel remains visible and indicates that it is polling for commands.

### Task 5: Register the built server in global Codex MCP configuration

**Files:**
- Modify through CLI: /Users/hyog/.codex/config.toml

**Interfaces:**
- Consumes: build/index.js from Task 2
- Produces: the global aftereffects stdio MCP server entry used by new Codex tasks

- [ ] **Step 1: Add the server with the Codex MCP CLI**

Run from the workspace root:

~~~bash
/Applications/ChatGPT.app/Contents/Resources/codex mcp add aftereffects -- \
  /Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node \
  /Users/hyog/Documents/Codex/2026-07-16/dakkshin-after-effects-mcp-https-github/build/index.js
~~~

Expected: Codex reports that the stdio MCP server aftereffects was added. If the CLI cannot write ~/.codex/config.toml inside the sandbox, rerun this same command with scoped escalation.

- [ ] **Step 2: Verify the registered command and arguments**

~~~bash
/Applications/ChatGPT.app/Contents/Resources/codex mcp get aftereffects
~~~

Expected: output contains aftereffects, the bundled Node path, and the absolute build/index.js path; it must not contain the upstream Windows path from .mcp.json.

- [ ] **Step 3: Verify the server appears in the global list**

~~~bash
/Applications/ChatGPT.app/Contents/Resources/codex mcp list
~~~

Expected: one enabled aftereffects entry with the bundled Node command.

### Task 6: Verify the end-to-end bridge without changing the user’s project

**Files:**
- Create as runtime state: /Users/hyog/Documents/ae-mcp-bridge/ae_command.json
- Create as runtime state: /Users/hyog/Documents/ae-mcp-bridge/ae_mcp_result.json

**Interfaces:**
- Consumes: the configured MCP server from Task 5 and the open panel from Task 4
- Produces: a successful read-only listCompositions result returned through Codex MCP

- [ ] **Step 1: Restart or open a new Codex task so global MCP configuration reloads**

Close and reopen the current Codex task, or start a new task after the aftereffects server has been registered.

Expected: the new task exposes the aftereffects MCP server tools.

- [ ] **Step 2: Call the read-only help tool**

Invoke the exposed After Effects MCP get-help tool.

Expected: the response describes the bridge panel, command queue, result file, and available read-only or mutation tools. No After Effects project item is changed.

- [ ] **Step 3: Call the read-only composition listing tool**

Invoke the After Effects MCP resource/tool that queues listCompositions, then retrieve its result with get-results if the server returns a queued-command response.

Expected: /Users/hyog/Documents/ae-mcp-bridge/ae_command.json contains a listCompositions command while the panel is polling, and /Users/hyog/Documents/ae-mcp-bridge/ae_mcp_result.json contains JSON with _commandExecuted equal to listCompositions and a successful composition list.

- [ ] **Step 4: Check for stale or timeout results**

~~~bash
test -s "/Users/hyog/Documents/ae-mcp-bridge/ae_command.json"
test -s "/Users/hyog/Documents/ae-mcp-bridge/ae_mcp_result.json"
/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node -e 'const fs=require("fs"); const p=process.env.HOME+"/Documents/ae-mcp-bridge/ae_mcp_result.json"; const r=JSON.parse(fs.readFileSync(p,"utf8")); if (r.status === "error" || /timeout|stale/i.test(JSON.stringify(r))) process.exit(1); console.log("bridge result is fresh")'
~~~

Expected: both files are non-empty and the Node check prints bridge result is fresh.

- [ ] **Step 5: Record the final local state**

~~~bash
/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/git status --short --branch
/Applications/ChatGPT.app/Contents/Resources/codex mcp get aftereffects
~~~

Expected: the repository has no unexpected source edits, and the MCP registration still points to the built server.

### Task 7: Final handoff and rollback information

**Files:**
- No additional source files
- Reference: docs/superpowers/specs/2026-07-16-after-effects-codex-integration-design.md

**Interfaces:**
- Consumes: the successful verification evidence from Tasks 1–6
- Produces: a concise user handoff with the required running components and rollback commands

- [ ] **Step 1: Report the three components that must remain available**

State that the user must keep After Effects open with mcp-bridge-auto.jsx and Auto-run commands enabled, and that new Codex tasks must load the global aftereffects MCP entry.

- [ ] **Step 2: Report the non-destructive verification result**

State that get-help and listCompositions succeeded, or report the exact failed layer (build, panel, permission, config, or result polling) without claiming completion.

- [ ] **Step 3: Provide rollback commands only if requested or if verification fails**

~~~bash
/Applications/ChatGPT.app/Contents/Resources/codex mcp remove aftereffects
rm "/Applications/Adobe After Effects 2026/Scripts/ScriptUI Panels/mcp-bridge-auto.jsx"
~~~

Expected: the global MCP entry is removed and the installed bridge file is absent. Do not remove the user’s After Effects projects or the workspace repository.

---

## Plan Self-Review

- **Spec coverage:** The approved design’s upstream import, bundled runtime, build, ScriptUI installation, scripting preference, global Codex registration, command/result file flow, read-only verification, stale-result handling, and rollback are covered by Tasks 1–7.
- **Placeholder scan:** No unfinished placeholder markers or unspecified implementation steps remain; every external path, command, and expected result is concrete.
- **Type/interface consistency:** The same build/index.js, mcp-bridge-auto.jsx, aftereffects server name, bundled Node path, and ~/Documents/ae-mcp-bridge paths are used consistently throughout the plan.
