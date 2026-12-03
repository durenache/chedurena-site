// Reads the shows off a rendered punchup.live profile page.
//
// extractShows() runs INSIDE the browser through page.evaluate, so it must stay
// self-contained. A show is identified by its punchup event link (/e/<id>);
// punchup draws each show more than once (desktop and mobile copies, plus a
// "Shows near you" block), and all copies are merged by that id. Every field is
// found by what its text looks like, never by its position in the markup.

export function extractShows() {
  const TICKET = new Set(["buy tickets", "tickets", "get tickets", "buy ticket", "ticket"]);
  const SOLD = new Set(["sold out", "join waitlist", "waitlist", "join the waitlist"]);
  const DATE_RE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i;
  const TIME_RE = /\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\b/i;
  const WEEKDAY_RE = /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*[–-]?\s*$/i;
  const CITY_RE = /^[^,]{2,40},\s*[A-Za-z .]{2,30}$/;
  const norm = (s) => (s || "").replace(/\s+/g, " ").trim();

  const idOf = (a) => {
    try {
      const u = new URL(a.getAttribute("href") || "", location.href);
      if (!/(^|\.)punchup\.live$/.test(u.hostname) && u.hostname !== location.hostname) return null;
      const m = u.pathname.match(/^\/e\/([^/?#]+)/);
      return m ? m[1] : null;
    } catch { return null; }
  };
  const kind = (el) => {
    const t = norm(el.textContent).toLowerCase();
    return TICKET.has(t) ? "ticket" : SOLD.has(t) ? "sold" : null;
  };

  const byId = new Map();
  for (const a of document.querySelectorAll('a[href*="/e/"]')) {
    const id = idOf(a);
    if (!id) continue;
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(a);
  }
  const otherIdInside = (el, id) =>
    [...el.querySelectorAll('a[href*="/e/"]')].some((x) => { const y = idOf(x); return y && y !== id; });

  const shows = [];
  for (const [id, anchors] of byId) {
    const leaves = [];
    for (const a of anchors) {
      for (const el of [a, ...a.querySelectorAll("*")]) {
        if (el.childElementCount === 0 && norm(el.textContent)) leaves.push(norm(el.textContent));
      }
    }
    const used = new Set();
    const take = (test) => {
      const v = leaves.find((t) => !used.has(t) && test(t));
      if (v) used.add(v);
      return v || "";
    };
    const dateText = take((t) => DATE_RE.test(t));
    const timeText = take((t) => TIME_RE.test(t) && t.length < 20);
    leaves.filter((t) => WEEKDAY_RE.test(t)).forEach((t) => used.add(t));
    const city = take((t) => CITY_RE.test(t));
    const venue = take((t) => t.length > 1 && t.length < 80 && !DATE_RE.test(t) && !WEEKDAY_RE.test(t) && !TIME_RE.test(t));

    // The ticket control sits in the smallest ancestor of an event link that holds
    // one, without climbing into a block that belongs to another show.
    let ticketUrl = "", status = "on_sale";
    for (const a of anchors) {
      let el = a, found = null;
      while (el && el !== document.body) {
        found = [...el.querySelectorAll("a, button")].find((c) => kind(c) && !idOf(c));
        if (found) break;
        const p = el.parentElement;
        if (!p || otherIdInside(p, id)) break;
        el = p;
      }
      if (found) {
        if (kind(found) === "sold") status = "sold_out";
        else if (found.tagName === "A") ticketUrl = found.href;
        break;
      }
    }

    const d = dateText.match(DATE_RE);
    const t = timeText.match(TIME_RE);
    shows.push({
      id,
      month: d ? d[1].toLowerCase() : "",
      day: d ? Number(d[2]) : 0,
      year: d && d[3] ? Number(d[3]) : 0,
      time: t ? `${Number(t[1])}${t[2] && t[2] !== "00" ? ":" + t[2] : ""} ${t[3].toUpperCase()}M` : "",
      city,
      venue,
      ticketUrl,
      status,
      eventUrl: new URL(`/e/${id}`, "https://punchup.live").href,
    });
  }
  return shows;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// Punchup usually prints "November 20" with no year. A month earlier than this
// month means next year; tour dates are never listed in the past.
export function normalizeShows(raw, today = new Date()) {
  const out = [];
  const bad = [];
  for (const s of raw) {
    const m = MONTHS.indexOf(s.month);
    if (m < 0 || !s.day) { bad.push(s.id); continue; }
    let y = s.year;
    if (!y) {
      y = today.getFullYear();
      const thisMonth = today.getMonth();
      if (m < thisMonth - 1) y += 1;
    }
    const date = `${y}-${String(m + 1).padStart(2, "0")}-${String(s.day).padStart(2, "0")}`;
    out.push({
      date,
      time: s.time,
      city: s.city,
      venue: s.venue,
      ticketUrl: s.ticketUrl || s.eventUrl,
      status: s.status,
      eventUrl: s.eventUrl,
    });
  }
  const mins = (t) => {
    const x = (t || "").match(/(\d+)(?::(\d+))?\s*([AP])M/);
    return x ? ((Number(x[1]) % 12) + (x[3] === "P" ? 12 : 0)) * 60 + Number(x[2] || 0) : 0;
  };
  out.sort((a, b) => a.date.localeCompare(b.date) || mins(a.time) - mins(b.time));
  return { shows: out, bad };
}
