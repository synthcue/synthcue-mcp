# SynthCue Remote MCP Server

Official **Streamable HTTP Remote MCP Server** (`https://api.synthcue.com/mcp`) for [SynthCue](https://synthcue.com) — programmable TTS API with broadcast `-14 LUFS` audio mastering, `@remotion/captions`, Partial Scene Cache timelines (`$0.00` on unchanged scenes), and SRT dubbing at **$3.50 / 1M characters**.

Compatible with **Claude Code**, **OpenAI Codex CLI**, **Google Antigravity**, **Cursor**, and **Windsurf** (MCP protocol versions `2025-03-26` and `2025-06-18`).

> Start free with **28,500 characters (~30 minutes of narration)** — no credit card required at [app.synthcue.com](https://app.synthcue.com).

## Quick Connect

### Claude Code
```bash
claude mcp add --transport http synthcue https://api.synthcue.com/mcp \
  --header "Authorization: Bearer YOUR_SYNTHCUE_API_KEY"
```

### OpenAI Codex CLI
```bash
export SYNTHCUE_API_KEY="YOUR_SYNTHCUE_API_KEY"
codex mcp add synthcue \
  --url https://api.synthcue.com/mcp \
  --bearer-token-env-var SYNTHCUE_API_KEY
```

### Google Antigravity (`~/.gemini/config/mcp_config.json`)
```json
{
  "mcpServers": {
    "synthcue": {
      "url": "https://api.synthcue.com/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_SYNTHCUE_API_KEY"
      }
    }
  }
}
```

### Cursor / Windsurf (`~/.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "synthcue": {
      "url": "https://api.synthcue.com/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_SYNTHCUE_API_KEY"
      }
    }
  }
}
```

## Available MCP Tools (6)

1. `list_voices(lang?, gender?, grade?)` — 46 commercial-safe voices across 10 languages + 6 Studio Blends
2. `estimate_tts(text, speed?)` — Free (`$0.00`) pre-flight character, cost, and duration check
3. `get_balance()` — Remaining USD credit balance, 12-month rolling expiry, and estimated characters
4. `generate_speech(text, voice?, lang?, speed?, format?, include_srt?)` — `-14 LUFS` audio + `.srt` + `.ass` + `@remotion/captions`
5. `render_timeline(scenes, fps?, format?, lufs_target?)` — Multi-scene storyboard with Partial Scene Cache (`$0.00` on unchanged scenes) + `timeline.json`
6. `dub_srt(srt_content, voice?, lang?, fit_mode?, max_speed?, format?)` — Timeline-matched SRT dubbing with `strict_speedup`

## Official MCP Registry Publishing

```bash
mcp-publisher validate
mcp-publisher login github
mcp-publisher publish
```

## License

MIT — [SynthCue](https://synthcue.com)
