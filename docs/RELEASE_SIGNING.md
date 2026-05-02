# Release Signing

Generate release hash/signature:

```bash
npm run build
npm run release:sign -- dist/index.js
```

Optional signing key:

- Set `UNCAGD_RELEASE_PRIVATE_KEY` to a PEM private key path.
- Without key, the script still emits SHA256 checksums.

Artifacts are written to `release/`.
