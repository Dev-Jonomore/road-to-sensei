// Stand-in for discord.com. Records calls; DMs to ids ending in 666 fail like a closed inbox.
import http from "node:http";
let calls = [];
http
  .createServer(async (req, res) => {
    const parts = [];
    for await (const c of req) parts.push(c);
    let body = Buffer.concat(parts).toString();
    let files;
    // a message with a file comes as a form: the message in payload_json, which becomes the body, and the files next to it
    if (req.headers["content-type"]?.startsWith("multipart/form-data")) {
      const form = await new Response(Buffer.concat(parts), { headers: { "content-type": req.headers["content-type"] } }).formData();
      body = form.get("payload_json") ?? "";
      files = [];
      for (const [name, value] of form)
        if (typeof value !== "string")
          files.push({ name, filename: value.name, type: value.type, base64: Buffer.from(await value.arrayBuffer()).toString("base64") });
    }
    const send = (s, o) => {
      res.writeHead(s, { "Content-Type": "application/json" });
      res.end(JSON.stringify(o));
    };
    if (req.url === "/_calls") {
      const c = calls;
      if (req.method === "DELETE") calls = [];
      return send(200, c);
    }
    const call = {
      method: req.method,
      path: req.url,
      auth: req.headers.authorization,
      ua: req.headers["user-agent"],
      body: body ? JSON.parse(body) : null,
      ...(files && { files }),
    };
    calls.push(call);
    if (req.url === "/users/@me/channels") return send(200, { id: "dm-" + call.body.recipient_id });
    if (/^\/channels\/dm-\d*666\/messages/.test(req.url)) return send(403, { message: "Cannot send messages to this user", code: 50007 });
    send(200, { id: "1" });
  })
  .listen(Number(process.env.PORT ?? 9911), "127.0.0.1", () => console.log("mock discord up"));
