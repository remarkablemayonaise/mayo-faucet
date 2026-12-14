import "dotenv/config";

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

// "public" (mainnet) or "testnet"
export const NETWORK = process.env.NETWORK || "public";
export const SERVER_URL =
  process.env.SERVER_URL ||
  (NETWORK === "testnet"
    ? "https://horizon-testnet.stellar.org"
    : "https://horizon.stellar.org");

export const PORT = Number(process.env.PORT || 3000);

// Only the distributor key is needed. The issuer key stays off this server.
export const DISTRIBUTOR_SECRET_KEY = required("DISTRIBUTOR_SECRET_KEY");
export const ASSET_CODE = required("ASSET_CODE");
export const ASSET_ISSUER = required("ASSET_ISSUER"); // public key (G...)

export const CLAIM_AMOUNT = process.env.CLAIM_AMOUNT || "100";
export const CLAIM_COOLDOWN_HOURS = Number(
  process.env.CLAIM_COOLDOWN_HOURS || 24
);

// Optional Cloudflare Turnstile captcha. Leave empty to disable.
export const TURNSTILE_SITE_KEY = process.env.TURNSTILE_SITE_KEY || "";
export const TURNSTILE_SECRET_KEY = process.env.TURNSTILE_SECRET_KEY || "";
