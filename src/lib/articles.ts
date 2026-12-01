import fs from 'node:fs';
import path from 'node:path';

export const ARTICLE_FILTER_CATEGORIES = [
  '综合推荐',
  '稳定机场',
  '便宜机场',
  '性价比',
  '品牌实测',
  '线路知识',
  '大流量',
  '优惠码',
  '客户端',
  '网络安全',
] as const;

export type ArticleFilterCategory = (typeof ARTICLE_FILTER_CATEGORIES)[number];

export interface ArticleBlock {
  type: 'p' | 'h2' | 'h3' | 'ul' | 'ol' | 'table' | 'quote';
  id?: string;
  text?: string;
  items?: string[];
  headers?: string[];
  rows?: string[][];
}

export interface ArticleTocItem {
  id: string;
  text: string;
}

export interface ArticleFaqItem {
  question: string;
  answer: string;
}

export interface PublishedArticle {
  order: number;
  slug: string;
  url: string;
  title: string;
  seoTitle: string;
  description: string;
  category: string;
  filterCategory: ArticleFilterCategory;
  publishedAt: string;
  updatedAt: string;
  keywords: string[];
  summary: string;
  charCount: number;
  toc: ArticleTocItem[];
  faqs: ArticleFaqItem[];
  blocks: ArticleBlock[];
  relatedLinks: { label: string; href: string }[];
}

function mapToFilterCategory(category: string, slug: string): ArticleFilterCategory {
  if ((ARTICLE_FILTER_CATEGORIES as readonly string[]).includes(category)) {
    return category as ArticleFilterCategory;
  }
  if (slug.includes('recommendation') || slug === '2027-airport-guide' || slug === 'airport-brand-directory') {
    return '综合推荐';
  }
  if (slug.includes('stable') || slug.includes('peak-hour') || slug.includes('speed-test')) {
    return '稳定机场';
  }
  if (slug.includes('cheap') || slug.includes('budget')) {
    return '便宜机场';
  }
  if (slug.includes('value') || slug.includes('pricing') || slug.includes('annual-price')) {
    return '性价比';
  }
  if (slug.includes('lingdong')) {
    return '品牌实测';
  }
  if (slug.includes('iepl') || slug.includes('routes') || slug.includes('latency')) {
    return '线路知识';
  }
  if (slug.includes('traffic')) {
    return '大流量';
  }
  if (slug.includes('coupon')) {
    return '优惠码';
  }
  if (slug.includes('client') || slug.includes('connection') || slug.includes('subscription-guide')) {
    return '客户端';
  }
  if (slug.includes('security') || slug.includes('checklist')) {
    return '网络安全';
  }
  return '综合推荐';
}

export function renderInlineMarkdown(input = ''): string {
  const escaped = input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  return escaped
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g, (_m, label, href) => {
      const isExt = href.startsWith('http');
      if (isExt) {
        const isAff = href.includes('code=') || href.includes('aff.');
        const relAttr = isAff ? 'sponsored nofollow noopener noreferrer' : 'noopener noreferrer';
        return `<a href="${href}" target="_blank" rel="${relAttr}">${label}</a>`;
      }
      return `<a href="${href}">${label}</a>`;
    });
}

function parseFrontmatter(raw: string) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) throw new Error('Article missing frontmatter');
  const meta: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const k = line.slice(0, idx).trim();
    let v = line.slice(idx + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    meta[k] = v;
  }
  return { meta, body: m[2].trim() };
}

function parseBodyToBlocks(body: string): {
  blocks: ArticleBlock[];
  toc: ArticleTocItem[];
  faqs: ArticleFaqItem[];
} {
  const lines = body.split(/\r?\n/);
  const blocks: ArticleBlock[] = [];
  const toc: ArticleTocItem[] = [];
  const faqs: ArticleFaqItem[] = [];

  let i = 0;
  let secIdx = 0;
  let inFaqSection = false;
  let currentFaqQuestion: string | null = null;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }

    if (line.startsWith('## ')) {
      const text = line.slice(3).trim();
      secIdx++;
      const id = `sec-${secIdx}`;
      if (/FAQ|常见问题|常见疑问/i.test(text)) {
        inFaqSection = true;
        currentFaqQuestion = null;
        toc.push({ id: 'article-faq', text });
      } else {
        inFaqSection = false;
        currentFaqQuestion = null;
        toc.push({ id, text });
        blocks.push({ type: 'h2', id, text });
      }
      i++;
      continue;
    }

    if (inFaqSection) {
      if (line.startsWith('### ')) {
        currentFaqQuestion = line
          .slice(4)
          .trim()
          .replace(/^(?:Q\d+[：:]\s*|问[：:]\s*)/i, '')
          .replace(/`([^`]+)`/g, '$1')
          .replace(/\*\*([^*]+)\*\*/g, '$1');
        i++;
        continue;
      }
      if (currentFaqQuestion) {
        const ansLines: string[] = [];
        while (
          i < lines.length &&
          lines[i].trim() !== '' &&
          !lines[i].trim().startsWith('## ') &&
          !lines[i].trim().startsWith('### ')
        ) {
          ansLines.push(lines[i].trim().replace(/^(?:A[：:]\s*|答[：:]\s*)/i, ''));
          i++;
        }
        faqs.push({
          question: currentFaqQuestion,
          answer: ansLines.join(' '),
        });
        currentFaqQuestion = null;
        continue;
      }
      i++;
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push({ type: 'h3', text: line.slice(4).trim() });
      i++;
      continue;
    }
    if (line.startsWith('> ')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'quote', text: qLines.join(' ') });
      continue;
    }
    if (
      line.startsWith('|') &&
      line.endsWith('|') &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())
    ) {
      const headers = line
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        rows.push(
          lines[i]
            .trim()
            .slice(1, -1)
            .split('|')
            .map((c) => c.trim())
        );
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }
    if (line.startsWith('- ')) {
      const items: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('- ')) {
        items.push(lines[i].trim().slice(2).trim());
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('## ') &&
      !lines[i].trim().startsWith('### ') &&
      !lines[i].trim().startsWith('> ') &&
      !lines[i].trim().startsWith('- ') &&
      !lines[i].trim().startsWith('|') &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: 'p', text: pLines.join(' ') });
  }

  return { blocks, toc, faqs };
}

export function getPublishedArticles(): PublishedArticle[] {
  const dir = path.resolve('content/articles/published');
  if (!fs.existsSync(dir)) return [];
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort((a, b) => a.localeCompare(b, 'en'));

  return files
    .map((file) => {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const { meta, body } = parseFrontmatter(raw);
      const chineseChars = (body.match(/[\u4e00-\u9fff]/g) || []).length;
      const relatedLinks = (meta.related || '')
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((pair) => {
          const [label, href] = pair.split('|');
          return { label: label.trim(), href: href.trim() };
        });

      const parsed = parseBodyToBlocks(body);
      const rawCat = meta.category || '综合推荐';

      return {
        order: Number(meta.order || 0),
        slug: meta.slug,
        url: `/articles/${meta.slug}/`,
        title: meta.title,
        seoTitle: meta.seo_title || `${meta.title}｜飞机场2027`,
        description: meta.description,
        category: rawCat,
        filterCategory: mapToFilterCategory(rawCat, meta.slug),
        publishedAt: meta.published_at || '2026-11-30',
        updatedAt: meta.updated_at || '2026-11-30',
        keywords: (meta.keywords || '')
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
        summary: meta.summary || meta.description,
        charCount: chineseChars,
        toc: parsed.toc,
        faqs: parsed.faqs,
        blocks: parsed.blocks,
        relatedLinks,
      };
    })
    .sort((a, b) => a.order - b.order);
}
