// scripts/check-version.js: before every build, the number in package.json has to be the newest one in shared/versions.js.
import { readFileSync } from "node:fs";
import { VERSION, VERSIONS } from "../shared/versions.js";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const numberOf = (id) => id.split(".").reduce((sum, part) => sum * 1000 + Number(part), 0);
const isInOrder = VERSIONS.every(({ id }, i) => i === 0 || numberOf(id) < numberOf(VERSIONS[i - 1].id));

if (version !== VERSION || !isInOrder) {
  console.error(isInOrder
    ? `package.json says ${version}, and shared/versions.js says ${VERSION}. Both have to be the same.`
    : "The versions in shared/versions.js aren't in order, the newest one first.");
  process.exit(1);
}
console.log(`Version ${VERSION}.`);
