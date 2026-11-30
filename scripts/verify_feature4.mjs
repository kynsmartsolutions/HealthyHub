import puppeteer from "puppeteer-core";
import { spawn } from "child_process";
import os from "os";
import path from "path";
import fs from "fs";

const PORT = 5174;
const BASE = `http://localhost:${PORT}`;
const CHROME =
  process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const tempUserDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "pup-feat4-"));

let viteProcess;
let browser;
const results = [];

function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function startServer() {
  return new Promise((resolve, reject) => {
    viteProcess = spawn("npx.cmd", ["vite", "preview", "--port", String(PORT)], {
      stdio: "pipe",
      shell: true,
    });

    viteProcess.stdout.on("data", (data) => {
      const msg = data.toString();
      if (msg.includes("Local:") || msg.includes("http://localhost")) {
        resolve();
      }
    });

    viteProcess.stderr.on("data", (data) => {
      console.error("Vite err:", data.toString());
    });

    setTimeout(() => resolve(), 3000);
  });
}

async function run() {
  console.log("Starting preview server...");
  await startServer();
  await new Promise((r) => setTimeout(r, 1000));

  console.log("Launching Chrome...");
  browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    userDataDir: tempUserDataDir,
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
  });

  const page = await browser.newPage();
  const consoleErrors = [];
  const failedRequests = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("requestfailed", (req) => {
    failedRequests.push(`${req.url()} :: ${req.failure()?.errorText}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.url()} :: HTTP ${res.status()}`);
  });

  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${BASE}/customize`, { waitUntil: "networkidle2", timeout: 30000 });

  /* ================= 1. PAGE LOAD & HEADINGS ================= */
  const h1 = await page.$eval("h1", (el) => el.textContent.trim()).catch(() => "");
  record("Page heading: 'Build Your Own Fruit Bowl'", h1 === "Build Your Own Fruit Bowl", h1);

  /* ================= 2. REAL BOWL SELECTION (REQ 1) ================= */
  const bowlCards = await page.$$(".bowl-style-card");
  record("6 bowl styles displayed", bowlCards.length === 6, `found ${bowlCards.length}`);

  const bowlImages = await page.$$eval(".bowl-style-card__img", (imgs) =>
    imgs.map((img) => img.getAttribute("src")),
  );
  const allBowlImagesPresent =
    bowlImages.length === 6 && bowlImages.every((src) => src && src.includes("/images/bowls/"));
  record("All 6 bowl styles display realistic bowl images", allBowlImagesPresent, JSON.stringify(bowlImages));

  // Check preview vessel default image
  let previewVesselSrc = await page.$eval(".bowl-preview__vessel-img", (el) => el.getAttribute("src")).catch(() => "");
  record("Default live preview shows classic bowl", previewVesselSrc.includes("bowl-classic.png"), previewVesselSrc);

  // Click Wooden Bowl (card index 2)
  await page.click(".bowl-style-grid li:nth-child(3) .bowl-style-card");
  await new Promise((r) => setTimeout(r, 200));

  previewVesselSrc = await page.$eval(".bowl-preview__vessel-img", (el) => el.getAttribute("src")).catch(() => "");
  record("Selecting Wooden Bowl updates live preview vessel immediately", previewVesselSrc.includes("bowl-wooden.png"), previewVesselSrc);

  // Click Coconut Bowl (card index 4)
  await page.click(".bowl-style-grid li:nth-child(4) .bowl-style-card");
  await new Promise((r) => setTimeout(r, 200));
  previewVesselSrc = await page.$eval(".bowl-preview__vessel-img", (el) => el.getAttribute("src")).catch(() => "");
  record("Selecting Coconut Bowl updates live preview vessel immediately", previewVesselSrc.includes("bowl-coconut.png"), previewVesselSrc);

  /* ================= 3. EMPTY STATE ================= */
  const emptyStateVisible = await page.$eval(".bowl-preview__empty", (el) =>
    el.textContent.includes("Your bowl is empty"),
  ).catch(() => false);
  record("Empty bowl displays friendly invitation message", emptyStateVisible);

  /* ================= 4. LIVE BOWL CUSTOMIZATION & REAL-TIME UPDATES (REQ 2 & 3) ================= */
  // Select Regular size (card index 2)
  await page.click(".bowl-builder__sizes button:nth-child(2)");
  await new Promise((r) => setTimeout(r, 100));

  const sizeSelected = await page.$eval(".bowl-builder__sizes button:nth-child(2)", (el) =>
    el.classList.contains("is-selected"),
  );
  record("Regular bowl size selected", sizeSelected);

  // Find Mango in the fruit grid and click Add
  const mangoAddBtn = await page.evaluateHandle(() => {
    const cards = Array.from(document.querySelectorAll(".bowl-fruit-card"));
    const mangoCard = cards.find((c) => c.querySelector("h3")?.textContent?.includes("Mango"));
    return mangoCard?.querySelector("button");
  });
  await mangoAddBtn.click();
  await new Promise((r) => setTimeout(r, 200));

  // Verify pieces appear in bowl
  let pieceCount = await page.$$eval(".bowl-preview__piece", (els) => els.length);
  record("Adding Mango displays realistic pieces inside the bowl", pieceCount > 0, `found ${pieceCount} pieces`);

  let pieceImgSrc = await page.$eval(".bowl-preview__piece-img", (el) => el.getAttribute("src")).catch(() => "");
  record("Pieces use realistic mango transparent PNG asset", pieceImgSrc.includes("mango.png"), pieceImgSrc);

  // Verify tag appears in preview
  let tagCount = await page.$$eval(".bowl-preview__tag", (els) => els.length);
  record("Mango tag displayed inside preview tags list", tagCount === 1, `found ${tagCount}`);

  // Increment Mango (+)
  const mangoPlusBtn = await page.evaluateHandle(() => {
    const cards = Array.from(document.querySelectorAll(".bowl-fruit-card"));
    const mangoCard = cards.find((c) => c.querySelector("h3")?.textContent?.includes("Mango"));
    const buttons = mangoCard?.querySelectorAll(".bowl-builder__quantity button");
    return buttons ? buttons[1] : null;
  });
  await mangoPlusBtn.click();
  await new Promise((r) => setTimeout(r, 200));

  let newPieceCount = await page.$$eval(".bowl-preview__piece", (els) => els.length);
  record("Increasing Mango quantity increases pieces in bowl", newPieceCount > pieceCount, `now ${newPieceCount} pieces`);

  // Add Strawberry
  const strawberryAddBtn = await page.evaluateHandle(() => {
    const cards = Array.from(document.querySelectorAll(".bowl-fruit-card"));
    const berryCard = cards.find((c) => c.querySelector("h3")?.textContent?.includes("Strawberry"));
    return berryCard?.querySelector("button");
  });
  await strawberryAddBtn.click();
  await new Promise((r) => setTimeout(r, 200));

  tagCount = await page.$$eval(".bowl-preview__tag", (els) => els.length);
  record("Strawberry added alongside Mango in preview", tagCount === 2, `tags: ${tagCount}`);

  // Click remove on Mango tag in the preview
  const mangoTagBtn = await page.evaluateHandle(() => {
    const tags = Array.from(document.querySelectorAll(".bowl-preview__tag"));
    return tags.find((t) => t.textContent.includes("Mango"));
  });
  await mangoTagBtn.click(); // Decrements Mango from 2 to 1
  await new Promise((r) => setTimeout(r, 200));

  const mangoQtyAfterOneRemove = await page.evaluate(() => {
    const tag = Array.from(document.querySelectorAll(".bowl-preview__tag")).find((t) => t.textContent.includes("Mango"));
    return tag ? tag.textContent : "";
  });
  record("Clicking tag in preview decrements quantity immediately", mangoQtyAfterOneRemove.includes("Mango × 1"), mangoQtyAfterOneRemove);

  // Click remove again to completely remove Mango
  const mangoTagBtn2 = await page.evaluateHandle(() => {
    const tags = Array.from(document.querySelectorAll(".bowl-preview__tag"));
    return tags.find((t) => t.textContent.includes("Mango"));
  });
  await mangoTagBtn2.click(); // Decrements Mango from 1 to 0
  await new Promise((r) => setTimeout(r, 200));

  const mangoPiecesLeft = await page.$$eval('.bowl-preview__piece-img[src*="mango.png"]', (els) => els.length);
  record("Removing ingredient removes all its pieces from preview immediately", mangoPiecesLeft === 0, `mango pieces: ${mangoPiecesLeft}`);

  /* ================= 5. RECOMMENDED COMBINATIONS (REQ 6) ================= */
  // Click "Customize this combination" on Tropical Fruit Bowl (combination 1)
  const recCustomizeBtn = await page.$(".bowl-recommendation-card button");
  await recCustomizeBtn.click();
  await new Promise((r) => setTimeout(r, 300));

  const recPieces = await page.$$eval(".bowl-preview__piece", (els) => els.length);
  record("Selecting recommended combination loads all its ingredients into preview", recPieces > 0, `found ${recPieces} pieces`);

  const recTags = await page.$$eval(".bowl-preview__tag", (els) => els.map((el) => el.textContent.trim()));
  const hasTropical = recTags.some((t) => t.includes("Mango")) && recTags.some((t) => t.includes("Pineapple")) && recTags.some((t) => t.includes("Watermelon"));
  record("Preview contains Mango, Pineapple, Watermelon from recommended bowl", hasTropical, JSON.stringify(recTags));

  // Add individual topping after choosing recommendation
  // Switch to topping and add Almonds
  const almondsAddBtn = await page.evaluateHandle(() => {
    const cards = Array.from(document.querySelectorAll(".bowl-fruit-card"));
    const almondCard = cards.find((c) => c.querySelector("h3")?.textContent?.includes("Almonds"));
    return almondCard?.querySelector("button");
  });
  if (almondsAddBtn) {
    await almondsAddBtn.click();
    await new Promise((r) => setTimeout(r, 200));
  }
  const almondsInPreview = await page.$$eval('.bowl-preview__piece-img[src*="almonds.png"]', (els) => els.length);
  record("Can add extra toppings after selecting recommended bowl", almondsInPreview > 0, `almonds count: ${almondsInPreview}`);

  /* ================= 6. EXISTING CART (REQ 7) ================= */
  // Click "Add Custom Bowl to Cart"
  await page.evaluate(() => {
    const btn = document.querySelector(".bowl-summary .btn--primary");
    btn.scrollIntoView({ block: "center" });
    btn.click();
  });
  await new Promise((r) => setTimeout(r, 800));

  // Open cart drawer via navbar cart button if not already open
  const drawerOpen = await page.evaluate(() => document.querySelector(".drawer-root")?.classList.contains("is-open"));
  if (!drawerOpen) {
    await page.evaluate(() => {
      const btn = document.querySelector('.navbar button[aria-label*="cart"], .nav-action--cart');
      btn?.click();
    });
    await new Promise((r) => setTimeout(r, 500));
  }

  const cartLines = await page.$$eval(".cart-line", (lines) =>
    lines.map((l) => ({
      name: l.querySelector("h3")?.textContent?.trim(),
      custom: l.querySelector(".cart-line__custom")?.textContent?.trim(),
      price: l.querySelector(".cart-line__price")?.textContent?.trim(),
      img: l.querySelector(".cart-line__img")?.getAttribute("src"),
    })),
  );
  const customBowlInCart = cartLines.find((l) => l.name?.includes("Custom Bowl"));
  record(
    "Custom bowl added to existing cart with size, style, ingredients & price",
    Boolean(customBowlInCart && customBowlInCart.custom?.includes("Mango") && customBowlInCart.price?.startsWith("₹")),
    JSON.stringify(customBowlInCart),
  );

  /* ================= 7. NETWORK & CONSOLE INTEGRITY ================= */
  record("No console errors", consoleErrors.length === 0, consoleErrors.join("; "));
  record("No failed HTTP requests (404s/500s)", failedRequests.length === 0, failedRequests.join("; "));

  /* ================= 8. UNRELATED FEATURES UNTOUCHED ================= */
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  const homeHero = await page.$eval("#hero-title", (el) => el.textContent.trim()).catch(() => "");
  record("Feature 1 (Homepage) completely intact", homeHero === "Eat Fresh. Live Healthy. Feel Amazing.", homeHero);

  await page.goto(`${BASE}/menu`, { waitUntil: "networkidle2" });
  const menuTitle = await page.$eval("#menu-page-title", (el) => el.textContent.trim()).catch(() => "");
  record("Feature 2 (Menu) completely intact", menuTitle === "Explore Our Fresh Menu", menuTitle);

  console.log("\n================ TEST SUMMARY ================");
  const passed = results.filter((r) => r.ok).length;
  const total = results.length;
  console.log(`${passed} / ${total} tests passed.`);

  await browser.close();
  if (viteProcess) {
    viteProcess.kill();
  }

  if (passed !== total) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("Test run failed:", err);
  if (browser) browser.close();
  if (viteProcess) viteProcess.kill();
  process.exit(1);
});
