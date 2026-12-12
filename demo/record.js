const { chromium } = require('playwright');
const path = require('path');
const { execSync } = require('child_process');
const fs = require('fs');

const HTML_PATH = path.join(__dirname, 'index.html');
const OUTPUT_DIR = path.join(__dirname, 'output');
const FFMPEG = path.resolve(__dirname, '../tools-bundle/packed/ffmpeg/ffmpeg.exe');
const CHROME = 'C:\\Users\\Administrator\\AppData\\Local\\ms-playwright\\chromium-1228\\chrome-win64\\chrome.exe';

async function main() {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  console.log('1. Launching browser...');
  const browser = await chromium.launch({ headless: true, executablePath: CHROME });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: OUTPUT_DIR, size: { width: 1920, height: 1080 } },
  });

  const page = await context.newPage();

  console.log('2. Loading page...');
  await page.goto(`file:///${HTML_PATH.replace(/\\/g, '/')}`, { waitUntil: 'domcontentloaded' });

  // Wait for fonts
  await page.evaluate(async () => {
    const links = document.querySelectorAll('link[rel="stylesheet"]');
    await Promise.all([...links].map(l => new Promise(r => { l.onload = r; l.onerror = r; })));
    await document.fonts.ready;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  });

  console.log('3. Playing animation (30s)...');
  await page.evaluate(() => window.__playAll());
  await page.waitForTimeout(31000);

  console.log('4. Closing browser...');
  await context.close();
  await browser.close();

  // Find WebM
  const webm = fs.readdirSync(OUTPUT_DIR).find(f => f.endsWith('.webm'));
  if (!webm) { console.error('No WebM found!'); process.exit(1); }

  const webmPath = path.join(OUTPUT_DIR, webm);
  const mp4Path = path.join(__dirname, 'FileTools-Demo.mp4');

  console.log('5. Converting to MP4...');
  execSync(`"${FFMPEG}" -y -i "${webmPath}" -t 30 -r 30 -c:v libx264 -pix_fmt yuv420p -preset medium -crf 20 -movflags +faststart "${mp4Path}"`, { stdio: 'inherit' });

  fs.unlinkSync(webmPath);
  const size = fs.statSync(mp4Path).size;
  console.log(`\nDone! ${mp4Path} (${(size/1024).toFixed(0)} KB)`);
}

main().catch(console.error);
