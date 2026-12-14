<div align="center">

# BOFT CLI

**Codex Desktop에서 Claude Code, Pi, Grok 등 15개 이상의 Agent를 앱 전환 없이 사용하세요**

저희는 **Codex Desktop**이 현재 최고의 데스크톱 개발 경험을 제공한다고 생각합니다.

하지만 **Codex**만이 뛰어난 **Agent Harness**인 것은 아닙니다. **Claude Code**나 **Pi Agent**를 선호하는 사람도 있습니다.

**BOFT CLI**를 사용하면 **Codex Desktop**의 기본 경험을 유지하면서 실제 작업을 실행할 **Agent**를 선택하고, 여러 Agent가 함께 작업하도록 할 수 있습니다.

**Web 버전**도 있습니다. 휴대폰이나 다른 컴퓨터에서 이 컴퓨터의 Agent를 원격으로 사용하며 Desktop과 세션, 승인 및 질문 상태를 공유합니다.

⭐ 이 프로젝트가 도움이 되었다면 Star를 눌러 주세요! ⭐

<p>
  <a href="https://opensource.org/licenses/MIT"><img alt="license MIT" src="https://img.shields.io/badge/license-MIT-1f6feb?logo=open-source-initiative&logoColor=white" /></a>
  <a href="https://linux.do"><img alt="LINUX DO" src="https://shorturl.at/ggSqS" /></a>
</p>

<p>
  <a href="https://pi.dev/"><img alt="Pi" src="https://img.shields.io/badge/Pi-000000?logo=pi&logoColor=white" /></a>
  <a href="https://openai.com/codex/"><img alt="Codex" src="../imgs/badge-codex.svg" /></a>
  <a href="https://code.claude.com/docs/en/quickstart"><img alt="Claude Code" src="https://img.shields.io/badge/Claude_Code-D97757?logo=claudecode&logoColor=white" /></a>
  <a href="https://opencode.ai/docs/"><img alt="OpenCode" src="../imgs/badge-opencode.svg" /></a>
  <a href="https://grok.com/"><img alt="Grok" src="https://img.shields.io/badge/Grok-000000?logo=x&logoColor=white" /></a>
  <a href="https://github.com/can1357/oh-my-pi"><img alt="Oh My Pi" src="../imgs/badge-omp-v5.svg" /></a><br />
  <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DeepSeek Harness" src="https://img.shields.io/badge/DeepSeek_Harness-4D6BFE?logo=deepseek&logoColor=white" /></a>
  <a href="https://github.com/QwenLM/qwen-code"><img alt="Qwen Code" src="https://img.shields.io/badge/Qwen_Code-6950EF?logo=qwen&logoColor=white" /></a>
  <a href="https://docs.devin.ai/cli"><img alt="Devin" src="../imgs/badge-devin.svg" /></a>
  <a href="https://antigravity.google/product/antigravity-cli"><img alt="AGY" src="../imgs/badge-agy.svg" /></a>
  <a href="https://kiro.dev/docs/cli/"><img alt="Kiro CLI" src="../imgs/badge-kiro.svg" /></a>
  <a href="https://www.codebuddy.cn/home/"><img alt="CodeBuddy" src="../imgs/badge-codebuddy.svg" /></a>
  <a href="https://www.workbuddy.ai/docs/workbuddy/Quickstart"><img alt="WorkBuddy" src="../imgs/badge-workbuddy.svg" /></a>
  <a href="https://cursor.com/docs/cli/overview"><img alt="Cursor" src="../imgs/badge-cursor.svg" /></a>
  <a href="https://hermes-agent.nousresearch.com/docs"><img alt="Hermes" src="../imgs/badge-hermes.svg" /></a>
  <a href="https://qoder.com/cli"><img alt="Qoder" src="../imgs/badge-qoder.svg" /></a>
  <a href="https://moonshotai.github.io/kimi-code/"><img alt="Kimi Code" src="../imgs/badge-kimi.svg" /></a>
  <a href="https://zcode.z.ai/"><img alt="ZCode" src="../imgs/badge-zcode.svg" /></a>
  <a href="../harnesses/copilot/copilot-harness-integration.md"><img alt="GitHub Copilot" src="https://img.shields.io/badge/Copilot-181717?logo=githubcopilot&logoColor=white" /></a>
  <a href="../harnesses/doubao/doubao-harness-integration.md"><img alt="Doubao" src="https://img.shields.io/badge/Doubao-3C6CF0" /></a>
</p>

<img width="90%" src="../imgs/hero-desktop-phone.png" alt="Codex Desktop의 한 프로젝트에서 실행 중인 여러 Agent 세션과 Diff 검토 패널, 오른쪽 아래에는 휴대폰에서 연 같은 세션">

<p align="center">
  <sub><a href="../../README.md">简体中文</a> · <a href="README.en.md">English</a> · 한국어</sub>
</p>
</div>

<p align="center">
  <strong>빠른 이동:</strong>
  <a href="#인터페이스-미리보기">인터페이스 미리보기</a> •
  <a href="#빠른-시작">빠른 시작</a> •
  <a href="#기능-상태">기능 상태</a> •
  <a href="#agent-간-협업">Agent 간 협업</a> •
  <a href="#원격-harness">원격 연결</a> •
  <a href="#微信交流群">微信交流群</a> •
  <a href="#개발">개발</a>
</p>

## 인터페이스 미리보기

앱을 전환하지 않고도 **Pi, Claude Code, OpenCode, OMP, Grok Build, DeepSeek Harness**를 하나의 Codex Desktop 창에서 바로 사용할 수 있습니다.

### 인터페이스

<div align="center">
  <img width="90%" src="../imgs/codexhost-native-overview.png" alt="Codex Desktop에서 실행 중인 Claude Code, Pi, Grok Build, Oh My Pi 세션과 Diff 검토, Fork, Worktree, Agent 전환">
</div>

## 빠른 시작

macOS와 Windows에서 `boft launch`로 공식 Codex Desktop을 시작하거나 `boft web`으로 브라우저를 열면 BOFT CLI 트레이도 시작됩니다. 트레이에서 시작 방식 선택 화면을 다시 열 수 있으며, 백그라운드 시작 시에는 기본 창을 만들지 않습니다. [독립 Web 및 시작 안내](../product/standalone-web.md)를 참고하세요.

**설치 프로그램 다운로드** (macOS, Windows, Linux)

[최신 릴리스](https://github.com/LIBERSEEK/BOFT-CLI/releases/latest)에서 운영체제와 CPU 아키텍처에 맞는 설치 프로그램을 다운로드하세요. macOS는 DMG, Windows는 EXE, Linux는 `.tar.gz`를 선택합니다. 자세한 내용은 [Linux 안내](../platforms/linux/linux.md#archive)를 참고하세요.

또는 npm으로 설치하세요:

```bash
npm install -g @liberseek/boft-cli
boft          # Codex Desktop 시작
boft web      # Web을 시작하고 브라우저에서 열기
boft stop     # BOFT CLI의 모든 백그라운드 서비스 중지
```

시스템 표시 이름은 **BOFT CLI**입니다. Windows 시작 메뉴에는 **BOFT CLI**와 **BOFT CLI console**이 표시되며, 업그레이드 시 기존 BOFT 바로가기가 제거됩니다. `boft` 명령, 앱 식별자 및 사용자 데이터 경로는 유지됩니다.

macOS 앱 메타데이터의 이름은 **BOFT CLI**이지만, 기존 앱 업데이트와 수동 덮어쓰기를 위해 DMG의 파일명은 **BOFT.app**으로 유지됩니다. Finder에도 이 파일명이 표시될 수 있습니다. Applications로 드래그하여 기존 앱을 교체한 뒤 확인되지 않는다는 메시지가 나타나면 다음을 실행하세요:

```bash
xattr -d com.apple.quarantine /Applications/BOFT.app
```

그런 다음 앱을 다시 여세요.

> Linux는 x64 / ARM64를 지원합니다. 자세한 내용은 [Linux 안내](../platforms/linux/linux.md)를 참고하세요.

**업그레이드와 중지**: `boft update`로 업그레이드하고, `boft stop`으로 모든 백그라운드 서비스를 중지합니다. npm으로 덮어써 설치하기 전에는 먼저 `boft stop`을 실행하세요.

<details>
<summary>기타 설치 문제</summary>

**BOFT CLI가 시작되지 않거나, Codex는 열렸지만 BOFT CLI 기능이 보이지 않는 경우**

`boft console`(Windows: 시작 메뉴 → "BOFT CLI console")을 실행하면 로컬 콘솔 `http://127.0.0.1:4399/`이 열립니다. 마지막 시작 실패 원인, Codex Desktop 버전, Host Runtime 로그를 확인할 수 있고, Codex가 실행 중이 아닐 때 BOFT CLI를 업데이트할 수 있습니다. 설치 패키지로 정상 실행하면 콘솔을 열지 않으며, 시작에 실패할 때만 브라우저에서 엽니다. 터미널에서 실행하면 주소가 출력됩니다.

**Windows** - 휴대용/압축 해제 Codex Desktop

휴대용 버전을 사용하는 경우 `CODEXHOST_INSTALL_ROOT`를 Codex Desktop의 압축 해제 디렉터리로 설정하세요:

```powershell
[Environment]::SetEnvironmentVariable("CODEXHOST_INSTALL_ROOT", "D:\CodexPortable", "User")
```

Codex Desktop을 완전히 종료한 뒤, 새 터미널을 열고 `boft`를 실행하세요.

</details>

### 주요 기능

<table>
  <tr>
    <td width="33%" valign="top">
      <p><strong>Diff 검토 패널</strong><br /><sub>매 턴의 변경 사항이 자동으로 요약되며, 검토를 누르면 전체 Diff를 볼 수 있습니다</sub></p>
      <img src="../imgs/highlight-diff-review.png" alt="대화 속 변경 요약 카드와 검토 패널의 Diff">
    </td>
    <td width="33%" valign="top">
      <p><strong>모든 메시지에서 Fork</strong><br /><sub>현재 작업 공간에서, 또는 새 Worktree에서 병렬로 개발합니다</sub></p>
      <img src="../imgs/highlight-fork-worktree.png" alt="메시지에서 분기를 만드는 메뉴: 현재 작업 공간 또는 새 worktree">
    </td>
    <td width="33%" valign="top">
      <p><strong>Subagent 확인</strong><br /><sub>각 Subagent에 고유 아이콘이 있고, 오른쪽에서 전체 대화를 볼 수 있습니다</sub></p>
      <img src="../imgs/highlight-subagent.png" alt="메인 대화에 표시된 Subagent 4개의 상태와 오른쪽에서 열린 전체 대화">
    </td>
  </tr>
</table>

<details>
<summary>더 보기: 도구 상세, 사용량, 계정 가져오기, 다이어그램 렌더링</summary>

<table>
  <tr>
    <td width="50%" valign="top">
      <p><strong>도구 호출과 사고 과정</strong><br /><sub>모든 편집, 명령, 사고 단계를 펼쳐 상세 내용을 볼 수 있습니다</sub></p>
      <img src="../imgs/highlight-tool-details.png" alt="편집 기록을 펼치면 새로 만든 파일의 Diff가 표시됨">
    </td>
    <td width="50%" valign="top">
      <p><strong>사용량을 한눈에</strong><br /><sub>캐시 적중률, 비용 추정, 컨텍스트 사용량을 실시간으로 표시합니다</sub></p>
      <img src="../imgs/highlight-usage.png" alt="사용량 팝오버: 컨텍스트, 캐시 적중률, 캐시 읽기/쓰기, 총 토큰, 비용 추정">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><strong>계정 원클릭 가져오기</strong><br /><sub>로컬에 로그인된 Codex, Grok 자격 증명을 Pi로 복사하고, 할당량을 실시간으로 확인합니다</sub></p>
      <img src="../imgs/highlight-account-import.png" alt="계정 설정: 5시간·7일 남은 할당량과 Pi로 가져온 계정">
    </td>
    <td width="50%" valign="top">
      <p><strong>아무 메시지에서나 Fork</strong><br /><sub>현재 작업 공간에서, 또는 새 Worktree에서 병렬 개발</sub></p>
      <img src="../imgs/highlight-fork-worktree.png" alt="메시지에서 브랜치를 만드는 메뉴: 현재 작업 공간 또는 새 워크트리">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><strong># 입력으로 다른 Agent에 위임</strong><br /><sub>여러 Agent가 각자 독립 세션에서 병렬 실행 · <a href="#agent-간-협업">자세히 보기</a></sub></p>
      <img src="../imgs/highlight-delegation.png" alt="# 입력으로 Codex, Claude Code, Grok 등 Agent를 선택하고 각 작업이 독립 세션에서 병렬 실행">
    </td>
    <td width="50%" valign="top">
      <p><strong>도구 호출과 사고 과정</strong><br /><sub>모든 edit, 명령, 사고 과정을 펼쳐서 자세히 확인</sub></p>
      <img src="../imgs/highlight-tool-details.png" alt="편집 기록을 펼쳐 새로 만든 파일의 Diff 표시">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><strong>Subagent 가시화</strong><br /><sub>Subagent마다 고유 아이콘이 있고, 오른쪽에서 전체 대화 확인</sub></p>
      <img src="../imgs/highlight-subagent.png" alt="메인 대화에 4개 Subagent 상태가 표시되고 오른쪽에 그중 하나의 전체 대화">
    </td>
    <td width="50%" valign="top">
      <p><strong>원격 개발</strong><br /><sub>VPS를 프로젝트로 추가하면 Agent가 원격 머신에서 바로 실행 · <a href="#원격-harness">자세히 보기</a></sub></p>
      <img src="../imgs/highlight-remote.png" alt="사이드바의 원격 VPS 프로젝트와 원격 머신의 작업 디렉터리를 반환하는 대화">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><strong>사용량 한눈에 보기</strong><br /><sub>캐시 적중률, 예상 비용, 컨텍스트 사용량을 실시간 표시</sub></p>
      <img src="../imgs/highlight-usage.png" alt="사용량 팝오버: 컨텍스트, 캐시 적중률, 캐시 읽기/쓰기, 총 Token, 예상 비용">
    </td>
    <td width="50%" valign="top">
      <p><strong>계정 원클릭 가져오기</strong><br /><sub>로컬에 로그인된 Codex, Grok 자격 증명을 Pi로 바로 복사하고 한도를 실시간 확인</sub></p>
      <img src="../imgs/highlight-account-import.png" alt="계정 설정: 5시간·7일 남은 한도와 Pi로 가져온 계정">
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <p><strong>남은 사용량 표시</strong></p>
      <img src="../imgs/grok-usage-limits.png" alt="5시간 및 7일 기간의 남은 한도와 초기화 시간">
      <p>macOS 메뉴 막대 아이콘 및 Windows 작업 표시줄 아이콘에는 남은 한도 비율이 표시되며, 5시간 창을 우선 사용하고 없으면 7일 창으로 대체합니다.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <p><strong>Mermaid 다이어그램 렌더링</strong><br /><sub>왼쪽: Codex Desktop + Pi는 다이어그램을 바로 렌더링, 오른쪽: Pi TUI는 소스만 표시</sub></p>
      <img src="../imgs/codex-vs-pi-agent-tui.png" alt="Pi + Codex Desktop과 Pi Agent TUI의 Mermaid 다이어그램 렌더링 비교">
    </td>
  </tr>
</table>

</details>

<details>
<summary>Agent별 기능 지원 현황</summary>

각 Harness는 자체 기능에 따라 Codex Desktop 네이티브 UI와 통합됩니다. 아래 매트릭스를 참고하세요. **CodeBuddy(실험적):** 네이티브 ACP를 사용하며, 실제 작업을 실행하는 컴퓨터에 [CodeBuddy CLI](https://www.codebuddy.ai/docs/zh/cli/overview)를 설치하고 로그인해야 합니다. BOFT CLI에는 플러그인만 포함되며 CLI는 포함되지 않습니다. CodeBuddy App만 설치해서는 CLI를 대체할 수 없습니다.

| 기능 | <a href="https://openai.com/codex/"><img alt="Codex" src="../imgs/harness-icon-codex.svg" /></a> | <a href="https://pi.dev/"><img alt="Pi" src="https://img.shields.io/badge/-000000?logo=pi&logoColor=white" /></a> | <a href="https://github.com/can1357/oh-my-pi"><img alt="Oh My Pi" src="../imgs/harness-icon-omp-v5.svg" /></a> | <a href="https://code.claude.com/docs/en/quickstart"><img alt="Claude Code" src="https://img.shields.io/badge/-D97757?logo=claudecode&logoColor=white" /></a> | <a href="https://opencode.ai/docs/"><img alt="OpenCode" src="../imgs/harness-icon-opencode.svg" /></a> | <a href="https://grok.com/"><img alt="Grok" src="https://img.shields.io/badge/-000000?logo=x&logoColor=white" /></a> | <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DeepSeek Harness" src="https://img.shields.io/badge/-4D6BFE?logo=deepseek&logoColor=white" /></a> | <a href="https://antigravity.google/product/antigravity-cli"><img alt="AGY" src="../imgs/harness-icon-agy.svg" /></a> | <a href="https://www.codebuddy.cn/home/"><img alt="CodeBuddy" src="../imgs/harness-icon-codebuddy.svg" /></a> | <a href="https://cursor.com/docs/cli/overview"><img alt="Cursor" src="../imgs/harness-icon-cursor.svg" /></a> | <a href="https://hermes-agent.nousresearch.com/docs"><img alt="Hermes" src="../imgs/harness-icon-hermes.svg" /></a> |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 스트리밍 응답 | 기본 제공 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 도구 상태 | 기본 제공 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Edit Diff | 기본 제공 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| 질문 / 취소 | 기본 제공 | ✅ | — / ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — / ✅ |
| Model / Thinking 선택 | 기본 제공 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ / — | ✅ / — |
| 도구 승인 | 기본 제공 | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 권한 모드 | 기본 제공 | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Agent 간 작업 협업 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | ✅ |
| Usage | 기본 제공 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ |
| Fork | 기본 제공 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | — |
| 컨텍스트 압축 | 기본 제공 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | — | — |
| 슬래시 명령 | 기본 제공 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | — |
| 이전 메시지 수정 | 기본 제공 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | — |

> **Antigravity:**¹ **Skip permissions(위험)**만 제공하며 네이티브 `--dangerously-skip-permissions`를 사용합니다. BOFT CLI는 도구 승인, 권한 규칙, 작업 영역 읽기/쓰기 제한을 추가하지 않으므로 신뢰할 수 있는 환경에서만 사용하세요. 이전 Configured permissions / Desktop approvals는 더 이상 지원되지 않으며 Skip permissions를 명시적으로 선택해야 합니다. 질문은 단일 선택과 텍스트를 지원하고, 하위 Agent는 네이티브 카드와 읽기 전용 기록을 지원합니다. 자세한 내용은 [권한 설명](../harnesses/antigravity/antigravity-tool-approval.md)과 [하위 Agent 설명](../harnesses/antigravity/antigravity-subagents.md)을 참고하세요.
| 기능 | <a href="https://pi.dev/"><img alt="Pi" src="https://img.shields.io/badge/-000000?logo=pi&logoColor=white" /></a> | <a href="https://github.com/can1357/oh-my-pi"><img alt="Oh My Pi" src="../imgs/harness-icon-omp-v5.svg" /></a> | <a href="https://code.claude.com/docs/en/quickstart"><img alt="Claude Code" src="https://img.shields.io/badge/-D97757?logo=claudecode&logoColor=white" /></a> | <a href="https://opencode.ai/docs/"><img alt="OpenCode" src="../imgs/harness-icon-opencode.svg" /></a> | <a href="https://grok.com/"><img alt="Grok" src="https://img.shields.io/badge/-000000?logo=x&logoColor=white" /></a> | <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DeepSeek Harness" src="https://img.shields.io/badge/-4D6BFE?logo=deepseek&logoColor=white" /></a> | <a href="https://antigravity.google/product/antigravity-cli"><img alt="AGY" src="../imgs/harness-icon-agy.svg" /></a> | <a href="https://www.codebuddy.cn/home/"><img alt="CodeBuddy" src="../imgs/harness-icon-codebuddy.svg" width="24" height="24" /></a> | <a href="https://www.workbuddy.ai/docs/workbuddy/Quickstart"><img alt="WorkBuddy" src="../../packages/adapters/workbuddy/assets/icon.svg" width="24" height="24" /></a> | <a href="https://cursor.com/docs/cli/overview"><img alt="Cursor" src="../imgs/harness-icon-cursor.svg" /></a> | <a href="https://hermes-agent.nousresearch.com/docs"><img alt="Hermes" src="../imgs/harness-icon-hermes.svg" /></a> | <a href="https://qoder.com/cli"><img alt="Qoder" src="../../packages/adapters/qoder/assets/icon.svg" width="28" height="28" /></a> | <a href="https://github.com/QwenLM/qwen-code"><img alt="Qwen Code" src="../../packages/adapters/qwen-code/assets/icon.svg" width="28" height="28" /></a> | <a href="../harnesses/devin/devin-cli-acp-integration.md"><img alt="Devin" src="../../packages/adapters/devin/assets/icon.svg" width="28" height="28" /></a> |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 스트리밍 응답 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 도구 상태 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Edit Diff | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ |
| 질문 / 취소 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — / ✅ |
| Model / Thinking 선택 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ / — | ✅ / ◐ |
| 도구 승인 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 권한 모드 | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Agent 간 작업 협업 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ◐ |
| Usage | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | — |
| Fork | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ◐ |
| 컨텍스트 압축 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — | ✅ | ✅ | — | — |
| 슬래시 명령 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | — |
| 이전 메시지 수정 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ◐ |

Devin: ◐는 조건부 지원 또는 네이티브 검증 대기를 뜻합니다. Thinking은 네이티브 선택 옵션이 있어야 하며, Fork와 메시지 수정은 revert 확장 협상에 성공한 경우 동일한 작업 공간에서만 지원됩니다. 위임 수신은 구현되어 있지만 전체 위임 흐름은 아직 검증되지 않았습니다. Thinking과 기록 작업은 인증된 실제 CLI 검증이 필요합니다. [통합 문서](../harnesses/devin/devin-cli-acp-integration.md)를 참고하세요.

> **CodeBuddy:** 여러 Turn, 쓰기 가능한 Session 복원, 취소 후 대화 계속하기, 네이티브 하위 Agent 카드와 읽기 전용 기록을 지원하며 백그라운드 하위 Agent 관찰도 포함됩니다. Model, Thinking 및 권한 옵션은 CLI의 네이티브 카탈로그를 따릅니다.
>
> ² 네이티브 ACP가 완전한 Diff 내용을 제공할 때만 표시됩니다. 모든 Edit/Write나 과거 기록에 Diff가 포함된다고 보장하지 않습니다.
>
> ³ 공용 Thread/위임 경로와 Session별 환경 전달은 구현되어 있습니다. 위임 안내의 가시성과 재귀 위임을 포함한 완전한 Harness 간 협업은 별도의 종단 간 검증이 필요하며, 네이티브 하위 Agent 지원만으로 보장되지 않습니다.
>
> ⁴ 네이티브 토큰/컨텍스트 사용량과 Credits를 표시합니다. Credits는 USD가 아니며 계정의 남은 한도는 연동되지 않았습니다.
>
> CodeBuddy의 — 표시는 Host에 아직 연동되지 않았다는 뜻이며, CLI 자체에 기능이 없다는 뜻은 아닙니다. 이미지 입력과 Teams 전용 UI도 아직 연동되지 않았습니다. 버전, 원격 실행 요건 및 검증 범위는 [CodeBuddy 연동 설명](../harnesses/codebuddy/codebuddy-harness-integration.md)을 참고하세요. Cursor CLI는 실험적이며 [Cursor CLI 실험 메모](../harnesses/cursor/cursor-cli-experimental.md)를 참고하세요.

</details>

<a id="agent-간-협업"></a>

## Agent끼리 작업 나누기

[그룹 채팅](../architecture/multi-harness-group-chat.md)에서 Agent와 커스텀 역할이 메모리를 공유하고 `@멘션`으로 작업을 넘길 수 있습니다. [Cross-Harness Handoff](../architecture/cross-harness-handoff.md)로 선택한 대화 맥락을 다른 Agent에 전달할 수 있습니다. [Remote Peers](../product/multi-remote-peers.md)로 Host를 연결하면 다른 머신에 작업을 위임하고 시작한 세션에서 결과를 받을 수 있습니다.

채팅 입력창에 `#`을 입력하고 Agent를 선택해 독립적인 작업을 맡기세요:

> `claude-code`에게 이 변경 사항을 독립적으로 검토하고 호환성 위험을 지적하도록 요청하세요.
>
> `pi`에게 이 테스트가 간헐적으로 실패하는 원인을 조사하도록 요청하세요.
>
> 제가 문서를 정리하는 동안 `#omp`에게 이 기능을 구현하도록 요청하세요.

위임된 작업은 각각 대상 Agent의 독립적인 네이티브 세션으로 실행되고 대화 목록에 표시되므로, 언제든 열어서 진행 상황을 확인하거나 대화를 이어갈 수 있습니다. 작업이 끝나면 결과는 작업을 시작한 세션으로 돌아옵니다.

<table>
  <tr>
    <td width="50%" valign="top">
      <p><strong>여러 Agent를 병렬로</strong><br /><sub>각자 독립된 세션에서 서로 방해하지 않습니다</sub></p>
      <img src="../product/images/multi-agent-parallel-sessions.png" alt="사이드바에서 병렬로 실행 중인 여러 Agent의 위임 세션">
    </td>
    <td width="50%" valign="top">
      <p><strong>끝나면 자동 보고</strong><br /><sub>위임 작업이 끝나면 시작한 세션에 알려 줍니다</sub></p>
      <img src="../product/images/multi-agent-completion-notice.png" alt="위임 작업이 끝난 뒤 시작한 세션에 표시되는 알림">
    </td>
  </tr>
</table>

**개발자용**: 터미널 스크립트, Claude Desktop, 상주 봇 같은 로컬 프로그램도 `boft delegate` / `boft thread` 명령이나 MCP로 이 Agent들에게 작업을 맡기고 결과를 기다릴 수 있습니다. 자세한 내용은 [외부 클라이언트](../architecture/external-clients.md)를 참고하세요.

<details>
<summary><h3 id="원격-harness">고급: 로컬 화면에서 다른 컴퓨터의 Agent 사용하기</h3></summary>

로컬 Codex Desktop에서 원격 노드의 Harness를 사용하여 원격 컴퓨터에서 작업을 실행하면서 Codex Desktop의 통합 인터페이스를 계속 사용할 수 있습니다. 양쪽 끝에 동일한 버전의 BOFT CLI를 설치해야 합니다.

**두 가지 연결 방식을 지원합니다:**

#### 1️⃣ SSH 원격 (Mac/Linux 서버에 권장)

전제 조건: Codex Desktop의 「설정 → 연결 → SSH」에서 제어 대상 컴퓨터를 추가해야 합니다. 클라이언트는 macOS / Linux / Windows를 지원합니다.

| 클라이언트 ↓ / 원격 Host → | macOS | Linux | Windows |
| --- | --- | --- | --- |
| macOS | ✅ | ✅ | ❌ |
| Linux | ✅ | ✅ | ❌ |
| Windows | ✅ | ✅ | ❌ |

1. 제어 대상 컴퓨터에 설치하고 시작합니다:

```bash
npm install -g @liberseek/boft-cli
boft remote install
boft remote start
boft remote status
```

2. 로컬에서 boft로 Codex Desktop을 실행하고 SSH 작업 공간을 엽니다.
3. 입력창의 Agent / Model 선택기에서 대상 Agent를 선택합니다.

[SSH 설정, 진단 및 제거 문서 보기 →](../platforms/remote/remote-ssh-host.md)

#### 2️⃣ Remote Control 원격 (실험 · Windows에 권장)

Windows가 제어 대상 Host인 경우, Codex Desktop의 공식 페어링, 계정 인증 및 relay를 유지하면서 이미 페어링된 다른 컴퓨터의 Codex Desktop에서 Windows의 Harness를 사용할 수 있습니다. 공식 Remote Control에서 기본 Codex 작업이 이미 실행 가능해야 합니다.

이 연결 방식은 공개 서비스나 TCP 포트를 추가하지 않습니다. Harness 자격 증명은 제어 대상 Windows 컴퓨터에 그대로 유지됩니다.

[Remote Control 설정, 전송 경계 및 진단 →](../platforms/remote/remote-control-host.md)

</details>

<a id="교류-그룹-참여"></a>
<a id="微信交流群"></a>

## 微信交流群

<table align="center">
  <tr>
    <td>
      <strong>교류 그룹 참여</strong><br />
      <sub>BOFT CLI의 사용법과 기능에 관심 있는 개발자는 QR 코드를 스캔하고 메모에 “BOFT CLI”라고 적어 주세요. 위챗 그룹에 초대해 드립니다.</sub>
      <ul>
        <li><sub>설치 문제는 그룹에서 질문할 수 있습니다</sub></li>
        <li><sub>기능 제안과 피드백</sub></li>
        <li><sub>개발 관련 논의</sub></li>
        <li><sub>버그는 <strong>issue</strong>로 제출해 주세요</sub></li>
      </ul>
      <sub><strong>함께 기여해 주세요.</strong></sub>
    </td>
    <td align="center">
      <img width="230" alt="위챗 QR 코드" src="../imgs/wechat-contact-qrcode.jpg" />
    </td>
  </tr>
</table>

<details>
<summary><h3>아키텍처와 개발</h3></summary>

#### 작동 방식

대부분의 멀티 에이전트 클라이언트는 자체 채팅 UI를 새로 만들고, 공통 프로토콜로 여러 Agent를 연결합니다. BOFT CLI는 다른 방식을 택합니다.

- **Desktop 측**: CDP / Electron Inspector로 공식 Codex Desktop을 확장하며, 채팅 UI를 다시 만들거나 공식 설치 프로그램을 수정하지 않습니다
- **프로토콜 측**: CLI Shim으로 공식 app-server에 연결하며, 네이티브 Codex 요청은 그대로 전달되어 영향을 받지 않습니다
- **Agent 측**: 각 Agent의 네이티브 인터페이스를 우선 사용하고(Pi는 RPC, Claude Code는 Agent SDK), 네이티브 인터페이스가 없으면 [ACP](https://agentclientprotocol.com/)로 연결합니다. 스트리밍 출력, 도구 상태, Diff, 승인, 질문은 모두 Codex Desktop 네이티브 UI에 투영됩니다
- **오케스트레이션 측**: 위임된 작업은 대상 Agent에서 독립적인 네이티브 세션으로 실행되며, 시작한 쪽은 결과를 기다리거나 백그라운드에서 실행하도록 선택할 수 있습니다
- **Web 측**: Desktop과 Web은 같은 백그라운드 Host에 연결되므로 세션, 승인, 질문이 하나만 존재하고 양쪽에서 같은 상태를 봅니다

#### 개발

Issue나 PR을 제출하기 전에 [기여 가이드](../../CONTRIBUTING.md)를 읽어 주세요. PR 제목 라벨, CI 요약, 릴리스 전 검증은 [저장소 유지보수 자동화](../operations/repository-maintenance.md)를 참고하세요.

요구 사항: 공식 Codex Desktop, Node.js 22.19+ 또는 24, Rust.

```bash
git clone https://github.com/LIBERSEEK/BOFT-CLI
cd BOFT-CLI
npm ci
npm start
```

네트워크에서 `download.qoder.com`(Qoder CN은 `static.qoder.com.cn`)에 접근할 수 없으면 Qoder SDK `postinstall`의 런타임 다운로드 때문에 `npm ci`가 실패할 수 있습니다. 이 경우 `QODER_SKIP_DOWNLOAD=1 npm ci`를 사용하세요(PowerShell: `$env:QODER_SKIP_DOWNLOAD=1; npm ci`). CodexHost는 로컬에 설치된 CLI(Qoder는 `qodercli`, Qoder CN은 `qoderclicn`)를 실행하므로 SDK에 포함된 런타임이 필요하지 않습니다. 사용하는 Qoder Harness에 맞는 CLI를 먼저 설치하세요.

| 명령 | 용도 |
| --- | --- |
| `npm start` | Desktop을 빌드하고 시작합니다. |
| `npm start web` | Web을 빌드하고 시작합니다. Web UI 핫 리로드가 기본으로 켜집니다. |
| `npm start web -- --no-watch` | 핫 리로드 없이 Web을 빌드하고 시작합니다. |
| `npm stop` | 현재 사용자의 모든 작업 트리에서 실행 중인 로컬 BOFT CLI 서비스를 중지합니다. |

#### 실행 아키텍처

Pi를 예로 듭니다. 왼쪽에서 오른쪽이 한 번의 요청 호출 체인입니다: Desktop → 공용 계층 → Pi 플러그인 → 네이티브 프로세스.

<div align="center">
  <img width="100%" src="../imgs/pi-runtime-architecture.png" alt="Pi를 예로 든 실행 아키텍처: Desktop에서 공용 계층, 이어서 Pi 플러그인과 네이티브 프로세스">
</div>

#### Harness 추가

주요 작업은 플러그인의 Manifest, 팩토리, Adapter, Session 및 네이티브 통신과 변환 로직을 구현하는 것입니다. 현재 Renderer에는 여전히 정적 연결이 있어, 완전한 Desktop 연동은 별도로 처리해야 합니다.
Harness를 추가할 때는 코딩 Agent가 저장소의 [codexhost-add-harness Skill](../../.agents/skills/codexhost-add-harness/SKILL.md)을 사용하도록 할 수 있습니다. 플러그인 구조, 공용 Adapter 인터페이스, 기능 구현과 테스트 요구 사항을 설명합니다.

</details>

## 감사의 글

- 지속적인 지원을 보내 주신 [LINUX DO](https://linux.do/) 커뮤니티에 감사드립니다.
- 멀티 Harness 통합 방식과 아키텍처에 영감을 주고 참고가 된 [Paseo](https://github.com/getpaseo/paseo) 프로젝트에 감사드립니다.
- [Codexhost](https://github.com/BytePioneer-AI/codex-host) 프로젝트의 영감과 참고에 감사드립니다.
- [DSH(DeepSeek Harness)](https://github.com/deepseek-ai/deepseek-harness) 프로젝트에 감사드립니다. Web 클라이언트는 DSH Web을 기반으로 개발되었습니다.
