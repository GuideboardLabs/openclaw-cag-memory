import type { MemorySourceType } from "./types.js";

export const SECRET_PATTERNS: RegExp[] = [
  /sk-[A-Za-z0-9_-]{20,}/g,
  /ghp_[A-Za-z0-9_]{20,}/g,
  /-----BEGIN [A-Z ]+PRIVATE KEY-----[\s\S]+?-----END [A-Z ]+PRIVATE KEY-----/g,
  /\b[A-Za-z0-9+/]{40,}={0,2}\b/g,
  /\bpassword\s*[:=]\s*\S+/gi,
  /\bapi[_-]?key\s*[:=]\s*\S+/gi,
  /\btoken\s*[:=]\s*\S+/gi,
  /\b[A-Z][A-Z0-9_]{2,}\s*=\s*[^\s]+/g
];

export function canPromote(sourceType: MemorySourceType): boolean {
  return sourceType !== "assistant_candidate";
}

export function containsSecretLike(text: string): boolean {
  return SECRET_PATTERNS.some((pattern) => pattern.test(text));
}

export function redactSecrets(text: string): string {
  let redacted = text;
  for (const pattern of SECRET_PATTERNS) {
    redacted = redacted.replace(pattern, "[REDACTED_SECRET]");
  }
  return redacted;
}

export function validateMemoryStatement(statement: string): { valid: true; statement: string } | { valid: false; reason: string } {
  if (!statement.trim()) {
    return { valid: false, reason: "Statement must not be empty" };
  }

  if (containsSecretLike(statement)) {
    return {
      valid: false,
      reason: "Statement appears to contain secret-like content and was rejected"
    };
  }

  return { valid: true, statement: redactSecrets(statement.trim()) };
}
