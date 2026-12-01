import fs from 'node:fs';
import path from 'node:path';

const RAW_DIR = path.resolve('content/airports/raw');
const OUT_DIR = path.resolve('content/data');
const SRC_DATA_DIR = path.resolve('src/data');

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) throw new Error('Missing YAML frontmatter');
  const yamlStr = match[1];
  const body = match[2];
  const meta = {};
  for (const line of yamlStr.split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (/^\d+$/.test(val)) {
      meta[key] = Number(val);
    } else {
      meta[key] = val;
    }
  }
  return { meta, body };
}

function parseMarkdownTables(md) {
  const lines = md.split(/\r?\n/);
  const tables = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (line.startsWith('|') && line.endsWith('|') && i + 1 < lines.length) {
      const sep = lines[i + 1].trim();
      if (/^\|[\s:|-]+\|$/.test(sep)) {
        const headers = line
          .slice(1, -1)
          .split('|')
          .map((s) => s.trim());
        const rows = [];
        i += 2;
        while (i < lines.length) {
          const rline = lines[i].trim();
          if (!rline.startsWith('|') || !rline.endsWith('|')) break;
          const cells = rline
            .slice(1, -1)
            .split('|')
            .map((s) => s.trim());
          const rowObj = {};
          headers.forEach((h, idx) => {
            rowObj[h] = cells[idx] ?? '';
          });
          rows.push({ cells, obj: rowObj });
          i++;
        }
        tables.push({ headers, rows });
        continue;
      }
    }
    i++;
  }
  return tables;
}

function stripMarkdownTables(md) {
  const lines = md.split(/\r?\n/);
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (line.startsWith('|') && line.endsWith('|') && i + 1 < lines.length && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        i++;
      }
      continue;
    }
    out.push(lines[i]);
    i++;
  }
  return out.join('\n').trim();
}

function cleanText(str) {
  return str
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/来源：\s*。/g, '')
    .trim();
}

function splitChapters(body) {
  const lines = body.split(/\r?\n/);
  const introLines = [];
  const chapters = {};
  let currentNum = null;
  let currentTitle = null;
  let buf = [];

  const flush = () => {
    if (currentNum !== null) {
      chapters[currentNum] = {
        num: currentNum,
        title: currentTitle,
        raw: buf.join('\n').trim(),
      };
    }
  };

  for (const line of lines) {
    const m = line.match(/^##\s+(\d{2})\.\s*(.+)$/);
    if (m) {
      flush();
      currentNum = m[1];
      currentTitle = m[2].trim();
      buf = [];
    } else {
      if (currentNum === null) {
        introLines.push(line);
      } else {
        buf.push(line);
      }
    }
  }
  flush();
  return { headerBlock: introLines.join('\n').trim(), chapters };
}

function parsePlanRow(rowObj, brandId, couponSummary) {
  const planName = rowObj['套餐'] || rowObj['套餐名称'] || rowObj['产品'] || '';
  const cycle = rowObj['周期'] || rowObj['付款周期'] || '';
  const priceStr = rowObj['整期原价（¥）'] || rowObj['价格（¥）'] || rowObj['整期价格'] || '';
  const quotaStr = rowObj['每月额度（GB）'] || rowObj['流量'] || '';
  const monthlyAvgStr = rowObj['月均（¥）'] || '';
  const perGbStr = rowObj['理论元/GB'] || '';
  const discountPriceStr =
    rowObj['条件性8折价（¥）'] || rowObj['优惠后价（¥）'] || rowObj['折扣参考'] || '';

  const priceNum = Number.parseFloat(priceStr.replace(/[^0-9.]/g, ''));
  const monthlyAvgNum = Number.parseFloat(monthlyAvgStr.replace(/[^0-9.]/g, ''));
  const perGbNum = Number.parseFloat(perGbStr.replace(/[^0-9.]/g, ''));

  const isOneTime = cycle.includes('一次性') || quotaStr.includes('总量');
  const hasConflict =
    quotaStr.includes('冲突') ||
    quotaStr.includes('差异') ||
    planName.includes('旧记录') ||
    planName.includes('另一记录') ||
    perGbStr.includes('见第') ||
    perGbStr.includes('不计算');

  let monthlyGb = null;
  let totalGb = null;
  const gbMatch = quotaStr.match(/(\d+(?:\.\d+)?)/);
  if (gbMatch) {
    const num = Number.parseFloat(gbMatch[1]);
    if (isOneTime) {
      totalGb = num;
    } else if (!hasConflict || quotaStr.includes('/月') || quotaStr.includes('周期月') || /^\d+(\.\d+)?$/.test(quotaStr.trim())) {
      monthlyGb = num;
    }
  }

  let dataStatus = '历史参考 · 未试券';
  let evidenceTag = '公开资料 / 数学计算';
  if (hasConflict) {
    dataStatus = '多源口径冲突 · 待核验';
    evidenceTag = '公开资料（存在版本差异）';
  } else if (brandId === 'lingdongyun') {
    dataStatus = discountPriceStr === '不参与' ? '历史参考 · 不参与常规折扣' : '历史参考 · 未试券';
    evidenceTag = '公开资料 / 数学计算';
  }

  let couponCell = couponSummary;
  if (discountPriceStr === '不参与') {
    couponCell = '公开记录排除此档';
  } else if (brandId === 'lingdongyun' && /^\d/.test(discountPriceStr)) {
    couponCell = `ld888（条件性8折参考 ¥${discountPriceStr}，未试券）`;
  }

  return {
    name: planName,
    cycle,
    totalPriceRaw: priceStr,
    totalPrice: Number.isFinite(priceNum) ? priceNum : null,
    monthlyQuotaRaw: isOneTime ? '—（一次性包无月额度）' : (monthlyGb !== null ? `${monthlyGb} GB/月` : quotaStr),
    totalQuotaRaw: isOneTime ? (totalGb !== null ? `${totalGb} GB 一次性总量` : quotaStr) : '按周期刷新（非一次性总量）',
    rawQuotaField: quotaStr,
    monthlyGb,
    totalGb,
    isOneTime,
    hasConflict,
    monthlyAvgRaw: isOneTime ? '不适用（一次性）' : (Number.isFinite(monthlyAvgNum) ? `¥${monthlyAvgNum.toFixed(2)}/月` : monthlyAvgStr),
    monthlyAvg: Number.isFinite(monthlyAvgNum) && !isOneTime ? monthlyAvgNum : null,
    perGbRaw: hasConflict || !Number.isFinite(perGbNum) ? (perGbStr || '口径待核验，暂不计算') : `¥${perGbNum.toFixed(3)}/GB`,
    perGb: Number.isFinite(perGbNum) && !hasConflict ? perGbNum : null,
    couponDisplay: couponCell,
    discountNote: discountPriceStr,
    dataStatus,
    evidenceTag,
  };
}

function parseFaqs(ch32Raw) {
  const faqs = [];
  const regex = /\*\*Q(\d+)：([^*]+)\*\*\s*\r?\n+A：([^\r\n]+(?:\r?\n(?!\*\*Q\d+：)[^\r\n]+)*)/g;
  let m;
  while ((m = regex.exec(ch32Raw)) !== null) {
    const q = m[2].trim();
    const aRaw = m[3].trim();
    const aClean = cleanText(aRaw.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1（详见本页底部推广购买入口）'));
    faqs.push({
      id: `Q${m[1]}`,
      question: q,
      answer: aClean,
    });
  }
  return faqs;
}

function parseCoupons(ch06Raw) {
  const tables = parseMarkdownTables(ch06Raw);
  const items = [];
  if (tables.length > 0) {
    for (const r of tables[0].rows) {
      const code = r.obj['优惠码'] || r.cells[0] || '';
      const discount = r.obj['公开折扣'] || r.cells[1] || '';
      const scope = cleanText(r.obj['适用与限制'] || r.cells[2] || '');
      const status = cleanText(r.obj['状态'] || r.cells[3] || '未试券');
      let category = '未试券优惠码';
      if (status.includes('历史活动')) category = '历史优惠码';
      else if (status.includes('公开记录')) category = '已有来源的公开优惠码（未试券）';
      items.push({ code, discount, scope, status, category });
    }
  } else {
    const codeMatches = [...ch06Raw.matchAll(/`([A-Za-z0-9_-]+)`/g)].map((m) => m[1]);
    if (codeMatches.length > 0) {
      const uniqueCodes = [...new Set(codeMatches)];
      for (const code of uniqueCodes) {
        items.push({
          code,
          discount: '未独立确认折扣比例',
          scope: cleanText(ch06Raw),
          status: '历史记录 · 未进入结算页试券',
          category: '历史优惠码 / 未试券优惠码',
        });
      }
    }
  }
  const hasCouponRecord = items.length > 0 && !/没有可靠的可归属优惠码/.test(ch06Raw);
  return {
    hasCouponRecord,
    summaryStatus: hasCouponRecord
      ? `${items.map((x) => x.code).join(' / ')}（未试券）`
      : '当前无法确认公开优惠码',
    shortCell: hasCouponRecord ? `${items[0].code}（未试券）` : '暂无已确认券码',
    items,
    notes: cleanText(stripMarkdownTables(ch06Raw)),
  };
}

function parseSources(ch36Raw) {
  const tables = parseMarkdownTables(ch36Raw);
  const listItems = [];
  if (tables.length > 0) {
    for (const r of tables[0].rows) {
      listItems.push({
        id: cleanText(r.cells[0] || ''),
        source: cleanText(r.cells[1] || ''),
        dateOrStatus: cleanText(r.cells[2] || ''),
        usage: cleanText(r.cells[3] || r.cells[2] || ''),
      });
    }
  }
  const bulletLines = ch36Raw
    .split(/\r?\n/)
    .filter((l) => l.trim().startsWith('- '))
    .map((l) => cleanText(l.replace(/^\s*-\s*/, '')));
  return {
    tableSources: listItems,
    bulletSources: bulletLines,
    notes: stripMarkdownTables(ch36Raw)
      .split(/\r?\n/)
      .filter((l) => !l.trim().startsWith('###') && !l.trim().startsWith('- ') && l.trim().length > 0)
      .map((l) => cleanText(l)),
  };
}

function buildSectionData(chObj) {
  if (!chObj) return { title: '', paragraphs: [], tables: [] };
  const tables = parseMarkdownTables(chObj.raw).map((t) => ({
    headers: t.headers,
    rows: t.rows.map((r) => r.cells.map((c) => cleanText(c))),
  }));
  const stripped = stripMarkdownTables(chObj.raw);
  const paragraphs = stripped
    .split(/\r?\n\r?\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => cleanText(p));
  return {
    title: chObj.title,
    paragraphs,
    tables,
  };
}

function extractBrandFacts(chapters, plans, coupons, meta) {
  const ch01Raw = chapters['01']?.raw || '';
  const ch02Raw = chapters['02']?.raw || '';
  const ch04Raw = chapters['04']?.raw || '';
  const ch08Raw = chapters['08']?.raw || '';
  const ch09Raw = chapters['09']?.raw || '';
  const ch10Raw = chapters['10']?.raw || '';
  const ch21Raw = chapters['21']?.raw || '';
  const ch22Raw = chapters['22']?.raw || '';
  const ch23Raw = chapters['23']?.raw || '';
  const ch25Raw = chapters['25']?.raw || '';

  const combinedText = `${ch01Raw}\n${ch02Raw}\n${ch04Raw}\n${ch08Raw}\n${ch09Raw}\n${ch10Raw}`;

  // Detect mentioned route keywords from actual text
  const routeMentions = [];
  if (/IEPL/i.test(combinedText)) routeMentions.push('IEPL（历史资料提及）');
  if (/IPLC/i.test(combinedText)) routeMentions.push('IPLC（历史资料提及）');
  if (/BGP/i.test(combinedText)) routeMentions.push('BGP（历史资料提及）');
  if (/CN2|GIA/i.test(combinedText)) routeMentions.push('CN2/优化路由（历史资料提及）');
  if (/专线/.test(combinedText) && routeMentions.length === 0) routeMentions.push('专线表述（待核实物理路由）');

  const protocolMentions = [];
  if (/Shadowsocks|\bSS\b/.test(combinedText)) protocolMentions.push('Shadowsocks (SS)');
  if (/VLESS/i.test(combinedText)) protocolMentions.push('VLESS');
  if (/Trojan/i.test(combinedText)) protocolMentions.push('Trojan');
  if (/VMess/i.test(combinedText)) protocolMentions.push('VMess');
  if (/Hysteria/i.test(combinedText)) protocolMentions.push('Hysteria');

  const regionMentions = [];
  const regionMap = [
    ['香港', /香港|港/],
    ['台湾', /台湾|台/],
    ['日本', /日本|日/],
    ['新加坡', /新加坡|狮城|新/],
    ['美国', /美国|美/],
    ['韩国', /韩国|韩/],
    ['马来西亚', /马来西亚|马/],
    ['英国', /英国|英/],
    ['德国', /德国|德/],
  ];
  for (const [label, reg] of regionMap) {
    // Only match single-char shorthand when inside region list context like 港/台/日/新/美
    if (
      combinedText.includes(label) ||
      (/港\/台|港、台|港台日新美/.test(combinedText) && reg.test(combinedText))
    ) {
      regionMentions.push(label);
    }
  }

  // Extract special research note if present in ch02
  const specialMatch = ch02Raw.match(/\*\*品牌专项资料（历史转述）：\*\*\s*([^\r\n]+)/);
  const specialNote = specialMatch ? cleanText(specialMatch[1]) : '';

  const regularMonthly = plans
    .filter((p) => p.cycle === '月付' && p.totalPrice !== null && !p.name.includes('定制') && !p.hasConflict)
    .sort((a, b) => a.totalPrice - b.totalPrice);
  const allMonthly = plans
    .filter((p) => p.cycle === '月付' && p.totalPrice !== null)
    .sort((a, b) => a.totalPrice - b.totalPrice);
  const annualPlans = plans
    .filter((p) => p.cycle === '年付' && p.totalPrice !== null)
    .sort((a, b) => a.totalPrice - b.totalPrice);
  const quarterPlans = plans.filter((p) => p.cycle === '季付' && p.totalPrice !== null);
  const halfYearPlans = plans.filter((p) => p.cycle === '半年付' && p.totalPrice !== null);
  const oneTimePlans = plans.filter((p) => p.isOneTime && p.totalPrice !== null);
  const conflictPlans = plans.filter((p) => p.hasConflict);

  const minMonthly = regularMonthly[0] || allMonthly[0] || null;
  const maxMonthly = regularMonthly.length ? regularMonthly[regularMonthly.length - 1] : null;
  const minAnnual = annualPlans[0] || null;

  const monthlyGbs = [...new Set(plans.map((p) => p.monthlyGb).filter((v) => v !== null))].sort((a, b) => a - b);
  const totalGbs = [...new Set(plans.map((p) => p.totalGb).filter((v) => v !== null))].sort((a, b) => a - b);

  const validPerGbPlans = plans
    .filter((p) => p.perGb !== null && !p.isOneTime && !p.name.includes('定制'))
    .sort((a, b) => a.perGb - b.perGb);
  const lowestPerGbPlan = validPerGbPlans[0] || null;

  const codeMatch = (meta.affiliate_url || '').match(/[?&]code=([^&#]+)/);
  const inviteCode = codeMatch ? codeMatch[1] : '';
  let affDomain = '';
  try {
    affDomain = new URL(meta.affiliate_url).hostname;
  } catch {
    affDomain = '';
  }

  // Unverified items checklist specific to this brand
  const unverifiedItems = [];
  if (meta.price_status === 'historical_reference') {
    unverifiedItems.push('当期结算后台实时在售价格与库存状态（当前收录为 2026 年 10–11 月公开历史报价）');
  }
  if (coupons.hasCouponRecord) {
    unverifiedItems.push(`优惠码 ${coupons.items.map((c) => c.code).join(' / ')} 的当前可用性、适用周期及折后实付金额（本轮未试券）`);
  } else {
    unverifiedItems.push('是否存在现行公开优惠码及活动有效期（本轮未发现可归属公开券码）');
  }
  if (conflictPlans.length > 0) {
    unverifiedItems.push(
      `存在多来源差异的套餐条目（共 ${conflictPlans.length} 条，如：${conflictPlans
        .slice(0, 3)
        .map((p) => `${p.name}[${p.cycle}]`)
        .join('、')}）`
    );
  }
  unverifiedItems.push('多运营商晚高峰（20:00–23:00）连续多日独立实测速率、延迟与丢包序列');
  unverifiedItems.push('运营主体企业登记信息、现行书面退款条款及客户端安装包签名校验');
  if (meta.brand_id === 'lingdongyun') {
    unverifiedItems.push('Clash 及第三方订阅最新支持范围与获取条件（须通过灵动云官方客服渠道咨询确认）');
  }

  return {
    minMonthlyPrice: minMonthly ? minMonthly.totalPrice : null,
    minMonthlyPlanName: minMonthly ? minMonthly.name : null,
    minMonthlyGb: minMonthly ? minMonthly.monthlyGb : null,
    minMonthlyLabel: minMonthly
      ? `¥${minMonthly.totalPrice}/月（${minMonthly.name} · ${minMonthly.monthlyQuotaRaw}）`
      : '暂无独立月付报价',
    maxMonthlyLabel:
      maxMonthly && maxMonthly !== minMonthly
        ? `¥${maxMonthly.totalPrice}/月（${maxMonthly.name} · ${maxMonthly.monthlyQuotaRaw}）`
        : null,
    minAnnualPrice: minAnnual ? minAnnual.totalPrice : null,
    minAnnualPlanName: minAnnual ? minAnnual.name : null,
    minAnnualAvg: minAnnual ? minAnnual.monthlyAvg : null,
    minAnnualLabel: minAnnual
      ? `¥${minAnnual.totalPrice}/年（${minAnnual.name}${minAnnual.monthlyAvg ? `，折合月均 ¥${minAnnual.monthlyAvg.toFixed(2)}` : ''}）`
      : '未收录公开年付报价',
    lowestPerGbLabel: lowestPerGbPlan
      ? `¥${lowestPerGbPlan.perGb.toFixed(3)}/GB（${lowestPerGbPlan.name} · ${lowestPerGbPlan.cycle}，按满额折算）`
      : '待口径确认后计算',
    hasQuarter: quarterPlans.length > 0,
    hasHalfYear: halfYearPlans.length > 0,
    hasAnnual: annualPlans.length > 0,
    hasOneTimePack: oneTimePlans.length > 0,
    oneTimeSummary: oneTimePlans.length
      ? oneTimePlans.map((p) => `${p.name} ¥${p.totalPrice}（${p.totalQuotaRaw}）`).join('；')
      : '未收录可核验的一次性总量包记录',
    mainQuotaTiers: monthlyGbs.length
      ? `${monthlyGbs.join(' / ')} GB/月`
      : totalGbs.length
        ? `总量 ${totalGbs.join(' / ')} GB`
        : '以档案价格表为准',
    monthlyGbList: monthlyGbs,
    totalGbList: totalGbs,
    planCount: plans.length,
    conflictPlanCount: conflictPlans.length,
    routeMentions,
    protocolMentions,
    regionMentions,
    specialNote,
    inviteCode,
    affDomain,
    shortIntro:
      specialNote ||
      cleanText(stripMarkdownTables(ch02Raw)).slice(0, 145) +
        (cleanText(stripMarkdownTables(ch02Raw)).length > 145 ? '…' : ''),
    clashPolicyNote: cleanText(stripMarkdownTables(ch21Raw)),
    devicePolicyNote: cleanText(stripMarkdownTables(ch22Raw)),
    paymentPolicyNote: cleanText(stripMarkdownTables(ch23Raw)),
    refundPolicyNote: cleanText(stripMarkdownTables(ch25Raw)),
    unverifiedItems,
  };
}

const files = fs
  .readdirSync(RAW_DIR)
  .filter((f) => f.endsWith('.md'))
  .sort((a, b) => a.localeCompare(b, 'zh-CN'));

const airports = [];

for (const file of files) {
  const fullPath = path.join(RAW_DIR, file);
  const raw = fs.readFileSync(fullPath, 'utf8');
  const { meta, body } = parseFrontmatter(raw);
  const { headerBlock, chapters } = splitChapters(body);

  const coupons = parseCoupons(chapters['06']?.raw || '');
  const ch03Tables = parseMarkdownTables(chapters['03']?.raw || '');
  const plans = (ch03Tables[0]?.rows || []).map((r) => parsePlanRow(r.obj, meta.brand_id, coupons.shortCell));
  const faqs = parseFaqs(chapters['32']?.raw || '');
  const sources = parseSources(chapters['36']?.raw || '');
  const highlights = extractBrandFacts(chapters, plans, coupons, meta);

  const publicSections = {};
  for (let n = 1; n <= 36; n++) {
    const key = String(n).padStart(2, '0');
    if (key === '33' || key === '34') continue;
    publicSections[key] = buildSectionData(chapters[key]);
  }

  airports.push({
    order: meta.editor_order,
    orderCode: String(meta.editor_order).padStart(2, '0'),
    fileName: file,
    schemaVersion: meta.schema_version,
    revision: meta.revision,
    brandId: meta.brand_id,
    slug: meta.brand_id,
    url: `/brands/${meta.brand_id}/`,
    brandName: meta.brand_name,
    brandNameEn: meta.brand_name_en,
    reviewStatus: meta.review_status,
    reviewStatusBasis:
      meta.review_status_basis ||
      '目录序号仅作资料库归档顺序，不代表客观性能排名；历史价目、第三方转述与编辑建议已严格区分。',
    reviewDate: meta.review_date,
    updatedAt: meta.updated_at,
    currency: meta.currency || 'CNY',
    affiliateUrl: meta.affiliate_url,
    priceStatus: meta.price_status,
    cohort: meta.editor_order === 1 ? 'v2_2_verified_tag' : meta.editor_order <= 18 ? 'v2_0_migrated_archive' : 'v2_0_public_archive',
    headerNotes: headerBlock
      .split(/\r?\n/)
      .filter((l) => l.trim().startsWith('>'))
      .map((l) => cleanText(l.replace(/^>\s*/, '')))
      .filter((n) => Boolean(n) && !/内部编辑资料库|SEO\s*候选词|30\s*选题|内部资料库管理/.test(n)),
    supportedCycles: [...new Set(plans.map((p) => p.cycle))],
    hasHistoricalSpeedTable: (publicSections['11']?.tables?.length || 0) > 0,
    hasHistoricalLatencyTable: (publicSections['12']?.tables?.length || 0) > 0,
    hasNodeRegionTable: (publicSections['09']?.tables?.length || 0) > 0,
    highlights,
    plans,
    coupons,
    faqs,
    sources,
    sections: publicSections,
  });
}

airports.sort((a, b) => a.order - b.order);

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(SRC_DATA_DIR, { recursive: true });

fs.writeFileSync(path.join(OUT_DIR, 'airports.json'), JSON.stringify(airports, null, 2), 'utf8');
fs.writeFileSync(path.join(SRC_DATA_DIR, 'airports.json'), JSON.stringify(airports, null, 2), 'utf8');

console.log(`Successfully generated structured airports.json for ${airports.length} brands.`);
