# SynthCue MCP — 1-Click Universal Installer

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-synthcue-synthcue-mcp-9ba8dbfc/badge.svg)](https://www.tensorblock.co/mcp/servers/github-synthcue-synthcue-mcp-9ba8dbfc)

Connect **SynthCue Programmable Audio** (`-14 LUFS` broadcast audio, `@remotion/captions`, `.srt`/`.ass` subtitles, Partial Scene Cache, and SRT dubbing) to **any AI coding agent** in 15 seconds — zero manual JSON/TOML editing, 1-click browser authorization with per-minute Spend Caps.

[![Watch 45s SynthCue Pipeline Demo](https://synthcue.com/media/synthcue-demo-poster.webp)](https://synthcue.com/#demo)

## 1-Click AI Agent Prompt

Paste this directly into **Google Antigravity, Claude Code, Cursor, Codex CLI, Windsurf, VS Code, Cline, Roo Code, or OpenCode**:

> Help me install SynthCue MCP: `npx -y synthcue-mcp@latest install antigravity`. If View raw config shows a different configuration file, add `--config` with that file path. Guide me through authorization.

*(Replace `antigravity` with `claude-code`, `cursor`, `codex`, `claude-desktop`, `windsurf`, `vscode`, `cline`, `roo-code`, `opencode`, or `auto`.)*

## Terminal Quickstart

```bash
# Auto-detect installed AI agents and authorize in 1 click via browser
npx -y synthcue-mcp@latest install auto

# Or target a specific AI agent
npx -y synthcue-mcp@latest install antigravity
npx -y synthcue-mcp@latest install claude-code
npx -y synthcue-mcp@latest install cursor
npx -y synthcue-mcp@latest install codex
npx -y synthcue-mcp@latest install claude-desktop
npx -y synthcue-mcp@latest install windsurf
npx -y synthcue-mcp@latest install vscode
npx -y synthcue-mcp@latest install cline
npx -y synthcue-mcp@latest install roo-code
npx -y synthcue-mcp@latest install opencode
```

### Useful Commands & Flags

```bash
# List all supported AI agents & auto-detected config paths
npx -y synthcue-mcp@latest clients

# Verify installed MCP credentials & check live credit balance
npx -y synthcue-mcp@latest status

# Override config path or pass an existing API key
npx -y synthcue-mcp@latest install antigravity --config ~/.gemini/antigravity/mcp_config.json
npx -y synthcue-mcp@latest install cursor --key sc_live_...

# Cleanly remove only the synthcue entry (leaves all other MCP servers untouched)
npx -y synthcue-mcp@latest uninstall antigravity
```

## Available Remote MCP Tools (`https://api.synthcue.com/mcp`)

| Tool | Description |
| --- | --- |
| `generate_speech` | Synthesize speech + word timestamps + `.srt` + `.ass` + `@remotion/captions` + `-14 LUFS` |
| `render_timeline` | Multi-scene narration with `$0.00` Partial Scene Cache and frame-accurate timings |
| `dub_srt` | Dub any `.srt` file across 10 languages with `strict_speedup` timing fit |
| `list_voices` | List all 46 studio voices + 6 Studio Blends across 10 languages |
| `estimate_tts` | Preview exact character count & USD cost (`$0.00`) before billing |
| `get_balance` | Check remaining credit balance, tier, and validity window |

## Security & Safety
- **Zero manual key copy-paste:** Uses short-lived one-time browser device authorization (`https://app.synthcue.com/cli-auth`).
- **Automatic `.bak` backup:** Always backs up existing config files before merging and only touches the `synthcue` server entry.
- **Spend Cap Protection:** Every MCP key ships with a configurable per-minute Spend Cap (`$1.00/min` default) to prevent runaway agent loops.
- **Zero dependencies:** Pure Node.js `>=18` ESM.

## Links
- Studio & Free Trial (28,500+ free chars, no card required): https://app.synthcue.com
- API & MCP Docs: https://synthcue.com/docs
- Official MCP Registry: `com.synthcue/mcp`
