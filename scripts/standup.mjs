// Reads Che's public "Stand Up" YouTube playlist straight from its page (no API
// key needed). The playlist runs oldest to newest, so the newest clips are at
// the end. YouTube puts the first 100 videos in the page; any beyond that are
// fetched page by page the same way the YouTube site itself loads them.

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function collect(root, found) {
  let token = "";
  (function walk(o) {
    if (!o || typeof o !== "object") return;
    const v = o.lockupViewModel || o.playlistVideoRenderer;
    if (v) {
      const id = v.contentId || v.videoId || "";
      const title = v.metadata?.lockupMetadataViewModel?.title?.content || v.title?.runs?.[0]?.text || "";
      if (/^[\w-]{11}$/.test(id) && title) found.push({ id, title });
    }
    if (o.continuationCommand?.token) token = o.continuationCommand.token;
    for (const k in o) walk(o[k]);
  })(root);
  return token;
}

export async function standupVideos(listId) {
  const r = await fetch(`https://www.youtube.com/playlist?list=${listId}`, {
    headers: { "user-agent": UA, "accept-language": "en-US,en;q=0.9" },
  });
  if (!r.ok) throw new Error(`${r.status} for the Stand Up playlist`);
  const html = await r.text();
  const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!m) throw new Error("could not read the Stand Up playlist page");
  const found = [];
  let token = collect(JSON.parse(m[1]), found);

  // More than 100 videos: keep loading pages. If this ever fails, the first 100 still count.
  const version = (html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/) || [])[1];
  for (let page = 0; token && version && page < 20; page++) {
    try {
      const res = await fetch("https://www.youtube.com/youtubei/v1/browse?prettyPrint=false", {
        method: "POST",
        headers: { "content-type": "application/json", "user-agent": UA },
        body: JSON.stringify({ context: { client: { clientName: "WEB", clientVersion: version, hl: "en" } }, continuation: token }),
      });
      if (!res.ok) break;
      const before = found.length;
      token = collect(await res.json(), found);
      if (found.length === before) break;
    } catch {
      console.log("::warning::could not load more of the Stand Up playlist; using what was read");
      break;
    }
  }

  const seen = new Set();
  const unique = found.filter((v) => (seen.has(v.id) ? false : seen.add(v.id)));
  if (!unique.length) throw new Error("the Stand Up playlist had no videos");
  return unique.reverse().map((v) => ({
    id: v.id,
    title: v.title,
    published: "",
    url: `https://www.youtube.com/watch?v=${v.id}`,
  }));
}
