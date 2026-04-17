const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const PptxGenJS = require('pptxgenjs');
const { imageSizingContain } = require('../pptxgenjs_helpers/image');
const { svgToDataUri } = require('../pptxgenjs_helpers/svg');
const { warnIfSlideHasOverlaps, warnIfSlideElementsOutOfBounds } = require('../pptxgenjs_helpers/layout');

const workspaceRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(workspaceRoot, '..');
const outputDir = path.join(workspaceRoot, 'output');
const assetsDir = path.join(workspaceRoot, 'assets');
const introShot = path.join(assetsDir, 'gridlight-intro.png');
const resultShot = path.join(assetsDir, 'gridlight-result.png');
const deckPath = path.join(outputDir, 'gridlight-reaction-portfolio.pptx');

const colors = {
  accent: 'FF5A36',
  accentSoft: 'FFB84A',
  bg: '05080D',
  card: '10161F',
  cardAlt: '0B1119',
  line: '243140',
  mint: '2CE089',
  muted: '92A0AF',
  text: 'F4F7FB',
};

const shape = {
  chevron: 'chevron',
  ellipse: 'ellipse',
  rect: 'rect',
  roundRect: 'roundRect',
};

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function getBundleMetrics() {
  const distAssetsDir = path.join(repoRoot, 'dist', 'assets');
  const files = fs.existsSync(distAssetsDir) ? fs.readdirSync(distAssetsDir) : [];
  const jsFile = files.find((file) => /^index-.*\.js$/.test(file));
  const cssFile = files.find((file) => /^index-.*\.css$/.test(file));

  function summarize(fileName) {
    if (!fileName) {
      return { gzipKb: 'n/a', rawKb: 'n/a' };
    }

    const file = fs.readFileSync(path.join(distAssetsDir, fileName));
    return {
      gzipKb: `${(zlib.gzipSync(file).length / 1024).toFixed(1)} kB`,
      rawKb: `${(file.length / 1024).toFixed(1)} kB`,
    };
  }

  return {
    css: summarize(cssFile),
    js: summarize(jsFile),
  };
}

function addBackground(slide) {
  slide.background = { color: colors.bg };
  slide.addShape(shape.rect, {
    x: 0,
    y: 0,
    w: 13.333,
    h: 7.5,
    fill: { color: colors.bg, transparency: 6 },
    line: { color: colors.bg, transparency: 100 },
  });
}

function addDeckTitle(slide, title, eyebrow, x = 0.8, y = 0.62, w = 5.8) {
  slide.addText(eyebrow, {
    x,
    y,
    w,
    h: 0.14,
    color: colors.muted,
    fontFace: 'Aptos',
    fontSize: 10,
    bold: true,
    charSpace: 2.4,
  });
  slide.addText(title, {
    x,
    y: y + 0.22,
    w,
    h: 0.3,
    color: colors.text,
    fontFace: 'Aptos Display',
    fontSize: 24,
    bold: true,
  });
}

function addBadge(slide, label, x, y, w = 1.18) {
  slide.addShape(shape.roundRect, {
    x,
    y,
    w,
    h: 0.36,
    rectRadius: 0.08,
    fill: { color: '17202B' },
    line: { color: '223041', transparency: 0, pt: 1 },
  });
  slide.addText(label, {
    x: x + 0.12,
    y: y + 0.08,
    w: w - 0.24,
    h: 0.18,
    align: 'center',
    color: colors.text,
    fontFace: 'Aptos',
    fontSize: 9,
    bold: true,
  });
}

function addMetricCard(slide, value, label, x, y, w) {
  slide.addShape(shape.roundRect, {
    x,
    y,
    w,
    h: 0.95,
    rectRadius: 0.08,
    fill: { color: colors.cardAlt },
    line: { color: colors.line, pt: 1 },
  });
  slide.addText(value, {
    x: x + 0.18,
    y: y + 0.16,
    w: w - 0.36,
    h: 0.24,
    color: colors.text,
    fontFace: 'Aptos Display',
    fontSize: 18,
    bold: true,
  });
  slide.addText(label, {
    x: x + 0.18,
    y: y + 0.54,
    w: w - 0.36,
    h: 0.18,
    color: colors.muted,
    fontFace: 'Aptos',
    fontSize: 9,
  });
}

function addPhoneShot(slide, imagePath, x, y, w, h, stroke = colors.line) {
  slide.addShape(shape.roundRect, {
    x,
    y,
    w,
    h,
    rectRadius: 0.18,
    fill: { color: '0A0F16' },
    line: { color: stroke, pt: 1.4 },
    shadow: { type: 'outer', color: '000000', blur: 2, angle: 45, distance: 4, opacity: 0.25 },
  });

  slide.addShape(shape.roundRect, {
    x: x + 0.11,
    y: y + 0.11,
    w: w - 0.22,
    h: h - 0.22,
    rectRadius: 0.14,
    fill: { color: '111823' },
    line: { color: '1A2431', pt: 0.6 },
  });

  slide.addImage({
    path: imagePath,
    ...imageSizingContain(imagePath, x + 0.17, y + 0.17, w - 0.34, h - 0.34),
  });
}

function addFeatureCard(slide, title, lines, x, y, w, accentColor) {
  slide.addShape(shape.roundRect, {
    x,
    y,
    w,
    h: 1.48,
    rectRadius: 0.08,
    fill: { color: colors.card },
    line: { color: colors.line, pt: 1 },
  });
  slide.addShape(shape.rect, {
    x: x + 0.18,
    y: y + 0.2,
    w: 0.06,
    h: 1.08,
    fill: { color: accentColor },
    line: { color: accentColor, transparency: 100 },
  });
  slide.addText(title, {
    x: x + 0.34,
    y: y + 0.18,
    w: w - 0.5,
    h: 0.24,
    color: colors.text,
    fontFace: 'Aptos Display',
    fontSize: 16,
    bold: true,
  });
  slide.addText(lines.join('\n'), {
    x: x + 0.34,
    y: y + 0.52,
    w: w - 0.5,
    h: 0.76,
    color: colors.muted,
    fontFace: 'Aptos',
    fontSize: 10,
    breakLine: false,
    margin: 0,
    valign: 'top',
  });
}

function addArrow(slide, x1, y1, x2, y2, color = colors.muted) {
  slide.addShape(shape.chevron, {
    x: Math.min(x1, x2),
    y: y1 - 0.06,
    w: Math.abs(x2 - x1),
    h: 0.14,
    rotate: x2 >= x1 ? 0 : 180,
    fill: { color, transparency: 10 },
    line: { color, transparency: 100 },
  });
}

function addSystemCard(slide, title, lines, x, y, w, h) {
  slide.addShape(shape.roundRect, {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    fill: { color: colors.card },
    line: { color: colors.line, pt: 1 },
  });
  slide.addText(title, {
    x: x + 0.2,
    y: y + 0.16,
    w: w - 0.4,
    h: 0.22,
    color: colors.text,
    fontFace: 'Aptos Display',
    fontSize: 14,
    bold: true,
  });
  slide.addText(lines.join('\n'), {
    x: x + 0.2,
    y: y + 0.48,
    w: w - 0.4,
    h: h - 0.62,
    color: colors.muted,
    fontFace: 'Aptos',
    fontSize: 10,
    margin: 0,
    valign: 'top',
  });
}

function addSignalGlyph(slide, x, y, scale = 1) {
  const circleGap = 0.24 * scale;
  const size = 0.18 * scale;
  for (let index = 0; index < 5; index += 1) {
    slide.addShape(shape.ellipse, {
      x: x + index * circleGap,
      y,
      w: size,
      h: size,
      fill: { color: index === 4 ? colors.mint : colors.accent, transparency: index === 4 ? 10 : 22 },
      line: { color: index === 4 ? colors.mint : colors.accent, pt: 0.7 },
    });
  }
}

function addFooter(slide, text) {
  slide.addText(text, {
    x: 0.82,
    y: 7.12,
    w: 5.2,
    h: 0.18,
    color: colors.muted,
    fontFace: 'Aptos',
    fontSize: 8,
  });
}

function createSlides(pptx) {
  const metrics = getBundleMetrics();

  const slide1 = pptx.addSlide();
  addBackground(slide1);
  addDeckTitle(slide1, 'Gridlight Reaction', 'PORTFOLIO CASE STUDY');
  slide1.addText('Mobile-first reaction game', {
    x: 0.8,
    y: 1.56,
    w: 4.5,
    h: 0.32,
    color: 'DDE4EC',
    fontFace: 'Aptos Display',
    fontSize: 18,
    bold: true,
  });
  slide1.addText('QR landing flow\nperformance.now() timing\nmock unlock path', {
    x: 0.8,
    y: 2.1,
    w: 2.9,
    h: 1.2,
    color: colors.muted,
    fontFace: 'Aptos',
    fontSize: 14,
    margin: 0,
    breakLine: false,
  });
  addBadge(slide1, 'Vite', 0.8, 3.58, 0.82);
  addBadge(slide1, 'Vanilla TS', 1.74, 3.58, 1.28);
  addBadge(slide1, 'Cloudflare', 3.14, 3.58, 1.34);
  addBadge(slide1, 'Playwright', 4.6, 3.58, 1.3);
  addMetricCard(slide1, metrics.js.gzipKb, 'gzipped JS bundle', 0.8, 4.28, 1.72);
  addMetricCard(slide1, metrics.css.gzipKb, 'gzipped CSS bundle', 2.68, 4.28, 1.72);
  addMetricCard(slide1, '5 lights', 'launch sequence', 4.56, 4.28, 1.56);
  addMetricCard(slide1, 'CI', 'GitHub Actions ready', 6.28, 4.28, 1.46);
  addPhoneShot(slide1, introShot, 8.2, 0.8, 2.02, 5.8, colors.accentSoft);
  addPhoneShot(slide1, resultShot, 10.36, 0.45, 2.1, 6.12, colors.accent);
  addSignalGlyph(slide1, 10.92, 6.68, 1.25);
  addFooter(slide1, 'Frontend engineering • product UI • edge-ready mock backend');

  const slide2 = pptx.addSlide();
  addBackground(slide2);
  addDeckTitle(slide2, 'Experience', 'MOBILE FLOW');
  addPhoneShot(slide2, introShot, 0.9, 1.7, 2.45, 4.6, colors.accentSoft);
  addPhoneShot(slide2, resultShot, 3.7, 1.7, 2.45, 4.6, colors.accent);
  addFeatureCard(slide2, 'Start', ['Tap to arm', 'Single-screen flow'], 6.55, 1.78, 2.05, colors.accentSoft);
  addFeatureCard(slide2, 'Wait', ['5-light sequence', 'Randomized release'], 8.85, 1.78, 2.05, colors.accent);
  addFeatureCard(slide2, 'React', ['False start detection', 'ms score readout'], 6.55, 3.5, 2.05, colors.mint);
  addFeatureCard(slide2, 'Unlock', ['Email gate', 'Mock percentile + rank'], 8.85, 3.5, 2.05, '6CA8FF');
  slide2.addShape(shape.roundRect, {
    x: 0.86,
    y: 6.46,
    w: 11.55,
    h: 0.56,
    rectRadius: 0.1,
    fill: { color: colors.cardAlt },
    line: { color: colors.line, pt: 1 },
  });
  slide2.addText('Tap to start  |  randomized hold  |  GO  |  score  |  unlock', {
    x: 1.22,
    y: 6.62,
    w: 10.8,
    h: 0.14,
    align: 'center',
    color: colors.text,
    fontFace: 'Aptos',
    fontSize: 11,
    bold: true,
    charSpace: 0.4,
  });
  addFooter(slide2, 'Cold mobile traffic, low-friction loop, high-contrast launch UI');

  const slide3 = pptx.addSlide();
  addBackground(slide3);
  addDeckTitle(slide3, 'System', 'ARCHITECTURE');
  addSystemCard(slide3, 'Browser UI', ['state-driven DOM app', 'safe-area mobile layout', 'pointerdown input'], 0.9, 1.92, 2.55, 1.42);
  addSystemCard(slide3, 'Services', ['lead capture module', 'results module', 'analytics abstraction'], 4.0, 1.92, 2.45, 1.42);
  addSystemCard(slide3, 'Mock edge API', ['POST /api/lead', 'POST /api/results', 'deterministic fake rank'], 7.0, 1.92, 2.6, 1.42);
  addSystemCard(slide3, 'Local state', ['session history', 'best today', 'reload-safe unlocked state'], 10.15, 1.92, 2.0, 1.42);
  addArrow(slide3, 3.52, 2.62, 3.95, 2.62);
  addArrow(slide3, 6.52, 2.62, 6.95, 2.62);
  addArrow(slide3, 9.62, 2.62, 10.06, 2.62);
  addFeatureCard(slide3, 'Attempt model', ['attemptId', 'goAt / reactedAt', 'reactionMs / falseStart', 'utm + device info'], 0.9, 4.2, 3.0, colors.accent);
  addFeatureCard(slide3, 'Swap points', ['HubSpot later', 'real leaderboard later', 'real percentile later'], 4.15, 4.2, 2.85, colors.accentSoft);
  addFeatureCard(slide3, 'Quality bar', ['replay reset', 'double-submit guard', 'clean timer ownership'], 7.25, 4.2, 2.55, colors.mint);
  addFeatureCard(slide3, 'Coverage', ['Playwright mobile profile', 'desktop fallback', 'GitHub Actions CI'], 10.05, 4.2, 2.2, '6CA8FF');
  addFooter(slide3, 'Service boundaries keep lead capture and ranking logic replaceable');

  const slide4 = pptx.addSlide();
  addBackground(slide4);
  addDeckTitle(slide4, 'Build quality', 'DELIVERY');
  addMetricCard(slide4, metrics.js.rawKb, 'shipped JS', 0.9, 1.92, 2.05);
  addMetricCard(slide4, metrics.css.rawKb, 'shipped CSS', 3.15, 1.92, 2.05);
  addMetricCard(slide4, 'MIT', 'open-source license', 5.4, 1.92, 1.72);
  addMetricCard(slide4, '4 flows', 'tested end to end', 7.32, 1.92, 1.92);
  addMetricCard(slide4, '2 targets', 'mobile + desktop', 9.44, 1.92, 2.02);
  addFeatureCard(slide4, 'Interaction', ['pointerdown', 'keyboard-safe button fallback', 'reduced-motion aware'], 0.9, 3.12, 3.75, colors.accent);
  addFeatureCard(slide4, 'State', ['explicit machine', 'timer cleanup', 'frictionless replay'], 4.85, 3.12, 3.75, colors.accentSoft);
  addFeatureCard(slide4, 'Deployment', ['Cloudflare Pages Functions', 'MIT open source', 'workflow ready'], 8.8, 3.12, 3.63, colors.mint);
  const repoIcon = svgToDataUri(`
    <svg viewBox="0 0 320 56" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="316" height="52" rx="16" fill="#10161F" stroke="#243140"/>
      <circle cx="28" cy="28" r="10" fill="#FF5A36" fill-opacity="0.85"/>
      <text x="50" y="32" fill="#92A0AF" font-size="12" font-family="Aptos, Segoe UI, sans-serif">MIT • GitHub Actions • Cloudflare Pages</text>
    </svg>
  `);
  slide4.addImage({
    data: repoIcon,
    x: 3.72,
    y: 5.62,
    w: 5.9,
    h: 0.98,
  });
  addFooter(slide4, 'Editable PPTX, source JS, and rendered PNGs included');
}

async function buildDeck() {
  ensureDir(outputDir);

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'OpenAI Codex';
  pptx.company = 'OpenAI';
  pptx.subject = 'Portfolio presentation';
  pptx.title = 'Gridlight Reaction Portfolio';
  pptx.lang = 'en-US';
  pptx.theme = {
    headFontFace: 'Aptos Display',
    bodyFontFace: 'Aptos',
    lang: 'en-US',
  };

  createSlides(pptx);

  for (const slide of pptx._slides) {
    warnIfSlideHasOverlaps(slide, pptx);
    warnIfSlideElementsOutOfBounds(slide, pptx);
  }

  await pptx.writeFile({ fileName: deckPath });
  console.log(`Portfolio deck written to ${deckPath}`);
}

buildDeck().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});


