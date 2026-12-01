import fs from 'node:fs';
import path from 'node:path';

const DIST_DIR = path.resolve('dist');
const DATA_PATH = path.resolve('src/data/airports.json');
const airports = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
const validAffUrls = new Set(airports.map((a) => a.affiliateUrl));

// Forbidden cross-blog / sibling domains from instructions (section 11)
const forbiddenDomains = [
  'dijichang.blog',
  'dongjichang.blog',
  'gaoduanjichang.blog',
  'githubjichang.blog',
  'haotizi.blog',
  'jckoubei.blog',
  'yuntizi.blog',
  'tizizhijia.blog',
  'yunjichang.blog',
  'jichangriji.blog',
  'kexueshangwang.blog',
];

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
let totalInternalLinks = 0;
let totalExternalLinks = 0;

for (const file of htmlFiles) {
  const rel = '/' + path.relative(DIST_DIR, file).replace(/\\/g, '/');
  const html = fs.readFileSync(file, 'utf8');

  // Check all <a ...> tags
  const anchorRegex = /<a\b([^>]*)>/gi;
  let m;
  while ((m = anchorRegex.exec(html)) !== null) {
    const attrs = m[1];
    const hrefMatch = attrs.match(/\bhref="([^"]*)"/i);
    if (!hrefMatch) continue;
    const href = hrefMatch[1].replace(/&amp;/g, '&').trim();

    if (!href || href.startsWith('mailto:') || href.startsWith('tel:')) continue;

    if (href.startsWith('#')) {
      const id = href.slice(1);
      if (id && !html.includes(`id="${id}"`)) {
        errors.push(`${rel}: broken in-page anchor ${href}`);
      }
      continue;
    }

    if (href.startsWith('http://') || href.startsWith('https://')) {
      totalExternalLinks++;
      for (const fd of forbiddenDomains) {
        if (href.includes(fd)) {
          errors.push(`${rel}: forbidden cross-blog link to ${fd}`);
        }
      }
      // Check affiliate links have rel="sponsored nofollow noopener noreferrer"
      if (validAffUrls.has(href)) {
        const relMatch = attrs.match(/\brel="([^"]*)"/i);
        const relVal = relMatch ? relMatch[1] : '';
        for (const reqTok of ['sponsored', 'nofollow', 'noopener', 'noreferrer']) {
          if (!relVal.includes(reqTok)) {
            errors.push(`${rel}: affiliate link ${href} missing rel token "${reqTok}"`);
          }
        }
      }
      continue;
    }

    // Internal link resolution
    totalInternalLinks++;
    const [cleanPath, hashPart] = href.split('#');
    if (cleanPath === '/sitemap.xml') {
      if (!fs.existsSync(path.join(DIST_DIR, 'sitemap.xml'))) {
        errors.push(`${rel}: broken internal link ${href}`);
      }
      continue;
    }

    let targetFile;
    if (cleanPath === '/') {
      targetFile = path.join(DIST_DIR, 'index.html');
    } else if (cleanPath.endsWith('/')) {
      targetFile = path.join(DIST_DIR, cleanPath.slice(1), 'index.html');
    } else {
      targetFile = path.join(DIST_DIR, cleanPath.replace(/^\//, ''));
    }

    if (!fs.existsSync(targetFile)) {
      errors.push(`${rel}: dead internal link "${href}" (missing ${targetFile})`);
    } else if (hashPart) {
      const targetHtml = fs.readFileSync(targetFile, 'utf8');
      if (!targetHtml.includes(`id="${hashPart}"`)) {
        errors.push(`${rel}: internal anchor "#${hashPart}" not found on ${cleanPath}`);
      }
    }
  }
}

console.log(`=== Internal & Affiliate Link Audit Summary ===`);
console.log(`Pages Checked: ${htmlFiles.length}`);
console.log(`Internal Links Verified: ${totalInternalLinks}`);
console.log(`External Links Checked: ${totalExternalLinks}`);
console.log(`Errors: ${errors.length}`);
errors.forEach((e) => console.error(`  [ERR] ${e}`));

if (errors.length > 0) process.exit(1);
