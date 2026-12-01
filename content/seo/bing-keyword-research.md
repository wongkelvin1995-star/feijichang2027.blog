# Bing Webmaster Tools 关键词研究工作流与站点运维操作手册

**适用域名：** `https://feijichang2027.blog/`  
**当前数据状态声明：** 本站现阶段处于首次静态构建与部署准备期，尚未绑定线上已验证的 Bing Webmaster Tools 账户导出真实后台查询日志。根据项目真实性原则，**本文档不编造任何搜索量（Impressions/Volume）、平均排名（Avg. Position）或竞争难度数值**；待站点上线并完成验证后，按下方标准模板回填真实导出数据。

---

## 第一部分：Bing Webmaster Tools 完整 10 步操作说明

### 步骤 1：添加网站域名
1. 使用 Microsoft 账号登录 [Bing Webmaster Tools](https://www.bing.com/webmasters)。
2. 在左侧站点选择栏点击 **Add a site（添加站点）**。
3. 选择手动输入 URL，填入规范主域：`https://feijichang2027.blog/`（注意保持 `https://` 与无 `www` 主机名一致）。

### 步骤 2：完成站点所有权验证
任选以下三种官方验证方式之一完成核验：
- **DNS CNAME / TXT 记录验证（推荐长期最稳妥）：** 在域名 DNS 解析面板（如 Cloudflare DNS）添加 Bing 提示的 CNAME 记录，等待解析生效后点击 Verify。
- **XML 文件验证：** 下载 Bing 提供的 `BingSiteAuth.xml` 放入本项目 `public/BingSiteAuth.xml`，重新执行 `npm run build` 部署至线上根目录。
- **HTML Meta 标签验证：** 将 `<meta name="msvalidate.01" content="..." />` 加入 `src/layouts/PortalLayout.astro` 的 `<head>` 区域后重新部署。

### 步骤 3：配置并提交 Sitemap
1. 在左侧菜单进入 **Sitemaps（网站地图）** → 点击右上角 **Submit sitemap（提交网站地图）**。
2. 输入完整地址：`https://feijichang2027.blog/sitemap.xml`。
3. 提交后等待状态由 `Processing` 变为 `Success`，核对 `Discovered URLs` 是否与全站 70 个公开规范页面一致（不含 404 及任何 AFF 外链）。

### 步骤 4：配置并验证 IndexNow
1. 本项目已内置 IndexNow 密钥验证文件：`public/fjc2027b8e4c91d3a6f7025e8194c3d2.txt`，部署后访问 `https://feijichang2027.blog/fjc2027b8e4c91d3a6f7025e8194c3d2.txt` 应返回纯文本密钥且状态码为 `HTTP 200`。
2. 每次新增文章、更新品牌档案或下线页面并完成线上部署后，在项目根目录运行：
   ```bash
   npm run indexnow:submit
   ```
3. 脚本会自动对比 `content/seo/indexnow-state.json` 中的页面 SHA-256 摘要，**仅提交真实发生新增、修改或删除的规范 URL**（自动过滤 `#` 锚点、`?` 参数与外部链接），并将 HTTP 响应状态码写入 `content/seo/indexnow-history.json`。
4. **重要认知：** IndexNow 返回 `HTTP 200` 或 `HTTP 202` 仅代表通知已送达搜索引擎队列，**不代表保证收录或排名**。

### 步骤 5：使用 URL Inspection（URL 检查工具）
1. 进入左侧 **URL Inspection**，依次输入核心入口 URL 进行实时诊断：
   - `https://feijichang2027.blog/`
   - `https://feijichang2027.blog/brands/`
   - `https://feijichang2027.blog/compare/`
   - `https://feijichang2027.blog/brands/lingdongyun/`
2. 点击 **Inspect** 查看 Bing 对 Canonical、结构化数据（Schema.org JSON-LD）与移动端可用性的识别结果；对首次上线的重要栏目页可点击 **Request indexing（请求编入索引）**（注意每日配额限制，优先提交核心聚合页与原创长文）。

### 步骤 6：检查页面抓取情况（Crawl Control & Site Explorer）
1. 打开 **Site Explorer（站点资源管理器）**，按目录层级（`/brands/`、`/guide/`、`/articles/`）查看 `Bingbot` 已抓取的 URL 列表、HTTP 状态码与最近抓取日期。
2. 在 **Crawl Control** 中保持默认均衡抓取速率，确认没有出现 `403`、`5xx` 或静态资源（CSS/JS）被拦截的情况。

### 步骤 7：检查索引状态（Index Coverage）
1. 在 **Site Explorer → Filter by: Indexed URLs** 查看实际已进入必应索引库的页面数。
2. 若个别资料较少的新品牌页暂未编入索引，优先核查其未核实字段说明与原创对比分析深度，通过补充真实结算截图与核验日志提升独立信息增量，切勿通过堆砌关键词催收。

### 步骤 8：检查搜索表现（Search Performance）
1. 打开 **Search Performance（搜索表现）** 面板，将时间窗口切换为最近 30 天 / 3 个月 / 6 个月，并可按设备类型（Desktop vs Mobile）拆分观察。
2. 对比「页面维度（Pages）」与「查询词维度（Queries）」的曝光趋势，确认首页与各品牌详情页是否准确命中「网络代理机场」搜索人群而非民航交通词。

### 步骤 9：检查关键词曝光与点击（CTR 优化）
1. 在 Search Performance 中筛选 **高曝光、低点击率（High Impressions, Low CTR）** 的目标词（如某品牌名+价格、机场年付折月等）。
2. 对照页面现有的 `<title>` 与 `<meta name="description">`，在不夸大、不虚构的前提下优化标题可读性与信息明确度（例如突出真实报价条数或更新时间）。

### 步骤 10：定期排查抓取与 SEO 错误（Site Scan）
1. 进入 **SEO → Site Scan（站点扫描）** 创建全站扫描任务。
2. 逐条检查是否存在：过长/过短 Title、缺失 Description、多 H1 标签、死链（404）或 HTML 体积过大告警，结合本地 `npm run audit:all` 脚本闭环修复。

---

## 第二部分：Bing Keyword Research 关键词核对工作流与记录表模板

进入 **SEO → Keyword Research** 工具后，统一按以下筛选参数核对：
- **Language（语言）：** Chinese Simplified（简体中文）
- **Country/Region（国家/地区）：** 按目标中文受众地区分别抽样（All countries / China / Hong Kong SAR / Taiwan / Singapore）
- **Device（设备）：** 分别观察 Desktop 与 Mobile 占比
- **Time Range（时间范围）：** 最近 3 个月及最近 6 个月趋势

### 真实查询结果回填表（待线上账号验证后填入，严禁预填虚构数字）

| 批次 | 核心种子词 | 查询日期 | 语言/地区 | 近3-6月真实曝光量 | 新发现问题词（Question Keywords） | 当前SERP前5页面类型观察 | 站内对应优化页面 |
|---|---|---|---|---|---|---|---|
| 待核验 | 机场推荐 | 待实测填入 | 简体中文 | 待BWT导出 | 待BWT导出 | 待实测记录 | `/recommend/` |
| 待核验 | 机场套餐价格 | 待实测填入 | 简体中文 | 待BWT导出 | 待BWT导出 | 待实测记录 | `/compare/` |
| 待核验 | 机场节点延迟 | 待实测填入 | 简体中文 | 待BWT导出 | 待BWT导出 | 待实测记录 | `/guide/node-latency/` |
| 待核验 | 机场订阅链接 | 待实测填入 | 简体中文 | 待BWT导出 | 待BWT导出 | 待实测记录 | `/guide/subscription/` |
| 待核验 | 灵动云机场 | 待实测填入 | 简体中文 | 待BWT导出 | 待BWT导出 | 待实测记录 | `/brands/lingdongyun/` |
