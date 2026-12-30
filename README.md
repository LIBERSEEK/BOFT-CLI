<div align="center">

# BOFT CLI

**在 Codex Desktop 中运行 Pi 和其他 Harness**

我们认为 **Codex Desktop** 提供了目前最好的桌面开发交互体验。

但 **Codex** 并不是唯一优秀的 **Agent Harness**，也有人偏好 **Claude Code** 和 **Pi Agent**。

**BOFT CLI** 让你在 **Codex Desktop** 中选择真正执行任务的 **Agent**，同时保留 **Codex** 的原生体验，并让它们协作完成任务。

另有 **Web 端**：手机和其他电脑也能远程使用这台电脑上的 Agent，与 Desktop 共用会话、审批和提问状态。

⭐ 如果这个项目对你有帮助，请给我们一个 Star！⭐

<p>
  <a href="https://opensource.org/licenses/MIT"><img alt="license MIT" src="https://img.shields.io/badge/license-MIT-1f6feb?logo=open-source-initiative&logoColor=white" /></a>
  <a href="https://linux.do"><img alt="LINUX DO" src="https://shorturl.at/ggSqS" /></a>
</p>

<p align="center">
  <a href="https://pi.dev/"><img alt="Pi" src="https://img.shields.io/badge/Pi-000000?logo=pi&logoColor=white" /></a>
  <a href="https://openai.com/codex/"><img alt="Codex" src="docs/imgs/badge-codex.svg" /></a>
  <a href="https://code.claude.com/docs/en/quickstart"><img alt="Claude Code" src="https://img.shields.io/badge/Claude_Code-D97757?logo=claudecode&logoColor=white" /></a>
  <a href="https://opencode.ai/docs/"><img alt="OpenCode" src="docs/imgs/badge-opencode.svg" /></a>
  <a href="https://grok.com/"><img alt="Grok" src="https://img.shields.io/badge/Grok-000000?logo=x&logoColor=white" /></a>
  <a href="https://github.com/can1357/oh-my-pi"><img alt="Oh My Pi" src="docs/imgs/badge-omp-v5.svg" /></a><br />
  <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DSH" src="https://img.shields.io/badge/DSH-4D6BFE?logo=deepseek&logoColor=white" /></a>
  <a href="https://github.com/QwenLM/qwen-code"><img alt="Qwen Code" src="https://img.shields.io/badge/Qwen_Code-6950EF?logo=qwen&logoColor=white" /></a>
  <a href="https://docs.devin.ai/cli"><img alt="Devin" src="docs/imgs/badge-devin.svg" /></a>
  <a href="https://antigravity.google/product/antigravity-cli"><img alt="AGY" src="docs/imgs/badge-agy.svg" /></a>
  <a href="https://kiro.dev/docs/cli/"><img alt="Kiro CLI" src="docs/imgs/badge-kiro.svg" /></a>
  <a href="https://www.codebuddy.cn/home/"><img alt="CodeBuddy" src="docs/imgs/badge-codebuddy.svg" /></a>
  <a href="https://www.workbuddy.ai/docs/workbuddy/Quickstart"><img alt="WorkBuddy" src="docs/imgs/badge-workbuddy.svg" /></a>
  <a href="https://cursor.com/docs/cli/overview"><img alt="Cursor" src="docs/imgs/badge-cursor.svg" /></a>
  <a href="https://hermes-agent.nousresearch.com/docs"><img alt="Hermes" src="docs/imgs/badge-hermes.svg" /></a>
  <a href="https://qoder.com/cli"><img alt="Qoder" src="docs/imgs/badge-qoder.svg" /></a>
  <a href="https://moonshotai.github.io/kimi-code/"><img alt="Kimi Code" src="docs/imgs/badge-kimi.svg" /></a>
  <a href="https://zcode.z.ai/"><img alt="ZCode" src="docs/imgs/badge-zcode.svg" /></a>
  <a href="docs/harnesses/copilot/copilot-harness-integration.md"><img alt="GitHub Copilot" src="https://img.shields.io/badge/Copilot-181717?logo=githubcopilot&logoColor=white" /></a>
  <a href="docs/harnesses/doubao/doubao-harness-integration.md"><img alt="Doubao" src="https://img.shields.io/badge/Doubao-3C6CF0" /></a>
  <a href="docs/harnesses/command-code/command-code-harness-integration.md"><img alt="Command Code" src="https://img.shields.io/badge/Command_Code-111111" /></a>
</p>

<img width="90%" src="docs/imgs/hero-desktop-phone.png" alt="Several Agent sessions and the Diff review panel in Codex Desktop, with the same session open on a phone at the bottom right">

<p align="center">
  <sub>简体中文 · <a href="docs/project/README.en.md">English</a> · <a href="docs/project/README.ko.md">한국어</a></sub>
</p>
</div>

<p align="center">
  <strong>快速导航：</strong>
  <a href="#界面预览">界面预览</a> •
  <a href="#快速使用">快速使用</a> •
  <a href="#功能状态">功能状态</a> •
  <a href="#跨-agent-协作">跨 Agent 协作</a> •
  <a href="#远程连接-harness">远程连接</a> •
  <a href="#微信交流群">微信交流群</a> •
  <a href="#开发">开发</a>
</p>

## 界面预览

无需切换应用，**Pi、Claude Code、OpenCode、OMP、Grok Build、DeepSeek Harness、Antigravity、Hermes、Meta Muse 和 Kiro CLI** 都可以在同一个 Codex Desktop 窗口中直接使用。Meta Muse 的云端空间接入与限制见[接入说明](docs/harnesses/muse-app/muse-app-harness-integration.md)。

### 界面

<div align="center">
  <img width="90%" src="docs/imgs/codexhost-native-overview.png" alt="Claude Code、Pi、Grok Build 和 Oh My Pi 作为独立 Thread 运行在 Codex Desktop 中，并可进行 Diff 审查、Fork、Worktree 和 Agent 切换">
</div>

## 快速使用

macOS 和 Windows 上，通过 `boft launch` 启动官方 Codex Desktop 或通过 `boft web` 打开浏览器时，BOFT CLI 也会启动常驻托盘。托盘可重新打开启动选择页；静默启动不会创建主窗口。详见[独立 Web 与启动方式](docs/product/standalone-web.md)。

**下载安装包**（macOS、Windows、Linux）

前往 [最新版本](https://github.com/LIBERSEEK/BOFT-CLI/releases/latest) 下载与系统和 CPU 架构匹配的安装包：macOS 选择 DMG，Windows 选择 EXE，Linux 选择 `.tar.gz`，详见 [Linux 安装指南](docs/platforms/linux/linux.zh-CN.md#压缩包)。

或使用 npm：

```bash
npm install -g @liberseek/boft-cli
boft          # 启动 Codex Desktop
boft web      # 启动 Web 并在浏览器中打开
boft stop     # 停止 BOFT CLI 的全部后台服务
```

系统显示名称为 **BOFT CLI**；Windows 开始菜单入口为 **BOFT CLI** 和 **BOFT CLI console**，升级时会移除旧的 BOFT 快捷方式。命令仍为 `boft`，应用身份和用户数据目录保持不变。

macOS 的应用元数据显示名称为 **BOFT CLI**；为兼容原位更新和手动覆盖安装，安装包中的文件名仍为 **BOFT.app**，Finder 中也可能显示该文件名。把它拖到「应用程序」替换原应用后，如果系统提示无法验证，先在终端执行：

```bash
xattr -d com.apple.quarantine /Applications/BOFT.app
```

然后再打开应用。

> Linux is supported on x64 and ARM64. See the [Linux guide](docs/platforms/linux/linux.md).

运行 `boft update` 可在终端检查最新版本并准备更新。有可用更新时请先退出 Codex Desktop；准备完成后，后台 updater 安装更新并重新启动 BOFT CLI。已是最新版本时直接退出。

### Web 与手机访问

安装版包含独立 Web 聊天页面，不需要 Codex Desktop 正在运行：执行 `boft web` 会在后台启动 Web 与共享 Host 并打开浏览器；也可以在 Codex Desktop 的设置中开启 Web。Web 可查看和继续本机原生 Codex 会话，也可使用已安装的其他 Harness；它与 Desktop 共用本机 Host，不会为同一会话另启一份执行进程。

手机访问在 Web 的“设置 → 连接设备”中配置：同一 Wi-Fi 可使用局域网地址；异地访问可使用 Tailscale HTTPS、CodexHost 官方 Relay，或部署自建 Relay。官方/自建 Relay 通过电脑主动建立加密连接，无需在电脑开放入站端口；手机访问仍需登录令牌。Web 支持安装为 PWA，但 Agent 执行仍在运行 BOFT CLI 的电脑上。

Web 启动、后台服务管理和访问方式详见[独立 Web 应用](docs/product/standalone-web.md)与[Web 远程访问](docs/product/web-remote-access.md)；自建 Relay 的部署步骤见[自建中转](docs/product/self-hosted-relay.md)。
运行 `boft stop` 可停止全部后台服务。用 npm 覆盖安装前，请先运行 `boft stop`。

**Keep Web access private:** access tokens, login links and QR codes let anyone who has them operate your computer. Do not share them.

<details>
<summary>其他安装问题</summary>

**BOFT CLI 无法启动，或 Codex 打开后没有 BOFT CLI 功能**

运行 `boft console`（Windows：开始菜单 → “BOFT CLI console”），打开本地控制台 `http://127.0.0.1:4399/`。可以查看上次启动失败的原因、Codex Desktop 版本、Host Runtime 日志，并在 Codex 未运行时更新 BOFT CLI。安装包正常启动时不打开控制台；启动失败时才在浏览器打开。终端启动时会输出访问地址。

**Windows** - 绿色解压版 Codex Desktop

如使用绿色版本，将 `CODEXHOST_INSTALL_ROOT` 设置为 Codex Desktop 的解压目录：

```powershell
[Environment]::SetEnvironmentVariable("CODEXHOST_INSTALL_ROOT", "D:\CodexPortable", "User")
```

**Windows: using a portable Codex Desktop**

1. Point `CODEXHOST_INSTALL_ROOT` at the folder where you extracted Codex Desktop:

   ```powershell
   [Environment]::SetEnvironmentVariable("CODEXHOST_INSTALL_ROOT", "D:\CodexPortable", "User")
   ```

2. Completely quit any running Codex Desktop and `boft` processes (check notification area or Task Manager if necessary), open a fresh terminal, and run `boft`. `codexhost` remains available as a compatibility alias.

   > BOFT CLI discovers version metadata from `AppxManifest.xml`, `resources/app.asar`, or `package.json`. The Console Overview displays the detected Desktop version, source (`Portable / Unpacked` vs `Windows AppX/MSIX`), and installation path.

</details>

### 交互展示

<table>
  <tr>
    <td width="50%" valign="top">
      <p><strong>Agent、账号与 Model 选择</strong></p>
      <div align="center">
        <img width="70%" src="docs/imgs/harness-account-selector.png" alt="在输入框中选择 Codex 账号，或切换到 Pi、Claude Code、DeepSeek Harness、OpenCode、Grok、Oh My Pi 和 Antigravity CLI">
      </div>
    </td>
    <td width="50%" valign="top">
      <p><strong>Usage 与费用信息</strong></p>
      <img src="docs/imgs/usage-panel.png" alt="Usage 面板展示上下文、缓存命中与费用估算">
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <p><strong>多账号与额度管理</strong></p>
      <div align="center">
        <img width="90%" src="docs/imgs/account-management.png" alt="统一管理多个 Codex 账号，并查看 Codex、Claude Code 和 Grok 账号的剩余额度与重置时间">
      </div>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <p><strong>用 # 选择要协作的 Agent</strong></p>
      <div align="center">
        <img width="90%" src="docs/imgs/highlight-delegation.png" alt="在输入框中输入 #，选择 Codex、Claude Code、Grok 等 Agent，每个任务在独立会话中并行执行">
      </div>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><strong>Diff 审查</strong><br /><sub>每一轮都会汇总改动，点 Review 在右侧打开完整 Diff</sub></p>
      <img src="docs/imgs/highlight-diff-review.png" alt="对话中的改动摘要，以及右侧审查面板里的完整 Diff">
    </td>
    <td width="50%" valign="top">
      <p><strong>从任意消息 Fork</strong><br /><sub>在当前工作区继续，或在新的 Worktree 里并行开发</sub></p>
      <img src="docs/imgs/highlight-fork-worktree.png" alt="从一条消息创建分支：当前工作区或新的 Worktree">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><strong>工具调用与思考</strong><br /><sub>展开编辑、命令或思考步骤，查看具体内容</sub></p>
      <img src="docs/imgs/highlight-tool-details.png" alt="展开一条编辑记录，显示新建文件的 Diff">
    </td>
    <td width="50%" valign="top">
      <p><strong>可见的 Subagent</strong><br /><sub>每个 Subagent 有自己的图标，可在右侧打开完整对话</sub></p>
      <img src="docs/imgs/highlight-subagent.png" alt="主对话里 4 个 Subagent 的状态，右侧打开了其中一个的完整对话">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><strong>远程开发</strong><br /><sub>把 VPS 加为项目后，Agent 直接在远程机器上运行 · <a href="#远程连接-harness">了解更多</a></sub></p>
      <img src="docs/imgs/highlight-remote.png" alt="侧边栏中的远程 VPS 项目，对话返回远程工作目录">
    </td>
  </tr>
</table>

<details>
<summary>More: tool details, usage, account import, diagram rendering</summary>

<table>
  <tr>
    <td width="50%" valign="top">
      <p><strong>一键导入账号</strong><br /><sub>把本机已登录的 Codex 和 Grok 凭证复制到 Pi，并查看实时额度</sub></p>
      <img src="docs/imgs/highlight-account-import.png" alt="账号设置：5 小时与 7 天剩余额度，以及导入到 Pi 的账号">
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <p><strong>额度一目了然</strong></p>
      <img src="docs/imgs/highlight-usage.png" alt="用量弹层：上下文、缓存命中、缓存读写、总 Token 和费用估算">
      <p>macOS 会在原生 ChatGPT 菜单栏图标内追加剩余额度百分比，Windows 则使用任务栏覆盖图标；优先使用 5 小时窗口，没有时回退到 7 天窗口。</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <p><strong>Mermaid 图表可视化渲染</strong><br /><sub>左：Codex Desktop + Pi 直接渲染图表；右：Pi TUI 只显示源码</sub></p>
      <div align="center">
        <img width="90%" src="docs/imgs/codex-vs-pi-agent-tui.png" alt="Pi + Codex Desktop 与 Pi Agent TUI 的 Mermaid 图表可视化渲染对比">
      </div>
    </td>
  </tr>
</table>

</details>

<details>
<summary>Feature support by Agent</summary>

| Capability | <a href="https://pi.dev/"><img alt="Pi" src="https://img.shields.io/badge/-000000?logo=pi&logoColor=white" /></a> | <a href="https://github.com/can1357/oh-my-pi"><img alt="Oh My Pi" src="docs/imgs/harness-icon-omp-v5.svg" /></a> | <a href="https://code.claude.com/docs/en/quickstart"><img alt="Claude Code" src="https://img.shields.io/badge/-D97757?logo=claudecode&logoColor=white" /></a> | <a href="https://opencode.ai/docs/"><img alt="OpenCode" src="docs/imgs/harness-icon-opencode.svg" /></a> | <a href="https://grok.com/"><img alt="Grok" src="https://img.shields.io/badge/-000000?logo=x&logoColor=white" /></a> | <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DSH" src="https://img.shields.io/badge/-4D6BFE?logo=deepseek&logoColor=white" /></a> | <a href="https://antigravity.google/product/antigravity-cli"><img alt="AGY" src="docs/imgs/harness-icon-agy.svg" /></a> | <a href="https://www.codebuddy.cn/home/"><img alt="CodeBuddy" src="docs/imgs/harness-icon-codebuddy.svg" width="24" height="24" /></a> | <a href="https://www.workbuddy.ai/docs/workbuddy/Quickstart"><img alt="WorkBuddy" src="packages/adapters/workbuddy/assets/icon.svg" width="24" height="24" /></a> | <a href="https://cursor.com/docs/cli/overview"><img alt="Cursor" src="docs/imgs/harness-icon-cursor.svg" /></a> | <a href="https://hermes-agent.nousresearch.com/docs"><img alt="Hermes" src="docs/imgs/harness-icon-hermes.svg" /></a> | <a href="https://qoder.com/cli"><img alt="Qoder" src="packages/adapters/qoder/assets/icon.svg" width="28" height="28" /></a> | <a href="https://moonshotai.github.io/kimi-code/"><img alt="Kimi Code" src="packages/adapters/kimi-code/assets/icon.svg" width="28" height="28" /></a> | <a href="docs/harnesses/copilot/copilot-harness-integration.md"><img alt="Copilot" src="packages/adapters/copilot/assets/icon.png" width="28" height="28" /></a> | <a href="https://github.com/QwenLM/qwen-code"><img alt="Qwen Code" src="packages/adapters/qwen-code/assets/icon.svg" width="28" height="28" /></a> | <a href="docs/harnesses/devin/devin-cli-acp-integration.md"><img alt="Devin" src="packages/adapters/devin/assets/icon.svg" width="28" height="28" /></a> |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Streaming responses | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Tool status | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Edit Diff | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ |
| Questions / cancellation | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — / ✅ |
| Model / Thinking selection | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ / — | ✅ / ◐ |
| Tool approvals | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Permission modes | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Cross-Agent task collaboration | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ |
| Usage | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| Fork | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ | — | ◐ |
| Context compaction | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | — | — |
| Slash commands | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | — |
| Edit previous message | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ◐ |

Devin: ◐ indicates conditional support or pending native validation. Thinking requires an advertised native selector; Fork and message editing require the negotiated revert extension and support only the same workspace. Delegation reception is implemented, but full delegation remains unverified. Thinking and history operations still need authenticated native acceptance; see the [integration guide](docs/harnesses/devin/devin-cli-acp-integration.md).

</details>

<a id="collaboration"></a>

## Agents hand work to each other

Use [Group Chat](docs/architecture/multi-harness-group-chat.md) to give Agents and custom roles shared memory and pass work with `@mentions`. [Cross-Harness Handoff](docs/architecture/cross-harness-handoff.md) transfers selected conversation context to another Agent. Pair Hosts through [Remote Peers](docs/product/multi-remote-peers.md) to delegate across machines and receive the result in the originating session.

Type `#` in the chat input, pick an Agent, and hand it a self-contained task:

> Have `#claude-code` review this change on its own and flag any compatibility risks.
>
> Have `#pi` figure out why this test is flaky.
>
> Have `#omp` implement this feature while I keep working on the docs.

Every delegated task runs as a separate native session in the target Agent. It shows up in the conversation list, so you can open it anytime to check progress or continue the conversation. When it finishes, the result returns to the session that started it.

<table>
  <tr>
    <td width="50%" valign="top">
      <p><strong>Agents work in parallel</strong><br /><sub>Each in its own session, without interfering</sub></p>
      <img src="docs/product/images/multi-agent-parallel-sessions.png" alt="Delegated sessions of several Agents running in parallel in the sidebar">
    </td>
    <td width="50%" valign="top">
      <p><strong>Reports back when done</strong><br /><sub>The originating session is notified when a delegated task ends</sub></p>
      <img src="docs/product/images/multi-agent-completion-notice.png" alt="Notice shown in the originating session after a delegated task completes">
    </td>
  </tr>
</table>

**For developers:** local programs such as terminal scripts, Claude Desktop and always-on bots can also hand tasks to these Agents and wait for results through the `boft delegate` / `boft thread` commands or MCP. See [external clients](docs/architecture/external-clients.md).

<details>
<summary><h3 id="remote-harness">Advanced: use Agents on another machine from your local UI</h3></summary>

Tasks run on the other machine while the UI stays in your local Codex Desktop. Both machines need the same CodexHost version.

| Remote machine | How to connect |
| --- | --- |
| macOS / Linux | [SSH](#ssh) |
| Windows | [Remote Control](#remote-control-experimental) (experimental) |

#### SSH

Before you start, add the remote machine in Codex Desktop under **Settings → Connections → SSH**. Your local machine can run macOS, Linux or Windows.

<div align="center">
  <img width="70%" src="docs/imgs/remote-ssh-connections.png" alt="SSH connections added under Settings → Connections → SSH in Codex Desktop">
</div>

1. Install and start BOFT CLI on the remote machine:

   ```bash
   npm install -g @liberseek/boft-cli
   boft remote install
   boft remote start
   boft remote status
   ```

2. On your local machine, launch Codex Desktop through BOFT CLI and open the SSH workspace.
3. Pick an Agent from the composer's Agent / Model selector.

[SSH setup, diagnostics and uninstall →](docs/platforms/remote/remote-ssh-host.md)

#### Remote Control (Experimental)

Use Agents on a Windows machine from another computer, built on the pairing and sign-in of Codex Desktop's official Remote Control.

Before you start, make sure official Remote Control can already run Codex tasks. No public services or ports are opened, and Agent credentials never leave the Windows machine.

[Remote Control setup, transport boundary and diagnostics →](docs/platforms/remote/remote-control-host.md)

</details>
<a id="join-the-community"></a>
<a id="微信交流群"></a>

## 微信交流群

<table align="center">
  <tr>
    <td>
      <strong>微信交流群</strong><br />
      <sub>扫码添加微信（备注“BOFT CLI”），我们会邀请你加入交流群。</sub>
      <ul>
        <li><sub>获取安装帮助</sub></li>
        <li><sub>分享功能建议与反馈</sub></li>
        <li><sub>交流开发经验</sub></li>
        <li><sub>遇到 Bug，请提交 <strong>issue</strong></sub></li>
      </ul>
      <sub><strong>欢迎参与贡献。</strong></sub>
    </td>
    <td align="center">
      <img width="230" alt="BOFT CLI 微信联系二维码" src="docs/imgs/wechat-contact-qrcode.jpg" />
    </td>
  </tr>
</table>

## 功能状态

**CodeBuddy（实验性）：** 通过原生 ACP 接入，需在实际执行任务的机器上安装并登录 [CodeBuddy CLI](https://www.codebuddy.ai/docs/zh/cli/overview)。BOFT CLI 预装的是插件，不包含 CLI；仅安装 CodeBuddy App 不能替代 CLI。

| 能力 | <a href="https://openai.com/codex/"><img alt="Codex" src="docs/imgs/harness-icon-codex.svg" /></a> | <a href="https://pi.dev/"><img alt="Pi" src="https://img.shields.io/badge/-000000?logo=pi&logoColor=white" /></a> | <a href="https://github.com/can1357/oh-my-pi"><img alt="Oh My Pi" src="docs/imgs/harness-icon-omp-v5.svg" /></a> | <a href="https://code.claude.com/docs/en/quickstart"><img alt="Claude Code" src="https://img.shields.io/badge/-D97757?logo=claudecode&logoColor=white" /></a> | <a href="https://opencode.ai/docs/"><img alt="OpenCode" src="docs/imgs/harness-icon-opencode.svg" /></a> | <a href="https://grok.com/"><img alt="Grok" src="https://img.shields.io/badge/-000000?logo=x&logoColor=white" /></a> | <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DeepSeek Harness" src="https://img.shields.io/badge/-4D6BFE?logo=deepseek&logoColor=white" /></a> | <a href="https://antigravity.google/product/antigravity-cli"><img alt="AGY" src="docs/imgs/harness-icon-agy.svg" /></a> | <a href="https://www.codebuddy.cn/home/"><img alt="CodeBuddy" src="docs/imgs/harness-icon-codebuddy.svg" /></a> | <a href="https://www.workbuddy.ai/docs/workbuddy/Quickstart"><img alt="WorkBuddy" src="packages/adapters/workbuddy/assets/icon.svg" width="24" height="24" /></a> | <a href="https://cursor.com/docs/cli/overview"><img alt="Cursor" src="docs/imgs/harness-icon-cursor.svg" /></a> | <a href="https://hermes-agent.nousresearch.com/docs"><img alt="Hermes" src="docs/imgs/harness-icon-hermes.svg" /></a> | <a href="https://qoder.com/cli"><img alt="Qoder" src="packages/adapters/qoder/assets/icon.svg" width="20" height="20" /></a> | <a href="https://moonshotai.github.io/kimi-code/"><img alt="Kimi Code" src="docs/imgs/badge-kimi.svg" /></a> | <a href="docs/harnesses/copilot/copilot-harness-integration.md"><img alt="Copilot" src="packages/adapters/copilot/assets/icon.png" width="28" height="28" /></a> |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 流式回复 | 原生 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 工具状态 | 原生 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Edit Diff | 原生 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 提问 / 取消 | 原生 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Model / Thinking 选择 | 原生 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 工具审批 | 原生 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 权限模式 | 原生 | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Agent 间任务协作 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ |
| Usage | 原生 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ |
| Fork | 原生 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ | ✅ |
| 上下文压缩 | 原生 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ |
| 斜杠命令 | 原生 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| 修订上一条消息 | 原生 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

> **Antigravity：**¹ 仅提供 **Skip permissions（危险）**，使用原生 `--dangerously-skip-permissions`；BOFT CLI 不添加工具审批、权限规则或工作区读写限制，请仅在可信环境中使用。旧的 Configured permissions / Desktop approvals 不再支持，需明确选择 Skip permissions。提问仍支持单选和文本，子代理支持原生卡片与只读过程记录。详见[权限说明](docs/harnesses/antigravity/antigravity-tool-approval.md)和[子代理说明](docs/harnesses/antigravity/antigravity-subagents.md)。

> **CodeBuddy：** 支持多轮会话、可写恢复、取消后继续，以及原生子代理卡片和只读过程记录（含后台子代理观察）。模型／思考／权限选项以 CLI 原生目录为准。
>
> ² 仅在原生 ACP 提供完整 Diff 内容时显示；不保证每次 Edit/Write 或历史记录都有 Diff。
>
> ³ 已具备公共 Thread／委派路径和会话环境透传；完整跨 Harness 协作（含委派说明可见性、递归委派）仍待专项端到端验收，不能由原生子代理支持推定。
>
> ⁴ 展示原生 Token、上下文用量与 Credits；Credits 不是美元，账号剩余额度尚未接入。
>
> 表中的 — 表示 Host 尚未接入对应能力，不代表 CLI 本身没有。图片输入和 Teams 专用界面也未接入。版本、远程运行条件和验证范围见 [CodeBuddy 接入说明](docs/harnesses/codebuddy/codebuddy-harness-integration.md)。Cursor CLI 仍为实验性接入，见 [Cursor CLI 实验说明](docs/harnesses/cursor/cursor-cli-experimental.md)。Kimi 的 Fork 为部分支持。

## 跨 Agent 协作

在输入框中输入 `#`，可以选择要把任务交给哪个 Agent，也可以查找当前 Harness 可用的命令和技能。

你可以让当前 Agent 把独立任务交给另一个 Harness。例如：

> 让 `claude-code` 独立审查这次修改，并指出兼容性风险。
>
> 让 `pi` 调查这个测试为什么偶发失败。
>
> 让 `omp` 实现这个功能，我继续整理文档。
>
> 让 `opencode` 在独立 Thread 中验证这个修复，并运行相关测试。

BOFT CLI 会为目标 Harness 创建独立的 Native Session。委派会话将出现在 Codex Desktop 的会话列表中，你可以随时打开、查看进度或继续对话。

<details>
<summary><h3 id="远程连接-harness">远程连接 Harness</h3></summary>


在本机的 Codex Desktop 中使用远程节点上的 Harness，在远程机器执行任务，同时继续使用 Codex Desktop 的统一界面。两端需要安装相同版本的 BOFT CLI。

**支持两种连接方式：**

#### 1️⃣ SSH 远程（推荐用于 Mac/Linux 服务器）

通过 SSH 连接并控制其他开发节点上的 Harness，需要 Codex Desktop 原生 SSH 工作区。

| 客户端 ↓ / 远程 Host → | macOS | Linux | Windows |
| --- | --- | --- | --- |
| macOS | ✅ | ✅ | ❌ |
| Linux | ✅ | ✅ | ❌ |
| Windows | ✅ | ✅ | ❌ |

在 SSH 远程主机上执行：

```bash
npm install -g @liberseek/boft-cli
boft remote install
boft remote start
boft remote status
```

然后通过本地 `boft` 启动 Codex Desktop，打开 SSH 工作区，在远程输入框的 Agent/Model 选择器中选择目标 Harness。

[查看 SSH 配置、诊断与卸载文档 →](docs/platforms/remote/remote-ssh-host.zh-CN.md)

#### 2️⃣ Remote Control 远程（实验 · 推荐用于 Windows）

Windows 作为被控 Host 时，可以保留 Codex Desktop 官方配对、账号认证和 relay，在另一台已配对电脑的 Codex Desktop 中使用 Windows 上的 Harness。需先确保官方 Remote Control 已经可以运行原生 Codex 任务。

这条链路不新增公网服务或 TCP 端口；Harness 凭据仍保留在被控 Windows 上。

[查看 Remote Control 配置、传输边界与诊断文档 →](docs/platforms/remote/remote-control-host.zh-CN.md)

</details>

<details>
<summary><h3>怎么做的</h3></summary>

多数「多 Agent 客户端」通过 [ACP](https://agentclientprotocol.com/) 协议接入不同 Harness。接入快，但工具、审批、权限、Diff、提问等原生能力会先被削平。

BOFT CLI 尽量不走这条路：

Thanks to the [LINUX DO](https://linux.do/) community, [DSH (DeepSeek Harness)](https://github.com/deepseek-ai/deepseek-harness) (Web UI foundation), and everyone contributing to CodexHost.

- **Desktop 侧**：用 CDP / Electron Inspector 在官方 Codex Desktop 上增强 Agent 选择与会话界面，不重做聊天壳，也不改官方安装包
- **协议侧**：用 CLI Shim 透明接入官方 app-server；Codex 请求原样转发
- **Harness 侧**：按各自原生接口接入。Pi 走官方 RPC，Claude Code 走 Agent SDK / CLI，再投影到 Desktop 已有的流式输出、工具、Diff、审批和提问
- **编排侧**：为被委派的 Harness 创建独立 Native Session 与普通可写 Thread，并单独保存委派关系。创建与结果观察彼此分离，发起方显式选择读取、等待或后台运行

目标是保真，不只「能聊」。流式、工具状态、可靠 Patch、原生审批和提问，都尽量来自 Harness 自己，而不是 Host 猜测或伪造。

</details>

## 开发

提交 Issue 或 PR 前可阅读[贡献说明](CONTRIBUTING.md)；PR 标题标签、简短 CI 结果和发布前校验见[仓库维护自动化](docs/operations/repository-maintenance.md)。

环境要求：官方 Codex Desktop、Node.js 22.19+ 或 24、Rust。

```bash
git clone https://github.com/LIBERSEEK/BOFT-CLI
cd BOFT-CLI
npm ci
npm start
```

使用 `npm start 0.7.8` 可以为当前源码指定运行版本，也接受 `0.7.9-rc.1` 等预发布版本。Host 状态、控制台和更新检查会使用该版本；未指定时仍为 `<workspace-version>-dev`。构建一次后，可用 `npm start 0.7.8 -- --no-build` 复用产物。版本覆盖仅对本次启动生效，不修改版本文件或发布包。源码安装仍不支持自更新；远程 npm 安装会下载对应版本的已发布包。
如果网络无法访问 `download.qoder.com`（Qoder CN：`static.qoder.com.cn`），Qoder SDK 的 `postinstall` 运行时下载可能导致 `npm ci` 失败。可改用 `QODER_SKIP_DOWNLOAD=1 npm ci`（PowerShell：`$env:QODER_SKIP_DOWNLOAD=1; npm ci`）。BOFT CLI 会启动本机已安装的 CLI（Qoder 使用 `qodercli`，Qoder CN 使用 `qoderclicn`），不依赖 SDK 附带的运行时；使用哪个 Harness，就需要在对应机器安装其 CLI。

### 运行架构

以 Pi 为例。从左到右是一次请求的调用链：Desktop → 公共层 → Pi 插件 → 原生进程。

<div align="center">
  <img width="100%" src="docs/imgs/pi-runtime-architecture.png" alt="以 Pi 为例的运行架构：Desktop 到公共层，再到 Pi 插件和原生进程">
</div>

### 新增 Harness

主要实现插件的 Manifest、工厂、Adapter、Session 及原生通信与转换逻辑。当前 Renderer 仍有静态接线，完整 Desktop 接入还需单独处理。
新增 Harness 时，可以让编码 Agent 使用仓库内的 [codexhost-add-harness Skill](.agents/skills/codexhost-add-harness/SKILL.md)。它说明了插件结构、公共 Adapter 接口、能力实现与测试要求。

## 鸣谢

- 感谢 [LINUX DO](https://linux.do/) 社区一直以来的支持。
- 感谢 [Paseo](https://github.com/getpaseo/paseo) 项目在多 Harness 接入思路与架构设计方面带来的启发与参考。
- 感谢 [Codexhost](https://github.com/BytePioneer-AI/codex-host) 项目带来的启发与参考。
- 感谢 [DSH（DeepSeek Harness）](https://github.com/deepseek-ai/deepseek-harness)，Web 客户端基于 DSH Web 开发。

## License

Released under the [LGPL-3.0](LICENSE) License.
