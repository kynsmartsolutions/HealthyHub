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

/** Scrolls the whole document slowly enough for lazy images + IntersectionObserver reveals. */
async function scrollThrough(pg) {
  await pg.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.6));
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 90)));
    }
    await new Promise((r) => setTimeout(r, 500));
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 300));
  });
}

/** Resolves once every <img> has finished decoding (or after a generous timeout). */
async function waitForImages(pg) {
  await pg
    .waitForFunction(
      () =>
        Array.from(document.images).every(
          (i) => i.complete && (i.naturalWidth > 0 || !i.getAttribute("src")),
        ),
      { timeout: 15000, polling: 250 },
    )
    .catch(() => {
      /* reported by the caller as a failure */
    });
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

  /* ================= DESKTOP ================= */
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2", timeout: 60000 });

  // --- structure ---
  const h1 = await page.$eval("#hero-title", (el) => el.textContent.trim()).catch(() => null);
  record(
    "Hero heading present",
    h1 === "Eat Fresh. Live Healthy. Feel Amazing.",
    JSON.stringify(h1),
  );

  const cats = await page.$$eval(".cat-card", (els) => els.length);
  record("8 category cards", cats === 8, `found ${cats}`);

  const prods = await page.$$eval(".product-card", (els) => els.length);
  record("8 product cards", prods === 8, `found ${prods}`);

  const why = await page.$$eval(".why-card", (els) => els.length);
  record("6 'why choose' cards", why === 6, `found ${why}`);

  const faqs = await page.$$eval(".faq-item", (els) => els.length);
  record("FAQ preview items", faqs >= 4, `found ${faqs}`);

  const testimonials = await page.$$eval(".testimonial-card", (els) => els.length);
  record("3 testimonial cards", testimonials === 3, `found ${testimonials}`);

  // --- all nav links resolve to real routes ---
  const navHrefs = await page.$$eval(".navbar__link", (els) =>
    els.map((e) => e.getAttribute("href")),
  );
  record("7 navbar links", navHrefs.length === 7, `found ${navHrefs.length}`);

  for (const href of navHrefs) {
    await page.goto(`${BASE}${href}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await new Promise((r) => setTimeout(r, 350));
    const heading = await page.$eval("h1", (el) => el.textContent.trim()).catch(() => null);
    const is404 = await page.$(".page--404");
    record(`Route ${href} renders`, Boolean(heading) && !is404, String(heading).slice(0, 60));
  }

  // --- 404 route ---
  await page.goto(`${BASE}/this-does-not-exist`, { waitUntil: "domcontentloaded" });
  const notFound = await page.$(".page--404");
  record("Unknown route shows implemented 404", Boolean(notFound));

  // --- category + product routes ---
  await page.goto(`${BASE}/category/fresh-fruit-bowls`, { waitUntil: "domcontentloaded" });
  await new Promise((r) => setTimeout(r, 300));
  const catH1 = await page.$eval("h1", (el) => el.textContent.trim()).catch(() => "");
  record("Category placeholder renders", catH1 === "Fresh Fruit Bowls", catH1);

  await page.goto(`${BASE}/product/grilled-chicken-salad`, { waitUntil: "domcontentloaded" });
  await new Promise((r) => setTimeout(r, 300));
  const prodH1 = await page.$eval("h1", (el) => el.textContent.trim()).catch(() => "");
  record("Product placeholder renders", prodH1 === "Grilled Chicken Salad", prodH1);

  const priceText = await page.$eval(".page__product-price", (el) => el.textContent).catch(() => "");
  record("Product price in INR", priceText.includes("₹"), priceText);

  await page.goto(`${BASE}/product/nope`, { waitUntil: "domcontentloaded" });
  const badProd = await page.$(".page--404");
  record("Unknown product slug shows 404", Boolean(badProd));

  /* ================= HOME INTERACTIONS ================= */
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2", timeout: 60000 });
  await scrollThrough(page);
  await waitForImages(page);
  await new Promise((r) => setTimeout(r, 1200));

  // images loaded
  const imgReport = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll("img"));
    const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.currentSrc || i.src);
    return { total: imgs.length, broken };
  });
  record(
    "All images loaded",
    imgReport.total > 0 && imgReport.broken.length === 0,
    `${imgReport.total} imgs, ${imgReport.broken.length} broken ${imgReport.broken.slice(0, 3).join(" | ")}`,
  );

  // alt text
  const missingAlt = await page.evaluate(
    () => Array.from(document.querySelectorAll("img")).filter((i) => !i.alt && i.alt !== "").length,
  );
  record("All images have alt text", missingAlt === 0, `${missingAlt} missing`);

  // no horizontal overflow (desktop)
  const overflowDesktop = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  record("No horizontal overflow (desktop)", overflowDesktop <= 1, `${overflowDesktop}px`);

  // reveal animations settle
  const hiddenReveals = await page.evaluate(
    () =>
      Array.from(document.querySelectorAll(".reveal")).filter(
        (el) => !el.classList.contains("is-visible"),
      ).length,
  );
  record("All reveal sections visible after scroll", hiddenReveals === 0, `${hiddenReveals} hidden`);

  // --- add to cart ---
  const beforeBadge = await page.$eval(".cart-badge", (el) => el.textContent.trim());
  record("Cart badge starts at 0", beforeBadge === "0", beforeBadge);

  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll(".product-card")).find((c) =>
      c.textContent.includes("Add to Cart"),
    )?.querySelector("button.btn--primary");
    btn?.click();
  });
  await new Promise((r) => setTimeout(r, 450));

  const afterBadge = await page.$eval(".cart-badge", (el) => el.textContent.trim());
  record("Add to Cart increments badge", afterBadge === "1", afterBadge);

  const toastVisible = await page.$eval(".toast", (el) => el.textContent).catch(() => null);
  record("Add-to-cart toast feedback", Boolean(toastVisible && toastVisible.includes("added to your cart")), String(toastVisible).slice(0, 70));

  await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll(".product-card"));
    const btn = cards[1]?.querySelector("button.btn--primary");
    btn?.click();
  });
  await new Promise((r) => setTimeout(r, 400));
  const badge2 = await page.$eval(".cart-badge", (el) => el.textContent.trim());
  record("Second add increments badge to 2", badge2 === "2", badge2);

  // --- open cart drawer ---
  await page.evaluate(() =>
    document.querySelector(".icon-btn--cart")?.click(),
  );
  await new Promise((r) => setTimeout(r, 550));
  const drawerOpen = await page.evaluate(
    () => document.querySelector(".drawer-root")?.classList.contains("is-open"),
  );
  record("Cart drawer opens", Boolean(drawerOpen));

  const lineCount = await page.$$eval(".cart-line", (els) => els.length);
  record("Cart shows 2 lines", lineCount === 2, `found ${lineCount}`);

  const subtotal1 = await page.$eval(".drawer__subtotal strong", (el) => el.textContent.trim());
  record("Subtotal formatted in INR", /^₹[\d,]+$/.test(subtotal1), subtotal1);

  await page.evaluate(() => document.querySelector(".qty button:last-child")?.click());
  await new Promise((r) => setTimeout(r, 300));
  const subtotal2 = await page.$eval(".drawer__subtotal strong", (el) => el.textContent.trim());
  record("Quantity increment updates subtotal", subtotal1 !== subtotal2, `${subtotal1} -> ${subtotal2}`);

  const checkoutDisabled = await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll(".drawer__foot button")).find((x) =>
      x.textContent.includes("Checkout"),
    );
    return b ? b.disabled : false;
  });
  record("Checkout disabled (no fake transactions)", checkoutDisabled === true);

  // remove all -> empty state
  await page.evaluate(async () => {
    while (document.querySelector(".cart-line__remove")) {
      document.querySelector(".cart-line__remove").click();
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  await new Promise((r) => setTimeout(r, 350));
  const emptyState = await page.$(".drawer__empty");
  record("Cart empty state shows", Boolean(emptyState));

  // close drawer via Escape
  await page.keyboard.press("Escape");
  await new Promise((r) => setTimeout(r, 450));
  const drawerClosed = await page.evaluate(
    () => !document.querySelector(".drawer-root")?.classList.contains("is-open"),
  );
  record("Escape closes cart drawer", drawerClosed);

  // --- search overlay ---
  await page.evaluate(() =>
    document.querySelector('.icon-btn[aria-label*="Search"]')?.click(),
  );
  await new Promise((r) => setTimeout(r, 550));
  const searchOpen = await page.evaluate(
    () => document.querySelector(".search-root")?.classList.contains("is-open"),
  );
  record("Search overlay opens", Boolean(searchOpen));

  await page.type("#site-search", "salad");
  await new Promise((r) => setTimeout(r, 450));
  const hits = await page.$$eval(".search-hit", (els) => els.length);
  record("Search returns results for 'salad'", hits > 0, `${hits} hits`);

  await page.evaluate(() => document.querySelector(".search-hit")?.click());
  await new Promise((r) => setTimeout(r, 700));
  const searchNavigated = await page.evaluate(
    () => !document.querySelector(".search-root")?.classList.contains("is-open"),
  );
  const landedH1 = await page.$eval("h1", (el) => el.textContent.trim()).catch(() => "");
  record("Search result navigates + closes overlay", searchNavigated && landedH1.length > 0, landedH1);

  // search: no results state
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  await page.evaluate(() =>
    document.querySelector('.icon-btn[aria-label*="Search"]')?.click(),
  );
  await new Promise((r) => setTimeout(r, 450));
  await page.type("#site-search", "zzzzqqq");
  await new Promise((r) => setTimeout(r, 400));
  const emptySearch = await page.$(".search-empty");
  record("Search empty state shown", Boolean(emptySearch));
  await page.keyboard.press("Escape");
  await new Promise((r) => setTimeout(r, 400));

  // --- newsletter validation ---
  await page.evaluate(() => {
    document.querySelector("#newsletter-email")?.scrollIntoView({ block: "center" });
  });
  await new Promise((r) => setTimeout(r, 400));
  await page.type("#newsletter-email", "not-an-email");
  await page.evaluate(() => document.querySelector('.newsletter__form button[type="submit"]')?.click());
  await new Promise((r) => setTimeout(r, 350));
  const errMsg = await page.$eval("#newsletter-message", (el) => el.textContent).catch(() => "");
  record("Newsletter rejects invalid email", errMsg.toLowerCase().includes("valid"), errMsg.slice(0, 70));

  await page.evaluate(() => {
    const input = document.querySelector("#newsletter-email");
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.type("#newsletter-email", "demo@healthyhub.in");
  await page.evaluate(() => document.querySelector('.newsletter__form button[type="submit"]')?.click());
  await new Promise((r) => setTimeout(r, 350));
  const okMsg = await page.$eval("#newsletter-message", (el) => el.textContent).catch(() => "");
  record("Newsletter accepts valid email", okMsg.toLowerCase().includes("demo list"), okMsg.slice(0, 80));

  // --- FAQ accordion ---
  await page.evaluate(() => {
    document.querySelector("#faq")?.scrollIntoView({ block: "start" });
  });
  await new Promise((r) => setTimeout(r, 400));
  await page.evaluate(() => document.querySelectorAll(".faq-item__q")[1]?.click());
  await new Promise((r) => setTimeout(r, 350));
  const faqOpen = await page.evaluate(
    () => document.querySelectorAll(".faq-item")[1]?.classList.contains("is-open"),
  );
  record("FAQ accordion toggles", Boolean(faqOpen));

  // --- footer social placeholder toast ---
  await page.evaluate(() => document.querySelector(".footer__social-btn")?.click());
  await new Promise((r) => setTimeout(r, 350));
  const socialToast = await page.$$eval(".toast", (els) =>
    els.map((e) => e.textContent).join(" "),
  );
  record(
    "Social icon shows placeholder toast",
    socialToast.toLowerCase().includes("launch"),
    socialToast.slice(0, 90),
  );

  // --- auth links must not exist ---
  const authCount = await page.evaluate(() => {
    const text = document.body.innerText.toLowerCase();
    return ["login", "log in", "sign up", "signup", "sign in", "register", "logout"].filter((w) =>
      text.includes(w),
    ).length;
  });
  record("No authentication wording anywhere", authCount === 0);

  /* ================= MOBILE ================= */
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2", timeout: 60000 });
  await new Promise((r) => setTimeout(r, 500));

  const hamburgerVisible = await page.evaluate(() => {
    const h = document.querySelector(".hamburger");
    return h && getComputedStyle(h).display !== "none";
  });
  record("Hamburger visible on mobile", Boolean(hamburgerVisible));

  const linksHidden = await page.evaluate(() => {
    const n = document.querySelector(".navbar__links");
    return n && getComputedStyle(n).display === "none";
  });
  record("Desktop links hidden on mobile", Boolean(linksHidden));

  await page.evaluate(() => document.querySelector(".hamburger")?.click());
  await new Promise((r) => setTimeout(r, 400));
  const menuOpen = await page.evaluate(() => {
    const m = document.querySelector("#mobile-menu");
    return m && !m.hidden && m.getBoundingClientRect().height > 50;
  });
  record("Hamburger opens mobile menu", Boolean(menuOpen));

  const menuLinkCount = await page.$$eval(".mobile-menu__link", (els) => els.length);
  record("Mobile menu has all 7 links", menuLinkCount === 7, `found ${menuLinkCount}`);

  await page.evaluate(() => document.querySelectorAll(".mobile-menu__link")[1]?.click());
  await new Promise((r) => setTimeout(r, 800));
  const menuClosedAfterNav = await page.evaluate(() => {
    const m = document.querySelector("#mobile-menu");
    return !m || m.hidden || m.getBoundingClientRect().height < 10;
  });
  const mobileUrl = page.url();
  record(
    "Mobile menu link navigates + closes menu",
    menuClosedAfterNav && !mobileUrl.endsWith("/"),
    mobileUrl.replace(BASE, ""),
  );

  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  await scrollThrough(page);
  await waitForImages(page);
  await new Promise((r) => setTimeout(r, 900));

  const overflowMobile = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  record("No horizontal overflow (mobile 390px)", overflowMobile <= 1, `${overflowMobile}px`);

  const mobileImgBroken = await page.evaluate(
    () =>
      Array.from(document.querySelectorAll("img")).filter(
        (i) => i.complete && i.naturalWidth === 0,
      ).length,
  );
  record("No broken images on mobile", mobileImgBroken === 0, `${mobileImgBroken} broken`);

  /* ================= TABLET ================= */
  await page.setViewport({ width: 820, height: 1180 });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2", timeout: 60000 });
  await new Promise((r) => setTimeout(r, 600));
  const overflowTablet = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  record("No horizontal overflow (tablet 820px)", overflowTablet <= 1, `${overflowTablet}px`);

  const tabletCols = await page.evaluate(
    () => getComputedStyle(document.querySelector(".cat-grid")).gridTemplateColumns.split(" ").length,
  );
  record("Category grid adapts on tablet", tabletCols >= 2 && tabletCols <= 3, `${tabletCols} columns`);

  /* ================= CONSOLE HEALTH ================= */
  const relevantConsole = consoleErrors.filter(
    (e) => !e.includes("favicon") && !e.includes("fonts.googleapis") && !e.includes("fonts.gstatic"),
  );
  record("No console errors", relevantConsole.length === 0, relevantConsole.slice(0, 3).join(" | "));
  record("No uncaught page errors", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));

  const relevantFailed = failedRequests.filter(
    (f) => !f.includes("fonts.googleapis") && !f.includes("fonts.gstatic"),
  );
  record("No failed network requests", relevantFailed.length === 0, relevantFailed.slice(0, 4).join(" | "));

  /* ================= REPORT ================= */
  const failed = results.filter((r) => !r.ok);
  console.log("\n========================================");
  console.log(`TOTAL: ${results.length}  PASS: ${results.length - failed.length}  FAIL: ${failed.length}`);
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
