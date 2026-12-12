import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { harnessPermissionModeIdSchema } from "@codexhost/shared-contracts";
import { acpFixtureCommand } from "./acp-fixture.js";

import { GrokAcpTransport, type GrokTransportEvent } from "../src/acp-transport.js";

describe("Grok live ACP usage wire", () => {
  it.each([
    ["legacy", "grok-4.7"],
    ["legacy", "magpie/group/codex-grok"],
    ["legacy", "magpie/relay/Opus 5.5"],
    ["unified", "grok-4.7"],
    ["invalid", "grok-4.7"],
    ["rejected", "grok-4.7"],
  ])(
    "handles %s Model acknowledgments for %j without changing its CLI or ACP arguments",
    async (format, modelId) => {
      const root = await mkdtemp(path.join(os.tmpdir(), "grok-acp-usage-"));
      const command = path.join(root, "fixture.mjs");
      await writeFile(
        command,
        `#!${process.execPath}
import { createInterface } from 'node:readline';
const modelId = ${JSON.stringify(modelId)};
const format = ${JSON.stringify(format)};
if (process.argv[process.argv.indexOf('--model') + 1] !== modelId) throw new Error('Startup Model ID changed');
const send = (value) => process.stdout.write(JSON.stringify({jsonrpc:'2.0',...value})+'\\n');
createInterface({input:process.stdin}).on('line', line => {
 const request = JSON.parse(line);
 if(request.method==='initialize') send({id:request.id,result:{protocolVersion:1,agentCapabilities:{},authMethods:[]}});
 else if(request.method==='session/new') send({id:request.id,result:{sessionId:'fixture'}});
 else if(request.method==='_x.ai/session/usage' && request.params.sessionId==='fixture') send({id:request.id,result:{usage:{costUsdTicks:100000000}}});
 else if(request.method==='session/set_model') {
  const params = request.params;
  if (params.modelId !== modelId || params.reasoningEffort !== 'high' || params._meta?.contextWindow !== 500000) {
   throw new Error('Model configuration changed');
  }
  const state = {currentModelId:params.modelId};
  const acknowledgments = {
   legacy: {model:{Ok:params.modelId}},
   unified: {modelState:state},
   invalid: {modelState:{currentModelId:''}},
   rejected: {model:{Err:'rejected'},modelState:state},
  };
  const meta = acknowledgments[format];
  send({id:request.id,result:{_meta:meta}});
 }
 else if(request.method==='session/prompt') {
  const update = (sessionId, value) => send({method:'_x.ai/session_notification',params:{sessionId,update:value}});
  update('foreign', {sessionUpdate:'response_completed',usage:{output_tokens:999}});
  update('fixture', {sessionUpdate:'tool_call_delta_chunk',tool_index:0,arguments_delta:'{"command":'});
  update('fixture', {sessionUpdate:'response_completed',message_id:'request-one',usage:{input_tokens:80,output_tokens:20,cache_read_input_tokens:20,cache_creation_input_tokens:0,reasoning_tokens:5}});
  send({id:request.id,result:{stopReason:'end_turn'}});
 }
});
`,
        { mode: 0o755 },
      );
      const transport = new GrokAcpTransport({
        cwd: root,
        command: await acpFixtureCommand(command),
        environment: { HOME: root, GROK_HOME: root },
        commandTimeoutMs: 3000,
        closeTimeoutMs: 100,
      });
      try {
        await transport.open({
          kind: "create",
          permissionModeId: harnessPermissionModeIdSchema.parse("ask"),
          modelId,
        });
        expect(await transport.getUsage()).toEqual({ costUsdTicks: 100000000 });
        if (format === "invalid" || format === "rejected") {
          await expect(transport.setModel(modelId, "high", 500000)).rejects.toThrow(
            "rejected Model",
          );
          return;
        }
        await transport.setModel(modelId, "high", 500000);
        const events: GrokTransportEvent[] = [];
        await transport.runTurn(
          "fixture",
          (event) => events.push(event),
          async () => ({ outcome: { outcome: "cancelled" } }),
          async () => ({ outcome: "cancelled" }),
        );
        expect(events).toEqual([
          { type: "tool.input.delta", text: '{"command":' },
          {
            type: "response.completed",
            messageId: "request-one",
            usage: {
              input_tokens: 80,
              output_tokens: 20,
              cache_read_input_tokens: 20,
              cache_creation_input_tokens: 0,
              reasoning_tokens: 5,
            },
          },
        ]);
      } finally {
        await transport.close();
        await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
      }
    },
  );
});
