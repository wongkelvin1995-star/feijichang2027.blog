import fs from 'node:fs';
import path from 'node:path';

const RAW_DIR = path.resolve('content/airports/raw');
const DATA_PATH = path.resolve('src/data/airports.json');
const DIST_DIR = path.resolve('dist');
const ARTICLES_DIR = path.resolve('content/articles/published');

const airports = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
const errors = [];
const warnings = [];

// 1. Verify 34 raw MD files exist
const rawFiles = fs.readdirSync(RAW_DIR).filter((f) => f.endsWith('.md'));
if (rawFiles.length !== 34) {
  errors.push(`Expected 34 raw MD files in content/airports/raw/, found ${rawFiles.length}`);
}

// 2. Verify all 34 brands in airports.json
if (airports.length !== 34) {
  errors.push(`Expected 34 brands in airports.json, found ${airports.length}`);
}

const seenIds = new Set();
for (const b of airports) {
  if (!b.brandId) errors.push(`Brand #${b.order} missing brandId`);
  if (seenIds.has(b.brandId)) errors.push(`Duplicate brandId: ${b.brandId}`);
  seenIds.add(b.brandId);

  if (!b.affiliateUrl) errors.push(`${b.brandName}: missing affiliateUrl`);
  if (!b.plans || b.plans.length === 0) errors.push(`${b.brandName}: zero plans`);
  if (!b.faqs || b.faqs.length === 0) errors.push(`${b.brandName}: zero FAQs`);

  // Verify brand HTML page exists in dist/
  const brandHtmlPath = path.join(DIST_DIR, 'brands', b.slug, 'index.html');
  if (!fs.existsSync(brandHtmlPath)) {
    errors.push(`Missing built HTML for brand: ${brandHtmlPath}`);
    continue;
  }

  const html = fs.readFileSync(brandHtmlPath, 'utf8');
  if (!html.includes(b.brandName)) {
    errors.push(`Brand name "${b.brandName}" missing from ${brandHtmlPath}`);
  }
  if (!html.includes(b.affiliateUrl.replace(/&/g, '&amp;')) && !html.includes(b.affiliateUrl)) {
    errors.push(`Affiliate URL "${b.affiliateUrl}" missing from ${brandHtmlPath}`);
  }

  // Check forbidden unverified claims
  const forbiddenClaims = ['本站已实测', '100%稳定', '全节点正常', '优惠已验证', '永久运营'];
  for (const phrase of forbiddenClaims) {
    if (html.includes(phrase) && !html.includes(`不${phrase}`) && !html.includes(`不能`) && !html.includes(`绝不`) && !html.includes(`未显示${phrase}`) && !html.includes(`不得`)) {
      warnings.push(`${brandHtmlPath} contains potentially unverified phrase "${phrase}"`);
    }
  }

  // Check empty citation artifacts like "来源：。"
  if (html.includes('来源：。')) {
    errors.push(`${brandHtmlPath} contains empty citation artifact "来源：。"`);
  }

  // Check chapter 33/34 keyword dump not leaked raw
  if (html.includes('SEO 文章选题') || html.includes('100个搜索意图候选词')) {
    errors.push(`${brandHtmlPath} leaked internal SEO planning chapter 33/34`);
  }
}

// 3. Check 12 articles length & presence in dist/
const articleFiles = fs.readdirSync(ARTICLES_DIR).filter((f) => f.endsWith('.md'));
if (articleFiles.length < 12) {
  errors.push(`Expected at least 12 published articles, found ${articleFiles.length}`);
}
for (const af of articleFiles) {
  const md = fs.readFileSync(path.join(ARTICLES_DIR, af), 'utf8');
  const slugMatch = md.match(/^slug:\s*"?([^"\r\n]+)"?/m);
  const body = md.replace(/^---[\s\S]*?---/, '');
  const zhCount = (body.match(/[\u4e00-\u9fff]/g) || []).length;
  if (zhCount < 1000) {
    warnings.push(`Article ${af} has ${zhCount} Chinese chars (<1000 recommended)`);
  }
  if (slugMatch) {
    const htmlFile = path.join(DIST_DIR, 'articles', slugMatch[1].trim(), 'index.html');
    if (!fs.existsSync(htmlFile)) {
      errors.push(`Missing built HTML for article: ${htmlFile}`);
    }
  }
}

// 4. Check 14 required guide pages exist in dist/
const requiredGuides = [
  'what-is-airport',
  'how-to-choose',
  'plan-selection',
  'monthly-vs-annual',
  'traffic-rules',
  'traffic-reset',
  'node-latency',
  'speed-test',
  'peak-hours',
  'subscription',
  'clients',
  'troubleshooting',
  'before-buying',
  'account-security',
];
for (const g of requiredGuides) {
  const gp = path.join(DIST_DIR, 'guide', g, 'index.html');
  if (!fs.existsSync(gp)) {
    errors.push(`Missing built guide page: ${gp}`);
  }
}

console.log(`=== Content Audit Summary ===`);
console.log(`Raw MD files: ${rawFiles.length}/34`);
console.log(`Parsed & Built Brands: ${airports.length}/34`);
console.log(`Published Articles: ${articleFiles.length}/12`);
console.log(`Independent Guides: ${requiredGuides.length}/14`);
console.log(`Warnings: ${warnings.length}`);
warnings.forEach((w) => console.warn(`  [WARN] ${w}`));
console.log(`Errors: ${errors.length}`);
errors.forEach((e) => console.error(`  [ERR] ${e}`));

if (errors.length > 0) process.exit(1);
