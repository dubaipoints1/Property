import {test} from "node:test";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {checkEdition, roles} from "../../scripts/newsroom/daily-review.mjs";
import {checkHosted,councilBlock} from "../../scripts/newsroom/daily-ready.mjs";

const day = "2027-01-03";
const now = new Date("2027-01-02T20:00:00Z");
const base = "a".repeat(40);
const head = "b".repeat(40);
const branch = "codex/daily-edition-" + day;
const path = "src/content/guides/example-guide.mdx";
const url = "https://www.emirates.com/ae/english/";
const after = [
  "---","slug: example-guide","editorialReview: ai-delegated","title: Test Guide","description: Test only",
  "publishedAt: "+day,"updatedAt: "+day,"sources:","  - "+url,"---","","Read [the terms]("+url+").",""
].join("\n");
const sha256 = createHash("sha256").update(after).digest("hex");
const brief = [
  "---","slug: example-guide","chairman-date: "+day,"chairman-status: approved","chairman-agent: editor",
  "copy-sha256: "+sha256,"chairman-note: Test decision only","tech-status: local-pass",
  "factcheck-status: pass","standards-status: pass","---",""
].join("\n");
const fixture = () => ({
  path, writer:"writer", sha256, readerDecision:"An example decision", artReason:"Example is text only", disclosures:"clear",
  exceptions:{legalOrRegulatory:false, sponsored:false, materialCorrection:false, policyChange:false},
  numbers:{status:"none",basis:"No numerical claims"},
  primary:[{url,checked:day,verified:true,pin:"Test section only",finding:"Test evidence only"}],
  reviews:Object.fromEntries(roles.map((role:string)=>[role,{agent:role,sha256,result:role==="editor"?"approved":"pass",reason:"Fixture for "+role}]))
});
function changes(item=fixture()) {
  return [
    {path,before:null,after},
    {path:".council/briefs/"+day+"-example-guide.md",before:null,after:brief},
    {path:".council/research/2027-01/"+day+"-daily-review.json",before:null,
      after:JSON.stringify({day,base,byline:"DubaiPoints Editorial",articles:[item]})}
  ];
}
test("daily gate: exact reviewed article, Dubai date and current main only",()=>{
  assert.deepEqual(checkEdition(changes(),base,branch,now),[path]);
  assert.throws(()=>checkEdition(changes(),head,branch,now));
  assert.throws(()=>checkEdition(changes(),base,branch,new Date(+now-1)));
  for (const i of [0,1,2]) {
    const list = changes();
    list[i].after = [after+"More text.", brief.replace("approved","pending"), "{}"][i];
    assert.throws(()=>checkEdition(list,base,branch,now));
  }
});
test("owner exceptions and missing, stale or self-reviewed evidence stop the edition",()=>{
  const reject=(mutate:(item:ReturnType<typeof fixture>)=>void)=>{
    const item=fixture();mutate(item);
    assert.throws(()=>checkEdition(changes(item),base,branch,now));
  };
  for(const field of Object.keys(fixture().exceptions)) {
    reject(r=>Object.assign(r.exceptions,{[field]:true}));
    reject(r=>Reflect.deleteProperty(r.exceptions,field));
  }
  for(const role of roles) {
    reject(r=>Reflect.deleteProperty(r.reviews,role));
    reject(r=>r.reviews[role].result="hold");
    reject(r=>r.reviews[role].sha256="a".repeat(64));
  }
  reject(r=>r.primary[0].verified=false);
  reject(r=>r.primary[0].checked="2027-01-02");
  reject(r=>r.primary[0].url+="other");
  reject(r=>r.disclosures="pending");
  reject(r=>r.writer="editor");
  reject(r=>r.reviews.fact.agent="standards");
  reject(r=>r.reviews.technical.agent="editor");
});

test("T3 body and all exact hosted checks must pass on the same PR",()=>{
  const receipt = {day,articles:[fixture()]};
  const body = councilBlock(receipt,head);
  const checks=["validate","council-signoff","Cloudflare Pages"].map(name=>({name,status:"COMPLETED",conclusion:"SUCCESS"}));
  const pr={state:"OPEN",isDraft:false,isCrossRepository:false,baseRefName:"main",baseRefOid:base,
    headRefName:branch,headRefOid:head,mergeStateStatus:"CLEAN",mergeable:"MERGEABLE",reviewDecision:"",body,statusCheckRollup:checks};
  assert.ok(checkHosted(pr,base,head,day,receipt));
  for(const override of [
    {body:body.replace("Fact-Checker | pass","Fact-Checker | fail")},
    {body:body.replace(/^\| Technical Lead.*$/m,"")},
    {body:body+"\n| Fact-Checker | fail | conflicting |"},
    {body:body.replace("**approved**","pending")},{body:body.replace(head,base)},
    {headRefOid:base},{baseRefOid:head},{isDraft:true},{reviewDecision:"CHANGES_REQUESTED"},
    {mergeStateStatus:"BLOCKED"},{statusCheckRollup:checks.slice(1)},
    {statusCheckRollup:[...checks,{name:"lint",status:"COMPLETED",conclusion:"FAILURE"}]},
  ]) assert.throws(()=>checkHosted({...pr,...override},base,head,day,receipt));
});
