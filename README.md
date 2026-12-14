# MayoCoin Faucet

A small Stellar-based faucet for distributing MayoCoin (MAYO) to users who want to try the token.

## What it does

The faucet:

- Runs on the Stellar public network.
- Sends MAYO from a dedicated distributor account.
- Allows users to request a fixed amount of MAYO.
- Enforces a 24-hour cooldown on claims.
- Supports an optional memo with each claim.
- Checks that the recipient has a MAYO trustline before attempting payment.
- Checks the distributor balance before sending.
- Uses rate limiting and optional Cloudflare Turnstile protection.
- Stores claim timestamps locally so the cooldown survives a restart.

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
```

The distributor account must hold MAYO and have sufficient XLM to pay Stellar transaction fees.

## Running the faucet

Install dependencies:

```bash
npm install
```

Start the application using the project's normal Node.js start command.

The application listens locally on:

```text
127.0.0.1:3000
```

A reverse proxy can expose it publicly.

## Claim tracking

Claim information is stored in:

```text
data/claims.json
```

This is runtime data and is intentionally not tracked by Git.

The claim store records the last claim time for the relevant claim key and is used to enforce the cooldown.

Deleting the file will remove the locally stored claim history, so do not do this casually.

## Source layout

```text
.
├── index.js
├── package.json
├── package-lock.json
├── .env.dist
├── public/
│   ├── index.html
│   └── mayocoin.png
├── src/
│   ├── config/
│   │   └── environment.js
│   └── services/
│       ├── claimStore.js
│       └── friendbotService.js
└── data/
    └── claims.json        # local runtime data, not in Git
```

## Git / deployment

The repository is maintained as a backup of the running faucet.

Before committing changes, check:

```bash
git status
```

Before pushing, make sure that live environment files and runtime data are not staged:

```bash
git ls-files .env .env.* data node_modules
```

The expected tracked environment file is:

```text
.env.dist
```

Live `.env` files, claim data and dependencies should not appear.

## Updating the server

The basic update process is:

```bash
git pull
npm install
```

Then restart the faucet using the process manager/service currently running it.

**Check the service configuration before restarting a production instance.**

## Troubleshooting

### Faucet cannot send MAYO

Check:

1. The distributor account has enough MAYO.
2. The distributor account has enough XLM for fees.
3. The recipient has a MAYO trustline.
4. The configured asset code and issuer are correct.
5. The distributor secret key belongs to the configured distributor account.
6. The Stellar network is set to `public`.

### A user cannot claim again

The faucet deliberately enforces a cooldown.

Check:

```text
data/claims.json
```

before changing or deleting claim data.

### Configuration changes are not taking effect

Restart the running Node.js process after changing environment configuration.

## Repository history

The original faucet code came from the `bigger-tech/stellar-faucet` project.

This repository is the MayoCoin-specific maintained copy:

`remarkablemayonaise/mayo-faucet`

The old remote is retained locally as `old-origin` for reference.

## Operational principle

This faucet holds a limited amount of MayoCoin for distribution.

Keep the distributor account separate from the MayoCoin issuer account and keep its secret key private.
