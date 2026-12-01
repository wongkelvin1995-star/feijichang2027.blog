import fs from 'node:fs';
import path from 'node:path';

const SITE_DOMAIN = 'https://feijichang2027.blog';
const DATA_PATH = path.resolve('src/data/airports.json');
const ARTICLES_DIR = path.resolve('content/articles/published');

// Create a minimal valid 16x16 32-bit BMP-in-ICO file (#8F2636 square icon) so /favicon.ico returns HTTP 200 valid image
function createMinimalIcoBuffer() {
  const width = 16;
  const height = 16;
  const pixelBytes = width * height * 4;
  const maskBytes = ((width + 31) >> 5) * 4 * height;
  const dibHeaderSize = 40;
  const imageSize = dibHeaderSize + pixelBytes + maskBytes;

  const buf = Buffer.alloc(6 + 16 + imageSize, 0);
  // ICONDIR
  buf.writeUInt16LE(0, 0); // reserved
  buf.writeUInt16LE(1, 2); // type 1 = ICO
  buf.writeUInt16LE(1, 4); // count = 1

  // ICONDIRENTRY
  buf.writeUInt8(width, 6);
  buf.writeUInt8(height, 7);
  buf.writeUInt8(0, 8);
  buf.writeUInt8(0, 9);
  buf.writeUInt16LE(1, 10); // planes
  buf.writeUInt16LE(32, 12); // bpp
  buf.writeUInt32LE(imageSize, 14);
  buf.writeUInt32LE(22, 18); // offset

  // BITMAPINFOHEADER
  let off = 22;
  buf.writeUInt32LE(dibHeaderSize, off);
  buf.writeInt32LE(width, off + 4);
  buf.writeInt32LE(height * 2, off + 8);
  buf.writeUInt16LE(1, off + 12);
  buf.writeUInt16LE(32, off + 14);
  buf.writeUInt32LE(0, off + 16);
  buf.writeUInt32LE(pixelBytes + maskBytes, off + 20);
  off += dibHeaderSize;

  // Pixels BGRA (#8F2636 -> R=0x8F, G=0x26, B=0x36, A=0xFF, with white inner border)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isInnerFrame = (x === 2 || x === 13 || y === 2 || y === 13) && x >= 2 && x <= 13 && y >= 2 && y <= 13;
      if (isInnerFrame) {
        buf[off] = 0xf5;
        buf[off + 1] = 0xf7;
        buf[off + 2] = 0xf7;
        buf[off + 3] = 0xff;
      } else {
        buf[off] = 0x36; // B
        buf[off + 1] = 0x26; // G
        buf[off + 2] = 0x8f; // R
        buf[off + 3] = 0xff; // A
      }
      off += 4;
    }
  }
  return buf;
}

const airports = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));

const guideSlugs = [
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

const articleEntries = fs
  .readdirSync(ARTICLES_DIR)
  .filter((f) => f.endsWith('.md'))
  .sort()
  .map((f) => {
    const txt = fs.readFileSync(path.join(ARTICLES_DIR, f), 'utf8');
    const slugMatch = txt.match(/^slug:\s*"?([^"\r\n]+)"?/m);
    const updMatch = txt.match(/^updated_at:\s*"?([^"\r\n]+)"?/m);
    return {
      url: `/articles/${slugMatch[1].trim()}/`,
      lastmod: updMatch ? updMatch[1].trim() : '2026-11-30',
    };
  });

const urls = [
  { loc: '/', lastmod: '2026-12-01' },
  { loc: '/recommend/', lastmod: '2026-12-01' },
  { loc: '/brands/', lastmod: '2026-11-28' },
  { loc: '/compare/', lastmod: '2026-12-01' },
  { loc: '/nodes/', lastmod: '2026-11-30' },
  { loc: '/guide/', lastmod: '2026-11-30' },
  { loc: '/risk/', lastmod: '2026-12-01' },
  { loc: '/updates/', lastmod: '2026-11-30' },
  { loc: '/articles/', lastmod: '2026-12-01' },
  { loc: '/about/', lastmod: '2026-12-01' },
  ...airports.map((a) => ({
    loc: a.url,
    lastmod: a.updatedAt || '2026-11-28',
  })),
  ...guideSlugs.map((slug) => ({
    loc: `/guide/${slug}/`,
    lastmod: '2026-11-30',
  })),
  ...articleEntries.map((a) => ({
    loc: a.url,
    lastmod: a.lastmod,
  })),
];

// Validate: strictly unique, no anchors, no query params, no external domains
const seen = new Set();
for (const entry of urls) {
  if (!entry.loc.startsWith('/') || !entry.loc.endsWith('/')) {
    throw new Error(`Invalid URL path format in sitemap: ${entry.loc}`);
  }
  if (entry.loc.includes('?') || entry.loc.includes('#')) {
    throw new Error(`Forbidden query/anchor in sitemap: ${entry.loc}`);
  }
  if (seen.has(entry.loc)) {
    throw new Error(`Duplicate URL in sitemap: ${entry.loc}`);
  }
  seen.add(entry.loc);
}

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map(
    (u) => `  <url>\n    <loc>${SITE_DOMAIN}${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n  </url>`
  ),
  '</urlset>',
  '',
].join('\n');

const icoBuf = createMinimalIcoBuffer();

fs.mkdirSync('public', { recursive: true });
fs.writeFileSync(path.resolve('public/sitemap.xml'), xml, 'utf8');
fs.writeFileSync(path.resolve('public/favicon.ico'), icoBuf);

if (fs.existsSync('dist')) {
  fs.writeFileSync(path.resolve('dist/sitemap.xml'), xml, 'utf8');
  fs.writeFileSync(path.resolve('dist/favicon.ico'), icoBuf);
  fs.copyFileSync(path.resolve('public/robots.txt'), path.resolve('dist/robots.txt'));
}

// Generate content/seo/url-map.md automatically to stay 100% synchronized
fs.mkdirSync('content/seo', { recursive: true });
const urlMapLines = [
  '# 飞机场 2027（feijichang2027.blog）全站规范 URL 清单',
  '',
  `- **总计公开索引 URL 数量：** ${urls.length} 个（不含 404 页，不含任何推广链接、查询参数或锚点）`,
  '- **URL 规范格式：** 统一 HTTPS + 尾部斜杠（Trailing Slash）自引用 Canonical',
  '',
  '| 序号 | 相对路径 | 完整规范 Canonical URL | 最近内容更新时间 (`lastmod`) | 页面类型 |',
  '|---:|---|---|---|---|',
  ...urls.map((u, idx) => {
    let pType = '核心栏目页';
    if (u.loc === '/') pType = '门户首页';
    else if (u.loc.startsWith('/brands/') && u.loc !== '/brands/') pType = '独立机场品牌档案页';
    else if (u.loc.startsWith('/guide/') && u.loc !== '/guide/') pType = '独立新手教程页';
    else if (u.loc.startsWith('/articles/') && u.loc !== '/articles/') pType = '启动原创专栏文章';
    else if (u.loc === '/about/') pType = '站点说明与商业披露页';
    return `| ${String(idx + 1).padStart(2, '0')} | \`${u.loc}\` | \`${SITE_DOMAIN}${u.loc}\` | ${u.lastmod} | ${pType} |`;
  }),
  '',
];
fs.writeFileSync(path.resolve('content/seo/url-map.md'), urlMapLines.join('\n'), 'utf8');

console.log(`Generated sitemap.xml, favicon.ico, and content/seo/url-map.md (${urls.length} canonical URLs).`);
