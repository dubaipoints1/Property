// Offline only. Source tokens mechanically selected from specified lines of the
// 1 January public reads. Compare the documents again before any release.
// Source lines refer to the dated text view. Stable semantic pins in dossiers.
import { parseSourceNumber, parseSourceAED, parsePercent } from '../../../scripts/scrape/_lib.ts';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const pins = JSON.parse(readFileSync(new URL('./01-edition-numbers.json', import.meta.url),'utf8'));
const v:any={};
for (const [source,record] of Object.entries<any>(pins)) {
  v[source]={};
  for(const [line,tokens] of Object.entries<string[]>(record.tokensAtLine)){
    v[source][line]=tokens.map(t=>{
      // The FAB web example's UAE dirham glyph is not itself a currency pin:
      // matched comparator row only, never used as the source of a payout.
      const n=t.startsWith('AED')?parseSourceAED(t):t.endsWith('%')?parsePercent(t):parseSourceNumber(t.replace(/^\s*/,''));
      assert.notEqual(n,null); return n;
    });
  }
}
const [salary,target,monthly,year]=v.fab[84];
assert.equal(salary,v.fab[14][1]); assert.equal(salary,v.pay22[88][0]);
assert.equal(target,salary*v.fab[43][0]/100);
assert.equal(v.fab[43][0],v.fab[45][0]);
assert.equal(monthly,Math.floor(salary*v.fab[3][0]/100));
assert.equal(year,monthly*v.fab[64][1]);
assert.deepEqual(v.fab2[77].slice(0,1),[salary]);
assert.equal(v.fab2[77][2],monthly);assert.notEqual(v.fab2[77][1],year);
for (const n of [127,144,146,147,149,153,154]) assert.deepEqual(v.ei[n],v.ei2[n]);
assert.notEqual(v.ei[149][0],v.ei[127][0]);assert.notEqual(v.ei[154][0],v.ei3[1002][1]);
assert.deepEqual([v.hy[227][0],v.hy[189][0],v.hy[191][0]],v.hy[430]);
assert.equal(v.av[760][1],v.av[900][1]);assert.equal(v.av[886][2],v.av[888][1]);
const drafts = ["src/content/news/salary-transfer-fab-emirates-nbd-january-2027.mdx","src/content/news/emirates-islamic-amazon-prime-welcome-january-2027.mdx","src/content/news/hyatt-parking-award-globalist-grand-hyatt-dubai.mdx","src/content/news/emirates-nbd-mastercard-golden-transaction-january-2027.mdx","src/content/news/nh-collection-ibn-battuta-relaunch-flexible-dubai.mdx","src/content/guides/british-airways-avios-subscription-or-one-off-purchase-uae.mdx"].map(p=>readFileSync(p,'utf8').split('---\n\n')[1].replace(/\]\(https[^)]+\)/g,']'));
const [salaryCopy,amazon,hyatt,,,avios]=drafts;
const amounts=(s:string)=>Array.from(s.matchAll(/AED [\d,]+/g),m=>parseSourceAED(m[0]));
const pct=(s:string)=>Array.from(s.matchAll(/[\d.]+%/g),m=>parsePercent(m[0]));
const vals=(s:string,re:RegExp)=>Array.from(s.matchAll(re),m=>parseSourceNumber(m[1]));
const f=v.fab,e=v.ei,p=v.pay22,h=v.hy,a=v.av;
assert.deepEqual(amounts(salaryCopy),[salary,salary,target,...f[5],monthly,year,v.fab2[77][1],p[180][0]]);
assert.deepEqual(pct(salaryCopy),[f[43][0],f[45][0],f[3][0],p[146][0],p[159][0]]);
assert.equal(p[157][0],p[138][0]);
assert.deepEqual(vals(salaryCopy,/(\d+) calendar days/g),[p[138][0],p[163][0],p[413][0]]);
assert.deepEqual(amounts(amazon),[e[159][0],v.ei2[159][0],e[146][0],e[147][0],e[153][0],e[127][0],e[149][0]]);
assert.deepEqual(vals(amazon,/(\d+)[ -]day/g),[e[144][0],e[144][0],e[154][0],v.ei3[1002][1]]);
assert.deepEqual(vals(hyatt,/([\d,]+) (?:qualifying nights|Base Points|Bonus Points|nights)/g),[h[189][0],h[191][0],h[219][0],h[227][0]]);
assert.deepEqual(vals(avios,/(\d+) (?:monthly credits|working days|days|payments|months)/g),[a[883][1],a[760][1],a[773][1],a[886][1],a[888][1],a[906][2]]);
assert.equal(a[888][1],a[773][1]);
console.log(JSON.stringify(v));
