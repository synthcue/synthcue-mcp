# SynthCue — Programmable Audio Engine Skill

Use SynthCue (`https://api.synthcue.com`) to generate broadcast-mastered (-14 LUFS) narration, frame-accurate timelines, `@remotion/captions` JSON, `.srt`, and `.ass` karaoke subtitles directly from Claude Code, OpenAI Codex CLI, Google Antigravity, Cursor, Windsurf, Remotion, fframes, and FFmpeg.

## Quick Connect (Remote Streamable HTTP MCP)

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
Or in `~/.codex/config.toml`:
```toml
[mcp_servers.synthcue]
url = "https://api.synthcue.com/mcp"
bearer_token_env_var = "SYNTHCUE_API_KEY"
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

## Available MCP Tools
1. `list_voices(lang?, gender?, grade?)` — Browse SynthCue Neural Engine (`synthcue-v1`) voices across 10 languages, Studio presets (`saas_narrator`, `tech_tutorial`, `youtube_hook`), and blend syntax (`af_heart:0.7+bf_emma:0.3`).
2. `estimate_tts(text, speed?)` — Free ($0) pre-flight check for character count, USD cost, and estimated duration.
3. `get_balance()` — Check remaining USD balance (valid 12 months, extended on any top-up) before running batch renders.
4. `generate_speech(text, voice?, lang?, speed?, format?, include_srt?)` — Single-clip narration + signed URLs (`audio_url`, `srt_url`, `ass_url`, `captions_url`).
5. `render_timeline(scenes, fps?, format?, lufs_target?)` — Multi-scene storyboard into 1 master track + `timeline.json` (`start_frame`, `duration_frames`, `total_frames`) + Partial Scene Cache (editing 1 scene out of 12 costs $0 for the 11 unchanged scenes).
6. `dub_srt(srt_content, voice?, lang?, fit_mode?, max_speed?, format?)` — Timeline-matched SRT dubbing with `strict_speedup` and `overflow_warnings[]`.

## Remotion Workflow (Frame-Accurate Audio + Captions)

1. Call `render_timeline` with your `scenes[]` and project `fps` (e.g. `30` or `60`).
2. Download the master audio and caption files into `public/audio/`:
   ```bash
   curl -sL "<audio_url>" -o public/audio/master.mp3
   curl -sL "<timeline_url>" -o public/audio/timeline.json
   curl -sL "<captions_url>" -o public/audio/captions.json
   ```
3. Set your Remotion `<Composition>` duration directly from `timeline.total_frames` (or `Math.ceil(duration_sec * fps) + paddingFrames`).
4. Pass `captions.json` straight into `@remotion/captions` (`createTikTokStyleCaptions`) — timestamps are already in integer milliseconds with leading spaces preserved.

## FFmpeg / fframes Workflow (SRT Dubbing & Karaoke Burn-In)

Mux a dubbed track onto a silent video:
```bash
ffmpeg -i video.mp4 -i dub.mp3 -c:v copy -c:a aac -shortest out.mp4
```

Burn word-by-word karaoke captions from `ass_url`:
```bash
curl -sL "<ass_url>" -o captions.ass
ffmpeg -i out.mp4 -vf "ass=captions.ass" -c:a copy out_captioned.mp4
```

## Agent Best Practices (Save Credits & Context Window)
- **Split by scene:** Prefer `render_timeline` with individual `scenes[]` instead of one giant 5,000-char block so Partial Scene Cache gives you free $0 re-renders when tweaking a single line.
- **Check `overflow_warnings`:** When calling `dub_srt`, if a cue appears in `overflow_warnings[]`, tighten that cue's text and re-run.
- **Never dump huge captions into chat:** For scripts > 150 words, SynthCue omits inline `words[]` and returns signed `captions_url` / `srt_url` — download them directly via `curl`.
- **OpenAI SDK Drop-In:** Point `base_url="https://api.synthcue.com/v1"` in any OpenAI client to use `POST /v1/audio/speech` with zero code changes.
