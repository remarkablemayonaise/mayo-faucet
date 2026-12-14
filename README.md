# MayoCoin Faucet

A small Stellar-based faucet for distributing MayoCoin (MAYO) to users who want to try the token.

## What it does

The faucet:

- Runs on the Stellar public network.
- Sends MAYO from a dedicated distributor account.
- Allows users to request a fixed amount of MAYO.
- Enforces a 24-hour cooldown on claims.
- Checks that the recipient has a MAYO trustline before attempting payment.
- Rejects exchange and custodial wallets that require a memo.
- Checks the distributor balance before sending.
- Uses rate limiting and optional Cloudflare Turnstile protection.
- Stores claim timestamps locally so the cooldown survives a restart.

The faucet does **not** support memo-based claims. Users should provide a personal Stellar wallet address rather than an exchange or custodial deposit address.

The web interface and MayoCoin artwork are served from `public/`.

## Important security information

**Never commit live credentials or runtime data to Git.**

The following files/directories are deliberately excluded from the repository:

- `.env`
- `.env.*` except `.env.dist`
- `data/`
- `node_modules/`

The live distributor secret key belongs in the server's environment configuration only.

The distributor secret key must **not** be the issuer's secret key.

`.env.dist` is an example configuration and contains no live secret.

The faucet is intended for personal Stellar wallets. Exchange and custodial deposit addresses are not supported because they may require a memo to identify the customer.

## Configuration

Copy the example configuration to a local environment file and fill in the required values.

```text
NETWORK=public
PORT=3000

DISTRIBUTOR_SECRET_KEY=

ASSET_CODE=MAYO
ASSET_ISSUER=

CLAIM_AMOUNT=100
CLAIM_COOLDOWN_HOURS=24

TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
