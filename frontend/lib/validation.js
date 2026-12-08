/**
 * Client-side copy of the registration rules.
 * Keep in sync with backend/utils/validation.js so users see the same errors
 * before the request is sent.
 */

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_BYTES = 72;
export const PASSWORD_POLICY_TEXT =
  "Password must be 10-72 characters and include a lowercase letter, an uppercase letter, a digit and a special character (e.g. ! @ # $ % ^ & *).";

const EMAIL_MAX_LENGTH = 254;
const EMAIL_LOCAL_MAX_LENGTH = 64;
const LOCAL_PART_RE = /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+$/i;
const DOMAIN_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const TLD_RE = /^[a-z]{2,63}$/i;
const WHITESPACE_OR_CONTROL_RE = /[\s\u0000-\u001f\u007f]/;

const DISPOSABLE_DOMAINS = [
  "10minutemail.com",
  "20minutemail.com",
  "dispostable.com",
  "fakeinbox.com",
  "getnada.com",
  "guerrillamail.com",
  "maildrop.cc",
  "mailinator.com",
  "sharklasers.com",
  "temp-mail.org",
  "tempmail.com",
  "throwawaymail.com",
  "trashmail.com",
  "yopmail.com",
];

// Common fake/test local parts. `abc@gmail.com` is format-valid but treated as
// a placeholder, so new registrations must use a real address.
const PLACEHOLDER_LOCAL_PARTS = new Set([
  "abc", "abcd", "abc123", "xyz", "xyz123",
  "test", "test123", "testing", "tester", "tests",
  "example", "sample", "demo", "demo123", "dummy", "fake",
  "user", "user123", "username", "admin", "admin123", "administrator",
  "mail", "email", "temp", "temporary", "guest", "foo", "bar",
  "asdf", "qwerty", "no-reply", "noreply", "donotreply",
]);

const PLACEHOLDER_DOMAINS = new Set([
  "example.com", "example.org", "example.net",
  "test.com", "test.local", "localhost",
]);

const TYPO_DOMAINS = new Map([
  ["gmial.com", "gmail.com"],
  ["gmaill.com", "gmail.com"],
  ["gnail.com", "gmail.com"],
  ["gmail.con", "gmail.com"],
  ["gmail.cm", "gmail.com"],
  ["gmail.om", "gmail.com"],
  ["yaho.com", "yahoo.com"],
  ["yahooo.com", "yahoo.com"],
  ["hotmial.com", "hotmail.com"],
  ["outlok.com", "outlook.com"],
]);

const fail = (error, value = "") => ({ ok: false, value, error });

export function validateEmail(raw, { allowDisposable = false, allowPlaceholder = false } = {}) {
  const value = String(raw ?? "").trim().toLowerCase();

  if (!value) return fail("Email is required.", value);
  if (value.length > EMAIL_MAX_LENGTH) return fail("Email is too long (maximum 254 characters).", value);
  if (WHITESPACE_OR_CONTROL_RE.test(value))
    return fail("Enter a valid email address without spaces.", value);

  const at = value.lastIndexOf("@");
  if (at < 1 || at !== value.indexOf("@"))
    return fail("Enter a valid email address (e.g. name@example.com).", value);

  const local = value.slice(0, at);
  const domain = value.slice(at + 1);

  if (!local || !domain) return fail("Enter a valid email address (e.g. name@example.com).", value);
  if (local.length > EMAIL_LOCAL_MAX_LENGTH)
    return fail("The part before @ must be at most 64 characters.", value);
  if (local.startsWith(".") || local.endsWith(".") || local.includes(".."))
    return fail("Email cannot start/end with a dot or contain two dots in a row.", value);
  if (!LOCAL_PART_RE.test(local))
    return fail("Email contains characters that are not allowed.", value);

  if (domain.length > 253 || !domain.includes("."))
    return fail("Enter a valid email domain (e.g. example.com).", value);

  const labels = domain.split(".");
  if (labels.length < 2 || labels.some((label) => !DOMAIN_LABEL_RE.test(label)))
    return fail("Enter a valid email domain (e.g. example.com).", value);
  if (!TLD_RE.test(labels[labels.length - 1]))
    return fail("Enter a valid email domain with a real-looking TLD (e.g. .com, .in, .org).", value);

  const baseLocal = local.split("+")[0];
  const placeholder = PLACEHOLDER_DOMAINS.has(domain)
    || PLACEHOLDER_LOCAL_PARTS.has(baseLocal)
    || TYPO_DOMAINS.has(domain);

  if (!allowPlaceholder) {
    if (PLACEHOLDER_DOMAINS.has(domain))
      return fail("This domain is reserved for examples/tests. Use your real email address.", value);

    if (PLACEHOLDER_LOCAL_PARTS.has(baseLocal))
      return fail("This looks like a placeholder/test email (e.g. abc@). Please use your real email address.", value);

    const suggestion = TYPO_DOMAINS.get(domain);
    if (suggestion)
      return fail(`Did you mean ${suggestion}? Enter a valid email domain.`, value);
  }

  if (!allowDisposable && DISPOSABLE_DOMAINS.some((blocked) => domain === blocked || domain.endsWith("." + blocked)))
    return fail("Disposable/temporary email addresses are not allowed. Use a permanent email.", value);

  return { ok: true, value, error: "", placeholder };
}

export function passwordChecks(raw) {
  const value = String(raw ?? "");
  return [
    { id: "length", label: `At least ${PASSWORD_MIN_LENGTH} characters`, ok: value.length >= PASSWORD_MIN_LENGTH },
    { id: "lowercase", label: "A lowercase letter (a-z)", ok: /[a-z]/.test(value) },
    { id: "uppercase", label: "An uppercase letter (A-Z)", ok: /[A-Z]/.test(value) },
    { id: "digit", label: "A digit (0-9)", ok: /\d/.test(value) },
    { id: "special", label: "A special character (e.g. ! @ # $ % ^ & *)", ok: /[^A-Za-z0-9\s]/.test(value) },
  ];
}

export function validatePassword(raw) {
  const value = String(raw ?? "");
  const checks = passwordChecks(value);

  if (!value) return { ok: false, value, checks, error: "Password is required." };

  const bytes = typeof TextEncoder !== "undefined"
    ? new TextEncoder().encode(value).length
    : value.length;
  if (bytes > PASSWORD_MAX_BYTES)
    return { ok: false, value, checks, error: "Password must be at most 72 bytes (characters)." };
  if (checks.some((check) => !check.ok))
    return { ok: false, value, checks, error: PASSWORD_POLICY_TEXT };

  return { ok: true, value, checks, error: "" };
}
