# 飞机场 2027（feijichang2027.blog）· Classic Portal ONE 经典传统门户综合旗舰

本项目基于 **Astro 静态生成（SSG）** 构建，以 **Classic Portal ONE（经典传统门户综合旗舰）** 为视觉架构，面向 **Bing 中文自然搜索** 优化，完整收录 34 家网络代理订阅服务（「网络机场」，非民用航空机场）全维度品牌资料、491 条历史套餐记录、14 篇独立操作指南与 12 篇第一阶段原创文章。

---

## 一、目录结构说明

```text
feijichang2027.blog/
├── content/
│   ├── airports/raw/          # 34 份原始品牌全维度档案 MD（只读保留，禁止篡改）
│   ├── articles/published/    # 12 篇第一阶段高质量原创专栏文章
│   ├── data/airports.json     # 由 parse-airports.mjs 自动解析的结构化数据副本
│   └── seo/
│       ├── keyword-map.md     # 100 个启动核心关键词 + 34 品牌词 URL 映射表
│       ├── url-map.md         # 全站 70 个公开规范 Canonical URL 清单
│       ├── bing-keyword-research.md  # Bing Webmaster Tools 实操与真实搜索量回填模板
│       └── indexnow-history.json     # IndexNow 增量提交通知记录
├── public/
│   ├── images/og-cover.svg
│   ├── favicon.svg / favicon.ico
│   ├── robots.txt
│   ├── sitemap.xml
│   └── fjc2027b8e4c91d3a6f7025e8194c3d2.txt  # IndexNow 密钥验证文件
├── scripts/
│   ├── parse-airports.mjs     # 34 份 MD 结构化解析与完整性校验
│   ├── generate-seo-files.mjs # Sitemap、Favicon.ico 与 URL 映射生成
│   ├── indexnow-submit.mjs    # IndexNow 增量变更提交（支持 --dry-run）
│   ├── audit-content.mjs      # 内容与证据边界自动验收
│   ├── audit-seo.mjs          # 技术 SEO（Title/Description/Canonical/JSON-LD）验收
│   ├── audit-links.mjs        # 全站内链与推广链接 rel 属性验收
│   └── audit-fonts.mjs        # 中文字体栈、禁用截断与乱码检查
├── src/
│   ├── components/            # Header、Footer、Sidebar、Breadcrumbs
│   ├── data/                  # airports.json（构建源）与 guides.ts（14 篇教程）
│   ├── layouts/               # PortalLayout.astro
│   ├── lib/                   # site.ts、seo.ts、articles.ts
│   ├── pages/                 # 首页、主栏目、34 个品牌动态路由、14 教程、12 文章、404
│   └── styles/global.css      # Classic Portal ONE 视觉与全站响应式中文排版系统
├── astro.config.mjs
└── FEIJICHANG2027_SEO_REPORT.md
```

---

## 二、常用开发、构建与自动化验收命令

1. **安装依赖：**
   ```bash
   npm install
   ```
2. **解析 34 份 MD、生成静态站点（`dist/`）并更新 Sitemap / URL 映射：**
   ```bash
   npm run build
   ```
3. **本地预览静态生成产物：**
   ```bash
   npm run preview
   ```
4. **一键执行内容、SEO、链接与字体四重自动检查：**
   ```bash
   npm run audit:all
   ```
5. **IndexNow 增量变更提交（先 `--dry-run` 预检，线上部署后正式提交）：**
   ```bash
   node scripts/indexnow-submit.mjs --dry-run
   npm run indexnow:submit
   ```

---

## 三、生产环境部署说明（Cloudflare Pages / Vercel / Nginx）

### 方案 A：Cloudflare Pages（推荐静态托管）
1. 将本仓库推送至 Git 仓库，或在本地运行 `npm run build` 生成 `dist/` 目录。
2. 构建配置：
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Node version:** `20+`（当前开发验证环境为 `v24.22.0`）
3. 绑定主域名 `feijichang2027.blog`，开启 **Always Use HTTPS**，并将 `www.feijichang2027.blog` 通过 301 重定向统一规范至 `https://feijichang2027.blog/`。
4. 确认根路径 `/404.html` 被托管平台作为自定义 404 状态页面返回 HTTP `404`。

### 方案 B：Nginx 独立服务器静态部署
将 `dist/` 目录上传至 `/var/www/feijichang2027.blog/`，配置要点：
- 强制 HTTPS 与非 `www` 规范主机名 301 跳转。
- `error_page 404 /404.html;` 确保不存在的路径真实返回 `HTTP 404`。
- 对 `/fjc2027b8e4c91d3a6f7025e8194c3d2.txt`、`/robots.txt`、`/sitemap.xml` 保持公开 `200 OK` 可抓取状态。

---

## 四、后续内容更新规范

1. **禁止直接篡改 `content/airports/raw/` 的历史基础事实**；若有新核验价格或截图，按日期追加版本记录或新增高版本号档案并保留原有差异对照。
2. 每次新增文章至 `content/articles/published/` 后，执行 `npm run build && npm run audit:all`，部署上线后再运行 `npm run indexnow:submit` 通知搜索引擎增量更新。
