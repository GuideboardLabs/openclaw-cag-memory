# unCAGd

Validated decision memory for OpenClaw.

- Technical repo/package family: `openclaw-cag-memory`
- npm package: `@uncagd/openclaw-cag-memory`
- CLI: `uncagd`
- MCP server: `uncagd-memory`
- OpenClaw skill: `uncagd`

## Tagline

unCAGd: validated decision memory for OpenClaw tools and skills.

## Positioning

unCAGd gives OpenClaw durable, validated project memory without forking OpenClaw.
It remembers architectural decisions, naming conventions, constraints, and workflow commitments, then retrieves only relevant validated decisions when agents or skills need them.

It is designed to complement RAG/code search, not replace artifact retrieval.

## Why this split

- Technical naming (`openclaw-cag-memory`) preserves discoverability and install clarity.
- Product naming (`unCAGd`) gives user-facing identity for docs, skill UX, and CLI usage.

## Install

```bash
npm install
npm run build
npm test
```

`node_modules/` is intentionally not committed. After cloning, each user runs `npm install` to materialize dependencies from `package-lock.json`.

## OpenClaw integration

Example MCP + skill config:

- [examples/openclaw-config.example.json](/home/sc/openclaw-cag-memory/examples/openclaw-config.example.json)

Example native plugin fallback config:

- [examples/openclaw-plugin-config.example.json](/home/sc/openclaw-cag-memory/examples/openclaw-plugin-config.example.json)

Skill files:

- [SKILL.md](/home/sc/openclaw-cag-memory/skills/uncagd/SKILL.md)
- [_meta.json](/home/sc/openclaw-cag-memory/skills/uncagd/_meta.json)

## CLI

```bash
uncagd start
uncagd list --project PROJECT_ID
uncagd export --project PROJECT_ID --format json
uncagd export --project PROJECT_ID --format memory_md
uncagd import --project PROJECT_ID --file ./MEMORY.md --format memory_md
uncagd validate MEMORY_ID --source manual
uncagd reject MEMORY_ID --reason "obsolete"
uncagd compress --project PROJECT_ID --older-than-days 14 --max-items 10
uncagd resolve --project PROJECT_ID --statement "Use X" --kind architecture --strategy create_candidate
uncagd review --project PROJECT_ID
```

## Stable MCP contract

- [contracts/mcp-contract.v1.json](/home/sc/openclaw-cag-memory/contracts/mcp-contract.v1.json)

Verification:

```bash
npm run contract:verify
```

## Security and release

- [docs/SECURITY_AUDIT.md](/home/sc/openclaw-cag-memory/docs/SECURITY_AUDIT.md)
- [docs/RELEASE_SIGNING.md](/home/sc/openclaw-cag-memory/docs/RELEASE_SIGNING.md)
- [docs/MCP_CONTRACT.md](/home/sc/openclaw-cag-memory/docs/MCP_CONTRACT.md)

Commands:

```bash
npm run security:audit
npm run audit:deps
npm run release:sign -- dist/index.js
```
