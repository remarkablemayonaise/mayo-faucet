import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Memo,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";

import {
  ASSET_CODE,
  ASSET_ISSUER,
  CLAIM_AMOUNT,
  DISTRIBUTOR_SECRET_KEY,
  NETWORK,
  SERVER_URL,
} from "../config/environment.js";

const server = new Horizon.Server(SERVER_URL);
const distributor = Keypair.fromSecret(DISTRIBUTOR_SECRET_KEY);
const asset = new Asset(ASSET_CODE, ASSET_ISSUER);
const networkPassphrase = NETWORK === "testnet" ? Networks.TESTNET : Networks.PUBLIC;

export class FaucetError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Optional memo for exchange / custodial deposit addresses.
export function buildMemo(type, value) {
  const v = String(value ?? "").trim();
  if (!v) return null;
  if (type === "id") {
    if (!/^\d{1,20}$/.test(v) || BigInt(v) > 18446744073709551615n) {
      throw new FaucetError("A memo ID must be a whole number.");
    }
    return Memo.id(v);
  }
  if (Buffer.byteLength(v, "utf8") > 28) {
    throw new FaucetError("A text memo can be at most 28 bytes.");
  }
  return Memo.text(v);
}

const holdsAsset = (account) =>
  account.balances.find(
    (b) => b.asset_code === ASSET_CODE && b.asset_issuer === ASSET_ISSUER
  );

// Sends run one at a time. Two simultaneous transactions from the same
// account would reuse a sequence number and one would fail.
let queue = Promise.resolve();

export function fundAccount(address, memo = null) {
  const job = queue.then(() => send(address, memo));
  queue = job.catch(() => {});
  return job;
}

async function send(address, memo) {
  let destination;
  try {
    destination = await server.loadAccount(address);
  } catch (e) {
    if (e.response?.status === 404) {
      throw new FaucetError(
        "That account doesn't exist yet. Send it some XLM to activate it first."
      );
    }
    console.error("loadAccount failed:", e.message);
    throw new FaucetError("Couldn't reach the Stellar network. Try again shortly.", 502);
  }

  if (!holdsAsset(destination)) {
    throw new FaucetError(
      `Add a ${ASSET_CODE} trustline in your wallet first, then try again.`
    );
  }

  const source = await server.loadAccount(distributor.publicKey());
  const balance = holdsAsset(source);
  if (!balance || Number(balance.balance) < Number(CLAIM_AMOUNT)) {
    console.error("Faucet is out of funds. Top up", distributor.publicKey());
    throw new FaucetError("The faucet is empty right now. Please try again later.", 503);
  }

  const builder = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase,
  }).addOperation(
    Operation.payment({ destination: address, asset, amount: CLAIM_AMOUNT })
  );
  if (memo) builder.addMemo(memo);
  const tx = builder.setTimeout(30).build();

  tx.sign(distributor);

  try {
    const result = await server.submitTransaction(tx);
    console.log(`Sent ${CLAIM_AMOUNT} ${ASSET_CODE} to ${address} (${result.hash})`);
    return result.hash;
  } catch (e) {
    if (e.name === "AccountRequiresMemoError" || /requires memo/i.test(e.message || "")) {
      throw new FaucetError(
        "That address needs a memo (usually an exchange or custodial wallet). Add your memo under \u201cExchange or custodial wallet?\u201d, or use a personal wallet address."
      );
    }
    console.error("Payment failed:", e.response?.data?.extras?.result_codes || e.message);
    throw new FaucetError("The payment failed. Please try again.", 502);
  }
}
