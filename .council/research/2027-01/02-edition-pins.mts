// Public numeric-only replay. 2 January reads; never a live tariff source.
// Match in line order, excluding reader link annotations. Page references
// and limits on interpretation are in 2027-01-02-edition.md.
import {parseSourceNumber,parseSourceAED,parsePercent} from '../../../scripts/scrape/_lib.ts';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {sources}=JSON.parse(readFileSync(new URL('./02-edition-numbers.json',import.meta.url),'utf8'));
function n(source:string,line:number,i=0) {
  const t:string=sources[source].lines[line][i];
  const value=t.startsWith('AED')?parseSourceAED(t):t.endsWith('%')?parsePercent(t):parseSourceNumber(t.replace(/^D\$/,''));
  assert.ok(value!==null,t);
  return value;
}
const base=n('sav',983),pay=n('sav',983,1),extra=n('sav',983,2),combined=n('sav',983,3);
const floor=n('sav',1004),limit=n('sav',1004,1),days=n('sav',1044,2),increment=n('sav',1052,7);
assert.equal(base+extra,combined);
assert.equal(floor,n('sav',1044,1));
assert.equal(pay,n('sav',1044,3));
assert.equal(extra,n('sav',1052,8));
assert.equal(Math.round(floor*days*extra/n('sav',1052,5))/100,increment);
const shop=n('emax',83),cap=n('emax',87),pt=n('eip',442);
assert.equal(shop,n('emax',90)); assert.equal(cap,n('emax',91));
assert.equal(pt*n('ei',1025,1),n('ei',1025,2));
const pl=n('gha',39),gold=n('gha',42,1),expiry=n('gha',49),wait=n('gha',49,1);
assert.ok(pl===n('gha',40)&&pl===n('gha',41)&&gold===n('gha',43,1));
const min=n('ipp',79),months=n('ipp',81),fee=n('ipp',81,1),general=n('ipphelp',505,1);
const interest=n('inst',465),shorter=n('inst',465,1),longer=n('ipp',82),longest=n('ipp',84);
assert.equal(min,n('inst',467));assert.equal(min,n('ifaq',279));
assert.equal(months,n('ifaq',285));assert.equal(months,n('inst',465,2));
assert.equal(shorter,n('ifaq',281));assert.equal(interest,n('ipphelp',505));
assert.equal(fee,n('inst',463));assert.equal(fee,n('ifaq',282));
const values={base,pay,extra,combined,floor,limit,days,increment,shop,cap,pt,pl,gold,expiry,wait,min,months,fee,general,interest,shorter,longer,longest,share:100*fee/min};
console.log(JSON.stringify(Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.toLocaleString('en-GB',{minimumFractionDigits:['base','extra','combined'].includes(k)?2:0})]))));
