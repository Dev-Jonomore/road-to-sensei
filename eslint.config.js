import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  { ignores: ["dist/", ".wrangler/", ".tests/", "public/arcade/"] },
  js.configs.recommended,
  { languageOptions: { ecmaVersion: "latest", sourceType: "module" } },
  {
    // The extensions matter: without them, ESLint quietly skips every .jsx file.
    files: ["src/**/*.{js,jsx}", "tools/**/*.{js,jsx}"],
    ...reactHooks.configs.flat.recommended,
    languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
  },
  { files: ["worker/**/*.js"], languageOptions: { globals: globals.serviceworker } },
  { files: ["scripts/**/*.js", "*.config.js"], languageOptions: { globals: globals.node } },
  // The functions a test hands to a page run over there.
  {
    files: ["tests/**/*.js"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { "no-useless-assignment": "off", "no-regex-spaces": "off" }, // one answer after the other lands in the same variable
  },
  {
    // The rules stay pure, and nothing the browser downloads can reach server code or secrets.
    files: ["shared/**/*.js", "src/**/*.{js,jsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: ["**/worker/**", "node:*"] }] },
  },
  {
    files: ["shared/rules.js"],
    rules: {
      "no-restricted-properties": ["error",
        { object: "Date", property: "now", message: "Take `now` as an argument." },
        { object: "Math", property: "random", message: "The rules are deterministic." },
        { object: "Math", property: "pow", message: "Engines can disagree on its last digit." }],
    },
  },
];
