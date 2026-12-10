# Security policy

## Report a vulnerability

Contact the repository maintainer privately. Include the affected version or
commit, the steps to reproduce the issue, and the potential impact. Remove
API keys and private conversation content from screenshots, logs, and examples.

## Handle credentials

Store your NVIDIA API key in `.env` for local development and in a runtime
secret for deployment. Keep `NVIDIA_API_KEY` blank in `.env.example`.

An earlier project ZIP included a value formatted like an NVIDIA API key.
If that value was a real key, revoke it in the NVIDIA dashboard and update
any deployments that used it.

## Deployment

Keep hosted deployments owner-private. Local development uses the loopback
address `127.0.0.1` by default.
