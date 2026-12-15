import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { getClientById, normalizeClientId } from "../src/clients.mjs";
import {
  readInstalledApiKey,
  removeJsonServer,
  removeTomlServer,
  upsertJsonServer,
  upsertTomlServer,
} from "../src/config.mjs";

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "synthcue-mcp-test-"));
}

describe("synthcue-mcp client registry & config mergers", () => {
  it("normalizes all supported client aliases", () => {
    assert.equal(normalizeClientId("antigravity"), "antigravity");
    assert.equal(normalizeClientId("agy"), "antigravity");
    assert.equal(normalizeClientId("claude"), "claude-code");
    assert.equal(normalizeClientId("claude-code"), "claude-code");
    assert.equal(normalizeClientId("claude-desktop"), "claude-desktop");
    assert.equal(normalizeClientId("codex"), "codex");
    assert.equal(normalizeClientId("cursor"), "cursor");
    assert.equal(normalizeClientId("windsurf"), "windsurf");
    assert.equal(normalizeClientId("copilot"), "vscode");
    assert.equal(normalizeClientId("cline"), "cline");
    assert.equal(normalizeClientId("roo"), "roo-code");
    assert.equal(normalizeClientId("opencode"), "opencode");
    assert.equal(normalizeClientId("auto"), "auto");
    assert.equal(normalizeClientId("unknown-tool"), null);
  });

  it("merges Antigravity serverUrl config without overwriting existing MCP servers and creates .bak", () => {
    const tmp = makeTempDir();
    const cfgPath = path.join(tmp, "mcp_config.json");
    fs.writeFileSync(
      cfgPath,
      JSON.stringify({ mcpServers: { existing: { serverUrl: "https://example.com/mcp" } } }, null, 2)
    );

    const spec = getClientById("antigravity");
    const entry = spec.buildEntry("sc_live_testkey_1234567890");
    assert.equal(entry.serverUrl, "https://api.synthcue.com/mcp");
    assert.equal(entry.headers.Authorization, "Bearer sc_live_testkey_1234567890");

    const res = upsertJsonServer({
      filePath: cfgPath,
      rootKey: spec.rootKey,
      serverName: "synthcue",
      entry,
    });
    assert.ok(res.backupPath && fs.existsSync(res.backupPath));

    const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf-8"));
    assert.equal(parsed.mcpServers.existing.serverUrl, "https://example.com/mcp");
    assert.equal(parsed.mcpServers.synthcue.serverUrl, "https://api.synthcue.com/mcp");
    assert.equal(
      readInstalledApiKey({
        filePath: cfgPath,
        format: "json",
        rootKey: spec.rootKey,
        serverName: "synthcue",
      }),
      "sc_live_testkey_1234567890"
    );

    const removed = removeJsonServer({
      filePath: cfgPath,
      rootKey: spec.rootKey,
      serverName: "synthcue",
    });
    assert.equal(removed.removed, true);
    const afterRemove = JSON.parse(fs.readFileSync(cfgPath, "utf-8"));
    assert.equal(afterRemove.mcpServers.synthcue, undefined);
    assert.equal(afterRemove.mcpServers.existing.serverUrl, "https://example.com/mcp");
  });

  it("uses exact schema keys for VS Code, OpenCode, Windsurf, and Claude Desktop", () => {
    const key = "sc_live_schema_9999999999";
    const vscode = getClientById("vscode");
    assert.equal(vscode.rootKey, "servers");
    assert.equal(vscode.buildEntry(key).type, "http");

    const opencode = getClientById("opencode");
    assert.equal(opencode.rootKey, "mcp");
    assert.equal(opencode.buildEntry(key).type, "remote");
    assert.equal(opencode.buildEntry(key).enabled, true);

    const windsurf = getClientById("windsurf");
    assert.equal(windsurf.buildEntry(key).serverUrl, "https://api.synthcue.com/mcp");

    const desktop = getClientById("claude-desktop");
    assert.equal(desktop.buildEntry(key).command, "npx");
    assert.ok(desktop.buildEntry(key).args.includes("mcp-remote"));
  });

  it("merges and removes Codex TOML [mcp_servers.synthcue] while preserving other sections", () => {
    const tmp = makeTempDir();
    const tomlPath = path.join(tmp, "config.toml");
    fs.writeFileSync(
      tomlPath,
      `model = "o3"\n\n[mcp_servers.other]\nurl = "https://other.example/mcp"\n`
    );

    const spec = getClientById("codex");
    const sectionText = spec.buildTomlSection("synthcue", "sc_live_codex_1111111111");
    upsertTomlServer({ filePath: tomlPath, serverName: "synthcue", sectionText });

    const written = fs.readFileSync(tomlPath, "utf-8");
    assert.ok(written.includes('model = "o3"'));
    assert.ok(written.includes("[mcp_servers.other]"));
    assert.ok(written.includes("[mcp_servers.synthcue]"));
    assert.equal(
      readInstalledApiKey({
        filePath: tomlPath,
        format: "toml",
        rootKey: "mcp_servers",
        serverName: "synthcue",
      }),
      "sc_live_codex_1111111111"
    );

    // Idempotent update replaces existing section without duplicating
    const updatedText = spec.buildTomlSection("synthcue", "sc_live_codex_2222222222");
    upsertTomlServer({ filePath: tomlPath, serverName: "synthcue", sectionText: updatedText });
    const updated = fs.readFileSync(tomlPath, "utf-8");
    assert.equal(updated.match(/\[mcp_servers\.synthcue\]/g)?.length, 1);
    assert.ok(updated.includes("sc_live_codex_2222222222"));

    const removed = removeTomlServer({ filePath: tomlPath, serverName: "synthcue" });
    assert.equal(removed.removed, true);
    const finalToml = fs.readFileSync(tomlPath, "utf-8");
    assert.ok(!finalToml.includes("[mcp_servers.synthcue]"));
    assert.ok(finalToml.includes("[mcp_servers.other]"));
  });
});
