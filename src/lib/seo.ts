import { SITE } from './site';

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export function buildCanonical(pathname: string): string {
  let clean = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (clean !== '/' && !clean.endsWith('/') && !/\.[a-z0-9]+$/i.test(clean)) {
    clean = `${clean}/`;
  }
  return `${SITE.domain}${clean}`;
}

export function buildWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    alternateName: SITE.fullName,
    url: `${SITE.domain}/`,
    inLanguage: 'zh-CN',
    description:
      '2027年中文网络机场（付费网络代理订阅服务）品牌资料、套餐价格、流量规则、节点线路与选购指南门户。',
    publisher: buildOrganizationSchema(),
  };
}

export function buildOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: '飞机场 2027 编辑部',
    url: `${SITE.domain}/`,
    logo: `${SITE.domain}/favicon.svg`,
    description: '专注于中文网络代理订阅服务品牌历史档案整理、价格口径核对与网络基础科普的独立资料门户。',
  };
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: buildCanonical(item.url),
    })),
  };
}

export function buildWebPageSchema(opts: {
  title: string;
  description: string;
  url: string;
  datePublished?: string;
  dateModified?: string;
  type?: 'WebPage' | 'CollectionPage';
}) {
  return {
    '@context': 'https://schema.org',
    '@type': opts.type || 'WebPage',
    name: opts.title,
    description: opts.description,
    url: buildCanonical(opts.url),
    inLanguage: 'zh-CN',
    datePublished: opts.datePublished || SITE.sitePublishedAt,
    dateModified: opts.dateModified || SITE.dataUpdatedAt,
    isPartOf: {
      '@type': 'WebSite',
      name: SITE.name,
      url: `${SITE.domain}/`,
    },
  };
}

export function buildArticleSchema(opts: {
  headline: string;
  description: string;
  url: string;
  datePublished: string;
  dateModified: string;
  section?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: opts.headline,
    description: opts.description,
    mainEntityOfPage: buildCanonical(opts.url),
    inLanguage: 'zh-CN',
    datePublished: opts.datePublished,
    dateModified: opts.dateModified,
    articleSection: opts.section || '网络机场选购与使用指南',
    author: {
      '@type': 'Organization',
      name: '飞机场 2027 编辑部',
      url: `${SITE.domain}/about/`,
    },
    publisher: buildOrganizationSchema(),
  };
}

export function buildItemListSchema(opts: {
  name: string;
  description: string;
  items: { name: string; url: string }[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: opts.name,
    description: opts.description,
    numberOfItems: opts.items.length,
    itemListElement: opts.items.map((it, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: it.name,
      url: buildCanonical(it.url),
    })),
  };
}

export function buildFaqSchema(faqs: FaqEntry[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer,
      },
    })),
  };
}
