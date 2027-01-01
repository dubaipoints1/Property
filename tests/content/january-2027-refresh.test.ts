import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { salaryJanuary } from "../../scripts/scrape/_salary-january-2027.ts";
import { getCardData, getAllCards } from "../../src/lib/cardsData.ts";
import { getSalaryTransferTimeline } from "../../src/lib/salaryTransferTimeline.ts";
import { scoreOffer } from "../../src/lib/salaryTransfer.ts";
import { salaryOfferLowerBandQualification } from "../../src/lib/salaryTransferRules.ts";

const read = (f:string) => readFileSync(new URL("../../"+f,import.meta.url),"utf8");
const pins = JSON.parse(read(".council/research/2027-01/january-salary-source-pins.json"));
const parsed = salaryJanuary(pins);
function offer(id:string) {
  const d=parse(read("src/content/salaryTransferOffers/"+id+".mdx").split(/^---$/m)[1]);
  return {...d,id,bankSlug:d.bank,bankName:d.bank};
}
const [fab,enbd,rak]=["fab-salary-cashback-2027-h1","emirates-nbd-salary-cashback-2027-q1","rakbank-salary-2027-q1"].map(offer);
const scenario=(monthlySalary:number,card=true)=>({monthlySalary, willingProducts:card?["credit_card" as const]:[],willStay12Months:true,cashOnly:true,shariaOnly:false});

test("January salary rows replay financial fields from the exact bank pins and have a current timeline",()=>{
  for(const [row,fields] of [[fab,parsed.fab],[enbd,parsed.enbd],[rak,parsed.rak]]) {
    for(const [key,expected] of Object.entries(fields)) assert.deepEqual(row[key],expected,row.id+"."+key);
    assert.equal(getSalaryTransferTimeline(row)?.endDate,"published");
    assert.equal(scoreOffer({...row,sourceUrl:"https://example.org/"},scenario(15000)).cashEquivalentAED,0);
  }
  const altered=structuredClone(pins);
  altered.fab27.documentLines["84"].tokens[3]="997";
  assert.throws(()=>salaryJanuary(altered));
  const drift=structuredClone(pins);
  drift.rak27.documentLines["103"][1]="19,990";
  assert.throws(()=>salaryJanuary(drift));
});

test("conditional salary examples are not payouts; the FAB examples cover fils too",()=>{
  for(const row of [fab,enbd]) {
    for (const b of row.salaryBands) {
      for(const salary of [b.minSalary,b.maxSalary??100000]){
        const r=scoreOffer(row,scenario(salary));
        assert.ok(r.matchedBand);
        assert.equal(r.rawRewardAED,0);
        assert.equal(r.cashEquivalentAED,0);
        assert.equal(r.breakdown.length,0);
        assert.ok(r.reasons.includes(row.comparisonNote));
      }
    }
    assert.equal(scoreOffer(row,scenario(4999.99)).status,"disqualified");
    assert.equal(scoreOffer({...row,comparisonNote:undefined},scenario(10000)).cashEquivalentAED,0);
  }
  for(const salary of [9999.5,19999.99,49999.75])
    assert.notEqual(scoreOffer(fab,scenario(salary,false)).status,"disqualified");
  assert.equal(scoreOffer(enbd,scenario(5000,false)).status,"disqualified");
  assert.match(salaryOfferLowerBandQualification(rak)!,/restricted/);
  assert.equal(scoreOffer(rak,scenario(5000,false)).cashEquivalentAED,0);
  assert.equal(scoreOffer(rak,scenario(10000,false)).cashEquivalentAED,parsed.rak.salaryBands[1].rewardAmount);
});
test("December evidence stays on file without surfacing the expired card rewards",()=>{
  const raw=JSON.parse(read("src/data/cards.json"));
  const sw="emirates-islamic-switch-cashback";
  assert.match(raw[sw].welcomeBonus,/31 December 2026/);
  assert.match(JSON.stringify(raw['mashreq-cashback'].perks),/Cinepolis/);
  assert.equal(getCardData(sw)?.welcomeBonus,undefined);
  assert.equal(getCardData(sw)?.welcomeBonusValue,undefined);
  for(const c of getAllCards()) {
    assert.doesNotMatch(JSON.stringify([c.welcomeBonus,c.perks]),/31 December 2026/,c.slug);
  }
  const old=Object.keys(raw).filter(slug=>JSON.stringify(raw[slug]).includes("Cards approved and issued by 31 December 2026"));
  assert.deepEqual(old.sort(),["dib-shams-infinite","dib-shams-signature"]);
  for(const slug of old) {
    assert.equal(raw[slug].annualFeeWaiver,undefined);
    assert.equal(getCardData(slug)?.annualFeeWaiver,null);
    assert.match(read("src/content/cards/"+slug+".mdx"),/approval and issue by \*\*30 June 2027/);
  }
});
