import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL || "http://localhost:5173";
const CHROME =
  process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const results = [];
let browser;

function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function run() {
  browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
  });

  const page = await browser.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("requestfailed", (req) =>
    failedRequests.push(`${req.url()} :: ${req.failure()?.errorText}`),
  );
  page.on("response", (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.url()} :: HTTP ${res.status()}`);
  });

  /* ================= 1. MENU PAGE BASICS & HEADINGS ================= */
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${BASE}/menu`, { waitUntil: "networkidle2", timeout: 60000 });

  const h1 = await page.$eval("#menu-page-title", (el) => el.textContent.trim()).catch(() => "");
  record("Page heading: 'Explore Our Fresh Menu'", h1 === "Explore Our Fresh Menu", h1);

  const lead = await page.$eval(".menu-hero .page__lead", (el) => el.textContent.trim()).catch(() => "");
  record(
    "Subtitle matches requirement",
    lead === "Fresh bowls, delicious salads and nourishing meals made for you.",
    lead,
  );

  /* ================= 2. CATEGORY CARDS & NAVIGATION ================= */
  const catCards = await page.$$eval(".menu-cat-card", (els) => els.length);
  record("8 visual category cards present", catCards === 8, `found ${catCards}`);

  const navButtons = await page.$$eval(".menu-nav button", (els) => els.length);
  record("Category navigation has All Items + 8 categories (9 buttons)", navButtons === 9, `found ${navButtons}`);

  // Check product count on initial "All Items" view
  await page.waitForSelector(".menu-card", { timeout: 10000 });
  const allCards = await page.$$eval(".menu-card", (els) => els.length);
  record("All 44 products rendered on All Items view", allCards === 44, `found ${allCards}`);

  // Verify prices formatted in INR (₹)
  const allPricesINR = await page.evaluate(() => {
    const prices = Array.from(document.querySelectorAll(".menu-card__price-value")).map((el) => el.textContent.trim());
    return prices.length > 0 && prices.every((p) => p.startsWith("₹"));
  });
  record("All product prices formatted in INR (₹)", allPricesINR);

  // Verify vegetarian and non-vegetarian labels present
  const vegCount = await page.$$eval(".menu-card .chip--veg", (els) => els.length);
  const nonVegCount = await page.$$eval(".menu-card .chip--nonveg", (els) => els.length);
  record(
    "Vegetarian and non-vegetarian labels present",
    vegCount > 0 && nonVegCount > 0,
    `Veg: ${vegCount}, Non-Veg: ${nonVegCount}`,
  );

  // Check "View Details" buttons
  const viewDetailsCount = await page.evaluate(() => {
    return Array.from(document.querySelectorAll(".menu-card button")).filter((b) =>
      b.textContent.includes("View Details"),
    ).length;
  });
  record("'View Details' button present on product cards", viewDetailsCount === 44, `found ${viewDetailsCount}`);

  // Check "Customize Your Bowl" CTA banner at bottom
  const ctaHeading = await page.$eval("#menu-cta-title", (el) => el.textContent.trim()).catch(() => "");
  const ctaLink = await page.$eval(".menu-cta a.btn--accent", (el) => el.getAttribute("href")).catch(() => "");
  record(
    "'Customize Your Bowl' CTA banner links to /customize",
    ctaHeading === "Customize Your Bowl" && ctaLink === "/customize",
    `heading: '${ctaHeading}', href: '${ctaLink}'`,
  );

  // Check "Customize Your Bowl" button on custom fruit bowl cards
  const customizeButtons = await page.evaluate(() => {
    return Array.from(document.querySelectorAll(".menu-card a")).filter((a) =>
      a.textContent.includes("Customize Your Bowl") && a.getAttribute("href") === "/customize",
    ).length;
  });
  record(
    "4 Custom Fruit Bowls have 'Customize Your Bowl' button",
    customizeButtons === 4,
    `found ${customizeButtons}`,
  );

  /* ================= 3. CATEGORY NAVIGATION INTERACTIONS ================= */
  // Click on "Vegetarian Salads" card
  await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll(".menu-cat-card"));
    const vegSaladsCard = cards.find((c) => c.textContent.includes("Vegetarian Salads"));
    vegSaladsCard?.click();
  });
  await new Promise((r) => setTimeout(r, 450));

  let currentUrl = page.url();
  record("Selecting category updates URL param", currentUrl.includes("category=vegetarian-salads"), currentUrl);

  let filteredCount = await page.$$eval(".menu-card", (els) => els.length);
  record("Vegetarian Salads category shows exactly 6 products", filteredCount === 6, `found ${filteredCount}`);

  // Click on "Non-Vegetarian Salads" in sticky nav
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll(".menu-nav button"));
    const nonVegBtn = btns.find((b) => b.textContent.includes("Non-Vegetarian Salads"));
    nonVegBtn?.click();
  });
  await new Promise((r) => setTimeout(r, 450));

  currentUrl = page.url();
  record("Selecting category from sticky nav updates URL", currentUrl.includes("category=non-vegetarian-salads"), currentUrl);

  filteredCount = await page.$$eval(".menu-card", (els) => els.length);
  record("Non-Vegetarian Salads category shows exactly 5 products", filteredCount === 5, `found ${filteredCount}`);

  // Test "All Items" button in sticky nav
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll(".menu-nav button"));
    const allBtn = btns.find((b) => b.textContent.includes("All Items"));
    allBtn?.click();
  });
  await new Promise((r) => setTimeout(r, 450));

  const resetCount = await page.$$eval(".menu-card", (els) => els.length);
  record("Clicking All Items restores all 44 products", resetCount === 44, `found ${resetCount}`);

  /* ================= 4. PRODUCT DETAILS MODAL ================= */
  // Click "View Details" on Grilled Chicken Salad
  await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll(".menu-card"));
    const card = cards.find((c) => c.textContent.includes("Grilled Chicken Salad"));
    const btn = Array.from(card?.querySelectorAll("button") || []).find((b) =>
      b.textContent.includes("View Details"),
    );
    btn?.click();
  });
  await new Promise((r) => setTimeout(r, 450));

  const modalOpen = await page.evaluate(() => Boolean(document.querySelector(".product-modal")));
  record("View Details opens product modal", modalOpen);

  const modalTitle = await page.$eval("#product-modal-title", (el) => el.textContent.trim()).catch(() => "");
  record("Modal displays correct product title", modalTitle === "Grilled Chicken Salad", modalTitle);

  const modalPrice = await page.$eval(".product-modal__price", (el) => el.textContent.trim()).catch(() => "");
  record("Modal displays price in INR", modalPrice.includes("₹"), modalPrice);

  const modalDiet = await page.$eval(".product-modal__chips .chip--nonveg", (el) => el.textContent.trim()).catch(() => "");
  record("Modal displays Non-Vegetarian diet tag", modalDiet.includes("Non-Vegetarian"), modalDiet);

  const ingredientCount = await page.$$eval(".product-modal__ingredients li", (els) => els.length);
  record("Modal lists ingredients chips", ingredientCount > 0, `${ingredientCount} ingredients`);

  const nutriCount = await page.$$eval(".product-modal__nutri > div", (els) => els.length);
  record("Modal lists nutrition facts", nutriCount === 6, `${nutriCount} facts`);

  // Add to cart from modal
  const cartBadgeBefore = await page.$eval(".cart-badge", (el) => el.textContent.trim()).catch(() => "0");
  await page.evaluate(() => {
    const addBtn = document.querySelector(".product-modal__actions button.btn--primary");
    addBtn?.click();
  });
  await new Promise((r) => setTimeout(r, 450));

  const cartBadgeAfter = await page.$eval(".cart-badge", (el) => el.textContent.trim()).catch(() => "0");
  record(
    "Modal Add to Cart increments cart badge",
    Number(cartBadgeAfter) === Number(cartBadgeBefore) + 1,
    `${cartBadgeBefore} -> ${cartBadgeAfter}`,
  );

  const toastText = await page.$eval(".toast", (el) => el.textContent).catch(() => "");
  record("Toast feedback shown on add to cart", toastText.includes("added to your cart"), toastText);

  // Close modal via Escape key
  await page.keyboard.press("Escape");
  await new Promise((r) => setTimeout(r, 400));
  const modalClosed = await page.evaluate(() => !document.querySelector(".product-modal"));
  record("Escape key closes product modal", modalClosed);

  /* ================= 5. SOLD OUT PRODUCT HANDLING ================= */
  // Seasonal Fruit Juice is marked "sold-out"
  const soldOutDisabled = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll(".menu-card"));
    const card = cards.find((c) => c.textContent.includes("Seasonal Fruit Juice"));
    const btn = Array.from(card?.querySelectorAll("button") || []).find((b) =>
      b.textContent.includes("Sold out"),
    );
    return btn ? btn.disabled : false;
  });
  record("Sold out item has disabled button", soldOutDisabled === true);

  /* ================= 6. ALL IMAGES VALID ================= */
  // Scroll down so lazy-loading images in headless Chrome load
  await page.evaluate(async () => {
    for (let y = 0; y <= document.body.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    await new Promise((r) => setTimeout(r, 600));
    window.scrollTo(0, 0);
  });
  await new Promise((r) => setTimeout(r, 600));

  const imgStatus = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll("img"));
    const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
    return { total: imgs.length, broken };
  });
  record(
    "All menu images loaded successfully",
    imgStatus.total > 0 && imgStatus.broken.length === 0,
    `${imgStatus.total} imgs, ${imgStatus.broken.length} broken ${imgStatus.broken.slice(0, 3).join(", ")}`,
  );

  /* ================= 7. RESPONSIVENESS ================= */
  // Desktop overflow
  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  record("Desktop layout has no horizontal overflow", desktopOverflow <= 1, `${desktopOverflow}px`);

  // Tablet (820px)
  await page.setViewport({ width: 820, height: 1180 });
  await new Promise((r) => setTimeout(r, 400));
  const tabletOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  record("Tablet layout has no horizontal overflow (820px)", tabletOverflow <= 1, `${tabletOverflow}px`);

  // Mobile (390px)
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await new Promise((r) => setTimeout(r, 400));
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  record("Mobile layout has no horizontal overflow (390px)", mobileOverflow <= 1, `${mobileOverflow}px`);

  const mobileNavScrollable = await page.evaluate(() => {
    const nav = document.querySelector(".menu-nav");
    return nav && nav.scrollWidth > nav.clientWidth;
  });
  record("Mobile category nav is horizontally scrollable", Boolean(mobileNavScrollable));

  /* ================= 8. CONSOLE & NETWORK HEALTH ================= */
  const relevantConsole = consoleErrors.filter(
    (e) => !e.includes("favicon") && !e.includes("fonts.googleapis") && !e.includes("fonts.gstatic"),
  );
  record("Zero console errors", relevantConsole.length === 0, relevantConsole.slice(0, 3).join(" | "));
  record("Zero uncaught page errors", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
  record("Zero failed network requests", failedRequests.length === 0, failedRequests.slice(0, 3).join(" | "));

  /* ================= REPORT ================= */
  const failed = results.filter((r) => !r.ok);
  console.log("\n========================================");
  console.log(`FEATURE 2 TESTS TOTAL: ${results.length}  PASS: ${results.length - failed.length}  FAIL: ${failed.length}`);
  if (failed.length) {
    console.log("\nFailures:");
    failed.forEach((f) => console.log(`  - ${f.name} :: ${f.detail}`));
  }
  console.log("========================================");
}

run()
  .catch((err) => {
    console.error("SCRIPT ERROR:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    process.exit(process.exitCode || 0);
  });
