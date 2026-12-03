// Builds the whole site into dist/: one index.html with the styles inline, plus
// anything in assets/. All content comes from site.config.json and data/*.json,
// so the page is plain HTML that loads fast and shows up properly in Google.
// Run: node scripts/build.mjs

import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "dist");
const read = async (f) => JSON.parse(await fs.readFile(path.join(ROOT, f), "utf8"));
const cfg = await read("site.config.json");
const { shows } = await read("data/shows.json");
const pod = await read("data/podcast.json");
const { videos } = await read("data/videos.json");
const hasPhoto = existsSync(path.join(ROOT, "assets", "hero.jpg"));

const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const parts = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return { y, mon: MON[m - 1], d, wd: DAY[dt.getUTCDay()] };
};
const nice = (iso) => { if (!iso) return ""; const p = parts(iso); return `${p.mon} ${p.d}, ${p.y}`; };
const today = new Date().toISOString().slice(0, 10);
const upcoming = shows.filter((s) => s.date >= today);
const next = upcoming[0];

const direct = (u) => (u && !/punchup\.live/i.test(u) ? u : ""); const tourRows = upcoming.map((s) => {
  const p = parts(s.date);
  const sold = s.status === "sold_out";
  return `<li class="show${sold ? " sold" : ""}">
  <div class="when"><span class="d">${p.d}</span><span class="m">${p.mon}</span><span class="wd">${p.wd}${s.time ? " · " + esc(s.time) : ""}</span></div>
  <div class="where"><b>${esc(s.city)}</b><span>${esc(s.venue)}</span></div>
  ${sold
    ? `<a class="btn ghost" href="${esc(direct(s.ticketUrl) || "#tour")}">Sold out</a>`
    : `${direct(s.ticketUrl) ? `<a class="btn" href="${esc(direct(s.ticketUrl))}">Tickets</a>` : `<span class="btn ghost">Tickets soon</span>`}`}
</li>`;
}).join("\n");

const eps = pod.episodes || [];
const latest = eps[0];
const epRows = eps.slice(1, 5).map((e) => `<li><a href="${esc(e.link)}"><span>${esc(e.title.replace(/ on 2 Goons$/i, ""))}</span><time>${esc(nice(e.date).replace(/, \d{4}$/, ""))}</time></a></li>`).join("");

const PREVIEW = process.argv.includes("--preview");

// A YouTube video, embedded with YouTube's own player (it shows the real
// thumbnail). The designed card underneath shows if the player can't load.
const ytFrame = (id, title, fallback) => `<div class="frame">${fallback}${PREVIEW || !id ? "" :
  `<iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/${esc(id)}?rel=0" title="${esc(title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture" allowfullscreen></iframe>`}</div>`;

const videoCards = videos.map((v) => `<div class="vid">${ytFrame(v.id, v.title, `<a class="fb" href="${esc(v.url)}"><span class="play"></span></a>`)}
  <a href="${esc(v.url)}"><b>${esc(v.title)}</b></a><time>${esc(nice(v.published))}</time></div>`).join("\n");

const contacts = cfg.contacts.filter((c) => c.email).map((c) => `<div class="contact">
  <span class="role">${esc(c.role)}</span>${c.name ? `<b>${esc(c.name)}</b>` : ""}
  <a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div>`).join("");
const dur = (d = "") => { const p = d.split(":").map(Number); if (p.length < 2 || p.some(isNaN)) return d; const m = p.length === 3 ? p[0] * 60 + p[1] : p[0]; return `${m} min`; };

const socials = cfg.socials.map((s) => `<a href="${esc(s.url)}">${esc(s.name)}</a>`).join("");
const sp = cfg.special;
const ytWatch = `https://www.youtube.com/watch?v=${esc(sp.youtubeId)}`;

const stats = (cfg.stats || []).map((t) => `<li>${esc(t)}</li>`).join("");


// The club: brick wall, neon sign, spotlight on the mic, the crowd in front.
// Replaced by a photo as soon as assets/hero.jpg exists.
const heads = Array.from({ length: 9 }, (_, i) => {
  const x = 20 + i * 70 + (i % 2) * 14, y = 600 + (i % 3) * 10, r = 30 + (i * 7) % 9;
  return `<circle cx="${x}" cy="${y}" r="${r}"/><rect x="${x - r * 1.9}" y="${y + r * 0.6}" width="${r * 3.8}" height="80" rx="${r}"/>`;
}).join("");
const stage = `<svg class="stage" viewBox="0 0 640 680" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs>
    <pattern id="brick" width="64" height="30" patternUnits="userSpaceOnUse">
      <rect width="64" height="30" fill="#2a1612"/>
      <rect x="1.5" y="1.5" width="61" height="13" rx="1.5" fill="#5a2a20"/>
      <rect x="-30.5" y="16.5" width="61" height="12" rx="1.5" fill="#4d241c"/><rect x="33.5" y="16.5" width="61" height="12" rx="1.5" fill="#61301f"/>
    </pattern>
    <radialGradient id="lit" cx="52%" cy="48%" r="62%"><stop offset="0" stop-color="#0c0b0b" stop-opacity="0"/><stop offset=".7" stop-color="#0c0b0b" stop-opacity=".7"/><stop offset="1" stop-color="#0c0b0b" stop-opacity=".97"/></radialGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9c2" stop-opacity=".1"/><stop offset="1" stop-color="#ffe9c2" stop-opacity=".42"/></linearGradient>
    <radialGradient id="pool" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe9c2" stop-opacity=".8"/><stop offset="1" stop-color="#ffe9c2" stop-opacity="0"/></radialGradient>
    <filter id="glow" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="640" height="680" fill="url(#brick)"/>
  <rect width="640" height="680" fill="url(#lit)"/>
  <g filter="url(#glow)" font-family="Anton, Impact, sans-serif" text-anchor="middle">
    <text x="330" y="150" font-size="112" fill="none" stroke="#ff3b30" stroke-width="5" letter-spacing="6">COMEDY</text>
    <text x="330" y="208" font-size="40" fill="#ffd9a0" letter-spacing="14">LIVE TONIGHT</text>
  </g>
  <polygon points="300,-20 370,-20 560,520 140,520" fill="url(#beam)"/>
  <rect y="500" width="640" height="180" fill="#1a1110"/>
  <rect y="500" width="640" height="6" fill="#3a221c"/>
  <ellipse cx="345" cy="520" rx="230" ry="38" fill="url(#pool)"/>
  <g fill="#0c0b0b">
    <ellipse cx="340" cy="522" rx="58" ry="8" opacity=".7"/>
    <rect x="336" y="268" width="8" height="250"/>
    <path d="M302 520 L340 496 L378 520 Z"/>
    <rect x="332" y="262" width="16" height="11" rx="2"/>
    <path d="M340 268 L308 228" stroke="#0c0b0b" stroke-width="6" stroke-linecap="round"/>
    <rect x="290" y="200" width="22" height="42" rx="10" transform="rotate(-38 301 221)"/>
  </g>
  <g fill="#e5322d"><rect x="420" y="384" width="66" height="7" rx="2"/><rect x="426" y="391" width="6" height="124"/><rect x="474" y="391" width="6" height="124"/><rect x="424" y="452" width="58" height="5"/></g>
  <g fill="#050404">${heads}</g>
</svg>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(cfg.name)}</title>
<meta name="description" content="Official site of ${esc(cfg.name)}, stand-up comedian. Tour dates, the special, the 2 Goons podcast and booking.">
<meta property="og:title" content="${esc(cfg.name)}">
<meta property="og:description" content="Tour dates, the special, the 2 Goons podcast and booking.">
<meta property="og:url" content="https://${esc(cfg.domain)}">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* VOICE occasion: a comedian's own site, loud but tidy
   IDEA a comedy club at showtime: brick wall, one spotlight, the marquee red
   PICTURE the stage with an empty mic in the spotlight (or Che's photo)
   COLOUR club black ground, warm off-white ink, marquee red, spotlight cream
   TYPE Anton display + Inter text
   LAYOUT laptop: name left, stage right, next show under; phone: name, stage, button */
:root{color-scheme:dark;--bg:#0c0b0b;--panel:#161413;--line:#2b2726;--ink:#f6f1ea;--muted:#aaa198;--red:#e5322d;--red2:#c62722;--cream:#f3e3c3}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth;overflow-x:clip}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip;-webkit-font-smoothing:antialiased}
a{color:inherit}
.wrap{max-width:1240px;margin:0 auto;padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px))}
.disp{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;letter-spacing:.01em;line-height:.95}
h2{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;font-size:clamp(40px,6vw,72px);line-height:.95;margin:0}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 22px;background:var(--red);color:#fff;text-decoration:none;font-weight:700;font-size:15px;border-radius:4px;white-space:nowrap;transition:background .15s}
.btn:hover{background:var(--red2)}
.btn.ghost{background:transparent;border:1px solid #4a4341;color:var(--ink)}
.btn.ghost:hover{border-color:var(--ink)}
nav{position:sticky;top:0;z-index:5;background:rgb(12 11 11 / .92);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);padding-top:env(safe-area-inset-top,0px)}
nav .wrap{display:flex;align-items:center;gap:24px;height:64px}
nav .logo{font-family:Anton,Impact,sans-serif;font-size:24px;text-decoration:none;text-transform:uppercase;letter-spacing:.02em;margin-right:auto}
nav .links{display:flex;gap:22px}
nav .links a{text-decoration:none;color:var(--muted);font-weight:500;font-size:15px}
nav .links a:hover{color:var(--ink)}
.hero{position:relative;overflow:hidden;border-bottom:1px solid var(--line)}
.hero .wrap{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);align-items:end;min-height:min(78svh,720px)}
.hero .copy{padding-block:64px 48px;position:relative;z-index:1}
.hero .kicker{color:var(--red);font-weight:700;font-size:17px;margin:0 0 14px}
.hero h1{font-size:clamp(76px,12.5vw,176px);margin:0}
.hero p.tag{color:var(--muted);font-size:18px;max-width:32ch;margin:22px 0 30px}
.hero .ctas{display:flex;flex-wrap:wrap;gap:12px}
.stats{list-style:none;margin:34px 0 0;padding:20px 0 0;border-top:1px solid var(--line);display:flex;flex-wrap:wrap;gap:10px 26px;font-size:14px;font-weight:600;color:var(--ink)}
.stats li::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--red);margin-right:9px;vertical-align:2px}
.hero .pic.photo img{object-position:50% 38%}
.hero .pic{align-self:stretch;position:relative;margin-right:calc(-1*max(5vw,16px) - max(0px,(100vw - 1240px)/2));min-height:420px}
.hero .pic svg,.hero .pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.hero .pic::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,var(--bg),transparent 30%)}
.next{background:var(--red);color:#fff}
.next .wrap{display:flex;align-items:center;gap:18px;flex-wrap:wrap;padding-block:16px}
.next b{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;font-size:24px;letter-spacing:.02em}
.next span{font-weight:500}
.next a{margin-left:auto;color:#fff;font-weight:700;text-decoration:none;border-bottom:2px solid #fff;white-space:nowrap}
section{padding-block:clamp(56px,8vw,104px)}
.head{display:flex;align-items:end;justify-content:space-between;gap:20px;flex-wrap:wrap;margin-bottom:32px}
.head p{margin:0;color:var(--muted);font-size:14px}
.shows{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
.show{display:grid;grid-template-columns:150px minmax(0,1fr) auto;gap:24px;align-items:center;padding-block:20px;border-bottom:1px solid var(--line)}
.when{display:grid;grid-template-columns:auto 1fr;column-gap:10px;align-items:baseline}
.when .d{font-family:Anton,Impact,sans-serif;font-size:46px;line-height:1;grid-row:span 2}
.when .m{font-weight:700;text-transform:uppercase;font-size:15px;color:var(--red)}
.when .wd{font-size:14px;color:var(--muted);white-space:nowrap}
.where b{display:block;font-size:20px}
.where span{color:var(--muted)}
.show.sold .where,.show.sold .when{opacity:.55}
.empty{border:1px dashed #3a3433;padding:28px;border-radius:6px;color:var(--muted)}
.empty a{color:var(--ink);font-weight:600}
.special{background:var(--red);color:#fff}
.special .wrap{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:clamp(28px,5vw,72px);align-items:center}
.frame{position:relative;aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:#120f0e;box-shadow:0 18px 40px -18px rgb(0 0 0 / .6)}
.frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;z-index:1}
.fb{position:absolute;inset:0;display:block;text-decoration:none;color:var(--ink)}
.play{position:absolute;right:clamp(16px,2.4vw,28px);bottom:clamp(16px,2.4vw,28px);width:64px;height:64px;border-radius:50%;background:var(--red);display:grid;place-items:center;transition:transform .15s}
.fb:hover .play{transform:scale(1.07)}
.play::before{content:"";border-left:20px solid #fff;border-top:12px solid transparent;border-bottom:12px solid transparent;margin-left:5px}
.poster{padding:clamp(20px,3vw,36px);background:radial-gradient(120% 90% at 85% 10%,#3a1612,#120f0e 60%)}
.poster .t{font-family:Anton,Impact,sans-serif;text-transform:uppercase;font-size:clamp(34px,4.6vw,60px);line-height:.95;display:block}
.poster .t em{font-style:normal;color:var(--cream)}
.poster .by{position:absolute;left:clamp(20px,3vw,36px);bottom:clamp(18px,2.6vw,30px);font-weight:600;font-size:14px;color:var(--muted)}
.podart{background:var(--red);padding:clamp(18px,3vw,30px)}
.podart .logo{font-family:Anton,Impact,sans-serif;text-transform:uppercase;font-size:clamp(56px,8vw,96px);line-height:.88;color:#16110f;display:block}
.podart .num{position:absolute;left:clamp(18px,3vw,30px);bottom:clamp(16px,2.4vw,28px);font-family:Anton,Impact,sans-serif;font-size:30px;color:#fff}
.podart .play{background:#16110f}
.special h2{margin-bottom:18px;font-size:clamp(40px,5vw,64px)}
.special p{font-size:18px;max-width:46ch;margin:0 0 26px}
.special .btn{background:#fff;color:#16110f}
.special .btn:hover{background:var(--cream)}
.meta{font-size:14px;font-weight:600;opacity:.85;margin-bottom:10px}
.pod .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(28px,5vw,72px)}
.pod .lede{color:var(--muted);font-size:18px;margin:16px 0 24px;max-width:40ch}
.listen{display:flex;flex-wrap:wrap;gap:10px}
.pod .wrap{align-items:start;grid-template-areas:"intro ep" "recent ep";row-gap:0}
.pod-intro{grid-area:intro}.pod .ep{grid-area:ep}.recent{grid-area:recent}
.ep .frame{margin-bottom:18px}
.ep .meta{color:var(--red);opacity:1}
.ep h3{font-size:clamp(20px,2.2vw,26px);line-height:1.25;margin:0 0 16px}
.ep audio{width:100%}
.sub{font-size:14px;color:var(--muted);font-weight:600;margin:40px 0 4px}
.eps{list-style:none;padding:0;margin:0}
.eps a{display:flex;justify-content:space-between;gap:16px;padding:13px 2px;border-top:1px solid var(--line);text-decoration:none}
.eps a:hover span{color:var(--red)}
.eps time{color:var(--muted);font-size:14px;white-space:nowrap}
.vids{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}
.vid{display:grid;gap:8px;align-content:start}
.vid a{text-decoration:none}
.vid .play{width:48px;height:48px}
.vid b{font-size:16px;line-height:1.3}
.vid time{color:var(--muted);font-size:14px}
.book{border-top:1px solid var(--line)}
.contacts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:16px}
.contact{background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:22px;display:grid;gap:4px}
.contact .role{color:var(--red);font-weight:700;font-size:14px}
.contact a{font-size:18px;font-weight:600;overflow-wrap:anywhere;text-decoration:none}
.contact a:hover{color:var(--red)}
footer{border-top:1px solid var(--line);padding-block:32px calc(32px + env(safe-area-inset-bottom,0px));color:var(--muted);font-size:14px}
footer .wrap{display:flex;flex-wrap:wrap;gap:16px 28px;align-items:center}
footer .soc{display:flex;flex-wrap:wrap;gap:20px;margin-left:auto}
footer a{text-decoration:none;color:var(--ink);font-weight:600}
footer a:hover{color:var(--red)}
@media (max-width:900px){
  nav .links{display:none}
  .hero .wrap{grid-template-columns:1fr;min-height:0}
  .hero .copy{padding-block:40px 8px;order:0}
  .hero .pic{order:1;min-height:min(125vw,560px);margin-right:calc(-1*max(5vw,16px));margin-left:calc(-1*max(5vw,16px))}
  .hero .pic::after{background:linear-gradient(0deg,transparent 70%,var(--bg))}
  .special .wrap,.pod .wrap{grid-template-columns:1fr}
  .pod .wrap{grid-template-areas:"intro" "ep" "recent";row-gap:32px}
  .vids{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:600px){
  .show{grid-template-columns:minmax(0,1fr) auto;gap:10px 16px}
  .when{grid-column:1/-1}
  .when .d{font-size:36px}
  .vids{grid-template-columns:1fr}
  .next a{margin-left:0}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
</style>
</head>
<body>
<nav><div class="wrap">
  <a class="logo" href="#top">${esc(cfg.name)}</a>
  <div class="links"><a href="#tour">Tour</a><a href="#special">Special</a><a href="#podcast">Podcast</a>${videos.length ? '<a href="#videos">Videos</a>' : ""}<a href="#contact">Contact</a></div>
  <a class="btn" href="#tour">Tickets</a>
</div></nav>

<header class="hero" id="top"><div class="wrap">
  <div class="copy">
    <p class="kicker">Stand-up comedian</p>
    <h1 class="disp">Che<br>Durena</h1>
    <p class="tag">${esc(cfg.tagline)}</p>
    <div class="ctas"><a class="btn" href="#tour">See tour dates</a><a class="btn ghost" href="#special">Watch the special</a></div>
    ${stats ? `<ul class="stats">${stats}</ul>` : ""}
  </div>
  <div class="pic${hasPhoto ? " photo" : ""}">${hasPhoto ? `<img src="hero.jpg" alt="${esc(cfg.name)} on stage">` : stage}</div>
</div></header>

${next ? `<div class="next"><div class="wrap">
  <b>Next show</b><span>${esc(parts(next.date).wd)}, ${esc(nice(next.date))} · ${esc(next.city)} · ${esc(next.venue)}</span>
  ${direct(next.ticketUrl) ? `<a href="${esc(direct(next.ticketUrl))}">Get tickets</a>` : ""}
</div></div>` : ""}

<section id="tour"><div class="wrap">
  <div class="head"><h2>On tour</h2><p>Tap tickets to buy straight from the venue.</p></div>
  ${upcoming.length ? `<ul class="shows">${tourRows}</ul>` : `<div class="empty">New dates are on the way. Check back soon.</div>`}
</div></section>

<section class="special" id="special"><div class="wrap">
  ${ytFrame(sp.youtubeId, sp.title, `<a class="fb poster" href="${ytWatch}" aria-label="Watch ${esc(sp.title)} on YouTube">
    <span class="t">How to make<br>your <em>balls</em><br>bigger</span>
    <span class="by">Che Durena · LOL! Stand-Up</span><span class="play" aria-hidden="true"></span></a>`)}
  <div>
    <div class="meta">The special · ${esc(sp.runtime)} · free on YouTube</div>
    <h2>${esc(sp.title)}</h2>
    <p>${esc(sp.blurb)}</p>
    <a class="btn" href="${ytWatch}">Watch on YouTube</a>
  </div>
</div></section>

<section class="pod" id="podcast"><div class="wrap">
  <div class="pod-intro">
    <h2>2 Goons</h2>
    <p class="lede">The weekly podcast with Che and ${esc(cfg.podcast.cohost)}. Two goons talk to other goons, and some regular folk too.</p>
    <div class="listen">
      <a class="btn" href="${esc(pod.youtube?.url || cfg.podcast.youtubeUrl || "https://www.youtube.com/@" + cfg.youtube.handle)}">YouTube</a>
      <a class="btn ghost" href="${esc(pod.appleUrl || cfg.podcast.appleUrl)}">Apple Podcasts</a>
      <a class="btn ghost" href="${esc(cfg.podcast.spotifyUrl)}">Spotify</a>
    </div>
  </div>
  ${latest ? `<div class="ep">
    ${ytFrame(pod.youtube?.id, latest.title, `<a class="fb podart" href="${esc(pod.youtube?.url || latest.link)}"><span class="logo">2<br>Goons</span><span class="num">${esc((latest.title.match(/^#\d+/) || [""])[0])}</span><span class="play" aria-hidden="true"></span></a>`)}
    <div class="meta">Latest episode${latest.date ? " · " + esc(nice(latest.date)) : ""}${latest.duration ? " · " + esc(dur(latest.duration)) : ""}</div>
    <h3>${esc(latest.title.replace(/ on 2 Goons$/i, ""))}</h3>
    ${latest.audio ? `<audio controls preload="none" src="${esc(latest.audio)}"></audio>` : ""}
  </div>` : ""}
  ${epRows ? `<div class="recent"><h3 class="sub">Recent episodes</h3><ul class="eps">${epRows}</ul></div>` : ""}
</div></section>

${videos.length ? `<section id="videos"><div class="wrap">
  <div class="head"><h2>Stand-up clips</h2><a class="btn ghost" href="https://www.youtube.com/@${esc(cfg.youtube.handle)}">YouTube channel</a></div>
  <div class="vids">${videoCards}</div>
</div></section>` : ""}

<section class="book" id="contact"><div class="wrap">
  <div class="head"><h2>Contact</h2><p>For bookings, press and everything else.</p></div>
  <div class="contacts">${contacts}</div>
</div></section>

<footer><div class="wrap">
  <span>© ${new Date().getFullYear()} ${esc(cfg.name)}</span>
  <div class="soc">${socials}</div>
</div></footer>
</body>
</html>
`;

await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });
await fs.writeFile(path.join(OUT, "index.html"), html);
if (existsSync(path.join(ROOT, "assets"))) await fs.cp(path.join(ROOT, "assets"), OUT, { recursive: true });
await fs.writeFile(path.join(OUT, "CNAME"), cfg.domain + "\n");
console.log(`built dist/index.html (${upcoming.length} shows, ${eps.length} episodes, ${videos.length} videos)`);
