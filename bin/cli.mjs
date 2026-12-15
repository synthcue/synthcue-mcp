#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_API_BASE, runBrowserDeviceAuth, verifyApiKey } from "../src/auth.mjs";
import {
  DEFAULT_MCP_URL,
  detectInstalledClients,
  getClientById,
  getClientSpecs,
  normalizeClientId,
} from "../src/clients.mjs";
import {
  readInstalledApiKey,
  removeJsonServer,
  removeTomlServer,
  upsertJsonServer,
  upsertTomlServer,
} from "../src/config.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf-8"));

function printHelp() {
  console.log(`SynthCue MCP Universal Installer v${pkg.version}

Usage:
  npx -y synthcue-mcp@latest install <client> [options]
  npx -y synthcue-mcp@latest status [client] [--config <path>]
  npx -y synthcue-mcp@latest uninstall <client> [--config <path>]
  npx -y synthcue-mcp@latest clients

Supported <client> targets:
  antigravity | claude-code | cursor | codex | claude-desktop
  windsurf | vscode | cline | roo-code | opencode | auto

Options:
  --config <path>    Override configuration file path
  --key <api_key>    Use an existing SynthCue API key (skips browser auth)
  --project          Write project-scoped config (cursor, claude-code, opencode)
  --name <name>      MCP server key name (default: synthcue)
  --no-open          Do not auto-open browser during authorization
  --api-url <url>    Override SynthCue API base URL (default: https://api.synthcue.com)
  -h, --help         Show this help message
  -v, --version      Print package version

Examples:
  npx -y synthcue-mcp@latest install antigravity
  npx -y synthcue-mcp@latest install antigravity --config ~/.gemini/antigravity/mcp_config.json
  npx -y synthcue-mcp@latest install cursor --project
  npx -y synthcue-mcp@latest install auto
`);
}

function parseArgs(argv) {
  const positional = [];
  const flags = {
    config: null,
    key: null,
    project: false,
    name: "synthcue",
    noOpen: false,
    apiUrl: DEFAULT_API_BASE,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") flags.help = true;
    else if (arg === "-v" || arg === "--version") flags.version = true;
    else if (arg === "--project") flags.project = true;
    else if (arg === "--no-open") flags.noOpen = true;
    else if (arg === "--config" && argv[i + 1]) flags.config = argv[++i];
    else if (arg.startsWith("--config=")) flags.config = arg.slice("--config=".length);
    else if (arg === "--key" && argv[i + 1]) flags.key = argv[++i];
    else if (arg.startsWith("--key=")) flags.key = arg.slice("--key=".length);
    else if (arg === "--name" && argv[i + 1]) flags.name = argv[++i];
    else if (arg.startsWith("--name=")) flags.name = arg.slice("--name=".length);
    else if (arg === "--api-url" && argv[i + 1]) flags.apiUrl = argv[++i];
    else if (arg.startsWith("--api-url=")) flags.apiUrl = arg.slice("--api-url=".length);
    else if (!arg.startsWith("-")) positional.push(arg);
  }

  return { positional, flags };
}

function resolveTargetSpecs(rawTarget, flags) {
  const norm = normalizeClientId(rawTarget || "auto");
  if (!norm) {
    throw new Error(
      `Unknown client "${rawTarget}". Run \`npx synthcue-mcp clients\` to see supported targets.`
    );
  }
  if (norm === "auto") {
    const detected = detectInstalledClients();
    if (detected.length === 0) {
      throw new Error(
        "No supported AI agent config directories detected automatically. Specify a client explicitly, e.g.: npx -y synthcue-mcp@latest install antigravity"
      );
    }
    return detected;
  }
  const spec = getClientById(norm);
  return [spec];
}

function writeClientConfig(spec, { apiKey, serverName, mcpUrl, configOverride, project }) {
  const targetPath = configOverride
    ? path.resolve(configOverride)
    : spec.resolvePath({ project });

  // Use native `claude mcp add` if installing claude-code without custom --config and CLI exists
  if (spec.supportsNativeCli && !configOverride && !project) {
    const check = spawnSync("claude", ["--version"], { stdio: "ignore" });
    if (check.status === 0) {
      const addRes = spawnSync(
        "claude",
        [
          "mcp",
          "add",
          "--transport",
          "http",
          serverName,
          mcpUrl,
          "--header",
          `Authorization: Bearer ${apiKey}`,
        ],
        { stdio: "pipe", encoding: "utf-8" }
      );
      if (addRes.status === 0) {
        return { filePath: "claude mcp add (native CLI)", backupPath: null };
      }
    }
  }

  if (spec.format === "toml") {
    const sectionText = spec.buildTomlSection(serverName, apiKey, mcpUrl);
    return upsertTomlServer({ filePath: targetPath, serverName, sectionText });
  }

  const entry = spec.buildEntry(apiKey, mcpUrl);
  return upsertJsonServer({
    filePath: targetPath,
    rootKey: spec.rootKey,
    serverName,
    entry,
  });
}

async function cmdInstall(rawTarget, flags) {
  const targets = resolveTargetSpecs(rawTarget, flags);
  if (flags.config && targets.length > 1) {
    throw new Error("--config can only be used when installing a single target client.");
  }

  const apiBase = flags.apiUrl.replace(/\/+$/, "");
  const mcpUrl = `${apiBase}/mcp`;

  let apiKey = flags.key || process.env.SYNTHCUE_API_KEY || null;
  let authMeta = null;

  if (!apiKey) {
    const clientLabel = targets.length === 1 ? targets[0].id : "auto";
    authMeta = await runBrowserDeviceAuth({
      client: clientLabel,
      apiBase,
      noOpen: flags.noOpen,
    });
    apiKey = authMeta.apiKey;
  }

  const verified = await verifyApiKey({ apiKey, apiBase });
  if (!verified.ok) {
    throw new Error(
      `API key verification failed (HTTP ${verified.status}). Check your key at https://app.synthcue.com/keys.`
    );
  }

  console.log("");
  for (const spec of targets) {
    const res = writeClientConfig(spec, {
      apiKey,
      serverName: flags.name,
      mcpUrl: apiBase === DEFAULT_API_BASE ? DEFAULT_MCP_URL : mcpUrl,
      configOverride: flags.config,
      project: flags.project,
    });
    console.log(`[OK] Configured ${spec.label}`);
    console.log(`     Config:  ${res.filePath}`);
    if (res.backupPath) console.log(`     Backup:  ${res.backupPath}`);
    console.log(`     Next:    ${spec.reloadHint}`);
  }

  console.log("");
  console.log("Connection Verified:");
  if (authMeta?.email) console.log(`  Account:   ${authMeta.email} (${verified.tier})`);
  else console.log(`  Plan:      ${verified.tier}`);
  if (typeof verified.balanceUsd === "number") {
    console.log(
      `  Balance:   $${verified.balanceUsd.toFixed(4)} (~${Number(verified.estimatedCharsRemaining || 0).toLocaleString()} chars)`
    );
  }
  if (typeof authMeta?.spendCapUsd === "number") {
    console.log(`  Spend Cap: $${authMeta.spendCapUsd.toFixed(2)} / min`);
  }
  console.log("  Endpoint:  https://api.synthcue.com/mcp");
  console.log("  Tools:     generate_speech, render_timeline, dub_srt, list_voices, estimate_tts, get_balance");
  console.log("");
}

async function cmdStatus(rawTarget, flags) {
  const specs = rawTarget ? resolveTargetSpecs(rawTarget, flags) : getClientSpecs();
  const apiBase = flags.apiUrl.replace(/\/+$/, "");

  let foundAny = false;
  for (const spec of specs) {
    const filePath = flags.config ? path.resolve(flags.config) : spec.resolvePath({ project: flags.project });
    const key = readInstalledApiKey({
      filePath,
      format: spec.format,
      rootKey: spec.rootKey,
      serverName: flags.name,
    });
    if (!key) continue;
    foundAny = true;
    const verified = await verifyApiKey({ apiKey: key, apiBase });
    const state = verified.ok
      ? `LIVE (${verified.tier}, $${Number(verified.balanceUsd || 0).toFixed(4)})`
      : `INVALID (HTTP ${verified.status})`;
    console.log(`${spec.id.padEnd(16)} ${state.padEnd(28)} ${filePath}`);
  }

  if (!foundAny) {
    console.log("SynthCue MCP is not installed in any checked client config.");
    console.log("Run: npx -y synthcue-mcp@latest install <client>");
  }
}

function cmdUninstall(rawTarget, flags) {
  if (!rawTarget) {
    throw new Error("Specify a client to uninstall, e.g.: npx synthcue-mcp uninstall antigravity");
  }
  const targets = resolveTargetSpecs(rawTarget, flags);
  for (const spec of targets) {
    const filePath = flags.config ? path.resolve(flags.config) : spec.resolvePath({ project: flags.project });
    const res =
      spec.format === "toml"
        ? removeTomlServer({ filePath, serverName: flags.name })
        : removeJsonServer({ filePath, rootKey: spec.rootKey, serverName: flags.name });
    if (res.removed) {
      console.log(`[OK] Removed "${flags.name}" from ${spec.label} (${filePath})`);
    } else {
      console.log(`[--] "${flags.name}" not found in ${spec.label} (${filePath})`);
    }
  }
}

function cmdClients() {
  const specs = getClientSpecs();
  const detectedIds = new Set(detectInstalledClients().map((c) => c.id));
  console.log("Supported AI Agents:\n");
  for (const spec of specs) {
    const mark = detectedIds.has(spec.id) ? "[detected]" : "          ";
    console.log(`  ${spec.id.padEnd(15)} ${mark}  ${spec.label} -> ${spec.resolvePath()}`);
  }
  console.log("\nInstall any agent with: npx -y synthcue-mcp@latest install <client>");
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  if (flags.version) {
    console.log(pkg.version);
    return;
  }
  if (flags.help || positional.length === 0) {
    printHelp();
    return;
  }

  const [command, target] = positional;
  if (command === "install") {
    await cmdInstall(target || "auto", flags);
  } else if (command === "status") {
    await cmdStatus(target, flags);
  } else if (command === "uninstall" || command === "remove") {
    cmdUninstall(target, flags);
  } else if (command === "clients" || command === "list") {
    cmdClients();
  } else {
    throw new Error(`Unknown command "${command}". Run \`npx synthcue-mcp --help\`.`);
  }
}

main().catch((err) => {
  console.error(`\n[ERROR] ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
