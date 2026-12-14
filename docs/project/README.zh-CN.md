<div align="center">

# BOFT CLI

**在 Codex Desktop 里用 Claude Code、Pi、Grok 等 15+ 个 Agent，不用来回切换应用**

它们和 Codex 一样有 Diff 审查、Fork 和审批，还能互相派活。

但 **Codex** 并不是唯一优秀的 **Agent Harness**，还有 **Claude Code**、**Pi**

**BOFT CLI** 让你在 **Codex Desktop** 中原生使用其他 **Harness**，并让它们协作完成任务

另有 **Web 端**：同样的 Codex 界面，占用内存更少，手机和任何电脑都能远程使用本机上的所有 Agent。

⭐ 如果这个项目对你有帮助，请给我们一个 Star！⭐

<p align="center">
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
  <a href="https://www.codebuddy.cn/home/"><img alt="CodeBuddy" src="../imgs/badge-codebuddy.svg" /></a><br />
  <a href="https://www.workbuddy.ai/docs/workbuddy/Quickstart"><img alt="WorkBuddy" src="../imgs/badge-workbuddy.svg" /></a>
  <a href="https://cursor.com/docs/cli/overview"><img alt="Cursor" src="../imgs/badge-cursor.svg" /></a>
  <a href="https://hermes-agent.nousresearch.com/docs"><img alt="Hermes" src="../imgs/badge-hermes.svg" /></a>
  <a href="https://qoder.com/cli"><img alt="Qoder" src="../imgs/badge-qoder.svg" /></a>
  <a href="../harnesses/copilot/copilot-harness-integration.md"><img alt="GitHub Copilot" src="https://img.shields.io/badge/Copilot-181717?logo=githubcopilot&logoColor=white" /></a>
  <a href="../harnesses/doubao/doubao-harness-integration.md"><img alt="Doubao" src="https://img.shields.io/badge/Doubao-3C6CF0" /></a>
</p>

<p align="center"><a href="https://github.com/LIBERSEEK/BOFT-CLI/releases"><strong>下载</strong></a> · <a href="#跨-agent-协作">跨 Agent 协作</a> · <a href="#远程连接-harness">远程连接</a> · <a href="#微信交流群">微信交流群</a> · <a href="README.en.md">English</a> · <a href="README.ko.md">한국어</a></p>

<img width="90%" src="../imgs/hero-desktop-phone.png" alt="Codex Desktop 中同一项目下的多个 Agent 会话与 Diff 审查面板，右下角是手机上打开的同一个会话">

</div>

## 赞助

<details open>
<summary>点击收起</summary>

<table>
<tr>
<td width="180"><a href="https://vibeapi.cc/sign-up?aff=AOYp"><img src="../imgs/sponsors/vibeapi.jpg" alt="VibeAPI" width="160"></a></td>
<td>感谢 <b>VibeAPI</b> 赞助本项目！VibeAPI 主要面向重度开发者与团队，提供主流 AI 模型统一接入。主打 Codex 与 Claude 系列，坚持自建号池可溯源。首流响应极速，SLA 稳定性达 99.9%，缓存命中率高达 95%+。提供 7×24 小时人工技术支持，全面支持对公开票与企业合作。<a href="https://vibeapi.cc/sign-up?aff=AOYp">点此前往薅赛博鸡蛋</a></td>
</tr>
</table>
</details>

<a id="快速开始"></a>

## 快速开始

macOS 和 Windows 上，通过 `boft launch` 启动官方 Codex Desktop 或通过 `boft web` 打开浏览器时，BOFT CLI 也会启动常驻托盘。托盘可重新打开启动选择页；静默启动不会创建主窗口。详见[独立 Web 与启动方式](../product/standalone-web.md)。

**方式一：npm**（macOS / Windows / Linux）

```bash
npm install -g @liberseek/boft-cli
boft          # 启动 Codex Desktop
boft web      # 启动 Web 并在浏览器中打开
boft stop     # 停止 BOFT CLI 的全部后台服务
```

**方式二：安装包**（macOS / Windows / Linux）

从 [Releases](https://github.com/LIBERSEEK/BOFT-CLI/releases) 下载对应平台的安装包；Linux 使用 `.tar.gz` 压缩包，见 [Linux 说明](../platforms/linux/linux.zh-CN.md#压缩包)。Web 端：安装后运行 `boft web`，或在本地访问 http://127.0.0.1:4400。

> Linux 支持 x64 / ARM64，详见 [Linux 说明](../platforms/linux/linux.zh-CN.md)。

系统显示名称为 **BOFT CLI**；Windows 开始菜单入口为 **BOFT CLI** 和 **BOFT CLI console**，升级时会移除旧的 BOFT 快捷方式。命令仍为 `boft`，应用身份和用户数据目录保持不变。macOS 应用元数据使用 **BOFT CLI**，文件名仍为 **BOFT.app**，兼容原位更新和手动覆盖安装；Finder 中也可能显示该文件名。

运行 `boft update` 可在终端检查并准备升级到最新版本。有更新时请先退出 Codex Desktop；准备完成后由后台更新器安装并重新启动 BOFT CLI。已是最新版本时直接退出。

运行 `boft stop` 停止全部后台服务。用 npm 覆盖安装前，请先运行 `boft stop`。

<details>
<summary>安装问题排查</summary>

**BOFT CLI 启动失败，或 Codex 打开了但没有 BOFT CLI 功能**

运行 `boft console`（Windows：开始菜单 →“BOFT CLI console”），打开本地控制台 `http://127.0.0.1:4399/`。可以查看上次启动失败的原因、Codex Desktop 版本、Host Runtime 日志，并在 Codex 未运行时更新。安装包正常启动时不打开控制台；启动失败时才在浏览器打开。终端启动时会输出访问地址。`codexhost console` 仍可作为兼容别名使用。

**macOS：首次打开提示「应用无法验证」**

```bash
xattr -dr com.apple.quarantine /Applications/BOFT.app
```

**Windows：使用绿色解压版 Codex Desktop**

1. 将 `CODEXHOST_INSTALL_ROOT` 设置为 Codex Desktop 的解压目录：

   ```powershell
   [Environment]::SetEnvironmentVariable("CODEXHOST_INSTALL_ROOT", "D:\CodexPortable", "User")
   ```

2. 完全退出运行中的 Codex Desktop 与 `boft` 进程（必要时检查托盘或任务管理器），重新打开终端，再运行 `boft`。`codexhost` 仍可作为兼容别名使用。

   > BOFT CLI 会自动从 `AppxManifest.xml`、`resources/app.asar` 或 `package.json` 读取版本信息。控制台总览页面将显示 Desktop 版本、来源（`绿色便携版` 或 `MSIX 已注册包`）与安装路径。

</details>

### 功能介绍

<table>
  <tr>
    <td width="33%" valign="top">
      <p><strong>Diff 审查面板</strong><br /><sub>每轮改动自动汇总，点「审核」查看完整 Diff</sub></p>
      <img src="../imgs/highlight-diff-review.png" alt="对话中的改动汇总卡片与右侧审查面板中的 Diff">
    </td>
    <td width="33%" valign="top">
      <p><strong>从任意消息 Fork</strong><br /><sub>在当前工作空间，或新建 Worktree 并行开发</sub></p>
      <img src="../imgs/highlight-fork-worktree.png" alt="从消息创建分支的菜单：在此工作空间或新工作树中创建分支">
    </td>
    <td width="33%" valign="top">
      <p><strong>Subagent 可见</strong><br /><sub>每个 Subagent 有独立图标，可在右侧查看完整对话</sub></p>
      <img src="../imgs/highlight-subagent.png" alt="主对话中显示 4 个 Subagent 的状态，右侧打开其中一个的完整对话">
    </td>
  </tr>
</table>

<details>
<summary>更多：工具细节、用量、账号导入、图表渲染</summary>

<table>
  <tr>
    <td width="50%" valign="top">
      <p><strong>工具调用与思考过程</strong><br /><sub>每次编辑、命令、思考都可展开查看细节</sub></p>
      <img src="../imgs/highlight-tool-details.png" alt="展开编辑记录后显示新建文件的 Diff">
    </td>
    <td width="50%" valign="top">
      <p><strong>用量一目了然</strong><br /><sub>缓存命中率、费用估算、上下文占用实时显示</sub></p>
      <img src="../imgs/highlight-usage.png" alt="用量浮层：上下文、缓存命中率、缓存读写、Token 总数、费用估算">
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p><strong>账号一键导入</strong><br /><sub>本机已登录的 Codex、Grok 凭证一键复制给 Pi，额度实时可见</sub></p>
      <img src="../imgs/highlight-account-import.png" alt="账号设置页：账号的 5 小时与 7 天剩余额度，以及已导入 Pi 的账号">
    </td>
    <td width="50%" valign="top">
      <p><strong>比终端更好看</strong><br /><sub>左：Codex Desktop + Pi，Mermaid 图表直接渲染；右：Pi TUI，只能看到源码</sub></p>
      <img src="../imgs/codex-vs-pi-agent-tui.png" alt="Pi + Codex Desktop 与 Pi Agent TUI 的 Mermaid 图表可视化渲染对比">
    </td>
  </tr>
</table>

</details>

<details>
<summary>各 Agent 功能支持情况</summary>

| 能力 | <a href="https://pi.dev/"><img alt="Pi" src="https://img.shields.io/badge/-000000?logo=pi&logoColor=white" /></a> | <a href="https://github.com/can1357/oh-my-pi"><img alt="Oh My Pi" src="../imgs/harness-icon-omp-v5.svg" /></a> | <a href="https://code.claude.com/docs/en/quickstart"><img alt="Claude Code" src="https://img.shields.io/badge/-D97757?logo=claudecode&logoColor=white" /></a> | <a href="https://opencode.ai/docs/"><img alt="OpenCode" src="../imgs/harness-icon-opencode.svg" /></a> | <a href="https://grok.com/"><img alt="Grok" src="https://img.shields.io/badge/-000000?logo=x&logoColor=white" /></a> | <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DeepSeek Harness" src="https://img.shields.io/badge/-4D6BFE?logo=deepseek&logoColor=white" /></a> | <a href="https://antigravity.google/product/antigravity-cli"><img alt="AGY" src="../imgs/harness-icon-agy.svg" /></a> | <a href="https://www.codebuddy.cn/home/"><img alt="CodeBuddy" src="../imgs/harness-icon-codebuddy.svg" width="24" height="24" /></a> | <a href="https://www.workbuddy.ai/docs/workbuddy/Quickstart"><img alt="WorkBuddy" src="../../packages/adapters/workbuddy/assets/icon.svg" width="24" height="24" /></a> | <a href="https://cursor.com/docs/cli/overview"><img alt="Cursor" src="../imgs/harness-icon-cursor.svg" /></a> | <a href="https://hermes-agent.nousresearch.com/docs"><img alt="Hermes" src="../imgs/harness-icon-hermes.svg" /></a> | <a href="https://qoder.com/cli"><img alt="Qoder" src="../../packages/adapters/qoder/assets/icon.svg" width="28" height="28" /></a> | <a href="../harnesses/copilot/copilot-harness-integration.md"><img alt="Copilot" src="../../packages/adapters/copilot/assets/icon.png" width="28" height="28" /></a> | <a href="https://github.com/QwenLM/qwen-code"><img alt="Qwen Code" src="../../packages/adapters/qwen-code/assets/icon.svg" width="28" height="28" /></a> | <a href="../harnesses/devin/devin-cli-acp-integration.md"><img alt="Devin" src="../../packages/adapters/devin/assets/icon.svg" width="28" height="28" /></a> |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 流式回复 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 工具状态 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Edit Diff | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ |
| 提问 / 取消 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — / ✅ |
| Model / Thinking 选择 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ / — | ✅ / ◐ |
| 工具审批 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 权限模式 | — | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Agent 间任务协作 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ |
| Usage | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | ✅ | ✅ | — |
| Fork | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ◐ |
| 上下文压缩 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ | — | ✅ | ✅ | ✅ | — | — |
| 斜杠命令 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | — |
| 修订上一条消息 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | ◐ |

Devin：◐ 表示有条件支持或仍待原生验证。Thinking 依赖原生公布的选择器；Fork 和消息修订依赖协商成功的 revert 扩展，且仅支持同一工作区。已实现接收委派，但完整委派尚未验证。Thinking 与历史操作仍需登录后的真实原生验收，详见[集成文档](../harnesses/devin/devin-cli-acp-integration.md)。

</details>

<a id="多-agent-分工"></a>

<a id="跨-agent-协作"></a>

## 多个 Agent 互相分工

在[群聊](../architecture/multi-harness-group-chat.md)中，Agent 和自定义角色可以共享群记忆，并用 `@提及` 交接任务。通过[跨 Harness 交接](../architecture/cross-harness-handoff.md)可以把选定的对话上下文交给另一个 Agent。通过[远程节点](../product/multi-remote-peers.md)配对 Host 后，可以跨机器委派任务，并在发起会话中收到结果。

在输入框输入 `#`，选一个 Agent，把一件独立的事交给它：

> 让 `claude-code` 独立审查这次修改，并指出兼容性风险。
>
> 让 `pi` 调查这个测试为什么偶发失败。
>
> 让 `#omp` 实现这个功能，我继续整理文档。
>
> 让 `#opencode` 在独立 Thread 中验证这个修复，并运行相关测试。

每个被委派的任务都是目标 Agent 的一个独立原生会话，出现在会话列表里，随时可以打开查看或接着聊。任务做完，结果会回到发起它的会话。

<table>
  <tr>
    <td width="50%" valign="top">
      <p><strong>多个 Agent 并行</strong><br /><sub>各自独立会话，互不打扰</sub></p>
      <img src="../product/images/multi-agent-parallel-sessions.png" alt="多个 Agent 的委派会话在侧边栏中并行运行">
    </td>
    <td width="50%" valign="top">
      <p><strong>做完自动汇报</strong><br /><sub>委派任务结束后通知发起的会话</sub></p>
      <img src="../product/images/multi-agent-completion-notice.png" alt="委派任务完成后在发起会话中显示的通知">
    </td>
  </tr>
</table>

**给开发者**：终端脚本、Claude Desktop、常驻 bot 等本机程序，也能通过 `boft delegate` / `boft thread` 命令或 MCP 给这些 Agent 派任务、等结果，详见[外部客户端](../architecture/external-clients.md)。

<details>
<summary><h3 id="远程连接-harness">进阶：在本机界面里用另一台机器上的 Agent</h3></summary>

在本机 Codex Desktop 中使用被控机器上的 Harness，任务在被控机器执行，界面仍在本地。两端需安装相同版本的 BOFT CLI。

| 被控机器 | 连接方式 |
| --- | --- |
| macOS / Linux | [SSH 远程](#ssh-远程) |
| Windows | [Remote Control 远程](#remote-control-远程实验)（实验） |

#### SSH 远程

前提：已在 Codex Desktop「设置 → 连接 → SSH」中添加被控机器。客户端支持 macOS / Linux / Windows。

<div align="center">
  <img width="70%" src="../imgs/remote-ssh-connections.png" alt="Codex Desktop 设置 → 连接 → SSH 页面中已添加的 SSH 连接">
</div>

1. 在被控机器上安装并启动：

   ```bash
   npm install -g @liberseek/boft-cli
   boft remote install
   boft remote start
   boft remote status
   ```

2. 在本地通过 boft 启动 Codex Desktop，打开 SSH 工作区。
3. 在输入框的 Agent / Model 选择器中选择目标 Harness。

[SSH 配置、诊断与卸载 →](../platforms/remote/remote-ssh-host.zh-CN.md)

#### Remote Control 远程（实验）

复用 Codex Desktop 官方 Remote Control 的配对与认证，在另一台电脑上使用 Windows 上的 Agent。

前提：官方 Remote Control 已能正常运行 Codex 任务。不新增公网服务或端口，Agent 凭据只保留在 Windows 上。

[Remote Control 配置、传输边界与诊断 →](../platforms/remote/remote-control-host.zh-CN.md)

</details>

<a id="加入交流群"></a>
<a id="微信交流群"></a>

## 微信交流群

<table align="center">
  <tr>
    <td>
      <strong>微信交流群</strong><br />
      <sub>扫码添加微信（备注“BOFT CLI”），我们会邀请你加入交流群。</sub>
      <ul>
        <li><sub>安装问题可以加群询问</sub></li>
        <li><sub>功能建议与反馈</sub></li>
        <li><sub>开发问题讨论</sub></li>
        <li><sub>Bug 问题建议提交 <strong>issue</strong></sub></li>
      </ul>
      <sub><strong>欢迎一起贡献~ </strong></sub>
    </td>
    <td align="center">
      <img width="230" alt="微信二维码" src="../imgs/wechat-contact-qrcode.jpg" />
    </td>
  </tr>
</table>

<details>
<summary><h3>架构与开发</h3></summary>

#### 怎么做的

多数「多 Agent 客户端」会自己重做一套聊天界面，再用统一协议接入不同 Agent。CodexHost 的做法不同：

- **Desktop 侧**：通过 CDP / Electron Inspector 增强官方 Codex Desktop，不重做聊天界面，也不修改官方安装包
- **协议侧**：通过 CLI Shim 接入官方 app-server，原生 Codex 请求原样转发，不受影响
- **Agent 侧**：优先使用各自的原生接口（Pi 走 RPC，Claude Code 走 Agent SDK），没有原生接口的通过 [ACP](https://agentclientprotocol.com/) 接入；流式输出、工具状态、Diff、审批和提问统一投影到 Codex Desktop 的原生界面
- **编排侧**：委派任务在目标 Agent 中作为独立的原生会话运行，发起方可以选择等待结果或让它在后台运行
- **Web 侧**：Desktop 与 Web 连接同一个后台 Host，会话、审批和提问只有一份，两边看到的是同一个状态

#### 开发

提交 Issue 或 PR 前可阅读[贡献说明](../../CONTRIBUTING.md)；PR 标题标签、简短 CI 结果和发布前校验见[仓库维护自动化](../operations/repository-maintenance.md)。

环境要求：官方 Codex Desktop、Node.js 22.19+ 或 24、Rust。

```bash
git clone https://github.com/LIBERSEEK/BOFT-CLI
cd BOFT-CLI
npm ci
npm start
```

如果所在网络无法访问 `download.qoder.com`（Qoder CN 为 `static.qoder.com.cn`），Qoder SDK 的 `postinstall` 下载运行时会导致 `npm ci` 失败，可改用 `QODER_SKIP_DOWNLOAD=1 npm ci`（PowerShell：`$env:QODER_SKIP_DOWNLOAD=1; npm ci`）。CodexHost 启动的是本机已安装的 CLI（Qoder 为 `qodercli`，Qoder CN 为 `qoderclicn`），不依赖 SDK 自带的运行时；使用哪个 Qoder Harness，就需要先安装对应的 CLI。

可用 `npm start 0.12.0` 指定当前源码的运行版本，也支持 `0.13.0-rc.1` 等预发布版本。Host 状态、控制台版本和更新检查中的当前版本统一使用这个值。不传参数时仍为 `<仓库版本>-dev`；构建一次后，可用 `npm start 0.12.0 -- --no-build` 复用构建产物。参数只对本次启动生效，不修改版本文件、不发布 npm 包。源码安装仍不具备发行包的自更新资源；远程 npm 安装下载的是该版本已发布的包，不是本地源码。

#### 运行架构

以 Pi 为例。从左到右是一次请求的调用链：Desktop → 公共层 → Pi 插件 → 原生进程。

<div align="center">
  <img width="100%" src="../imgs/pi-runtime-architecture.png" alt="以 Pi 为例的运行架构：Desktop 到公共层，再到 Pi 插件和原生进程">
</div>

#### 新增 Harness

主要实现插件的 Manifest、工厂、Adapter、Session 及原生通信与转换逻辑。当前 Renderer 仍有静态接线，完整 Desktop 接入还需单独处理。
新增 Harness 时，可以让编码 Agent 使用仓库内的 [codexhost-add-harness Skill](../../.agents/skills/codexhost-add-harness/SKILL.md)。它说明了插件结构、公共 Adapter 接口、能力实现与测试要求。

</details>

## 鸣谢

- 感谢 [LINUX DO](https://linux.do/) 社区一直以来的支持。
- 感谢 [Paseo](https://github.com/getpaseo/paseo) 项目在多 Harness 接入思路与架构设计方面带来的启发与参考。

## 贡献者

感谢所有为 CodexHost 做出贡献的开发者。

<a href="https://github.com/BytePioneer-AI/codex-host/graphs/contributors">
  <img alt="CodexHost 贡献者" src="https://contrib.rocks/image?repo=BytePioneer-AI/codex-host" />
</a>

## Star History

<a href="https://www.star-history.com/?repos=bytepioneer-ai%2Fcodex-host&type=date&legend=top-left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=bytepioneer-ai/codex-host&type=date&theme=dark&legend=top-left" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=bytepioneer-ai/codex-host&type=date&legend=top-left" />
    <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=bytepioneer-ai/codex-host&type=date&legend=top-left" />
  </picture>
</a>

## 许可证

本项目采用 [LGPL-3.0](../../LICENSE) 开源许可证。
