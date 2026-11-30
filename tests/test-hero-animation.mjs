import puppeteer from 'puppeteer-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:5173';

async function testHeroAnimation() {
  console.log('Testing Homepage Hero on Desktop & Mobile...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,800'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  await page.goto(BASE_URL, { waitUntil: 'networkidle0' });

  // Verify the main image and ensure decorative fruit and music controls are absent.
  const hasAnimatedImg = await page.$('.hero__img--animated');
  const floatingFruits = await page.$$('.hero__floating-fruit');
  const visualAura = await page.$('.hero__visual-aura');
  const freshnessCard = await page.$('.hero__card--freshness');
  const imageDetails = await page.$eval('.hero__img', image => ({
    src: new URL(image.src).pathname,
    objectFit: getComputedStyle(image).objectFit,
    width: image.offsetWidth,
  }));
  const musicControls = await page.$$eval('button', buttons =>
    buttons.filter(button =>
      /music|song|audio|sound|[\u266a-\u266f]/i.test(
        `${button.className} ${button.getAttribute('aria-label') ?? ''} ${button.title} ${button.innerText}`,
      ),
    ).length,
  );
  const audioElements = await page.$$('audio');

  if (!hasAnimatedImg || imageDetails.src !== '/images/hero-fruit-bowl.jpg' || imageDetails.objectFit !== 'cover') {
    throw new Error('The original hero image source or rendering was changed.');
  }
  if (floatingFruits.length !== 0) throw new Error('Floating fruit decorations are still present.');
  if (musicControls !== 0 || audioElements.length !== 0) throw new Error('A music control or audio element is still present.');
  if (!freshnessCard) throw new Error('Freshness badge card missing!');

  console.log(`✓ Original hero image remains in place (${imageDetails.width}px wide)`);
  console.log('✓ Floating fruit decorations and music controls are absent');
  console.log(`✓ Ambient visual aura exists: ${Boolean(visualAura)}`);
  console.log(`✓ Freshness badge card exists: ${Boolean(freshnessCard)}`);

  // Test mouse move for parallax tilt
  await page.mouse.move(900, 350);
  await new Promise(r => setTimeout(r, 100));
  const tiltX = await page.$eval('.hero__visual', el => getComputedStyle(el).getPropertyValue('--tilt-x'));
  console.log(`✓ Parallax tilt responding: ${tiltX}`);

  // Test mobile viewport
  await page.setViewport({ width: 375, height: 667 });
  await page.$eval('.hero__visual', visual => visual.scrollIntoView({ block: 'center' }));
  await new Promise(r => setTimeout(r, 200));
  const mobileDetails = await page.$eval('.hero__img', image => ({
    image: image.getBoundingClientRect().toJSON(),
    badges: [...document.querySelectorAll('.hero__card--price, .hero__card--nutrition, .hero__card--freshness')]
      .map(badge => badge.getBoundingClientRect().toJSON()),
  }));
  if (
    mobileDetails.image.width === 0 ||
    mobileDetails.image.top < 0 ||
    mobileDetails.image.bottom > 667 ||
    mobileDetails.badges.length !== 3 ||
    mobileDetails.badges.some(badge => badge.width === 0 || badge.left < 0 || badge.right > 375)
  ) {
    throw new Error('The hero image or one of its badges is not visible on mobile.');
  }
  console.log(`✓ Mobile hero image and all three badges are visible (${mobileDetails.image.width}px wide)`);

  await browser.close();
  console.log('Homepage hero test passed successfully!');
}

testHeroAnimation();
