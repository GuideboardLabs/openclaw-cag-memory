# Demo Session: openclaw-plugin-demo

1. User: "Start project `openclaw-plugin-demo`. Use TypeScript and SQLite for the MCP server."
2. Agent calls `cag.capture_candidate` with that decision.
3. Tool returns a candidate memory id.
4. User: "Yes, remember that."
5. Agent calls `cag.validate_memory` with source `{ "type": "user", "ref": "explicit approval" }`.
6. Later task: "Add the retrieval tool."
7. Agent calls `cag.retrieve` with `projectId=openclaw-plugin-demo`, query about retrieval tool, `k=5`.
8. Tool returns validated architecture decision (TypeScript + SQLite) with provenance.
9. Agent implements retrieval respecting the stored decision.
