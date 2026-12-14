import express from "express";
import { rateLimit } from "express-rate-limit";
import { StrKey } from "@stellar/stellar-sdk";

import {
  ASSET_CODE,
  CLAIM_AMOUNT,
  CLAIM_COOLDOWN_HOURS,
  PORT,
  TURNSTILE_SECRET_KEY,
  TURNSTILE_SITE_KEY,
} from "./src/config/environment.js";
import { FaucetError, buildMemo, fundAccount } from "./src/services/friendbotService.js";
import { clearClaim, lastClaim, recordClaim } from "./src/services/claimStore.js";

const app = express();
const cooldownMs = CLAIM_COOLDOWN_HOURS * 60 * 60 * 1000;

app.set("trust proxy", 1); // we sit behind Caddy

// Behind Cloudflare every request arrives from a Cloudflare IP, so use the
// visitor IP it passes along. Only safe if the VM accepts web traffic from
// Cloudflare's IP ranges alone, otherwise anyone could fake this header.
app.use((req, res, next) => {
  const cf = req.headers["cf-connecting-ip"];
  if (cf) Object.defineProperty(req, "ip", { value: cf, configurable: true });
  next();
});

app.use(express.json());
app.use(rateLimit({ windowMs: 60_000, limit: 30 }));
app.use(express.static("public"));

app.get("/config", (req, res) => {
  res.json({
    asset: ASSET_CODE,
    amount: CLAIM_AMOUNT,
    cooldownHours: CLAIM_COOLDOWN_HOURS,
    turnstileSiteKey: TURNSTILE_SITE_KEY,
  });
});

async function passesCaptcha(token, ip) {
  if (!TURNSTILE_SECRET_KEY) return true;
  if (!token) return false;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: TURNSTILE_SECRET_KEY, response: token, remoteip: ip }),
    });
    return (await r.json()).success === true;
  } catch {
    return false;
  }
}

app.post("/friendbot", async (req, res) => {
  const address = String(req.query.address || req.body?.address || "").trim();

  if (!StrKey.isValidEd25519PublicKey(address)) {
    return res.status(400).json({ error: "Enter a valid Stellar address (starts with G, 56 characters)." });
  }

  if (!(await passesCaptcha(req.body?.token, req.ip))) {
    return res.status(400).json({ error: "Captcha check failed. Refresh and try again." });
  }

  const memoType = req.body?.memoType === "id" ? "id" : "text";
  let memo = null;
  try {
    memo = buildMemo(memoType, req.body?.memo);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
  // Exchanges share one address between many customers, so the memo is part of the cooldown key.
  const memoTag = memo ? `:${memoType}:${String(req.body.memo).trim()}` : "";

  const keys = [`addr:${address}${memoTag}`, `ip:${req.ip}`];
  const waiting = keys.find((k) => Date.now() - lastClaim(k) < cooldownMs);
  if (waiting) {
    return res.status(429).json({
      error: `You've already claimed. You can claim again every ${CLAIM_COOLDOWN_HOURS} hours.`,
    });
  }

  // Reserve the claim first so double-clicks can't slip through.
  keys.forEach(recordClaim);

  try {
    const hash = await fundAccount(address, memo);
    res.json({ ok: true, hash, amount: CLAIM_AMOUNT, asset: ASSET_CODE });
  } catch (e) {
    keys.forEach(clearClaim);
    if (e instanceof FaucetError) {
      return res.status(e.status).json({ error: e.message });
    }
    console.error(e);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`Faucet listening on 127.0.0.1:${PORT}`);
});
