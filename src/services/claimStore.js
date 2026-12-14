import fs from "node:fs";

const DIR = new URL("../../data/", import.meta.url);
const FILE = new URL("claims.json", DIR);

let claims = {};
try {
  claims = JSON.parse(fs.readFileSync(FILE, "utf8"));
} catch {
  // first run: no file yet
}

function save() {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(claims));
}

export function lastClaim(key) {
  return claims[key] || 0;
}

export function recordClaim(key) {
  claims[key] = Date.now();
  save();
}

export function clearClaim(key) {
  delete claims[key];
  save();
}
