import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const DEFAULT_MCP_URL = "https://api.synthcue.com/mcp";

function getHome(env = process.env) {
  return env.SYNTHCUE_TEST_HOME || os.homedir();
}

function getPlatform(env = process.env) {
  return env.SYNTHCUE_TEST_PLATFORM || process.platform;
}

function getAppData(home, env = process.env) {
  return env.APPDATA || path.join(home, "AppData", "Roaming");
}

function vscodeGlobalStorageDir(home, platform, env = process.env) {
  if (platform === "darwin") {
    return path.join(home, "Library", "Application Support", "Code", "User", "globalStorage");
  }
  if (platform === "win32") {
    return path.join(getAppData(home, env), "Code", "User", "globalStorage");
  }
  return path.join(home, ".config", "Code", "User", "globalStorage");
}

function firstExistingOrDefault(paths) {
  for (const p of paths) {
    if (fs.existsSync(p)) return p;
  }
  for (const p of paths) {
    if (fs.existsSync(path.dirname(p))) return p;
  }
  return paths[0];
}

export const CLIENT_ALIASES = {
  antigravity: "antigravity",
  agy: "antigravity",
  "google-antigravity": "antigravity",
  "claude-code": "claude-code",
  claude: "claude-code",
  "claude-desktop": "claude-desktop",
  "claude_desktop": "claude-desktop",
  codex: "codex",
  "codex-cli": "codex",
  "openai-codex": "codex",
  cursor: "cursor",
  windsurf: "windsurf",
  vscode: "vscode",
  "vs-code": "vscode",
  copilot: "vscode",
  cline: "cline",
  "roo-code": "roo-code",
  roo: "roo-code",
  opencode: "opencode",
  auto: "auto",
};

export function normalizeClientId(raw) {
  if (!raw) return null;
  return CLIENT_ALIASES[String(raw).trim().toLowerCase()] || null;
}

export function getClientSpecs({ cwd = process.cwd(), env = process.env } = {}) {
  const home = getHome(env);
  const platform = getPlatform(env);
  const vsStorage = vscodeGlobalStorageDir(home, platform, env);

  const claudeDesktopPath =
    platform === "darwin"
      ? path.join(home, "Library", "Application Support", "Claude", "claude_desktop_config.json")
      : platform === "win32"
        ? path.join(getAppData(home, env), "Claude", "claude_desktop_config.json")
        : path.join(home, ".config", "Claude", "claude_desktop_config.json");

  return [
    {
      id: "antigravity",
      label: "Google Antigravity",
      format: "json",
      rootKey: "mcpServers",
      resolvePath: () =>
        firstExistingOrDefault([
          path.join(home, ".gemini", "antigravity", "mcp_config.json"),
          path.join(home, ".gemini", "config", "mcp_config.json"),
        ]),
      detectDirs: [path.join(home, ".gemini", "antigravity"), path.join(home, ".gemini", "config")],
      buildEntry: (apiKey, mcpUrl = DEFAULT_MCP_URL) => ({
        serverUrl: mcpUrl,
        headers: { Authorization: `Bearer ${apiKey}` },
      }),
      reloadHint: "Reload MCP servers in Antigravity (MCP panel -> Refresh).",
    },
    {
      id: "claude-code",
      label: "Claude Code",
      format: "json",
      rootKey: "mcpServers",
      supportsNativeCli: true,
      resolvePath: ({ project } = {}) =>
        project ? path.join(cwd, ".mcp.json") : path.join(home, ".claude.json"),
      detectDirs: [path.join(home, ".claude"), path.join(home, ".claude.json")],
      buildEntry: (apiKey, mcpUrl = DEFAULT_MCP_URL) => ({
        type: "http",
        url: mcpUrl,
        headers: { Authorization: `Bearer ${apiKey}` },
      }),
      reloadHint: "Run `claude mcp list` or start a new Claude Code session.",
    },
    {
      id: "cursor",
      label: "Cursor",
      format: "json",
      rootKey: "mcpServers",
      resolvePath: ({ project } = {}) =>
        project ? path.join(cwd, ".cursor", "mcp.json") : path.join(home, ".cursor", "mcp.json"),
      detectDirs: [path.join(home, ".cursor")],
      buildEntry: (apiKey, mcpUrl = DEFAULT_MCP_URL) => ({
        url: mcpUrl,
        headers: { Authorization: `Bearer ${apiKey}` },
      }),
      reloadHint: "Open Cursor Settings -> Tools & MCP -> refresh SynthCue.",
    },
    {
      id: "codex",
      label: "OpenAI Codex CLI",
      format: "toml",
      rootKey: "mcp_servers",
      resolvePath: () => path.join(home, ".codex", "config.toml"),
      detectDirs: [path.join(home, ".codex")],
      buildTomlSection: (serverName, apiKey, mcpUrl = DEFAULT_MCP_URL) =>
        [
          `[mcp_servers.${serverName}]`,
          `url = "${mcpUrl}"`,
          `http_headers = { Authorization = "Bearer ${apiKey}" }`,
        ].join("\n"),
      reloadHint: "Start a new `codex` session (or run `codex mcp list`).",
    },
    {
      id: "claude-desktop",
      label: "Claude Desktop",
      format: "json",
      rootKey: "mcpServers",
      resolvePath: () => claudeDesktopPath,
      detectDirs: [path.dirname(claudeDesktopPath)],
      buildEntry: (apiKey, mcpUrl = DEFAULT_MCP_URL) => ({
        command: "npx",
        args: ["-y", "mcp-remote", mcpUrl, "--header", `Authorization: Bearer ${apiKey}`],
      }),
      reloadHint: "Quit and reopen Claude Desktop to load SynthCue MCP.",
    },
    {
      id: "windsurf",
      label: "Windsurf",
      format: "json",
      rootKey: "mcpServers",
      resolvePath: () => path.join(home, ".codeium", "windsurf", "mcp_config.json"),
      detectDirs: [path.join(home, ".codeium", "windsurf")],
      buildEntry: (apiKey, mcpUrl = DEFAULT_MCP_URL) => ({
        serverUrl: mcpUrl,
        headers: { Authorization: `Bearer ${apiKey}` },
      }),
      reloadHint: "Reload Windsurf MCP plugins from Cascade settings.",
    },
    {
      id: "vscode",
      label: "VS Code (GitHub Copilot)",
      format: "json",
      rootKey: "servers",
      resolvePath: () => path.join(cwd, ".vscode", "mcp.json"),
      detectDirs: [path.join(cwd, ".vscode")],
      buildEntry: (apiKey, mcpUrl = DEFAULT_MCP_URL) => ({
        type: "http",
        url: mcpUrl,
        headers: { Authorization: `Bearer ${apiKey}` },
      }),
      reloadHint: "Reload VS Code window (`Developer: Reload Window`) and start the MCP server.",
    },
    {
      id: "cline",
      label: "Cline",
      format: "json",
      rootKey: "mcpServers",
      resolvePath: () =>
        path.join(vsStorage, "saoudrizwan.claude-dev", "settings", "cline_mcp_settings.json"),
      detectDirs: [path.join(vsStorage, "saoudrizwan.claude-dev")],
      buildEntry: (apiKey, mcpUrl = DEFAULT_MCP_URL) => ({
        type: "streamableHttp",
        url: mcpUrl,
        headers: { Authorization: `Bearer ${apiKey}` },
      }),
      reloadHint: "Open Cline -> MCP Servers to confirm SynthCue is active.",
    },
    {
      id: "roo-code",
      label: "Roo Code",
      format: "json",
      rootKey: "mcpServers",
      resolvePath: () =>
        path.join(vsStorage, "rooveterinaryinc.roo-cline", "settings", "mcp_settings.json"),
      detectDirs: [path.join(vsStorage, "rooveterinaryinc.roo-cline")],
      buildEntry: (apiKey, mcpUrl = DEFAULT_MCP_URL) => ({
        type: "streamableHttp",
        url: mcpUrl,
        headers: { Authorization: `Bearer ${apiKey}` },
      }),
      reloadHint: "Open Roo Code -> MCP Servers to confirm SynthCue is active.",
    },
    {
      id: "opencode",
      label: "OpenCode",
      format: "json",
      rootKey: "mcp",
      resolvePath: ({ project } = {}) =>
        project
          ? path.join(cwd, "opencode.json")
          : path.join(home, ".config", "opencode", "opencode.json"),
      detectDirs: [path.join(home, ".config", "opencode")],
      buildEntry: (apiKey, mcpUrl = DEFAULT_MCP_URL) => ({
        type: "remote",
        url: mcpUrl,
        headers: { Authorization: `Bearer ${apiKey}` },
        enabled: true,
      }),
      reloadHint: "Restart OpenCode to load SynthCue MCP tools.",
    },
  ];
}

export function getClientById(id, opts) {
  const norm = normalizeClientId(id);
  if (!norm || norm === "auto") return null;
  return getClientSpecs(opts).find((c) => c.id === norm) || null;
}

export function detectInstalledClients(opts) {
  return getClientSpecs(opts).filter((spec) =>
    spec.detectDirs.some((d) => fs.existsSync(d))
  );
}
