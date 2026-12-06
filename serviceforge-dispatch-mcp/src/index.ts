import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { getConfig } from "./config/config.js";
import { ServiceForgeApiClient } from "./clients/serviceforge-api-client.js";
import { createServer } from "./server.js";

async function main(): Promise<void> {
  const config = getConfig();
  const server = createServer(new ServiceForgeApiClient(config.baseUrl, config.timeoutMs));
  await server.connect(new StdioServerTransport());
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown startup error.";
  console.error(`ServiceForge MCP server failed to start: ${message}`);
  process.exitCode = 1;
});
