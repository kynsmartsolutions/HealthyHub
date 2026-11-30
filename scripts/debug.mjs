import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL || "http://localhost:5173";
const CHROME =
  process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });

const bad = [];
page.on("response", (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
page.on("requestfailed", (r) => bad.push(`FAILED ${r.url()} ${r.failure()?.errorText}`));

await page.goto(`${BASE}/`, { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 1500));

// slow, thorough scroll
await page.evaluate(async () => {
  const h = document.body.scrollHeight;
  for (let y = 0; y <= h; y += 250) {
    window.scrollTo(0, y);
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 90)));
  }
  await new Promise((r) => setTimeout(r, 600));
  window.scrollTo(0, 0);
});
await new Promise((r) => setTimeout(r, 2500));

const imgDiag = await page.evaluate(() =>
  Array.from(document.querySelectorAll("img")).map((i) => ({
    src: (i.currentSrc || i.src).split("/").pop(),
    complete: i.complete,
    nw: i.naturalWidth,
    loading: i.getAttribute("loading"),
    display: getComputedStyle(i).display,
    w: i.getBoundingClientRect().width,
    h: i.getBoundingClientRect().height,
  })),
);

const revealDiag = await page.evaluate(() => {
  const all = Array.from(document.querySelectorAll(".reveal"));
  return {
    total: all.length,
    hidden: all
      .filter((el) => !el.classList.contains("is-visible"))
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          tag: el.tagName.toLowerCase(),
          cls: el.className.slice(0, 70),
          text: (el.textContent || "").trim().slice(0, 40),
          top: Math.round(r.top + window.scrollY),
          h: Math.round(r.height),
          display: getComputedStyle(el).display,
          opacity: getComputedStyle(el).opacity,
        };
      }),
  };
});

console.log("=== HTTP problems ===");
console.log(bad.length ? bad.join("\n") : "(none)");

console.log("\n=== IMAGES ===");
imgDiag.forEach((i) => {
  const flag = i.nw === 0 ? (i.complete ? "*** BROKEN ***" : "*** NOT LOADED ***") : "ok";
  console.log(`${flag.padEnd(18)} ${i.src.padEnd(34)} complete=${i.complete} nw=${i.nw} loading=${i.loading} box=${Math.round(i.w)}x${Math.round(i.h)}`);
});

console.log(`\n=== REVEALS: total=${revealDiag.total} hidden=${revealDiag.hidden.length} ===`);
revealDiag.hidden.forEach((h) => console.log(`top=${String(h.top).padStart(6)} h=${String(h.h).padStart(5)} op=${h.opacity} disp=${h.display} :: ${h.cls}\n         "${h.text}"`));

await browser.close();
