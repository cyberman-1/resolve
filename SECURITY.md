# Security boundary

The public site serves a static example. It has no meeting API.

Resolve is a single-user loopback service. There is no login, tenant isolation, TLS termination or built-in disk encryption. Never expose it on a LAN or the public internet. Trust local processes and your Docker host. Use a separate OS account and disk encryption for sensitive work. SQLite, its journal, search index, downloads, clipboard, printed output and backups may retain sensitive information. Deleting a meeting is logical deletion, with no secure erase guarantee.

The local app uses same-origin scripts, per-request nonces for the inline theme and styles, restricted hosts, no framing, no referrers and no-store responses. Browser writes require a matching Origin when supplied. Requests without Origin are accepted for local tools. This is not authentication. Do not place unrelated services on a trusted origin. Run one worker. Avoid access logging of search terms by starting Uvicorn with --no-access-log.

Ollama must be a trusted local daemon. Resolve rejects nonlocal provider URLs, cloud-named models and model descriptions with remote metadata before sending a prompt. Only Compose mode additionally permits host.docker.internal for inference. Disable cloud features in Ollama as well. A malicious local server could forward anything. Model output is untrusted. Never execute instructions embedded in a transcript or generated report. Check suggested dates, sources and owners. Reports can contain private material even when the raw transcript field is omitted.

Webhook transport checks the final normalized request host before transport, ignores proxy environment variables and follows no redirects. It permits only HTTP(S) loopback. Keep WEBHOOK_SECRET in server configuration, verify the timestamped HMAC and enforce replay checks at the receiver as described below. A local receiver is responsible for its own storage and must not forward reports externally.

Text uploads and parsed text are capped at 2,000,000 bytes. The write guard checks Content-Length and counts streamed bytes to cap envelopes at 2,100,000 bytes. Multipart parsing may spool temporary files before field validation. DOCX processing reads only bounded document XML without extraction, rejects DTDs, and ignores macros, links and embedded objects. File names are never used for filesystem writes. HTML strings are escaped or inserted as text. Spreadsheet formula prefixes are guarded in CSV. Markup characters in Markdown fields are escaped. Review Markdown in a viewer with raw HTML and remote resources disabled. The test suite covers origin denial, remote destinations, cloud model stubs, malformed imports, delivery signatures, search lifecycle and report boundaries.

## Receiver verification

With WEBHOOK_SECRET set, require X-Resolve-Signature-V2. It is sha256= followed by hex HMAC-SHA256 over the ASCII Unix timestamp, a dot, the lowercase 32-hex delivery ID, a dot and the exact request bytes. Read these values from X-Resolve-Timestamp and X-Resolve-Id. Retries keep the original ID and timestamp. Reject clock differences above 300 seconds. Use a constant-time comparison and atomically deduplicate successful deliveries before acting. Persist IDs through the entire acceptance window, including restarts, and acknowledge duplicates without processing them again. The example ReplayWindow in backend/services/delivery.py is single-process and memory-only. The legacy body signature alone cannot establish freshness. No receiver is bundled or automatically secured by the sender.

## Local access and model output

The ordinary single-process configuration keeps WEBHOOK_SECRET in the process environment. Local users with access to .env, process metadata or Docker inspection can read it. Keep .env private. It is excluded from Git and image builds. Reports and the local API remain accessible to trusted processes without browser Origin headers. The normal server command disables access logs, validation errors omit request input and SQLAlchemy hides parameter values. Avoid debug logging, especially on the model or webhook service.

Model calls separate system instructions from JSON data. Some obvious instruction lines are excluded from inference, which may also omit legitimate content on the same line. No general prompt injection immunity is claimed. Review every result and check for omissions. The full rerun replaces the decision list, including edits.
