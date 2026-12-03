// Refreshes the three live feeds the site shows, each into its own file in data/:
//   shows.json    tour dates from punchup.live (rendered in a headless browser)
//   videos.json   latest YouTube uploads (YouTube's public RSS feed, no API key)
//   podcast.json  latest 2 Goons episodes (the show's public podcast RSS feed)
//
// Each feed is independent. If one source is down or returns something that
// looks wrong, its file is left exactly as it was, so the live site keeps the
// last good copy. Run: node scripts/update-data.mjs [shows|videos|podcast]

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractShows, normalizeShows } from "./punchup-parse.mjs"; import { standupVideos } from "./standup.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data");
const config = JSON.parse(await fs.readFile(path.join(ROOT, "site.config.json"), "utf8"));
const UA = "Mozilla/5.0 (compatible; chedurena-site-updater/1.0)";

const readJSON = async (f, fallback) => {
  try { return JSON.parse(await fs.readFile(path.join(DATA, f), "utf8")); } catch { return fallback; }
};
const writeJSON = (f, v) => fs.writeFile(path.join(DATA, f), JSON.stringify(v, null, 2) + "\n");
const get = async (url) => {
  const r = await fetch(url, { headers: { "user-agent": UA, "accept-language": "en" } });
  if (!r.ok) throw new Error(`${r.status} for ${url}`);
  return r.text();
};
const decode = (s = "") =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n))
    .replace(/&amp;/g, "&").trim();
const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : "";
};
const attr = (xml, name, a) => {
  const m = xml.match(new RegExp(`<${name}\\s[^>]*?${a}="([^"]*)"`));
  return m ? decode(m[1]) : "";
};
const blocks = (xml, name) => xml.match(new RegExp(`<${name}[\\s>][\\s\\S]*?</${name}>`, "g")) || [];

// ---------- YouTube ----------
async function updateVideos() { if (config.youtube.standupPlaylist) { const picks = (await standupVideos(config.youtube.standupPlaylist)).filter((v) => v.id !== config.special.youtubeId).slice(0, 6); await writeJSON("videos.json", { updated: new Date().toISOString(), playlist: config.youtube.standupPlaylist, videos: picks }); console.log(`videos: ${picks.length} stand-up clips saved`); return; }
  let id = config.youtube.channelId;
  if (!id) {
    const html = await get(`https://www.youtube.com/@${config.youtube.handle}`);
    id = (html.match(/"(?:externalId|channelId)":"(UC[\w-]{22})"/) || [])[1];
    if (!id) throw new Error("could not find the YouTube channel id");
    console.log(`YouTube channel id: ${id} (add it to site.config.json to skip this lookup)`);
  }
  // UULF… is the channel's uploads list without Shorts; fall back to everything.
  let xml;
  try { xml = await get(`https://www.youtube.com/feeds/videos.xml?playlist_id=UULF${id.slice(2)}`); }
  catch { xml = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`); }
  const videos = blocks(xml, "entry").map((e) => ({
    id: tag(e, "yt:videoId"),
    title: tag(e, "title"),
    published: tag(e, "published").slice(0, 10),
    url: `https://www.youtube.com/watch?v=${tag(e, "yt:videoId")}`,
  })).filter((v) => v.id && v.id !== config.special.youtubeId).slice(0, 6);
  if (!videos.length) throw new Error("the YouTube feed had no videos");
  await writeJSON("videos.json", { updated: new Date().toISOString(), channelId: id, videos });
  console.log(`videos: ${videos.length} saved`);
}

// ---------- Podcast ----------
async function channelIdFor(urlOrId) {
  if (/^UC[\w-]{22}$/.test(urlOrId)) return urlOrId;
  const html = await get(urlOrId.startsWith("http") ? urlOrId : `https://www.youtube.com/@${urlOrId}`);
  const id = (html.match(/"(?:externalId|channelId)":"(UC[\w-]{22})"/) || [])[1];
  if (!id) throw new Error(`could not find the YouTube channel id for ${urlOrId}`);
  return id;
}
async function latestLongVideos(channelId, n) {
  let xml;
  try { xml = await get(`https://www.youtube.com/feeds/videos.xml?playlist_id=UULF${channelId.slice(2)}`); }
  catch { xml = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`); }
  return blocks(xml, "entry").slice(0, n).map((e) => ({
    id: tag(e, "yt:videoId"),
    title: tag(e, "title"),
    published: tag(e, "published").slice(0, 10),
    url: `https://www.youtube.com/watch?v=${tag(e, "yt:videoId")}`,
  }));
}

async function updatePodcast() {
  const p = config.podcast;
  let feedUrl = p.feedUrl, appleUrl = p.appleUrl;
  if (!feedUrl) {
    const show = JSON.parse(await get(`https://itunes.apple.com/lookup?id=${p.appleId}&entity=podcast`)).results?.[0];
    if (!show?.feedUrl) throw new Error("Apple Podcasts lookup returned no feed");
    feedUrl = show.feedUrl; appleUrl = show.collectionViewUrl || appleUrl;
  }
  const xml = await get(feedUrl);
  const episodes = blocks(xml, "item").slice(0, 6).map((it) => ({
    title: tag(it, "title"),
    date: new Date(tag(it, "pubDate")).toISOString().slice(0, 10),
    duration: tag(it, "itunes:duration"),
    audio: attr(it, "enclosure", "url"),
    link: tag(it, "link") || appleUrl,
  }));
  if (!episodes.length) throw new Error("the podcast feed had no episodes");
  // The newest full episode on the show's YouTube channel, shown as a video.
  let youtube = null;
  const yt = p.youtubeChannelId || p.youtubeUrl;
  if (yt) {
    try { youtube = (await latestLongVideos(await channelIdFor(yt), 1))[0] || null; }
    catch (e) { console.error(`::warning::podcast YouTube not read: ${e.message}`); }
  }
  await writeJSON("podcast.json", { updated: new Date().toISOString(), appleUrl, youtube, episodes });
  console.log(`podcast: ${episodes.length} episodes saved${youtube ? ", plus the latest YouTube episode" : ""}`);
}

// ---------- Punchup ----------
async function updateShows() {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ userAgent: undefined });
    await page.goto(`https://punchup.live/${config.punchup}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    const hasShows = await page.waitForSelector('a[href*="/e/"]', { timeout: 20000 }).then(() => true, () => false);
    if (hasShows) {
      // Punchup lists a handful of dates until "See all" is pressed.
      const more = page.locator("a, button").filter({ hasText: /^\s*(see all|view all|show all|show more|load more)\b/i }).first();
      if (await more.count()) { await more.click().catch(() => {}); await page.waitForTimeout(2500); }
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(1500);
    } else {
      // No event links at all: either genuinely no shows, or the page failed.
      const text = (await page.textContent("body")) || "";
      if (!/durena/i.test(text)) throw new Error("punchup page did not load properly");
    }
    const raw = hasShows ? await page.evaluate(extractShows) : [];
    const { shows, bad } = normalizeShows(raw);
    if (bad.length) throw new Error(`could not read ${bad.length} show(s) on punchup; not saving`);
    const old = await readJSON("shows.json", { shows: [] });
    if (old.shows.length >= 6 && shows.length < old.shows.length / 3 && !process.env.ALLOW_BIG_DROP) {
      throw new Error(`show count fell from ${old.shows.length} to ${shows.length}; not saving (set ALLOW_BIG_DROP=1 if real)`);
    }
    await writeJSON("shows.json", { updated: new Date().toISOString(), shows });
    console.log(`shows: ${shows.length} saved`);
  } finally {
    await browser.close();
  }
}

const jobs = { shows: updateShows, videos: updateVideos, podcast: updatePodcast };
const only = process.argv[2];
let failed = 0;
for (const [name, fn] of Object.entries(jobs)) {
  if (only && only !== name) continue;
  try { await fn(); } catch (e) { failed++; console.error(`::warning::${name} not updated: ${e.message}`); }
}
process.exitCode = failed === Object.keys(jobs).length ? 1 : 0;
