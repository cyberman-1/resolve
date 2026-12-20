# Security

## Run on loopback

Resolve is a single-user app without a login. Bind it to `127.0.0.1` and run one Uvicorn worker. Keep the API off shared networks. The public site serves a static demo.

Browser writes must match the app’s origin when an Origin header is present. Local programs can call the API without that header. Anyone with access to the process or database can read meeting data.

## Protect meeting data

SQLite stores transcripts, search data and results without app-level encryption. Use OS permissions and disk encryption. Stop Resolve before copying the database. Deleted text can remain in SQLite files and backups. Reports can include source quotes. Use `--no-access-log` to keep search terms out of Uvicorn access logs.

Run a trusted local Ollama instance with cloud features disabled. Resolve checks the provider host and model metadata before sending prompts. Docker also permits `host.docker.internal`. A local service can still forward data. Treat transcripts and model output as untrusted text. Check decisions, owners and dates against the source.

## Verify webhook deliveries

Webhooks are optional. Resolve accepts only HTTP or HTTPS loopback receivers and follows no redirects. In Docker, loopback refers to the container. Keep `WEBHOOK_SECRET` private and out of Git.

When a secret is set, require `X-Resolve-Signature-V2`. Compute HMAC-SHA256 over the Unix timestamp, a dot, the delivery ID, a dot and the exact request body. Read the first two values from `X-Resolve-Timestamp` and `X-Resolve-Id`. Compare `sha256=` plus the hexadecimal digest in constant time.

Reject timestamps more than 300 seconds away from the receiver’s clock. Retries reuse the delivery ID. Deduplicate accepted IDs atomically across workers and restarts for the full acceptance window. The [receiver example](backend/services/delivery.py) keeps IDs in memory for one process.
