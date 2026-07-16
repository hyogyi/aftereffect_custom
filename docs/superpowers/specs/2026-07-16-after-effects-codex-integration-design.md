# After Effects–Codex MCP 연동 설계

## 목표

이 Mac의 Adobe After Effects 2026을 현재 Codex에서 MCP 도구로 제어한다. 연결 후 Codex가 After Effects 프로젝트의 컴포지션·레이어 정보를 조회하고, 사용자의 명시적인 요청에 따라 생성·수정 명령을 큐에 넣을 수 있어야 한다.

## 현재 맥락과 제약

- 작업 폴더에는 upstream 저장소가 아직 내려받아지지 않았다.
- `/Applications/Adobe After Effects 2026`이 존재한다.
- 시스템 `node`/`npm` 명령은 없지만 Codex가 제공하는 Node.js와 pnpm 실행 파일을 사용할 수 있다.
- upstream은 MCP 서버가 `~/Documents/ae-mcp-bridge/ae_command.json`에 명령을 쓰고, After Effects의 `MCP Bridge Auto` ScriptUI 패널이 이를 실행한 뒤 `ae_mcp_result.json`에 결과를 쓰는 파일 기반 브리지를 사용한다.
- upstream의 `.mcp.json`은 Windows 경로 예시이므로 그대로 사용하지 않는다.

## 선택한 접근법

전역 Codex MCP 설정 + upstream 브리지 패널 방식을 사용한다.

이 방식은 현재 Codex의 여러 작업에서 After Effects MCP를 재사용할 수 있고, 시스템 Node.js를 별도로 설치하지 않아도 된다. 단, After Effects에서는 브리지 패널을 열어 두어야 하며 Codex 설정 변경 후에는 새 작업 또는 앱 재시작이 필요할 수 있다.

대안으로 프로젝트 전용 `.codex/config.toml`을 둘 수 있지만 현재 연동의 사용 범위가 한 작업 폴더에 한정되지 않으므로 선택하지 않는다. MCP 서버를 수동으로 실행하는 방식은 지속적인 연결 설정이 되지 않으므로 제외한다.

## 구성 요소

1. **upstream MCP 서버**
   - 저장소: `Dakkshin/after-effects-mcp`
   - 빌드 결과: `build/index.js`
   - 실행: Codex가 번들 Node.js로 실행
   - 역할: MCP 요청을 파일 기반 명령으로 변환하고 결과 파일을 MCP 응답으로 반환

2. **After Effects 브리지 패널**
   - 파일: `mcp-bridge-auto.jsx`
   - 설치 위치: `/Applications/Adobe After Effects 2026/Scripts/ScriptUI Panels/`
   - 역할: 명령 파일을 주기적으로 감지하고 ExtendScript로 실행

3. **Codex MCP 등록**
   - 파일: `/Users/hyog/.codex/config.toml`
   - 서버 이름: `aftereffects`
   - 실행 파일: `/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node`
   - 인자: 작업 폴더의 `build/index.js` 절대 경로

## 데이터 흐름

```text
Codex MCP tool call
        │ stdio
        ▼
after-effects-mcp/build/index.js
        │ write ~/Documents/ae-mcp-bridge/ae_command.json
        ▼
After Effects MCP Bridge Auto panel
        │ ExtendScript execution
        ▼
~/Documents/ae-mcp-bridge/ae_mcp_result.json
        │ read/poll
        ▼
Codex MCP result
```

## 설치 및 설정 흐름

1. upstream 저장소를 현재 작업 폴더에 복제한다.
2. Codex 번들 pnpm으로 의존성을 설치하고 `build/index.js` 및 `build/scripts/mcp-bridge-auto.jsx`를 생성한다.
3. 빌드된 브리지 패널을 After Effects 2026의 ScriptUI Panels 폴더에 설치한다.
4. After Effects의 `Settings > Scripting & Expressions`에서 `Allow Scripts to Write Files and Access Network`를 활성화하고 After Effects를 재시작한다.
5. `Window > mcp-bridge-auto.jsx`로 패널을 열고 `Auto-run commands`를 활성화한다.
6. `/Users/hyog/.codex/config.toml`에 다음 의미의 서버 항목을 추가한다.

   ```toml
   [mcp_servers.aftereffects]
   command = "/Users/hyog/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
   args = ["/Users/hyog/Documents/Codex/2026-07-16/dakkshin-after-effects-mcp-https-github/build/index.js"]
   startup_timeout_sec = 20
   tool_timeout_sec = 15
   enabled = true
   ```

7. Codex를 새 작업으로 다시 열거나 재시작한 뒤 MCP 서버가 노출되는지 확인한다.

## 검증 기준

- 빌드가 성공하고 `build/index.js`와 `build/scripts/mcp-bridge-auto.jsx`가 존재한다.
- After Effects 메뉴에서 브리지 패널을 열 수 있다.
- MCP 서버가 시작되고 `get-help`가 응답한다.
- 읽기 전용 검증으로 `listCompositions`를 실행해 현재 프로젝트 목록이 반환된다.
- 명령·결과 파일이 `~/Documents/ae-mcp-bridge`에 생성되고, 결과가 stale 또는 timeout 상태가 아니다.
- 검증 과정에서는 사용자의 After Effects 프로젝트를 변경하지 않는다. 생성·수정 도구 테스트는 별도 요청이 있을 때만 수행한다.

## 오류 처리 및 복구

- After Effects가 설치 경로를 찾지 못하면 브리지 파일을 수동으로 ScriptUI Panels 폴더에 복사한다.
- 패널이 명령을 감지하지 못하면 권한 설정, 패널의 `Auto-run commands`, `~/Documents/ae-mcp-bridge` 생성 여부를 확인한다.
- 결과 timeout이 발생하면 패널이 열려 있는지와 `ae_mcp_result.json`의 수정 시각을 확인한다.
- Codex MCP 서버가 보이지 않으면 설정 TOML 문법과 절대 경로를 확인한 뒤 Codex를 재시작한다.
- 롤백이 필요하면 `~/.codex/config.toml`의 `mcp_servers.aftereffects` 항목을 제거하고 After Effects의 `mcp-bridge-auto.jsx` 파일을 삭제한다. 사용자 프로젝트 파일은 건드리지 않는다.

## 비목표

- After Effects 프로젝트를 자동으로 열거나 저장하지 않는다.
- 렌더링·인코딩 파이프라인을 추가하지 않는다.
- 시스템 전역 Node.js 설치나 Homebrew 설정을 변경하지 않는다.
- upstream MCP 서버의 기능을 수정하거나 포크하지 않는다.
