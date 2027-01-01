// worker/index.js: the one Worker. Page files are served before it runs (see [assets] in
// wrangler.toml), so only the API and Discord reach this code.
import { handleApi } from "./api.js";
import { handleDiscord } from "./discord/endpoint.js";

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === "/discord/interactions") return handleDiscord(request, env, ctx);
    return handleApi(request, env, ctx);
  },
};
