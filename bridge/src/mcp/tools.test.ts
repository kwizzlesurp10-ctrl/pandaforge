import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { CommandArgs, CommandName } from "@pandaforge/core/protocol";
import { bus, type BusEvent } from "../bus";
import type { Driver } from "../drivers/types";
import { PANDAFORGE_THINK_PROMPT, createMcpServer } from "./tools";

function mockDriver() {
  const calls: { cmd: CommandName; args: unknown }[] = [];
  const driver: Driver = {
    mode: "launch",
    async start() {},
    async close() {},
    async exec<C extends CommandName>(cmd: C, args: CommandArgs[C]) {
      calls.push({ cmd, args });
      if (cmd === "snapshot") {
        return { url: "https://example.com", title: "Example", text: "- link \"More\" [ref=@e1]", tree: { role: "root", tag: "body" }, refCount: 1, truncated: false };
      }
      return { ok: true };
    },
    info() {
      return { connected: true };
    },
  };
  return { driver, calls };
}

async function connectPair(opts?: { stateless?: boolean }) {
  const { driver, calls } = mockDriver();
  const server = createMcpServer(driver, opts);
  const client = new Client({ name: "test-client", version: "0.1.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return {
    server,
    client,
    calls,
    async close() {
      await Promise.all([client.close(), server.close()]);
    },
  };
}

test("registers think tool, pandaforge-think prompt, and thought schema parameter", async () => {
  const { client, close } = await connectPair();
  try {
    assert.match(client.getInstructions() ?? "", /Think-Before-Act/);

    const { tools } = await client.listTools();
    const thinkTool = tools.find((t) => t.name === "think");
    assert.ok(thinkTool, "think tool should be registered");
    assert.equal("thought" in (thinkTool.inputSchema.properties ?? {}), false, "think should not wrap itself with thought");

    const snapshotTool = tools.find((t) => t.name === "snapshot");
    assert.ok(snapshotTool?.inputSchema.properties && "thought" in snapshotTool.inputSchema.properties);

    const { prompts } = await client.listPrompts();
    assert.ok(prompts.some((p) => p.name === "pandaforge-think"), "pandaforge-think prompt should be registered");

    const promptRes = await client.getPrompt({ name: "pandaforge-think", arguments: { task: "Verify login flow" } });
    assert.equal(promptRes.messages.length, 1);
    assert.equal(promptRes.messages[0].content.type, "text");
    if (promptRes.messages[0].content.type === "text") {
      assert.ok(promptRes.messages[0].content.text.includes(PANDAFORGE_THINK_PROMPT));
      assert.ok(promptRes.messages[0].content.text.includes("Task:\nVerify login flow"));
    }
  } finally {
    await close();
  }
});

test("stateless mode preserves url injection for page tools and skips url on think", async () => {
  const { client, close } = await connectPair({ stateless: true });
  try {
    const { tools } = await client.listTools();
    const snapshotTool = tools.find((t) => t.name === "snapshot");
    const thinkTool = tools.find((t) => t.name === "think");
    const navigateTool = tools.find((t) => t.name === "navigate");
    assert.ok(snapshotTool?.inputSchema.properties && "url" in snapshotTool.inputSchema.properties);
    assert.ok(snapshotTool?.inputSchema.properties && "thought" in snapshotTool.inputSchema.properties);
    assert.equal("url" in (thinkTool?.inputSchema.properties ?? {}), false);
    assert.equal("thought" in (navigateTool?.inputSchema.properties ?? {}), true);
  } finally {
    await close();
  }
});

test("think tool publishes reasoning to bus and inline thought is stripped before driver.exec", async () => {
  const { client, calls, close } = await connectPair();
  const events: BusEvent[] = [];
  const onEvent = (ev: BusEvent) => events.push(ev);
  bus.on("event", onEvent);
  try {
    const thinkRes = await client.callTool({
      name: "think",
      arguments: {
        state: "tab 1 on example.com, no snapshot yet",
        intent: "take interactive snapshot",
        targetCheck: "http URL, no restricted scheme",
        risk: "read-only",
        verificationPlan: "confirm @e1 ref returned",
      },
    });
    assert.equal(thinkRes.isError, undefined);
    const thinkEvent = events.find((e) => e.topic === "log" && String((e.data as any)?.msg).includes("🧠 [think]"));
    assert.ok(thinkEvent, "think call should publish 🧠 [think] log event");
    assert.match(String((thinkEvent.data as any).msg), /intent=take interactive snapshot/);

    await client.callTool({
      name: "snapshot",
      arguments: {
        interactiveOnly: true,
        thought: "Need fresh @eN refs on example.com before clicking.",
      },
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].cmd, "snapshot");
    assert.deepEqual(calls[0].args, { interactiveOnly: true });

    const snapEvent = events.find((e) => e.topic === "log" && String((e.data as any)?.msg).includes("🧠 [snapshot]"));
    assert.ok(snapEvent, "inline thought should publish 🧠 [snapshot] log event");
    assert.match(String((snapEvent.data as any).msg), /Need fresh @eN refs/);
  } finally {
    bus.off("event", onEvent);
    await close();
  }
});
