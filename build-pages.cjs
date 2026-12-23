// Run node build-pages.cjs after replacing data.js
const fs = require('node:fs')
const {S,T,R,D,V} = require('node:vm').runInNewContext(fs.readFileSync('data.js','utf8')+';({S,T,R,D,V})')
const trains = ['12004','12003','22436','22435','12560','12559','20424','20423','10103','10104','20496','20495','15087','15088']
const base = 'https://whereismytrain.online/'
const urls = ['']
const write = fs.writeFileSync
const escapeText = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
function head(path,title,description){
 return `<!doctype html>
<html lang="en-IN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeText(title)}</title>
<meta name="description" content="${escapeText(description)}">
<link rel="canonical" href="${base+path}">
<meta property="og:title" content="${escapeText(title)}">
<meta property="og:description" content="${escapeText(description)}">
<meta property="og:url" content="${base+path}">
<meta property="og:type" content="website">
<link rel="stylesheet" href="style.css">
<style>
.guide{padding:18px;line-height:1.5;font-size:15px;color:var(--ink)}
.guide h1{font-size:21px;line-height:1.25;margin:0 0 10px}
.guide h2{font-size:17px;margin:18px 0 4px}
.guide p{margin:4px 0 12px}
.guide a{color:#105fa5;text-decoration:underline;text-underline-offset:3px}
.dark .guide a{color:#98cbff}
.guide nav a{display:block;padding:10px 0;border-bottom:1px solid var(--line)}
.guide nav span{display:block;color:var(--muted);font-size:13px}
.guide .action{display:block;background:#1461a5;color:white;border-radius:7px;padding:12px;text-align:center;text-decoration:none;font-weight:bold;margin:16px 0}
.guide table{border-collapse:collapse;width:100%;font-size:14px;text-align:left}
.guide td,.guide th{padding:9px 4px;border-bottom:1px solid var(--line)}
.guide td:first-child{width:48%}
.guide caption{text-align:left;font-weight:bold;padding-top:12px}
.guide small{display:block;color:var(--muted);line-height:1.45;font-size:13px;margin-top:12px}
</style>`
}
const links = trains.map(n=>{
 const stops=R[n]
 return `<a href="train-${n}.html">${n} · ${escapeText(T[n])}<span>${escapeText(S[stops[0][0]])} → ${escapeText(S[stops.at(-1)[0]])}</span></a>`
}).join('\n')
const guide = `<div class="guide" id="guide">
<h1>Live train running status in India</h1>
<p>Search by train number or name to see the last reported station, delay and upcoming stops. Choose the date your train left its first station, even if you board after midnight.</p>
<h2>Find trains between stations</h2>
<p>Enter station names or codes, such as New Delhi (NDLS) and Kanpur Central (CNB). Select Find trains, then filter by travel day or sort by journey time.</p>
<h2>Train time table and routes</h2>
<nav aria-label="Train schedules">${links.split('\n').slice(0,6).join('\n')}
<details><summary style="cursor:pointer;padding:12px 0">More train schedules</summary>
${links.split('\n').slice(6).join('\n')}
</details></nav>
<h2>What does “Timetable only” mean?</h2>
<p>The times shown are scheduled. Check the latest report time before travelling. For departures from one station, use the station departure board.</p>
<small>Where is My Train is an independent web tracker, unaffiliated with Google or Indian Railways. Live reports from Loko can be delayed or unavailable.</small>
</div>`
write('index.html',head('','Live Train Running Status | Where is My Train Online','Check live train status by train number or name, find trains between stations and compare Indian Railways timetables, delays and station departures.')+`
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"Where is My Train Online","url":"${base}"}</script>
<script defer src="data.js"></script>
<script defer src="app.js"></script>
<script defer src="tracking.js"></script>
</head><body><main>
<noscript><style>#loading{display:none}</style>Enable JavaScript for live searches. You can read the timetables below without it.</noscript>
<div class="note" id="loading">Loading train search…</div>
${guide}
</main>
<script>
const trainGuide=document.getElementById('guide').outerHTML
document.addEventListener('DOMContentLoaded',()=>{
 const number=location.hash.slice(1)
 if(/^\\d{5}$/.test(number) && typeof route==='function' && typeof R!=='undefined' && R[number]){
   history.replaceState(null,'',location.pathname+location.search)
   route(number)
 }
 const loading=document.getElementById('loading')
 if(loading)loading.textContent='Search could not load. Refresh to retry or browse the timetables below.'
})
</script></body></html>\n`)
for(const [i,n] of trains.entries()){
 const path='train-'+n+'.html', stops=R[n], start=stops[0], end=stops.at(-1)
 const from=S[start[0]], to=S[end[0]], name=n+' '+T[n], reverse=trains[i^1]
 const days=D[n][0]===127?'Daily':['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].filter((_,j)=>D[n][0]&(1<<j)).join(', ')
 urls.push(path)
 write(path,head(path,name+(n==='15087'?' Time Table & Route':' Running Status & Route'),`See ${n} from ${from} to ${to}, including station codes, scheduled arrivals, departures and running days. Check live train status online.`)+`
</head><body><main class="guide">
<p><a href="./">← Where is My Train Online</a></p>
<h1>${escapeText(name)}</h1>
<p>${escapeText(from)} to ${escapeText(to)} · ${end[4]} km</p>
<p>Leaves at ${start[2]} and arrives at ${end[1]} ${end[3]>1?'the next day':'the same day'}. Departure days at ${start[0]} — ${days}.</p>
<a class="action" href="./#${n}">Check ${n} train running status</a>
<p>${end[3]>1?'Boarding on day 2? Select the previous day as the train start date.':'The tracker opens on today’s date. Select a different start date if needed.'}</p>
<table><caption>${n} timetable · Indian Standard Time</caption>
<thead><tr><th>Station</th><th>Day</th><th>Arrive</th><th>Leave</th></tr></thead>
<tbody>${stops.map(([code,a,d,day])=>`<tr><td>${escapeText(S[code]||code)} (${escapeText(code)})</td><td>${day}</td><td>${a||'—'}</td><td>${d||'—'}</td></tr>`).join('\n')}</tbody></table>
<small>Timetable saved ${new Date(V).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'long'})}. Check for schedule changes and cancellations before departure.</small>
<h2>Return journey</h2>
<a href="train-${reverse}.html">${reverse} · ${escapeText(T[reverse])}</a>
</main></body></html>\n`)
}
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(p=>'  <url><loc>'+base+p+'</loc></url>').join('\n')+'\n</urlset>\n')
write('robots.txt','User-agent: *\nAllow: /\n\nSitemap: '+base+'sitemap.xml\n')
