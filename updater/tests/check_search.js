#!/usr/bin/env node
/* Pre-publish search test. Usage: node check_search.js <site_dir> <golden_searches.csv> <build/conferences.json> YYYY-MM-DD
   1) golden searches must return the expected conference; 2) EVERY upcoming conference must be findable by its own title,
   its title without year, its society and its city + month + year. Exit 0 = pass, 1 = fail (do not publish). */
const fs = require('fs'), path = require('path');
const [site, goldenPath, buildPath, today] = process.argv.slice(2);
if (!today) { console.error('usage: check_search.js <site_dir> <golden.csv> <build conferences.json> YYYY-MM-DD'); process.exit(64); }
const S = require(path.resolve(site, 'search.js'));
const series = {}; JSON.parse(fs.readFileSync(buildPath, 'utf8')).forEach(e => { series[e.id] = e.series_id; });
const all = JSON.parse(fs.readFileSync(path.join(site, 'conferences.json'), 'utf8')).entries.filter(e => e.end ? e.end >= today : e.status !== 'Completed');
all.forEach(e => { e._ix = S.index(e); });
function csv(t) {
  const rows = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { r.push(c); c = ''; }
    else if (ch === '\n') { r.push(c.replace(/\r$/, '')); rows.push(r); r = []; c = ''; } else c += ch;
  }
  if (c || r.length) { r.push(c); rows.push(r); }
  const h = rows.shift(); return rows.filter(x => x.length > 1).map(x => Object.fromEntries(h.map((k, i) => [k, x[i] || ''])));
}
let fail = 0, n = 0, skip = 0;
const bad = m => { fail++; console.log('FAIL ' + m); };
for (const g of csv(fs.readFileSync(goldenPath, 'utf8'))) {
  if (g.Expect_Start && g.Expect_Start < today) { skip++; console.log(`SKIP (date passed, update to the next edition) ${g.Query}`); continue; }
  n++; const r = S.run(all, g.Query);
  const ok = r.tier === g.Mode && r.list.some(e => series[e.id] === g.Expect_Series && (!g.Expect_Start || e.start === g.Expect_Start));
  if (!ok) bad(`golden "${g.Query}" expected ${g.Expect_Series} (${g.Mode}); got tier=${r.tier}, ${r.list.length} results`);
}
const M = ['January','February','March','April','May','June','July','August','September','October','November','December'];
let auto = 0;
for (const e of all) {
  const qs = [e.name, e.name.replace(/\b20\d\d\b/g, ''), `${e.name} (${e.society || e.specialty})`];
  if (e.society) qs.push(e.society);
  if (e.start && e.city !== 'TBA') qs.push(`${e.city} ${M[e.month - 1]} ${e.year}`);
  for (const q of qs) { auto++; const r = S.run(all, q); if (r.tier !== 'exact' || !r.list.includes(e)) bad(`self-search "${q}" does not find id ${e.id} ${e.name}`); }
}
// City list: each city must be found as typed on a phone (trailing space, "City, ST", no space, lower case)
const cities = {}; all.forEach(e => { if (e.city && e.city !== 'TBA') cities[e.city] = (cities[e.city] || e.city) + ' ' + (e.region || '') + ' ' + e.location; });
const opts = Object.keys(cities).map(c => ({ value: c, text: cities[c] }));
for (const e of all) if (cities[e.city]) for (const q of [e.city, e.city + ' ', e.city.toLowerCase() + ',', e.city.replace(/ /g, ''), e.city === 'Online' ? 'online' : e.location]) {
  auto++; if (!S.pick(opts, q).some(o => o.value === e.city)) bad(`city list "${q}" does not find ${e.city}`);
}
for (const q of ['San Diego ', 'San Diego, CA', 'san diego california', 'Sandiego', 'California']) { auto++; if (!S.pick(opts, q).some(o => o.value === 'San Diego')) bad(`city list "${q}" does not find San Diego`); }
for (const q of ['zzzqqq', 'xylophone']) if (S.run(all, q).tier !== 'none') bad(`nonsense "${q}" returned results`);
console.log(`search test: golden ${n} run, ${skip} skipped; ${auto} automatic searches over ${all.length} upcoming conferences; FAILURES: ${fail}`);
process.exit(fail ? 1 : 0);
