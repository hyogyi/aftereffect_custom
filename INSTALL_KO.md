# After Effects Custom MCP 설치 가이드

이 저장소는 `Dakkshin/after-effects-mcp`를 기반으로 다음 시각 검사 기능을
추가한 커스텀 버전입니다.

- `see-frame`: AE 프레임을 PNG로 반환해 AI가 결과를 직접 확인
- `inspect-comp`: 컴포지션 설정과 전체 레이어 요약 조회
- `inspect-layer`: 레이어의 Transform, 표현식, 키프레임, 효과, 마스크,
  마커, 소스 및 텍스트 속성 조회

## 1. 요구 사항

- Adobe After Effects 2022 이상
- Node.js 18 이상
- npm 또는 호환 패키지 매니저
- Codex, Claude Desktop, Cursor 등 MCP 호스트
- macOS 또는 Windows

After Effects에서 다음 옵션을 반드시 활성화해야 합니다.

- macOS: `After Effects > Settings > Scripting & Expressions`
- Windows: `Edit > Preferences > Scripting & Expressions`
- `Allow Scripts to Write Files and Access Network` 체크

## 2. 소스 내려받기와 빌드

```bash
git clone https://github.com/hyogyi/aftereffect_custom.git
cd aftereffect_custom
npm install
npm run build
```

빌드가 끝나면 다음 두 파일이 생성되어야 합니다.

```text
build/index.js
build/scripts/mcp-bridge-auto.jsx
```

## 3. After Effects 브리지 설치

### 자동 설치

```bash
npm run install-bridge
```

설치 스크립트는 설치된 최신 After Effects를 찾아
`mcp-bridge-auto.jsx`를 ScriptUI Panels 폴더로 복사합니다.

### macOS 수동 설치

대상 경로:

```text
/Applications/Adobe After Effects 2026/Scripts/ScriptUI Panels/mcp-bridge-auto.jsx
```

AE 버전에 맞게 `2026` 부분을 변경하세요.

```bash
cp build/scripts/mcp-bridge-auto.jsx /private/tmp/mcp-bridge-auto.jsx
sudo cp /private/tmp/mcp-bridge-auto.jsx \
  "/Applications/Adobe After Effects 2026/Scripts/ScriptUI Panels/mcp-bridge-auto.jsx"
```

`Documents` 폴더에서 바로 `sudo cp`할 때 macOS 개인정보 보호 정책으로
읽기가 거부되면 위와 같이 `/private/tmp`를 경유하면 됩니다.

### Windows 수동 설치

다음 파일을 관리자 권한으로 복사합니다.

```text
원본: build\scripts\mcp-bridge-auto.jsx
대상: C:\Program Files\Adobe\Adobe After Effects 2026\Support Files\Scripts\ScriptUI Panels\mcp-bridge-auto.jsx
```

## 4. After Effects에서 패널 실행

1. After Effects를 완전히 종료하고 다시 실행합니다.
2. `Window > mcp-bridge-auto.jsx`를 엽니다.
3. 패널에서 `Auto-run commands`를 활성화합니다.
4. 패널을 닫지 않고 유지합니다.

MCP 서버와 패널은 다음 폴더의 파일을 통해 통신합니다.

```text
~/Documents/ae-mcp-bridge/ae_command.json
~/Documents/ae-mcp-bridge/ae_mcp_result.json
```

## 5. Codex에 등록

저장소의 절대경로를 사용하세요.

```bash
codex mcp add aftereffects -- node /ABSOLUTE/PATH/TO/aftereffect_custom/build/index.js
codex mcp list
```

시스템 Node.js 대신 별도 Node.js를 사용한다면 `node` 자리에 해당 실행 파일의
절대경로를 입력합니다.

`~/.codex/config.toml`을 직접 수정할 수도 있습니다.

```toml
[mcp_servers.aftereffects]
command = "node"
args = ["/ABSOLUTE/PATH/TO/aftereffect_custom/build/index.js"]
startup_timeout_sec = 20.0
tool_timeout_sec = 40.0
```

설정을 변경한 뒤 Codex를 재시작하거나 새 작업을 열어 도구 스키마를 다시
불러옵니다.

## 6. Claude Desktop에 등록

`claude_desktop_config.json`의 `mcpServers`에 추가합니다.

```json
{
  "mcpServers": {
    "aftereffects": {
      "command": "node",
      "args": [
        "/ABSOLUTE/PATH/TO/aftereffect_custom/build/index.js"
      ]
    }
  }
}
```

Windows에서는 JSON 경로의 역슬래시를 두 번 작성합니다.

```json
"C:\\ABSOLUTE\\PATH\\TO\\aftereffect_custom\\build\\index.js"
```

## 7. 커스텀 도구 사용법

### 컴포지션 검사

```json
{
  "compName": "Main Comp"
}
```

`inspect-comp`는 해상도, 프레임률, 재생 시간, 작업 영역과 전체 레이어 요약을
반환합니다. `compName`과 `compIndex`를 생략하면 활성 컴포지션을 사용합니다.

### 레이어 정밀 검사

```json
{
  "compName": "Main Comp",
  "layerIndex": 1,
  "includeKeyframes": true,
  "maxKeyframes": 50
}
```

`inspect-layer`는 `layerIndex` 또는 `layerName`으로 레이어를 선택합니다.
키프레임은 속성당 최대 200개까지 요청할 수 있으며 기본값은 50개입니다.

### 프레임 이미지 확인

```json
{
  "compName": "Main Comp",
  "times": [0, 1, 2.5],
  "maxWidth": 960
}
```

- `times`는 숫자 하나 또는 최대 8개의 숫자 배열입니다.
- 생략하면 컴포지션의 현재 시간을 캡처합니다.
- `maxWidth` 기본값은 960입니다.
- `maxWidth: 0`은 원본 해상도를 사용합니다.
- 시간은 컴포지션 범위와 실제 프레임 경계로 자동 보정됩니다.

## 8. 검증

개발 검증:

```bash
npm run build
npm test
npx tsc --noEmit
```

실제 AE 연결 검증 순서:

1. AE에서 브리지 패널과 Auto-run을 켭니다.
2. MCP 호스트를 새로 시작합니다.
3. `inspect-comp`를 호출합니다.
4. 레이어가 있으면 `inspect-layer`를 호출합니다.
5. `see-frame`으로 현재 프레임 한 장을 확인합니다.

## 9. 문제 해결

### 새 도구가 목록에 없음

- `npm run build`를 다시 실행합니다.
- MCP 설정이 현재 저장소의 `build/index.js`를 가리키는지 확인합니다.
- Codex 또는 MCP 호스트를 완전히 재시작합니다.

### 명령이 timeout 됨

- After Effects가 실행 중인지 확인합니다.
- `Window > mcp-bridge-auto.jsx` 패널을 엽니다.
- `Auto-run commands`가 켜져 있는지 확인합니다.
- 스크립트 파일·네트워크 접근 허용 옵션을 확인합니다.

### 패널이 메뉴에 없음

- AE를 완전히 종료한 후 다시 실행합니다.
- 설치 경로와 AE 버전 폴더가 일치하는지 확인합니다.
- `mcp-bridge-auto.jsx`가 `ScriptUI Panels` 폴더에 있는지 확인합니다.

### 프레임은 생성되지만 이미지가 반환되지 않음

- `~/Documents/ae-mcp-bridge` 쓰기 권한을 확인합니다.
- MCP 서버는 보안을 위해 이 폴더 밖의 이미지 경로를 읽지 않습니다.
- 원본 해상도가 너무 크면 `maxWidth: 960` 또는 더 작은 값을 사용합니다.

## 10. 업데이트

```bash
git pull
npm install
npm run build
npm run install-bridge
```

그다음 After Effects와 MCP 호스트를 재시작합니다.

## 11. 제거와 롤백

Codex 등록 제거:

```bash
codex mcp remove aftereffects
```

macOS 패널 제거:

```bash
sudo rm "/Applications/Adobe After Effects 2026/Scripts/ScriptUI Panels/mcp-bridge-auto.jsx"
```

Windows에서는 `ScriptUI Panels` 폴더의 `mcp-bridge-auto.jsx`를 관리자 권한으로
삭제합니다. 기존 패널을 백업했다면 같은 위치에 복원한 뒤 AE를 재시작합니다.

## 12. 라이선스와 출처

- 원본: `Dakkshin/after-effects-mcp`, MIT License
- 시각 검사 기능 참고·선택 이식: `a-y-ibrahim/after-effects-mcp`, MIT License
- 자세한 저작권 고지는 `LICENSE`와 `THIRD_PARTY_NOTICES.md`를 참고하세요.
