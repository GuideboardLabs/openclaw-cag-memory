/**
 * Native plugin fallback surface.
 *
 * This plugin intentionally stays thin and delegates durable decision memory
 * behavior to the MCP server in this repository.
 */

export function register() {
  return {
    id: "uncagd",
    status: "ready",
    message: "Use MCP server command: uncagd start"
  };
}
