// tests/browser.js: the browser for the suites that open the page, and what checks a page for people who can't see it well.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url); // unlike import, this also finds what's installed for the whole computer
const playwright = require("playwright");
const INSTALLED = "/opt/pw-browsers/chromium"; // where a Claude Code session in the cloud has one. Its version may be another one
const isOurs = existsSync(playwright.chromium.executablePath());

export const chromium = {
  launch: (options) => playwright.chromium.launch({ ...(!isOurs && existsSync(INSTALLED) && { executablePath: INSTALLED }), ...options }),
};
/** The same, with the menu always open. For suites about what's in the menu, and not about how it opens. */
export const withMenu = {
  async launch(options) {
    const browser = await chromium.launch(options);
    const contextOf = browser.newContext.bind(browser);
    browser.newContext = async (...more) => {
      const context = await contextOf(...more);
      await context.addInitScript(() => {
        const open = () => { if (document.querySelector(".hud") && !document.querySelector(".menu")) document.querySelector(".menu-button").click(); };
        new MutationObserver(open).observe(document, { childList: true, subtree: true });
      });
      return context;
    };
    browser.newPage = async (...more) => (await browser.newContext(...more)).newPage();
    return browser;
  },
};
/** The path of axe, for addScriptTag(). */
export const AXE = require.resolve("axe-core/axe.min.js");
