import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { MemoryStore } from "../memory/store.js";
import { registerTools } from "./tools.js";

export async function startMcpServer(): Promise<void> {
  const store = new MemoryStore();

  const server = new McpServer({
    name: "uncagd-memory",
    version: "1.0.0"
  });

  registerTools(server, store);

  const transport = new StdioServerTransport();
  await server.connect(transport);

  const shutdown = () => {
    try {
      store.close();
    } finally {
      process.exit(0);
    }
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
