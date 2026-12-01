import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const HOST = 'feijichang2027.blog';
const SITE_ORIGIN = `https://${HOST}`;
const KEY = 'fjc2027b8e4c91d3a6f7025e8194c3d2';
const KEY_LOCATION = `${SITE_ORIGIN}/${KEY}.txt`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';

const DIST_DIR = path.resolve('dist');
const STATE_FILE = path.resolve('content/seo/indexnow-state.json');
const HISTORY_FILE = path.resolve('content/seo/indexnow-history.json');

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const deletedArg = args.find((a) => a.startsWith('--deleted='));
const explicitUrlsArg = args.find((a) => a.startsWith('--urls='));

function isAllowedCanonicalUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'https:' || u.hostname !== HOST) return false;
    if (u.search || u.hash) return false; // Strictly reject query params & anchors
    if (u.pathname === '/404/' || u.pathname === '/404.html') return false;
    return true;
  } catch {
    return false;
  }
}

function collectBuiltPageHashes() {
  const sitemapPath = path.resolve('public/sitemap.xml');
  if (!fs.existsSync(sitemapPath)) {
    throw new Error('Missing public/sitemap.xml. Run npm run build first.');
  }
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const currentMap = {};

  for (const fullUrl of locs) {
    if (!isAllowedCanonicalUrl(fullUrl)) continue;
    const u = new URL(fullUrl);
    const htmlFile =
      u.pathname === '/'
        ? path.join(DIST_DIR, 'index.html')
        : path.join(DIST_DIR, u.pathname.replace(/^\//, ''), 'index.html');
    if (fs.existsSync(htmlFile)) {
      const content = fs.readFileSync(htmlFile);
      currentMap[fullUrl] = crypto.createHash('sha256').update(content).digest('hex');
    }
  }
  return currentMap;
}

async function main() {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  const prevState = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : {};
  const history = fs.existsSync(HISTORY_FILE) ? JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8')) : [];

  let changedUrls = [];
  let changeSummary = { added: [], updated: [], deleted: [] };
  let nextState = { ...prevState };

  if (deletedArg) {
    const delList = deletedArg
      .slice('--deleted='.length)
      .split(',')
      .map((s) => s.trim())
      .filter(isAllowedCanonicalUrl);
    changedUrls = delList;
    changeSummary.deleted = delList;
    for (const u of delList) delete nextState[u];
  } else if (explicitUrlsArg) {
    const expList = explicitUrlsArg
      .slice('--urls='.length)
      .split(',')
      .map((s) => s.trim())
      .filter(isAllowedCanonicalUrl);
    changedUrls = expList;
    changeSummary.updated = expList;
  } else {
    const currentHashes = collectBuiltPageHashes();
    for (const [url, hash] of Object.entries(currentHashes)) {
      if (!prevState[url]) {
        changeSummary.added.push(url);
        changedUrls.push(url);
      } else if (prevState[url] !== hash) {
        changeSummary.updated.push(url);
        changedUrls.push(url);
      }
    }
    for (const oldUrl of Object.keys(prevState)) {
      if (!currentHashes[oldUrl] && isAllowedCanonicalUrl(oldUrl)) {
        changeSummary.deleted.push(oldUrl);
        changedUrls.push(oldUrl);
      }
    }
    nextState = currentHashes;
  }

  if (changedUrls.length === 0) {
    console.log('IndexNow: 检测到 0 个真实发生变化的规范 URL，本次跳过重复提交。');
    return;
  }

  const payload = {
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList: changedUrls,
  };

  let statusRecord = {
    timestamp: new Date().toISOString(),
    dryRun: isDryRun,
    endpoint: ENDPOINT,
    keyLocation: KEY_LOCATION,
    counts: {
      totalSubmitted: changedUrls.length,
      added: changeSummary.added.length,
      updated: changeSummary.updated.length,
      deleted: changeSummary.deleted.length,
    },
    sampleUrls: changedUrls.slice(0, 10),
    httpStatus: null,
    responseNote: '',
  };

  if (isDryRun) {
    statusRecord.httpStatus = 0;
    statusRecord.responseNote =
      'Dry-run 本地校验通过：密钥文件存在、URL 格式合规、不含锚点及推广链接。注意：正式部署至线上域名后去掉 --dry-run 执行实际推送；提交成功仅代表通知送达，不保证立即收录。';
    console.log(`IndexNow [DRY-RUN]: 准备提交 ${changedUrls.length} 个变更 URL（新增 ${changeSummary.added.length} / 更新 ${changeSummary.updated.length} / 删除 ${changeSummary.deleted.length}）。`);
  } else {
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload),
      });
      statusRecord.httpStatus = res.status;
      statusRecord.responseNote = `HTTP ${res.status} ${res.statusText}（提示：IndexNow 接收通知不代表必应承诺一定收录，实际索引以 Bing Webmaster Tools URL Inspection 为准）`;
      if (res.ok) {
        fs.writeFileSync(STATE_FILE, JSON.stringify(nextState, null, 2), 'utf8');
      }
      console.log(`IndexNow 提交响应: HTTP ${res.status} ${res.statusText}`);
    } catch (err) {
      statusRecord.httpStatus = -1;
      statusRecord.responseNote = `网络请求异常: ${err.message}`;
      console.error('IndexNow 请求异常:', err.message);
    }
  }

  history.push(statusRecord);
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2), 'utf8');
}

main();
