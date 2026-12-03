# Grok 计划审阅

Grok Build 通过 ACP Client 扩展方法 `_x.ai/exit_plan_mode` 或 `x.ai/exit_plan_mode` 发起计划审阅。Grok Adapter 将请求映射为 Host Question，Protocol Core 将其投影为 Codex Desktop 的 `item/tool/requestUserInput` 卡片。原生 `ask_user_question` 的接线见[提问文档](questions.md)。

## 计划确认

Grok 调用 `exit_plan_mode` 时，codexhost 展示独立的 **Review plan** 选择式确认，而不是普通工具的“允许一次”审批：

- 展示 Grok 提供的完整计划正文，不套用普通工具审批的描述截断。
- **Approve plan and exit plan mode（批准计划并退出规划）** 位于第一个选项，仅在计划正文非空时出现。Codex Desktop 单选会预选第一项，Enter / Continue 因此提交批准。
- **Stay in plan mode（保持规划）** 位于第二个选项，拒绝本次退出规划请求。无计划正文时只提供这一项。
- Desktop 提交的是选项 label。Host 把 JSON-RPC 成功回包（含 `error: null`）交给 `parseResponse` 映射成 `approve`，不得当成取消。Adapter 同时接受 `approve` 与该 label。
- Grok `ExitPlanModeExtResponse` 的字段是 `outcome`，不是 `approved`。批准返回 `{ outcome: "approved" }`；取消确认、缺少计划正文、或选择保持规划返回 `{ outcome: "cancelled" }`。未知 `outcome` 会被 Grok 当成 cancelled，模型会收到 “The user wants to revise the plan…”。
- Adapter 不读取 `planFilePath` 自行补全文案，也不会在无正文时批准退出。

确认文案目前使用英文，与 Claude Code 计划确认和其他 Adapter 固定交互文案保持一致。

## 所有权与投影

- `packages/adapters/grok/src/acp-transport.ts` 实现 ACP `Client.extMethod`，并在 initialize 时广告 Grok 原生交互能力。
- `packages/adapters/grok/src/grok-questions.ts` 处理原生提问。
- `packages/adapters/grok/src/grok-plan-review.ts` 将计划退出转换成封闭的 Host Question，并把经过验证的回答转换回 `{ outcome: "approved" | "cancelled" }`。
- 这两类交互都不是 ACP `requestPermission`，也不会写入普通工具审批的 `answers` 参数。

## 验证

定向回归覆盖方法识别、camelCase/snake_case 解析、接受/跳过/取消信封、无计划时禁止批准，以及未知扩展方法不挂起 Turn：

```sh
npx vitest run --config tests/vitest.config.js \
  packages/adapters/grok/test/grok-plan-review.test.ts \
  packages/adapters/grok/test/grok-adapter.test.ts
```
