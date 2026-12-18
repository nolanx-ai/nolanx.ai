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

async function read(fields: string, offset: number, limit: number, slug?: string, countNeeded = !slug) {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) throw Error('Missing Supabase public configuration');
  const query = new URLSearchParams({
    site: 'eq.' + site, select: 'site,slug,published_at,' + fields,
    order: fields==='id' ? 'id.asc' : 'id.desc', limit: String(limit), offset: String(offset),
  });
  if (slug) query.set('slug', 'eq.' + slug);
  const response = await fetch(url + '/rest/v1/seo_site_posts?' + query, {
    headers: { apikey: key, ...(countNeeded?{Prefer:'count=exact'}:{}) },
    cache: 'no-store', signal: AbortSignal.timeout(fields==='title'?1500:12000),
  });
  if (!response.ok) throw Error('Supabase HTTP ' + response.status);
  const count = countNeeded ? response.headers.get('content-range')?.split('/')[1] : '0';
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

const tones:Record<string,string>={
  'yiha.ai':'#6146de','ruty.ai':'#1554bb','nolanx.ai':'#b42c30','reelmind.ai':'#4c40d4',
  'mooca.ai':'#a73719','papay.ai':'#006f59','yoly.ai':'#065eac','skizz.ai':'#ad235e',
  'hiahia.ai':'#a64b01','oavi.ai':'#385d42'
};
const accent = tones[site] || '#444';
const explore = `<a class="cta" href="${origin}/">Explore ${brand} <span aria-hidden="true">↗</span></a>`;
const safeText = escapeText;
const missing = () => new Response('Not found', {status:404});
const date = (row: Entry) => '<time datetime="'+safeText(row.published_at)+'">'+
  new Date(row.published_at).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})+'</time>';

// Lightweight editorial cover studies. No remote image downloads or layout shifts.
function cover(row:Entry) {
  let seed=0;
  for (const c of row.slug) seed=(seed*31+c.charCodeAt(0))>>>0;
  const colors = [
    ['#cedcff','#213dbd','#ff7543'],['#ffd9ca','#c13718','#ffb000'],['#193e35','#c6ee77','#f3e8d3'],
    ['#ece3fc','#6035b9','#f96f65'],['#242138','#c5abff','#ffaf63'],['#ffe289','#271d17','#fe6327'],
    ['#b5e8ee','#065765','#fb642e'],['#ffe1ec','#a32055','#ff7947']
  ];
  const [paper,ink,sun]=colors[(seed>>>5)%colors.length];
  const type=seed%4;
  const art=[
    '<path d="M-10 300L210 52 431 300M194 300L465 99 570 211V300Z"/><path d="M0 294L209 85 369 294M103 294L219 138 325 294M216 294L501 130" fill="none" stroke-width="4"/>',
    '<path d="M0 295V142Q62 22 124 142T248 142T372 142T496 142L540 110V300Z"/><path d="M0 160Q62 40 124 160T248 160T372 160T496 160M0 185Q62 65 124 185T248 185T372 185T496 185M0 216Q62 96 124 216T248 216T372 216T496 216" fill="none" stroke-width="3"/>',
    '<path d="M-5 295V56H80V295M98 295V100H180V295M196 295V140H278V295M295 295V180H380V295M396 295V220H525V295" transform="rotate(-15 255 150)"/>',
    '<circle cx="151" cy="185" r="145"/><circle cx="345" cy="246" r="135"/><path d="M30 260Q54 42 210 86T500 70M30 280Q77 70 210 112T500 96M25 310Q100 100 210 138T500 122" fill="none" stroke-width="4"/>'
  ][type];
  return `<svg class="art" viewBox="0 0 510 280" aria-hidden="true" preserveAspectRatio="xMidYMid slice" style="background:${paper}"><circle cx="${320+seed%110}" cy="${76+seed%34}" r="62" fill="${sun}"/><g fill="${ink}" stroke="${paper}">${art}</g></svg>`;
}

function page(path: string,title:string,description:string,content:string,schema:object) {
  const canonical=home+path;
  const structured=JSON.stringify(schema).replace(/</g,'\\u003c');
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${safeText(title)} | ${brand}</title><meta name="description" content="${safeText(description)}">
<link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}">
<meta property="og:title" content="${safeText(title)}"><meta property="og:description" content="${safeText(description)}">
<script type="application/ld+json">${structured}</script>
<style>
*{box-sizing:border-box}body{margin:0;color:var(--ink);background:var(--bg);font:16px/1.55 system-ui,sans-serif;--a:${accent};--ink:#191920;--muted:#62636e;--line:#e3e4e9;--bg:white;--soft:#f6f6f9}
@media(prefers-color-scheme:dark){body{--ink:#f4f4f8;--muted:#b9bbc6;--bg:#121216;--line:#36363d;--soft:#202027;--a:color-mix(in srgb,${accent},white 60%)}}
main{width:min(1160px,91%);margin:auto;overflow-wrap:anywhere}a{color:inherit;text-decoration:none}a:hover,summary:hover{color:var(--a)}a:focus-visible,summary:focus-visible{outline:3px solid var(--a);outline-offset:4px}
header,.row,footer,.meta,.logo,.cta{display:flex;align-items:center;gap:14px}header,footer,.row{justify-content:space-between}
header{padding:19px 0;border-bottom:1px solid var(--line)}.logo{font-weight:800;letter-spacing:-.055em;font-size:23px;gap:9px}.logo i{background:var(--a);width:23px;height:23px;border-radius:50% 50% 50% 2px;transform:rotate(-18deg)}
.cta{background:var(--ink);color:var(--bg);font-weight:650;font-size:14px;padding:10px 18px;border-radius:30px;white-space:nowrap;gap:10px}.cta:hover{background:var(--a);color:var(--bg)}
nav,.meta,footer,time,.pager{font-size:14px;color:var(--muted)}nav{margin:27px 0}nav span{margin:0 10px;opacity:.55}
h1,h2,h3{letter-spacing:-.04em;line-height:1.14;text-wrap:balance}h1{font-size:clamp(36px,4.8vw,62px);margin:22px 0 32px;font-weight:720}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:42px 26px}.card{position:relative;min-width:0}.art{width:100%;aspect-ratio:51/28;display:block;border-radius:16px;overflow:hidden}.card h2{font-size:23px;margin:11px 0;line-height:1.22}.card h2 a:after{position:absolute;inset:0;content:""}.card:hover h2{color:var(--a)}
.card p{font-size:15px;color:var(--muted);margin:10px 0 0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.card time{display:block;margin-top:18px}.feature{grid-column:1/-1;display:grid;grid-template-columns:1.12fr 1fr;align-items:center;gap:4%;background:var(--soft);border-radius:20px;overflow:hidden}
.feature .art{height:100%;border-radius:0}.feature>div{padding:30px 8% 30px 0}.feature h2{font-size:clamp(26px,3vw,40px)}.feature p{font-size:17px}.feature time{margin:0}.read{display:block;font-size:14px;font-weight:650;color:var(--a);margin-top:20px}
.pager{margin:55px 0}.pager a{font-weight:650;color:var(--ink)}.intro{max-width:960px;margin:50px auto 46px}.intro h1{margin-bottom:20px}.intro p{font-size:clamp(18px,2vw,22px);line-height:1.5;color:var(--muted);max-width:805px}
.meta{font-size:14px;flex-wrap:wrap;gap:8px 14px}.meta b,.kicker{color:var(--a);font-weight:720}.kicker{font-size:12px;text-transform:uppercase;letter-spacing:.13em}
.layout{display:grid;grid-template-columns:230px minmax(0,720px);gap:6%;justify-content:center;border-top:1px solid var(--line);padding-top:36px}
aside details{display:none}aside{position:sticky;top:24px;align-self:start;max-height:92vh;overflow:auto}summary{font-size:15px;font-weight:680;cursor:pointer}aside a{display:block;margin:15px 0;line-height:1.45;font-size:14px;color:var(--muted)}
article{font:20px/1.78 Georgia,serif;min-width:0}article p:first-child{margin-top:0}article h2{font:700 clamp(25px,3vw,34px)/1.19 system-ui,sans-serif;letter-spacing:-.035em;margin:1.8em 0 .7em;scroll-margin-top:28px}
article a{color:var(--a);text-decoration:underline;text-underline-offset:3px}sup{font:12px system-ui;vertical-align:super}sup a{text-decoration:none}
article ol{font:15px/1.6 system-ui;padding-left:24px}article li{padding:5px;scroll-margin-top:50px}li:target{background:var(--soft)}
code{font-size:.86em;background:var(--soft);padding:2px 4px}iframe{width:100%;border:none}.end{background:var(--soft);border-radius:18px;padding:24px;margin:42px auto;font:600 18px system-ui}
.related{margin-top:64px}.related h2{font-size:24px}.related a{font-size:18px;display:block;border-top:1px solid var(--line);padding:16px 0}
footer{border-top:1px solid var(--line);padding:28px 0 44px;margin-top:56px}footer details{max-width:68%}.products{display:flex;flex-wrap:wrap;gap:10px 22px;padding:16px 0}
@media(max-width:920px){aside details{display:block}aside .outline{display:none}.grid{grid-template-columns:repeat(2,1fr)}.layout{display:block;max-width:720px;margin:auto;border:0;padding:0}aside{position:static;margin-bottom:30px;border-block:1px solid var(--line);padding:15px 0}.intro{margin:30px auto}.feature p{-webkit-line-clamp:2}}
@media(max-width:660px){.grid,.feature{display:block}.card{margin-bottom:32px}.feature>div{padding:22px}.feature .art{height:auto}.logo{font-size:20px}.cta{padding:9px 14px;font-size:13px}.intro h1{font-size:34px}article{font-size:18px}.end{padding:18px;font-size:15px}.meta{font-size:13px}footer{align-items:start}}
</style></head><body><main id="top"><header><a class="logo" href="${origin}/"><i></i>${brand}</a>${explore}</header>
<nav aria-label="Breadcrumb"><a href="${origin}/">Home</a><span>/</span><a href="${base}">Guides</a>${schema && 'headline' in schema?'<span>/</span>Article':''}</nav>
${content}<footer><details><summary>Explore all sites</summary><div class="products">${Object.keys(tones).map(host=>`<a href="https://${host}/">${host} ↗</a>`).join('')}</div></details><a href="#top">Back to top ↑</a></footer></main></body></html>`;
  return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, s-maxage=60, stale-while-revalidate=30','X-Content-Type-Options':'nosniff'}});
}

async function directory(number:number){
  const offset=(number-1)*pageSize;
  const {rows,total}=await read('title,excerpt',offset,pageSize);
  if(number>1&&!rows.length)return missing();
  const path=(n:number)=>n===1?'':'page/'+n+'/';
  const heading=brand+' Guides'+(number>1?' · '+number:'');
  const cards=rows.map((r,i)=>{
    const lead=i===0&&number===1;
    return `<section class="card${lead?' feature':''}">${cover(r)}<div>${date(r)}<h2><a href="${base}${safeText(r.slug)}">${safeText(r.title)}</a></h2><p>${safeText(r.excerpt)}</p>${lead?'<span class="read">Read the guide →</span>':''}</div></section>`;
  }).join('');
  const prev=number>1?`<a rel="prev" href="${base}${path(number-1)}">← Previous</a>`:'<span></span>';
  const next=offset+rows.length<total?`<a rel="next" href="${base}${path(number+1)}">Next →</a>`:'<span></span>';
  return page(path(number),heading,'Research and practical guides from '+brand+'.',
    `<h1>${heading}</h1><div class="grid">${cards||'<p>No guides have been published yet.</p>'}</div>`+
    (total>pageSize?`<div class="row pager">${prev} Page ${number} of ${Math.ceil(total/pageSize)} ${next}</div>`:''),
    {'@context':'https://schema.org','@type':'CollectionPage',name:heading,url:home+path(number),mainEntity:{'@type':'ItemList',itemListElement:rows.map((r,i)=>({'@type':'ListItem',position:offset+i+1,url:home+r.slug,name:r.title}))}});
}

async function article(slug:string){
  const [{rows},recent]=await Promise.all([
    read('title,excerpt,content,sources,citations,suggestions',0,1,slug),
    read('title',0,8,undefined,false).then(r=>r.rows).catch(()=>[] as Entry[])
  ]);
  const row=rows[0];
  if(!row)return missing();
  const terms=new Set(row.title.toLowerCase().match(/[a-z]{4,}/g));
  const score=(r:Entry)=>(r.title.toLowerCase().match(/[a-z]{4,}/g)||[]).filter(w=>terms.has(w)).length;
  const more=recent.filter(r=>r.slug!==slug).sort((a,b)=>score(b)-score(a)).slice(0,3)
    .map(r=>`<a href="${base}${safeText(r.slug)}">${safeText(r.title)} →</a>`).join('');
  const headings:string[]=[];
  const body=row.content.split(/\n+/).map(line=>{
    if(line.startsWith('## ')){
      const name=safeText(line.slice(3));
      headings.push(name);
      return `<h2 id="section-${headings.length}">${name}</h2>`;
    }
    const indices=new Set(row.citations.filter(c=>line.includes(c.quote)).flatMap(c=>c.links));
    const refs=Array.from(indices).filter(i=>Number.isInteger(i)&&row.sources[i-1])
      .map(i=>`<sup><a href="#source-${i}">[${i}]</a></sup>`).join(' ');
    return '<p>'+safeText(line).replace(/\x60([^\x60]+)\x60/g,'<code>$1</code>')+' '+refs+'</p>';
  }).join('');
  const sources=row.sources.map((s,i)=>{
    if(!s.url.startsWith('https://'))throw Error('Invalid source');
    return `<li id="source-${i+1}"><a href="${safeText(s.url)}">${safeText(s.title)}</a></li>`;
  }).join('');
  const suggestions=row.suggestions?'<iframe loading="lazy" title="Google Search suggestions" sandbox="allow-popups allow-popups-to-escape-sandbox" srcdoc="'+safeText(row.suggestions)+'"></iframe>':'';
  const toc=headings.map((name,i)=>`<a href="#section-${i+1}">${name}</a>`).join('');
  const minutes=Math.max(1,Math.ceil(row.content.split(/\s+/).length/220));
  const intro=`<div class="intro"><div class="kicker">${brand} / Field notes</div><h1>${safeText(row.title)}</h1><p>${safeText(row.excerpt)}</p><div class="meta">${date(row)}<span>·</span>${minutes} min read<span>·</span><a href="#sources">${row.sources.length} sources</a></div></div>`;
  return page(slug,row.title,row.excerpt,intro+`<div class="layout"><aside><div class="outline"><b>On this page</b>${toc}<a href="#sources">Sources</a></div><details><summary>On this page</summary>${toc}<a href="#sources">Sources</a></details></aside><article>${body}<h2 id="sources">Sources</h2><ol>${sources}</ol>${suggestions}<div class="row end"><a href="${base}">More guides →</a>${explore}</div></article></div>${more?'<section class="related"><h2>More from '+brand+'</h2>'+more+'</section>':''}`,{
    '@context':'https://schema.org','@type':'BlogPosting', headline:row.title, datePublished:row.published_at,
    url:home+slug,mainEntityOfPage:home+slug,description:row.excerpt,citation:row.sources.map(s=>s.url),
    publisher:{'@type':'Organization',name:brand,url:origin}
  });
}

async function sitemap(number: number) {
  const offset = (number-1)*shardSize;
  let rows: Entry[] = [];
  let total=0;
  while (rows.length < shardSize) {
    const result = await read('id',offset+rows.length,Math.min(1000,shardSize-rows.length),undefined,!rows.length);
    if (!rows.length) total=result.total;
    if (!result.rows.length && offset + rows.length < total) throw Error('Incomplete sitemap');
    rows = rows.concat(result.rows);
    if (offset + rows.length >= total) break;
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
