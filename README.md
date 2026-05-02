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

It complements RAG/code search and should not replace artifact retrieval.

## Tribute to cag-bench

unCAGd is built from the creator's own `cag-bench` project, which made this CAG methodology possible.
This repo is the practical OpenClaw MCP/skill implementation layer that grew out of that benchmark work.

Attribution:
- GitHub org: [GuideboardLabs](https://github.com/GuideboardLabs)
- Origin project: `cag-bench` (under GuideboardLabs)

## Runtime baseline

Recommended Node runtime: **Node 22 LTS**.

```bash
nvm install 22
nvm use 22
nvm alias default 22
```

This repo includes `.nvmrc` pinned to `22`.

## Install (repo-local)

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

## Install from ClawHub

ClawHub installs skills into OpenClaw workspace, not your shell CWD.
Expected location:

- `~/.openclaw/workspace/skills/uncagd`

Use this exact validation flow:

```bash
openclaw skills install uncagd
test -f ~/.openclaw/workspace/skills/uncagd/SKILL.md && echo "installed"
openclaw gateway restart
openclaw skills list | grep -i uncagd
```

Manual inspection:

```bash
sed -n '1,40p' ~/.openclaw/workspace/skills/uncagd/SKILL.md
```

After marketplace install, skill source may display as `openclaw-workspace`; this is expected.

Helper script:

```bash
./scripts/verify-clawhub-install.sh
```

## Local skill loading (repo checkout)

```bash
openclaw config set skills.load.extraDirs "[\"$HOME/openclaw-cag-memory/skills\"]"
openclaw config set skills.load.watch true
openclaw gateway restart
openclaw skills list | grep -i uncagd
```

## MCP registration

```bash
openclaw mcp set uncagd-memory "{\"command\":\"uncagd\",\"args\":[\"mcp\",\"serve\"],\"cwd\":\"$HOME/openclaw-cag-memory\"}"
openclaw mcp show uncagd-memory
```

## CLI

```bash
uncagd start
uncagd mcp serve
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

## Windows 11 via WSL2 (recommended)

Use WSL2 Ubuntu for OpenClaw + Node + MCP workflows.

1. Keep repo inside WSL filesystem.
Good: `~/openclaw-cag-memory`
Avoid: `/mnt/c/Users/<user>/openclaw-cag-memory`

2. Install prerequisites:

```bash
sudo apt update
sudo apt install -y curl git build-essential python3 make g++
```

3. Clean setup flow:

```bash
cd ~/openclaw-cag-memory
rm -rf node_modules package-lock.json
npm install
npm run build --if-present
npm test --if-present
```

4. Local CLI test:

```bash
npm link
command -v uncagd
uncagd --help
```

If `uncagd --help` fails with missing `commander`:

```bash
npm install commander
npm run build
npm link
```

## SSH/SCP Windows transfer note

Use forward slashes or quoted Windows paths:

```bash
scp openclaw-cag-memory.tar.gz sc@WINDOWS_IP:'C:/Users/sc/Downloads/openclaw-cag-memory.tar.gz'
```

Unpack inside WSL:

```bash
cp /mnt/c/Users/sc/Downloads/openclaw-cag-memory.tar.gz ~/
cd ~
tar -xzf openclaw-cag-memory.tar.gz
cd ~/openclaw-cag-memory
```

## Troubleshooting OpenClaw config drift

```bash
openclaw doctor --fix
openclaw doctor --repair
openclaw gateway restart
```

If config validation fails on stale keys (example `models.bedrockDiscovery`), remove unsupported keys from:

- `~/.openclaw/openclaw.json`

Then run:

```bash
openclaw doctor --fix
openclaw config validate
openclaw gateway restart
```

## Security notes

Do not place API keys in this repo or in `SKILL.md`.
Put provider keys in shell environment or secured OpenClaw config.

Example:

```bash
echo 'export NVIDIA_API_KEY="..."' >> ~/.bashrc
source ~/.bashrc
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
