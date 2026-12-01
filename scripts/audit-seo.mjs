import fs from 'node:fs';
import path from 'node:path';

const DIST_DIR = path.resolve('dist');
const SITE_ORIGIN = 'https://feijichang2027.blog';

function walkHtml(dir, list = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkHtml(full, list);
    else if (ent.name.endsWith('.html')) list.push(full);
  }
  return list;
}

const htmlFiles = walkHtml(DIST_DIR);
const errors = [];
const warnings = [];
const titles = new Map();
const descriptions = new Map();

for (const file of htmlFiles) {
  const rel = '/' + path.relative(DIST_DIR, file).replace(/\\/g, '/');
  const is404 = rel === '/404.html';
  const html = fs.readFileSync(file, 'utf8');

  // 1. lang="zh-CN"
  if (!/<html[^>]*\blang="zh-CN"/i.test(html)) {
    errors.push(`${rel}: missing <html lang="zh-CN">`);
  }

  // 2. Title
  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  if (!titleMatch) {
    errors.push(`${rel}: missing <title>`);
  } else {
    const t = titleMatch[1].trim();
    if (!is404) {
      if (titles.has(t)) errors.push(`${rel}: duplicate <title> with ${titles.get(t)} -> "${t}"`);
      titles.set(t, rel);
    }
  }

  // 3. Description
  const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
  if (!descMatch) {
    errors.push(`${rel}: missing meta description`);
  } else {
    const d = descMatch[1].trim();
    if (!is404) {
      if (descriptions.has(d)) errors.push(`${rel}: duplicate description with ${descriptions.get(d)}`);
      descriptions.set(d, rel);
    }
  }

  // 4. Canonical
  const canonMatch = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);
  if (!canonMatch) {
    errors.push(`${rel}: missing canonical link`);
  } else {
    const expectedPath = rel === '/index.html' ? '/' : is404 ? '/404/' : rel.replace(/index\.html$/, '');
    const expectedCanon = `${SITE_ORIGIN}${expectedPath}`;
    if (canonMatch[1] !== expectedCanon) {
      errors.push(`${rel}: canonical mismatch (got ${canonMatch[1]}, expected ${expectedCanon})`);
    }
  }

  // 5. Exactly one H1
  const h1Matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || [];
  if (h1Matches.length !== 1) {
    errors.push(`${rel}: expected exactly 1 <h1>, found ${h1Matches.length}`);
  }

  // 6. OG tags
  for (const og of ['og:title', 'og:description', 'og:url', 'og:type', 'og:locale']) {
    if (!html.includes(`property="${og}"`)) {
      errors.push(`${rel}: missing ${og}`);
    }
  }

  // 7. JSON-LD validation & no fabricated ratings/reviews
  const jsonLdMatches = [...html.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  if (!is404 && jsonLdMatches.length === 0) {
    errors.push(`${rel}: missing JSON-LD structured data`);
  }
  for (const jm of jsonLdMatches) {
    try {
      const parsed = JSON.parse(jm[1]);
      const serialized = JSON.stringify(parsed);
      if (serialized.includes('AggregateRating') || serialized.includes('"@type":"Review"')) {
        errors.push(`${rel}: contains prohibited AggregateRating or Review schema`);
      }
    } catch (e) {
      errors.push(`${rel}: invalid JSON-LD (${e.message})`);
    }
  }

  // 8. Check homepage specific SEO strings
  if (rel === '/index.html') {
    if (titleMatch?.[1].trim() !== '飞机场2027｜机场推荐排行榜、稳定机场精选与套餐价格对比') {
      errors.push(`Homepage Title mismatch: ${titleMatch?.[1]}`);
    }
    if (!html.includes('<h1>2027 飞机场推荐指南｜稳定机场、优质线路与套餐价格对比</h1>')) {
      errors.push('Homepage H1 mismatch');
    }
    if (!html.includes('非民用航空机场')) {
      errors.push('Homepage missing explicit distinction from civil aviation airports');
    }
  }
}

// 9. Sitemap, Robots, IndexNow key file checks
const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
const robotsPath = path.join(DIST_DIR, 'robots.txt');
const indexNowPath = path.join(DIST_DIR, 'fjc2027b8e4c91d3a6f7025e8194c3d2.txt');

if (!fs.existsSync(sitemapPath)) errors.push('Missing dist/sitemap.xml');
else {
  const sm = fs.readFileSync(sitemapPath, 'utf8');
  if (sm.includes('/404')) errors.push('sitemap.xml must not include 404');
  if (sm.includes('?code=') || sm.includes('#')) errors.push('sitemap.xml must not include affiliate params or anchors');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (locs.length !== htmlFiles.length - 1) {
    warnings.push(`Sitemap URL count (${locs.length}) vs non-404 HTML pages (${htmlFiles.length - 1})`);
  }
}

if (!fs.existsSync(robotsPath)) errors.push('Missing dist/robots.txt');
else {
  const rb = fs.readFileSync(robotsPath, 'utf8');
  if (!rb.includes('Sitemap: https://feijichang2027.blog/sitemap.xml')) {
    errors.push('robots.txt missing correct Sitemap URL');
  }
  if (/Disallow:\s*\/\s*$/m.test(rb)) {
    errors.push('robots.txt must not disallow /');
  }
}

if (!fs.existsSync(indexNowPath)) errors.push('Missing IndexNow verification txt file in dist/');

console.log(`=== Technical SEO Audit Summary ===`);
console.log(`HTML Pages Audited: ${htmlFiles.length}`);
console.log(`Unique Titles: ${titles.size}`);
console.log(`Unique Descriptions: ${descriptions.size}`);
console.log(`Warnings: ${warnings.length}`);
warnings.forEach((w) => console.warn(`  [WARN] ${w}`));
console.log(`Errors: ${errors.length}`);
errors.forEach((e) => console.error(`  [ERR] ${e}`));

if (errors.length > 0) process.exit(1);
