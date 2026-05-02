import { startMcpServer } from "./mcp/server.js";

if (import.meta.url === `file://${process.argv[1]}`) {
  startMcpServer().catch((error) => {
    const message = error instanceof Error ? error.stack ?? error.message : String(error);
    console.error(message);
    process.exit(1);
  });
}

export { startMcpServer };
export { MemoryStore } from "./memory/store.js";
export * from "./memory/types.js";
