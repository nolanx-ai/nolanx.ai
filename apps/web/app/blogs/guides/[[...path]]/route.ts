// Installed per brand. The site comes from this branch, never from headers or search parameters.
const site = 'nolanx.ai';
const origin = 'https://nolanx.ai';
const brand = 'NolanX';
const base = '/blogs/guides/';
const home = origin + base;
const shardSize = 5000;
const pageSize = 25;

type Entry = {
  site: string;
  slug: string;
  title: string;
  excerpt: string;
  published_at: string;
  content: string;
  sources: { title: string; url: string }[];
  citations: { quote: string; links: number[] }[];
  suggestions: string;
};

function escapeText(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

async function read(fields: string, offset: number, limit: number, slug?: string) {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) throw Error('Missing Supabase public configuration');
  const query = new URLSearchParams({
    site: 'eq.' + site, select: 'site,slug,published_at,' + fields,
    order: 'id.desc', limit: String(limit), offset: String(offset),
  });
  if (slug) query.set('slug', 'eq.' + slug);
  const response = await fetch(url + '/rest/v1/seo_site_posts?' + query, {
    headers: { apikey: key, Prefer: 'count=exact' },
    cache: 'no-store', signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error('Supabase HTTP ' + response.status);
  const count = response.headers.get('content-range')?.split('/')[1];
  const rows: Entry[] = await response.json();
  if (!count || !/^\d+$/.test(count) || rows.some(row => row.site !== site || (slug && row.slug !== slug))) {
    throw Error('Invalid scoped response');
  }
  return { rows, total: Number(count) };
}

function xml(tag: string, data: string) {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><${tag} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${data}</${tag}>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=60' },
  });
}

function page(path: string, title: string, description: string, content: string, schema?: object) {
  const canonical = home + path;
  const structured = schema ? '<script type="application/ld+json">' + JSON.stringify(schema).replace(/</g, '\\u003c') + '</script>' : '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeText(title)} | ${brand}</title><meta name="description" content="${escapeText(description)}">
<link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}">
<meta property="og:title" content="${escapeText(title)}">${structured}
<style>
*{box-sizing:border-box}body{margin:0;background:#fbfaf6;color:#1b2929;font:18px/1.7 system-ui,sans-serif}
main{max-width:850px;margin:auto;padding:0 6% 80px}nav,footer{display:flex;align-items:center;justify-content:space-between;padding:24px 0;font-size:16px}
nav{border-bottom:1px solid #c8d1cd}nav a:first-child{font-size:22px;font-weight:750;letter-spacing:-.04em}a{color:#175f55;text-underline-offset:4px}
nav a,h2 a{text-decoration:none}a:hover{text-decoration:underline}
h1,h2{font-family:Georgia,serif;font-weight:500;line-height:1.14;letter-spacing:-.035em;text-wrap:balance}
h1{font-size:clamp(38px,6vw,60px);margin:52px 0 28px}h2{font-size:clamp(25px,4vw,33px);margin:36px 0 14px}
section{padding:24px 0;border-bottom:1px solid #c8d1cd}section h2{margin:6px 0 12px}section p{margin:0;color:#455657;font-size:16px}
time{font-size:14px;color:#526565}article{overflow-wrap:anywhere}iframe{width:100%;border:none}sup{font-size:13px}
</style></head><body><main><nav><a href="/">${brand}</a><a href="${base}">Guides</a></nav>
<h1>${escapeText(title)}</h1>${content}</main></body></html>`;
  return new Response(html, { headers: { 'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'public, s-maxage=60', 'X-Content-Type-Options':'nosniff' } });
}

const missing = () => new Response('Not found', {status:404});
const date = (row: Entry) => '<time>' + escapeText(row.published_at.slice(0,10)) + '</time>';

async function directory(number: number) {
  const offset = (number - 1) * pageSize;
  const {rows,total} = await read('title,excerpt',offset,pageSize);
  if (number > 1 && !rows.length) return missing();
  const cards = rows.map(row => `<section>${date(row)}<h2><a href="${base}${escapeText(row.slug)}">${escapeText(row.title)}</a></h2>
    <p>${escapeText(row.excerpt)}</p></section>`).join('');
  const path = (n: number) => n === 1 ? '' : 'page/' + n + '/';
  const prev = number > 1 ? '<a href="' + base + path(number-1) + '">Previous</a>' : '';
  const next = total > offset + rows.length ? '<a href="' + base + path(number+1) + '">Next</a>' : '';
  return page(path(number), brand + ' Guides' + (number > 1 ? ' · ' + number : ''), 'Research and practical guides from ' + brand + '.',
    (cards || '<p>No guides have been published yet.</p>') + '<footer>' + prev + next + '</footer>');
}

async function article(slug: string) {
  const {rows} = await read('title,excerpt,content,sources,citations,suggestions',0,1,slug);
  const row = rows[0];
  if (!row) return missing();
  const body = row.content.split(/\n+/).map(line => {
    if (line.startsWith('## ')) return '<h2>' + escapeText(line.slice(3)) + '</h2>';
    const indices = new Set(row.citations.filter(c => line.includes(c.quote)).flatMap(c => c.links));
    const refs = Array.from(indices).filter(i => Number.isInteger(i) && row.sources[i-1])
      .map(i => `<sup><a href="#source-${i}">[${i}]</a></sup>`).join(' ');
    return '<p>' + escapeText(line) + ' ' + refs + '</p>';
  }).join('');
  const sources = row.sources.map((s,i) => {
    if (!s.url.startsWith('https://')) throw Error('Invalid source');
    return `<li id="source-${i+1}"><a href="${escapeText(s.url)}">${escapeText(s.title)}</a></li>`;
  }).join('');
  const suggestions = row.suggestions ? '<iframe title="Google Search suggestions" sandbox="allow-popups allow-popups-to-escape-sandbox" srcdoc="' + escapeText(row.suggestions) + '"></iframe>' : '';
  return page(slug,row.title,row.excerpt,`<article>${date(row)}${body}<h2>Sources</h2><ol>${sources}</ol>${suggestions}</article>`,{
    '@context':'https://schema.org', '@type':'BlogPosting', headline:row.title, datePublished:row.published_at,
    url:home + slug, mainEntityOfPage:home + slug, description:row.excerpt, citation:row.sources.map(s => s.url),
    publisher:{'@type':'Organization',name:brand,url:origin},
  });
}

async function sitemap(number: number) {
  const offset = (number-1)*shardSize;
  let rows: Entry[] = [];
  while (rows.length < shardSize) {
    const result = await read('id',offset+rows.length,Math.min(1000,shardSize-rows.length));
    if (!result.rows.length && offset + rows.length < result.total) throw Error('Incomplete sitemap');
    rows = rows.concat(result.rows);
    if (offset + rows.length >= result.total) break;
  }
  if (!rows.length && number > 1) return missing();
  return xml('urlset', rows.map(row => `<url><loc>${home}${escapeText(row.slug)}</loc><lastmod>${escapeText(row.published_at)}</lastmod></url>`).join(''));
}

export async function GET(request: Request) {
  const {pathname} = new URL(request.url);
  if (pathname === base.slice(0,-1)) return Response.redirect(home,308);
  if (!pathname.startsWith(base)) return missing();
  const tail = pathname.slice(base.length);
  try {
    if (!tail) return await directory(1);
    if (tail === 'sitemap.xml') {
      const {total} = await read('id',0,1);
      const count = Math.max(1, Math.ceil(total/shardSize));
      return xml('sitemapindex',Array.from({length:count},(_,i) =>
        `<sitemap><loc>${home}sitemap-${i+1}.xml</loc></sitemap>`).join(''));
    }
    const shard = /^sitemap-([1-9]\d{0,5})\.xml$/.exec(tail);
    if (shard) return await sitemap(Number(shard[1]));
    const listing = /^page\/([1-9]\d{0,6})\/?$/.exec(tail);
    if (listing) return Number(listing[1]) === 1 ? Response.redirect(home,308) : await directory(Number(listing[1]));
    return /^[a-z0-9-]+$/.test(tail) ? await article(tail) : missing();
  } catch {
    return new Response('Guides temporarily unavailable', {status:503,headers:{'Cache-Control':'no-store','Retry-After':'60'}});
  }
}
