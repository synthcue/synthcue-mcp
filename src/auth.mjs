import { spawn } from "node:child_process";
import os from "node:os";

export const DEFAULT_API_BASE = "https://api.synthcue.com";

export function openBrowser(url) {
  try {
    let cmd;
    let args;
    if (process.platform === "darwin") {
      cmd = "open";
      args = [url];
    } else if (process.platform === "win32") {
      cmd = "cmd";
      args = ["/c", "start", "", url];
    } else {
      cmd = "xdg-open";
      args = [url];
    }
    const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
    child.unref();
    return true;
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runBrowserDeviceAuth({
  client,
  apiBase = DEFAULT_API_BASE,
  noOpen = false,
  log = console.log,
}) {
  const base = apiBase.replace(/\/+$/, "");
  const startRes = await fetch(`${base}/v1/cli-auth/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client,
      hostname: os.hostname(),
    }),
  });
  if (!startRes.ok) {
    const errText = await startRes.text().catch(() => "");
    throw new Error(`Could not start authorization (HTTP ${startRes.status}): ${errText}`);
  }

  const started = await startRes.json();
  const pollIntervalMs = Math.max(1500, Number(started.interval || 2) * 1000);
  const deadlineMs = Date.now() + Number(started.expires_in || 600) * 1000;

  log("");
  log("============================================================");
  log("  SynthCue MCP Browser Authorization");
  log("============================================================");
  log(`  USER_CODE:        ${started.user_code}`);
  log(`  VERIFICATION_URL: ${started.verification_uri_complete}`);
  log("============================================================");
  log("  1. Open the URL above in your browser (sign in if needed).");
  log(`  2. Confirm code ${started.user_code} and click "Authorize & Connect MCP".`);
  log("  3. Waiting for approval (up to 10 minutes)...");
  log("");

  if (!noOpen) {
    openBrowser(started.verification_uri_complete);
  }

  while (Date.now() < deadlineMs) {
    await sleep(pollIntervalMs);
    const pollRes = await fetch(`${base}/v1/cli-auth/poll`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_code: started.device_code }),
    });

    if (pollRes.status === 410) {
      throw new Error("Authorization session expired. Run the install command again.");
    }
    if (!pollRes.ok) {
      continue;
    }

    const data = await pollRes.json();
    if (data.status === "pending") {
      continue;
    }
    if (data.status === "denied") {
      throw new Error("Authorization was canceled in the browser.");
    }
    if (data.status === "approved" && data.api_key) {
      return {
        apiKey: data.api_key,
        email: data.email,
        tier: data.tier,
        keyPrefix: data.key_prefix,
        spendCapUsd: data.spend_cap_per_min_usd,
      };
    }
  }

  throw new Error("Timed out waiting for browser authorization. Run the install command again.");
}

export async function verifyApiKey({ apiKey, apiBase = DEFAULT_API_BASE }) {
  const base = apiBase.replace(/\/+$/, "");
  const res = await fetch(`${base}/v1/balance`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) {
    return { ok: false, status: res.status };
  }
  const data = await res.json();
  return {
    ok: true,
    tier: data.tier,
    balanceUsd: data.balance_usd,
    estimatedCharsRemaining: data.estimated_chars_remaining,
  };
}
