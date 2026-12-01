# 飞机场2027 — 关于本站模块、内容价值及全站代码泄漏专项修复验收报告

**项目名称：** 飞机场 2027  
**项目域名：** `https://feijichang2027.blog/`  
**设计框架：** Classic Portal ONE（保留暖白背景、暗红色标题与深灰色正文）  
**验收日期：** 2026-12-01  
**本地预览地址：** `http://localhost:4322/#about-portal`

---

## 一、 全站可见正文代码泄漏扫描与修复清单

本次不仅修复首页「关于飞机场2027」模块，还对全站 71 个静态页面进行了可见正文自动化扫描，定位并彻底根治了三类全站代码与标记泄漏：

| 泄漏类型 | 受影响页面范围 | 根因定位 | 修复方案与结果 |
| :--- | :--- | :--- | :--- |
| **HTML 属性正文泄漏**（`rel="sponsored nofollow noopener noreferrer"` 暴露在可见文本中） | 首页（`index.html`）、关于本站页（`about/index.html`） | `src/lib/site.ts` 的 `commercialDisclosure` 与 `src/pages/about/index.astro` 正文直接书写了原始属性字符串 | 已清除所有前台可见文本中的 `rel=` 及 `sponsored/nofollow/noopener/noreferrer` 字符串；同时**完整保留** HTML 源码中全部 174 条外链的真实 `rel="sponsored nofollow noopener noreferrer"` 安全与 SEO 属性。 |
| **未解析 Markdown 语法泄漏**（正文中原样显示 `**加粗**` 与 `` `行内代码` ``） | 全部 12 篇原创文章页（`articles/*/index.html`） | `src/pages/articles/[slug].astro` 直接按纯文本渲染段落、列表项与表格单元格，未转换行内 Markdown | 在 `src/lib/articles.ts` 新增转义安全的 `renderInlineMarkdown()` 渲染器并在 `src/pages/articles/[slug].astro` 全局接入，12 篇原创文章全部正确渲染为 `<strong>`、`<code>` 与 `<a>`。 |
| **内部编辑备注泄漏**（显示「内部编辑资料库」「100 SEO 候选词 · 30 选题」） | 34 家品牌档案详情页（`brands/*/index.html`） | `scripts/parse-airports.mjs` 解析 `headerNotes` 时未过滤原始 MD 头部内部编纂元数据 | 在 `scripts/parse-airports.mjs` 增加过滤规则，剔除内部编辑与 SEO 选题提示，保留真实用户可读的资料边界说明。 |

**全站复检结果（71/71 页）：** 可见正文中 `rel=`、`href=`、`sponsored/nofollow`、转义 HTML 标签、未解析 Markdown（`**`、`` ` ``、`[]()`、`##`）、内部路径、内部编辑标记及乱码字符 **全部为 0 处泄漏**。

---

## 二、 首页「关于飞机场2027」模块重构详情

模块位置：`src/pages/index.astro`（`#about-portal`）与 `src/styles/global.css`

1. **模块标题（`<h2>`）**：升级为 **「关于飞机场2027 · 机场推荐与选购价值」**，全页保持唯一 `<h1>`。
2. **正式网站定位正文**：采用清晰、面向中文读者的品牌介绍，删除内部编辑报告腔调，同时保留历史价格与测试有效性的必要边界说明。
3. **四大核心价值（2×2 紧凑卡片，`.about-value-grid`）**：所有计数全部动态读取项目真实数据源，零硬编码：
   - **机场品牌档案**：动态读取 `34 家`
   - **透明价格对比**：动态读取 `491 条`
   - **网络性能分析**：动态读取 `60 节点 / 5 大地区`
   - **新手选购指南**：动态读取 `14 篇指南 + 12 篇原创专栏`
4. **九大核心推荐品牌（3×3 紧凑导航，`.about-core9-grid`）**：
   - 严格按 **01 灵动云、02 暮光加速、03 微风网络、04 飞猫云、05 大佬云、06 FLYV、07 浪网、08 隐形人、09 梯子云** 排列；
   - **01 灵动云**以暗红边框与浅红底色（`.about-brand-top1`）适度突出；
   - 全部 9 家均为真实可点击的品牌档案链接，全站其他完整推荐榜继续保留第 10 名无忧、第 11 名 Firefly 与第 12 名全球云。
5. **商业合作与推荐说明**：采用简洁易懂、符合实际合作边界的披露文案，并在 `/about/#disclosure` 如实披露可能存在的推广、合作对接与核对协作关系，不使用不实的「完全独立第三方」措辞。
6. **五大统一高度内链入口按钮（`.about-cta-bar`）**：
   - 查看品牌推荐榜（`/recommend/`）
   - 查看机场套餐价格（`/compare/`）
   - 查看节点测速报告（`/brands/lingdongyun/#node-latency-report`）
   - 查看新手选购指南（`/guide/`）
   - 查看完整网站说明（`/about/`）

---

## 三、 UI 与中文字体规范核验

- **字体栈**：更新 `src/styles/global.css` 的 `--font-primary`，前置 `"Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Source Han Sans SC"`，同时保留全部 8 级中文字体回退。
- **字号与间距**：模块标题 24–30px（字重 700）、小标题 17–19px（字重 600）、正文 15–16px（行高 1.8）、辅助说明 13–14px、模块内边距 24px、卡片间距 16px。
- **排版与响应式**：全模块严格左对齐、品牌名完整显示、按钮最小高度统一（40px）、零文本裁切规则；桌面端 2×2 / 3×3，平板端自动双列，手机端自动单列/双列自适应。

---

## 四、 实际修改文件清单与自动化审计结果

### 修改文件
1. `src/lib/site.ts` — 清理 `commercialDisclosure` 中的原始 HTML 属性文本并统一披露文案。
2. `src/lib/articles.ts` — 新增 XSS 安全的 `renderInlineMarkdown()` 行内 Markdown 渲染器。
3. `src/pages/articles/[slug].astro` — 全量启用行内 Markdown 渲染，修复 12 篇原创文章的 `**` 与 `` ` `` 泄漏。
4. `scripts/parse-airports.mjs` — 过滤品牌档案 `headerNotes` 中的内部编辑与 SEO 候选词备注。
5. `src/pages/index.astro` — 完整重构 `#about-portal` 为「关于飞机场2027 · 机场推荐与选购价值」模块。
6. `src/pages/about/index.astro` — 清理商业披露中的原始 HTML 属性文本，完善如实商业合作披露。
7. `src/components/Footer.astro` — 统一页脚定位与门户说明文案。
8. `src/styles/global.css` — 优化中文字体栈顺序并新增 `.about-portal-box`、`.about-value-grid`、`.about-core9-grid`、`.about-cta-bar` 等 Classic Portal ONE 样式。

### 构建与自动化测试结果
```text
10:59:26 [build] 71 page(s) built in 5.34s
Generated sitemap.xml, favicon.ico, and content/seo/url-map.md (70 canonical URLs).

=== Content Audit Summary ===
Raw MD files: 34/34 | Parsed & Built Brands: 34/34 | Published Articles: 12/12 | Independent Guides: 14/14
Warnings: 0 | Errors: 0

=== Technical SEO Audit Summary ===
HTML Pages Audited: 71 | Unique Titles: 70 | Unique Descriptions: 70
Warnings: 0 | Errors: 0

=== Internal & Affiliate Link Audit Summary ===
Pages Checked: 71 | Internal Links Verified: 7008 | External Links Checked: 174
Errors: 0

=== Static Typography & Font Stack Audit Summary ===
HTML Files Scanned: 71 | Chinese Font Stack Fallbacks Verified: 8/8
Truncation / Garbled Glyph Check: PASSED (0 errors)

=== Full-Site Visible Text Code-Leakage Scan ===
Pages Scanned: 71 | Leak Pages Found: 0
Homepage Affiliate HTML Source rel Attributes Preserved: 18/18
```
