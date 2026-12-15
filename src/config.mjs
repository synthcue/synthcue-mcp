import fs from "node:fs";
import path from "node:path";

function ensureParentDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function backupIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const bakPath = `${filePath}.bak`;
  fs.copyFileSync(filePath, bakPath);
  return bakPath;
}

function secureChmod(filePath) {
  if (process.platform === "win32") return;
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {
    // Ignore permission errors on restricted filesystems
  }
}

export function upsertJsonServer({ filePath, rootKey, serverName, entry }) {
  ensureParentDir(filePath);
  let doc = {};
  if (fs.existsSync(filePath)) {
    const raw = fs.readFileSync(filePath, "utf-8").trim();
    if (raw) {
      try {
        doc = JSON.parse(raw);
      } catch (err) {
        throw new Error(
          `Existing config at ${filePath} is not valid JSON (${err.message}). Fix it or pass --config <path>.`
        );
      }
      if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
        throw new Error(`Existing config at ${filePath} must be a JSON object.`);
      }
    }
  }

  const backupPath = backupIfExists(filePath);
  const existingMap =
    doc[rootKey] && typeof doc[rootKey] === "object" && !Array.isArray(doc[rootKey])
      ? doc[rootKey]
      : {};

  doc[rootKey] = {
    ...existingMap,
    [serverName]: entry,
  };

  fs.writeFileSync(filePath, JSON.stringify(doc, null, 2) + "\n", "utf-8");
  secureChmod(filePath);
  return { filePath, backupPath };
}

export function removeJsonServer({ filePath, rootKey, serverName }) {
  if (!fs.existsSync(filePath)) return { removed: false, filePath };
  const raw = fs.readFileSync(filePath, "utf-8").trim();
  if (!raw) return { removed: false, filePath };
  const doc = JSON.parse(raw);
  if (!doc?.[rootKey] || !(serverName in doc[rootKey])) {
    return { removed: false, filePath };
  }
  const backupPath = backupIfExists(filePath);
  delete doc[rootKey][serverName];
  fs.writeFileSync(filePath, JSON.stringify(doc, null, 2) + "\n", "utf-8");
  secureChmod(filePath);
  return { removed: true, filePath, backupPath };
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function upsertTomlServer({ filePath, serverName, sectionText }) {
  ensureParentDir(filePath);
  let content = "";
  if (fs.existsSync(filePath)) {
    content = fs.readFileSync(filePath, "utf-8");
  }
  const backupPath = backupIfExists(filePath);
  const headerRe = new RegExp(
    `(^|\\n)\\[mcp_servers\\.${escapeRegExp(serverName)}\\][\\s\\S]*?(?=\\n\\[|$)`
  );

  let next;
  if (headerRe.test(content)) {
    next = content.replace(headerRe, (match, prefix) => `${prefix}${sectionText}`);
  } else {
    const trimmed = content.trimEnd();
    next = trimmed ? `${trimmed}\n\n${sectionText}\n` : `${sectionText}\n`;
  }

  if (!next.endsWith("\n")) next += "\n";
  fs.writeFileSync(filePath, next, "utf-8");
  secureChmod(filePath);
  return { filePath, backupPath };
}

export function removeTomlServer({ filePath, serverName }) {
  if (!fs.existsSync(filePath)) return { removed: false, filePath };
  const content = fs.readFileSync(filePath, "utf-8");
  const headerRe = new RegExp(
    `(^|\\n)\\[mcp_servers\\.${escapeRegExp(serverName)}\\][\\s\\S]*?(?=\\n\\[|$)`
  );
  if (!headerRe.test(content)) return { removed: false, filePath };
  const backupPath = backupIfExists(filePath);
  const next = content.replace(headerRe, "").replace(/\n{3,}/g, "\n\n").trim();
  fs.writeFileSync(filePath, next ? `${next}\n` : "", "utf-8");
  secureChmod(filePath);
  return { removed: true, filePath, backupPath };
}

export function readInstalledApiKey({ filePath, format, rootKey, serverName }) {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf-8");
  if (format === "toml") {
    const headerRe = new RegExp(
      `\\[mcp_servers\\.${escapeRegExp(serverName)}\\][\\s\\S]*?(?=\\n\\[|$)`
    );
    const match = raw.match(headerRe);
    if (!match) return null;
    const keyMatch = match[0].match(/Bearer\s+(sc_live_[a-zA-Z0-9_-]+)/);
    return keyMatch ? keyMatch[1] : null;
  }
  try {
    const doc = JSON.parse(raw);
    const entry = doc?.[rootKey]?.[serverName];
    if (!entry) return null;
    const authHeader = entry?.headers?.Authorization || entry?.headers?.authorization;
    if (typeof authHeader === "string") {
      const m = authHeader.match(/Bearer\s+(sc_live_[a-zA-Z0-9_-]+)/);
      if (m) return m[1];
    }
    if (Array.isArray(entry?.args)) {
      for (const arg of entry.args) {
        if (typeof arg === "string") {
          const m = arg.match(/Bearer\s+(sc_live_[a-zA-Z0-9_-]+)/);
          if (m) return m[1];
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}
