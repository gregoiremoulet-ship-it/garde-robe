import express from "express";
import fs from "fs";
if (fs.existsSync(".env")) for (const l of fs.readFileSync(".env","utf8").split("\n")) { const m=l.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/); if(m&&!process.env[m[1]]) process.env[m[1]]=m[2].trim(); }
const app = express();
app.use(express.static("public"));
const OKHOST=/(^|\.)(uniqlo\.com|zara\.net|zara\.com|scene7\.com|shopify\.com|stussy\.com|carhartt-wip\.com|stoneisland\.com|ralphlauren\.(fr|com)|cloudinary\.com|imgix\.net|akamaized\.net)$/;
app.get("/api/img", async (req, res) => {
  try {
    const u = new URL(req.query.url);
    if (u.protocol !== "https:" || !OKHOST.test(u.hostname)) return res.status(400).end();
    const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0" } });
    const ct = r.headers.get("content-type") || "";
    if (!r.ok || !ct.startsWith("image/")) return res.status(502).end();
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length > 8e6) return res.status(413).end();
    res.set("Content-Type", ct).send(b);
  } catch { res.status(400).end(); }
});
const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => console.log(`👗 http://localhost:${port}`));
