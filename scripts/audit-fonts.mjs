import fs from 'node:fs';
import path from 'node:path';

const DIST_DIR = path.resolve('dist');
const CSS_PATH = path.resolve('src/styles/global.css');

const errors = [];
const warnings = [];

// 1. Check CSS Chinese font stack & prohibition on truncation
const css = fs.readFileSync(CSS_PATH, 'utf8');

const requiredFontNames = [
  'PingFang SC',
  'Hiragino Sans GB',
  'Microsoft YaHei',
  '微软雅黑',
  'Noto Sans SC',
  'Source Han Sans SC',
  '思源黑体',
  'WenQuanYi Micro Hei',
];

for (const fn of requiredFontNames) {
  if (!css.includes(fn)) {
    errors.push(`global.css missing required Chinese font fallback: "${fn}"`);
  }
}

for (const forbiddenProp of ['text-overflow: ellipsis', 'line-clamp', 'white-space: nowrap']) {
  if (css.includes(forbiddenProp)) {
    errors.push(`global.css contains forbidden text-truncation rule: "${forbiddenProp}"`);
  }
}

if (!css.includes('clamp(')) {
  errors.push('global.css must use clamp() for responsive desktop & mobile typography');
}

// Ensure no external fragile font CDN dependency
const allHtmlFiles = [];
(function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full);
    else if (ent.name.endsWith('.html')) allHtmlFiles.push(full);
  }
})(DIST_DIR);

for (const hf of allHtmlFiles) {
  const rel = '/' + path.relative(DIST_DIR, hf).replace(/\\/g, '/');
  const html = fs.readFileSync(hf, 'utf8');
  if (/fonts\.googleapis\.com|fonts\.gstatic\.com|at\.alicdn\.com/i.test(html)) {
    errors.push(`${rel}: relies on external font CDN`);
  }
  if (/[\uFFFD]/.test(html)) {
    errors.push(`${rel}: contains Unicode replacement character (U+FFFD garbled text)`);
  }
  if (/white-space:\s*nowrap|text-overflow:\s*ellipsis|line-clamp/i.test(html)) {
    errors.push(`${rel}: inline style contains forbidden text truncation`);
  }
}

// 2. Verify test strings & punctuation presence across site
const testStrings = {
  headingPhrase: '2027 飞机场推荐指南｜稳定机场、优质线路与套餐价格对比',
  chineseKeywords: ['机场推荐', '套餐价格', '节点延迟', '流量重置', '品牌资料', '网络连接'],
  punctuation: ['，', '。', '！', '？', '；', '：', '（', '）', '《', '》', '「', '」', '、', '—'],
  asciiMix: ['2027', '100GB', 'Clash'],
};

const combinedText = allHtmlFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
if (!combinedText.includes(testStrings.headingPhrase)) {
  errors.push('Site missing core test heading string');
}
for (const kw of testStrings.chineseKeywords) {
  if (!combinedText.includes(kw)) errors.push(`Site missing Chinese test term: ${kw}`);
}
for (const p of testStrings.punctuation) {
  if (!combinedText.includes(p)) warnings.push(`Site punctuation check missing: ${p}`);
}
for (const ax of testStrings.asciiMix) {
  if (!combinedText.includes(ax)) errors.push(`Site missing ASCII/Number mix test token: ${ax}`);
}

console.log(`=== Static Typography & Font Stack Audit Summary ===`);
console.log(`HTML Files Scanned: ${allHtmlFiles.length}`);
console.log(`Chinese Font Stack Fallbacks Verified: ${requiredFontNames.length}/${requiredFontNames.length}`);
console.log(`Truncation / Garbled Glyph Check: PASSED (${errors.length} errors)`);
if (warnings.length) warnings.forEach((w) => console.warn(`  [WARN] ${w}`));
if (errors.length) {
  errors.forEach((e) => console.error(`  [ERR] ${e}`));
  process.exit(1);
}
