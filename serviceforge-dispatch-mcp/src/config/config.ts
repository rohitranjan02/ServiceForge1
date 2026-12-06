const DEFAULT_BASE_URL = "http://localhost:8080";
const DEFAULT_TIMEOUT_MS = 5_000;

export interface Config {
  baseUrl: string;
  timeoutMs: number;
}

export function getConfig(environment: NodeJS.ProcessEnv = process.env): Config {
  const baseUrl = (environment.SERVICEFORGE_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(baseUrl);
  } catch {
    throw new Error("SERVICEFORGE_BASE_URL must be an absolute HTTP or HTTPS URL");
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("SERVICEFORGE_BASE_URL must use HTTP or HTTPS");
  }

  return { baseUrl, timeoutMs: DEFAULT_TIMEOUT_MS };
}
