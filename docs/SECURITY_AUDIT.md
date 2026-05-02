# Security Audit Workflow

Run local audit checks:

```bash
npm run security:audit
```

The audit enforces:

- No unexpected network imports in `src/`, `skills/`, or `plugin/`.
- No uncontrolled command execution surfaces outside validation adapters.

Also run dependency audit:

```bash
npm audit --omit=dev
```

Both checks are expected for v1.0 release readiness.
