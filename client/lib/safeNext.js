// Where to go after signing in, read from /login?from=... . Only same-site paths are accepted ("/interviews"),
// never "https://evil.example" or "//evil.example", so the link cannot be used as an open redirect.
export function safeNext(value, fallback = '/') {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : fallback;
}
