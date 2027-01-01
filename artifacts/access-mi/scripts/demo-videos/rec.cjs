// Records the captioned, silent demo videos served from public/videos/.
//   node scripts/demo-videos/rec.cjs <id|all> [wide|tall|both]
// Needs Playwright (with Chromium) and ffmpeg already installed; nothing is
// added to package.json. Output goes to $DEMO_OUT (default: a temp folder).
// Copy <id>-wide.mp4/.jpg to public/videos/<id>.mp4/.jpg and
// <id>-tall.mp4/.jpg to public/videos/<id>-tall.mp4/.jpg (record with `both`).
// Captions sit in a band under the page picture, so they never cover the site
// (including the crisis bar and quick exit). A failed tour exits non-zero.
// The videos are recordings of the live site: re-record them, never edit them,
// when those screens change, and keep src/config/demoVideos.ts in step.
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = require("@playwright/test"));
}
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");
const TOURS = require("./tours.cjs");

const FPS = 30;
// H is the whole frame; the page viewport is H minus the caption band. The
// narrow page widths keep text readable when the video is embedded small.
const FORMATS = {
  wide: { W: 1024, H: 576, BAND: 80, SCALE: 1.875, mobile: false },
  tall: { W: 432, H: 768, BAND: 104, SCALE: 2.5, mobile: true },
};
const OUT = process.env.DEMO_OUT || path.join(os.tmpdir(), "accessmi-demos");
const PTR =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 2l15 9.2-6.6 1.5 3.9 7.3-2.9 1.5-3.8-7.3L4 19z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';

function css(brand, f) {
  return `
*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}
#tour-ptr{position:fixed;left:0;top:0;z-index:2147483002;pointer-events:none;width:24px;height:24px;${f.mobile ? "display:none" : ""}}
#tour-ring{position:fixed;z-index:2147483001;pointer-events:none;border:3px solid ${brand.ring};border-radius:50%;display:none}
#tour-card{position:fixed;inset:0;z-index:2147483003;background:${brand.card};display:none;flex-direction:column;
  align-items:center;justify-content:center;text-align:center;padding:${f.mobile ? 28 : 48}px}
#tour-card .k{font:700 ${f.mobile ? 13 : 15}px/1 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:${brand.accent}}
#tour-card .t{font:600 ${f.mobile ? 32 : 46}px/1.15 Georgia,"Times New Roman",serif;color:${brand.ink};margin:22px 0 16px;max-width:820px}
#tour-card .s{font:400 ${f.mobile ? 18 : 22}px/1.5 system-ui,sans-serif;color:${brand.sub};max-width:700px}
#tour-card .r{width:64px;height:3px;background:${brand.accent};margin-top:30px;border-radius:2px}
`;
}

// The caption band under the page picture, drawn once per distinct caption.
function bandHtml(text, background, fg, f) {
  const safe = text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;width:${f.W}px;height:${f.BAND}px;display:flex;align-items:center;justify-content:center;
text-align:center;background:${background};color:${fg};font:600 ${f.mobile ? 19 : 23}px/1.35 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif">
<div style="padding:0 ${f.mobile ? 16 : 32}px">${safe}</div></body>`;
}

function makeTour(page, dir, f) {
  const W = f.W;
  const H = f.H - f.BAND;
  const frames = [];
  let n = 0;
  let lastCap = "";
  let onCard = false;
  let posterFrame = null;
  let cur = { x: W * 0.62, y: H * 0.42 };
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  async function shot(dur = 1 / FPS) {
    const file = path.join(dir, "f" + String(n++).padStart(5, "0") + ".png");
    await page.screenshot({ path: file });
    frames.push({ file, dur, cap: onCard ? "" : lastCap, card: onCard });
  }
  const hold = (sec) => shot(sec);
  async function setPtr() {
    await page.evaluate(([x, y]) => {
      const p = document.getElementById("tour-ptr");
      if (p) p.style.transform = "translate(" + (x - 4) + "px," + (y - 2) + "px)";
    }, [cur.x, cur.y]);
  }
  async function install(brand) {
    await page.addStyleTag({ content: css(brand, f) });
    await page.evaluate((svg) => {
      for (const id of ["tour-ptr", "tour-ring", "tour-card"]) {
        if (document.getElementById(id)) continue;
        const d = document.createElement("div");
        d.id = id;
        d.setAttribute("aria-hidden", "true");
        document.documentElement.appendChild(d);
      }
      document.getElementById("tour-ptr").innerHTML = svg;
    }, PTR);
    await setPtr();
  }
  // The caption applies to every frame captured from now on.
  async function caption(text) {
    lastCap = text || "";
  }
  async function card(kicker, title, sub, sec) {
    await page.evaluate(([k, t, s]) => {
      const c = document.getElementById("tour-card");
      c.innerHTML = "";
      for (const [cls, txt] of [["k", k], ["t", t], ["s", s], ["r", ""]]) {
        const d = document.createElement("div");
        d.className = cls;
        d.textContent = txt;
        c.appendChild(d);
      }
      c.style.display = "flex";
    }, [kicker, title, sub]);
    onCard = true;
    await hold(sec);
    onCard = false;
    await page.evaluate(() => (document.getElementById("tour-card").style.display = "none"));
  }
  async function scrollTo(y) {
    const from = await page.evaluate(() => window.scrollY);
    const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    const to = Math.max(0, Math.min(max, y));
    if (Math.abs(to - from) < 4) return;
    const steps = Math.min(30, Math.max(12, Math.round(Math.abs(to - from) / 30)));
    for (let i = 1; i <= steps; i++) {
      await page.evaluate((v) => window.scrollTo(0, v), from + (to - from) * ease(i / steps));
      await shot();
    }
  }
  const scrollBy = async (dy) => scrollTo((await page.evaluate(() => window.scrollY)) + dy);
  // Move without capturing the way there.
  async function jump(y) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(400);
  }
  // Use the screen as it is now as the poster (default: the title card).
  async function poster() {
    await shot();
    posterFrame = frames.at(-1);
  }
  async function locate(sel, opts = {}) {
    const el = typeof sel === "string" ? page.locator(sel).first() : sel;
    await el.waitFor({ state: "visible", timeout: 10000 });
    let box = await el.boundingBox();
    if (!opts.noScroll && (box.y < 130 || box.y + box.height > H - 30)) {
      const sy = await page.evaluate(() => window.scrollY);
      await scrollTo(sy + box.y + box.height / 2 - H * (opts.at || 0.42));
      box = await el.boundingBox();
    }
    return { el, x: box.x + box.width * (opts.fx ?? 0.5), y: box.y + box.height * (opts.fy ?? 0.5) };
  }
  async function moveTo(sel, opts) {
    const t = await locate(sel, opts);
    const from = { ...cur };
    const dist = Math.hypot(t.x - from.x, t.y - from.y);
    const steps = Math.min(24, Math.max(8, Math.round(dist / 38)));
    for (let i = 1; i <= steps; i++) {
      const k = ease(i / steps);
      cur = { x: from.x + (t.x - from.x) * k, y: from.y + (t.y - from.y) * k };
      await setPtr();
      await page.mouse.move(cur.x, cur.y);
      await shot();
    }
    return t;
  }
  async function pulse() {
    for (const r of [8, 15, 22, 28]) {
      await page.evaluate(([x, y, rr]) => {
        const g = document.getElementById("tour-ring");
        g.style.display = "block";
        g.style.width = g.style.height = rr * 2 + "px";
        g.style.left = x - rr + "px";
        g.style.top = y - rr + "px";
        g.style.opacity = String(1 - rr / 34);
      }, [cur.x, cur.y, r]);
      await shot();
    }
    await page.evaluate(() => (document.getElementById("tour-ring").style.display = "none"));
  }
  // Re-attach the overlay after a navigation replaced the document.
  async function reinstall(brand) {
    await page.waitForLoadState("domcontentloaded");
    await install(brand);
  }
  async function click(sel, opts = {}) {
    const t = await moveTo(sel, opts);
    await hold(0.25);
    await pulse();
    if (f.mobile) await t.el.click();
    else await page.mouse.click(cur.x, cur.y);
    await page.waitForTimeout(opts.settle || 500);
    if (opts.url) await page.waitForURL(opts.url, { timeout: 20000 });
    if (opts.waitFor) await page.locator(opts.waitFor).first().waitFor({ state: "visible", timeout: 20000 });
    if (opts.nav) {
      await page.waitForLoadState("networkidle").catch(() => {});
      await reinstall(opts.nav);
    }
    await hold(opts.after ?? 0.6);
  }
  async function type(sel, text, opts = {}) {
    await click(sel, { after: 0.2, ...opts });
    for (const ch of text) {
      await page.keyboard.type(ch);
      await shot(0.08);
    }
    await page.waitForTimeout(600);
    await hold(0.5);
  }
  return { frames, install, reinstall, caption, card, hold, jump, poster, scrollTo, scrollBy, moveTo, click, type, shot, page,
    posterFrame: () => posterFrame || frames[0], mobile: f.mobile };
}

(async () => {
  const [want = "all", fmt = "wide"] = process.argv.slice(2);
  fs.mkdirSync(OUT, { recursive: true });
  if (want !== "all" && !TOURS[want]) throw new Error(`unknown tour: ${want}`);
  const browser = await chromium.launch();
  for (const [id, tour] of Object.entries(TOURS)) {
    if (want !== "all" && want !== id) continue;
    for (const fname of fmt === "both" ? ["wide", "tall"] : [fmt]) {
      const f = FORMATS[fname];
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tmp-" + id + "-"));
      const ctx = await browser.newContext({
        viewport: { width: f.W, height: f.H - f.BAND },
        deviceScaleFactor: f.SCALE,
        colorScheme: "light",
        serviceWorkers: "block",
        bypassCSP: true,
        isMobile: f.mobile,
        hasTouch: f.mobile,
        locale: "en-US",
        timezoneId: "America/Detroit",
      });
      // Read-only recording: nothing but GET and HEAD leaves the browser.
      await ctx.route("**/*", (r) => {
        const m = r.request().method();
        if (m === "GET" || m === "HEAD") return r.continue();
        console.log(`blocked ${m} ${r.request().url().slice(0, 100)}`);
        return r.abort();
      });
      // Headless Chromium already makes each site's tracker stand down; this
      // is a second guard so a recording can never reach production analytics.
      await ctx.route(/\/_ah\//, (r) => r.abort());
      if (tour.init) await ctx.addInitScript(tour.init);
      const page = await ctx.newPage();
      try {
        await page.goto(tour.url, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(800);
        const t = makeTour(page, dir, f);
        t.brand = tour.brand;
        await t.install(tour.brand);
        await t.card(tour.name, tour.title, tour.sub, 2.6);
        await tour.run(t);
        await t.caption("");
        await t.card(tour.name, tour.end[0], tour.end[1], 2.6);
        const total = t.frames.reduce((sum, x) => sum + x.dur, 0);
        // Draw the caption bands, then stack each under its page picture.
        const bandPage = await ctx.newPage();
        await bandPage.setViewportSize({ width: f.W, height: f.BAND });
        const bands = new Map();
        for (const frame of t.frames) {
          const key = frame.card ? "card" : "cap:" + frame.cap;
          if (!bands.has(key)) {
            const file = path.join(dir, `band${bands.size}.png`);
            await bandPage.setContent(bandHtml(frame.cap, frame.card ? tour.brand.card : tour.brand.bg, tour.brand.fg, f));
            await bandPage.screenshot({ path: file });
            bands.set(key, file);
          }
          frame.bandFile = bands.get(key);
        }
        await bandPage.close();
        const listOf = (name, pick) => {
          const list = path.join(dir, name);
          fs.writeFileSync(list, t.frames.map((x) => `file '${pick(x)}'\nduration ${x.dur.toFixed(4)}`).join("\n") + `\nfile '${pick(t.frames.at(-1))}'\n`);
          return ["-f", "concat", "-safe", "0", "-i", list];
        };
        // Screenshots can be a pixel short of the scale factor; size them exactly.
        const size = (h) => `scale=${f.W * f.SCALE}:${h * f.SCALE}:flags=lanczos,setsar=1`;
        const mp4 = path.join(OUT, `${id}-${fname}.mp4`);
        execFileSync("ffmpeg", ["-y", "-loglevel", "error",
          ...listOf("pages.txt", (x) => x.file), ...listOf("bands.txt", (x) => x.bandFile),
          "-filter_complex", `[0:v]fps=${FPS},${size(f.H - f.BAND)}[p];[1:v]fps=${FPS},${size(f.BAND)}[b];[p][b]vstack=shortest=1,format=yuv420p[v]`, "-map", "[v]",
          "-c:v", "libx264", "-preset", "slow", "-crf", String(tour.crf || 23),
          "-tune", "stillimage", "-an", "-movflags", "+faststart", mp4]);
        const poster = t.posterFrame();
        execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", poster.file, "-i", poster.bandFile,
          "-filter_complex", `[0:v]${size(f.H - f.BAND)}[p];[1:v]${size(f.BAND)}[b];[p][b]vstack`, "-frames:v", "1", "-q:v", "4", path.join(OUT, `${id}-${fname}.jpg`)]);
        console.log(`${id}-${fname}: ${total.toFixed(1)}s, ${t.frames.length} frames, ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB`);
      } catch (e) {
        await page.screenshot({ path: path.join(OUT, `FAIL-${id}-${fname}.png`) }).catch(() => {});
        process.exitCode = 1;
        console.log(`${id}-${fname}: FAILED ${String(e.message).split("\n")[0].slice(0, 160)}`);
      }
      await ctx.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  await browser.close();
})();
