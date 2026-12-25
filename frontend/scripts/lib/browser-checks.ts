import { execFileSync, type ExecFileSyncOptionsWithStringEncoding } from "node:child_process";
import { randomUUID, randomBytes } from "node:crypto";
import path from "node:path";

const workspace = path.resolve(__dirname, "../../..");
const server = path.join(workspace, "server");

export function localBaseUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Browser checks require a local HTTP(S) origin.");
  }
  if (!["http:", "https:"].includes(url.protocol)
      || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Browser checks require a local HTTP(S) origin without credentials, path, query or fragment.");
  }
  return url.origin;
}

export function screenshotDirectory(app: string, override?: string) {
  return path.resolve(workspace, override || `runtime/${app}-checks/screenshots`);
}

export function createTestAccount(app: string, environment: NodeJS.ProcessEnv = process.env) {
  const email = `${app}-check-${randomUUID()}@example.test`;
  const password = randomBytes(24).toString("base64url");
  const prefix = app.toUpperCase();
  return {
    email,
    password,
    env: { ...environment, [`${prefix}_TEST_EMAIL`]: email, [`${prefix}_TEST_PASSWORD`]: password },
  };
}

type Execute = (file: string, args: string[], options: ExecFileSyncOptionsWithStringEncoding) => string;

export function createDjangoShell(env: NodeJS.ProcessEnv, execute: Execute = execFileSync) {
  return (code: string) => execute(path.join(server, ".venv/bin/python"), ["manage.py", "shell", "--no-imports", "-c", code], {
    cwd: server, env, encoding: "utf8", timeout: 60000,
  }).trim();
}

export async function closeBrowserAndCleanup(browser?: { close(): Promise<void> }, cleanup?: () => unknown) {
  try {
    if (browser) await browser.close();
  } finally {
    if (cleanup) await cleanup();
  }
}
