// tests/run.js: runs the tests. See README.md next to it.
//
//   node tests/run.js                    everything
//   node tests/run.js rules              only the rules, without a server: a few seconds
//   node tests/run.js tea notes          the suites with one of these words in their name
//   node tests/run.js --part 2/4         the second quarter of them, for a computer that shares the work with others
//   --jobs 3    so many at once          --no-build    the page in dist/ is new enough
//
// Every suite has a server, a database and a pretend Discord of its own, so none of them can disturb another, and it can be started alone.
// What it said, what the server said and its screenshots are in .tests/<suite>/ afterwards.
import { execFileSync, spawn } from "node:child_process";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, "");
const OUT = path.join(ROOT, ".tests");
const WRANGLER = path.join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js");
const PATIENCE_MS = 150_000; // for one suite
const SHORT = 8; // seconds, for a suite that isn't in here
const NOISY = { ...process.env, WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false", NODE_NO_WARNINGS: "1", CI: "1" };

/**
 * What's special about some of them. seconds: about how long it takes, so that the long ones begin first.
 * file: the name of the file, when there are several of one. env: what it gets besides the usual.
 * isCopy: it changes the code or the page it runs, so it gets a copy of it. noonIn: the season begins so many seconds after the start, see SEASON.
 */
const SUITES = {
  "dev-server": { isCopy: true, seconds: 30 },
  arcade: { isCopy: true, seconds: 50 },
  reset: { isCopy: true, noonIn: 75, seconds: 110 },
  "kata-page": { env: { PART: "desktop" }, seconds: 50 },
  "kata-phone": { file: "kata-page", env: { PART: "phone" }, seconds: 35 },
  "spar-page": { env: { PART: "desktop" }, seconds: 55 },
  "spar-phone": { file: "spar-page", env: { PART: "phone" }, seconds: 60 },
  exchange: { seconds: 63 }, page: { seconds: 35 }, "page-syncing": { seconds: 40 }, "drinks-machine": { seconds: 31 }, visiting: { seconds: 30 },
  songs: { seconds: 25 }, bamboo: { seconds: 26 }, "outside-page": { seconds: 24 }, "tea-tutorial": { seconds: 25 }, "mind-page": { seconds: 15 }, "serve-page": { seconds: 33 }, "kata-music": { seconds: 15 },
};

// ---- what to run ------------------------------------------------------------------------------------------------------

const args = process.argv.slice(2);
const option = (name) => { const at = args.indexOf(`--${name}`); return at < 0 ? null : args.splice(at, 2)[1]; };
const jobs = Number(option("jobs") ?? Math.max(1, Math.floor(os.availableParallelism() * 0.75)));
const [part, parts] = (option("part") ?? "1/1").split("/").map(Number);
const isBuilt = args.includes("--no-build") && args.splice(args.indexOf("--no-build"), 1).length > 0;
const secondsOf = (name) => SUITES[name]?.seconds ?? SHORT;
const namesIn = (folder) => fs.readdirSync(path.join(ROOT, "tests", folder)).filter((file) => file.endsWith(".js")).map((file) => path.basename(file, ".js")).sort();

/** The longest first, and each to the part that has the least to do so far. Every computer comes to the same answer. */
function shareOf(names) {
  const shares = Array.from({ length: parts }, () => ({ seconds: 0, names: [] }));
  for (const name of [...names].sort((a, b) => secondsOf(b) - secondsOf(a) || (a < b ? -1 : 1))) {
    const least = shares.reduce((best, share) => (share.seconds < best.seconds ? share : best));
    least.seconds += secondsOf(name);
    least.names.push(name);
  }
  return shares[part - 1].names;
}

const words = args.filter((word) => word !== "rules");
const isWanted = (name) => args.length === 0 || words.some((word) => name.includes(word));
const suites = shareOf([...new Set([...namesIn("suites"), ...Object.keys(SUITES)])].filter(isWanted));
const rules = part === 1 ? namesIn("rules").filter((name) => args.includes("rules") || isWanted(name)) : [];
if (!suites.length && !rules.length) {
  console.error(`Nothing is called that. There are: ${namesIn("suites").join(", ")}`);
  process.exit(1);
}

// ---- running one ------------------------------------------------------------------------------------------------------

const started = new Set(); // everything that has to go when we go
function start(command, more, { log, ...options }) {
  const out = log ? fs.openSync(log, "a") : "ignore";
  const child = spawn(command, more, { stdio: ["ignore", out, out], detached: true, ...options });
  started.add(child);
  child.on("exit", () => started.delete(child));
  return child;
}
/** With everything it has started itself. */
function stop(child) {
  try { process.kill(-child.pid, "SIGKILL"); } catch { /* it's gone already */ }
}
const stopAll = () => started.forEach(stop);
process.on("exit", stopAll);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(1));

const ended = (child, patience) => new Promise((resolve) => {
  const timer = setTimeout(() => { stop(child); resolve("took too long"); }, patience);
  child.on("exit", (code) => { clearTimeout(timer); resolve(code); });
});
const freePort = () => new Promise((resolve, reject) => {
  const server = net.createServer();
  server.on("error", reject);
  server.listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => resolve(port)); });
});
async function answers(url, seconds) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end;) {
    try { if ((await fetch(url)).ok) return true; } catch { /* not yet */ }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  return false;
}

/** A key like Discord's, and a secret: new ones for every run, so there are none in the repository. */
function createKeys() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const file = path.join(OUT, "signing-key.pem");
  fs.writeFileSync(file, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
  return { file, isPublic: publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("hex"), secret: randomBytes(24).toString("hex") };
}
const settingsFor = (discord) => Object.entries({
  DISCORD_BOT_TOKEN: "test-bot-token-should-never-leak", KEY_SECRET: keys.secret, DISCORD_PUBLIC_KEY: keys.isPublic, DISCORD_API_URL: discord,
  DISCORD_APPLICATION_ID: "900000000000000001", DISCORD_GUILD_ID: "800000000000000001", OWNER_DISCORD_ID: "100000000000000001",
}).map(([name, value]) => `${name}="${value}"\n`).join("");

/** wrangler.toml for a folder in .tests/: the same server, from the code and the page that are there already. */
const configured = () => fs.readFileSync(path.join(ROOT, "wrangler.toml"), "utf8")
  .replace(/\[build\][^[]*\[".*\]\n/, "").replace('"worker/index.js"', '"../../worker/index.js"').replace('"dist"', '"../../dist"').replace('"migrations"', '"../../migrations"');

/** All of the code, as it is right now. */
function copyTo(folder, noonIn) {
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: ROOT, encoding: "utf8" }).split("\0").filter(Boolean);
  for (const file of files) if (fs.existsSync(path.join(ROOT, file))) fs.cpSync(path.join(ROOT, file), path.join(folder, file));
  if (!noonIn) return;
  const file = path.join(folder, "shared", "rules.js");
  const before = fs.readFileSync(file, "utf8");
  const after = before.replace(/STARTS_AT: Date\.UTC\([^)]*\)/, `STARTS_AT: ${Date.now() + noonIn * 1000}`);
  if (after === before) throw new Error("SEASON.STARTS_AT isn't where tests/run.js looks for it");
  fs.writeFileSync(file, after);
}

/** @returns {{ name, result: 0 or what went wrong, seconds, said }} */
async function runSuite(name) {
  const { file = name, env, isCopy, noonIn } = SUITES[name] ?? {};
  const began = Date.now();
  const folder = path.join(OUT, name);
  const code = isCopy ? path.join(folder, "code") : ROOT;
  const home = isCopy ? code : folder; // where its settings and its database are
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(path.join(folder, "shots"), { recursive: true });
  if (isCopy) copyTo(code, noonIn);
  else fs.writeFileSync(path.join(folder, "wrangler.toml"), configured());
  fs.cpSync(path.join(OUT, "empty", ".wrangler"), path.join(home, ".wrangler"), { recursive: true });

  const [port, inspector, other] = [await freePort(), await freePort(), await freePort()];
  const [base, discord] = [`http://127.0.0.1:${port}`, `http://127.0.0.1:${other}`];
  fs.writeFileSync(path.join(home, ".dev.vars"), settingsFor(discord));
  const friends = [
    start(process.execPath, [path.join(ROOT, "tests", "discord.js")], { log: path.join(folder, "discord.log"), env: { ...process.env, PORT: other } }),
    start(process.execPath, [WRANGLER, "dev", "--port", port, "--inspector-port", inspector], { cwd: home, log: path.join(folder, "server.log"), env: NOISY }),
  ];
  let result = "the server didn't start, see server.log";
  const log = path.join(folder, "said.txt");
  if (await answers(`${base}/api/rules`, 90)) {
    result = await ended(start(process.execPath, [path.join(ROOT, "tests", "suites", `${file}.js`)], {
      cwd: folder, log,
      env: { ...NOISY, BASE: base, DISCORD: discord, DIR: code, STATE: path.join(home, ".wrangler", "state"), SHOTS: path.join(folder, "shots"), SERVER_LOG: path.join(folder, "server.log"), SIGNING_KEY: keys.file, ...env },
    }), PATIENCE_MS);
  }
  friends.forEach(stop);
  return { name, result, seconds: Math.round((Date.now() - began) / 1000), said: fs.existsSync(log) ? fs.readFileSync(log, "utf8") : "" };
}

async function runRules(name) {
  const began = Date.now();
  const log = path.join(OUT, `rules-${name}.txt`);
  fs.rmSync(log, { force: true });
  const result = await ended(start(process.execPath, [path.join(ROOT, "tests", "rules", `${name}.js`)], { log, env: NOISY }), PATIENCE_MS);
  return { name: `rules: ${name}`, result, seconds: Math.round((Date.now() - began) / 1000), said: fs.readFileSync(log, "utf8") };
}

// ---- running all of them ----------------------------------------------------------------------------------------------

const SAYS_OK = /^\s*ok\b/gm;
const say = ({ name, result, seconds, said }) => {
  console.log(`${result === 0 ? "ok  " : "FAIL"} ${name}: ${(said.match(SAYS_OK) ?? []).length} checks, ${seconds} s${result === 0 ? "" : `, ${typeof result === "number" ? `exit code ${result}` : result}`}`);
  if (result !== 0) console.log(said.trim().split("\n").slice(-30).map((line) => `     ${line.slice(0, 400)}`).join("\n"));
};
async function inLanes(names, lanes, run) {
  const waiting = [...names];
  const results = [];
  await Promise.all(Array.from({ length: lanes }, async () => {
    for (let name = waiting.shift(); name; name = waiting.shift()) {
      const one = await run(name);
      say(one);
      results.push(one);
    }
  }));
  return results;
}

fs.mkdirSync(OUT, { recursive: true });
const keys = createKeys();
const results = await inLanes(rules, os.availableParallelism(), runRules);
const shaky = [];
if (suites.length) {
  if (!isBuilt) execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "--silent", "build"], { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });
  const empty = path.join(OUT, "empty");
  fs.rmSync(empty, { recursive: true, force: true });
  fs.mkdirSync(empty);
  fs.writeFileSync(path.join(empty, "wrangler.toml"), configured());
  execFileSync(process.execPath, [WRANGLER, "d1", "migrations", "apply", "road-to-sensei", "--local"], { cwd: empty, env: NOISY, stdio: ["ignore", "ignore", "inherit"] });
  const first = await inLanes(suites, jobs, runSuite);
  // Some of them play to a beat, and a computer that's busy misses it. So whoever failed gets a second try alone, and it's said.
  for (const one of first) {
    if (one.result === 0) { results.push(one); continue; }
    console.log(`     Once more, alone: ${one.name}`);
    const again = await runSuite(one.name);
    say(again);
    results.push(again);
    if (again.result === 0) shaky.push(one);
  }
}

const failed = results.filter(({ result }) => result !== 0).map(({ name }) => name);
const summary = [
  `${results.length - failed.length} of ${results.length} passed.`,
  shaky.length ? `Only on the second try: ${shaky.map(({ name }) => name).join(", ")}.` : null,
  failed.length ? `Failed: ${failed.join(", ")}. What they said is in .tests/, one folder each.` : null,
].filter(Boolean).join(" ");
console.log(`\n${summary}`);
if (process.env.GITHUB_ACTIONS) { // as notes on the run, which anybody can read without an account: see README.md
  const note = (kind, title, said) => console.log(`::${kind} title=${title}::${said.trim().split("\n").slice(-30).join("\n").slice(0, 3500).replaceAll("%", "%25").replaceAll("\n", "%0A")}`);
  for (const { name, result, said } of results) if (result !== 0) note("error", name, said);
  for (const { name, said } of shaky) note("warning", `${name} only passed on the second try`, said);
}
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n\n${results.filter(({ result }) => result !== 0).map(({ name, said }) => `**${name}**\n\`\`\`\n${said.trim().split("\n").slice(-30).join("\n")}\n\`\`\`\n`).join("\n")}`);
}
process.exit(failed.length ? 1 : 0);
