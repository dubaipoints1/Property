// Deterministic replay of the 1 January PDF text receipts. Indexes are zero-based
// document lines, including headings. Amounts at FAB L84–89 use the AED headers
// at L79–83. Reject a different version, table shape or inconsistent payout.
import { parsePercent, parseSourceAED, parseSourceNumber } from "./_lib.ts";
import assert from "node:assert/strict";
type Receipt = { url: string; read: string; documentLines: Record<string,{tokens: string[]}> };

function value(source: Receipt, line: number, column = 0, unit: "AED" | "%" | "" = "") {
  const token = source.documentLines[line].tokens[column];
  const v = unit === "AED" ? parseSourceAED(token)
    : unit === "%" ? (/^\d+(?:\.\d+)?%$/.test(token) ? parsePercent(token) : null)
    : parseSourceNumber(token);
  assert.ok(v !== null && v > 0, `Invalid amount at ${line}:${column}`);
  return v;
}
const date = (s: string) => {
  assert.match(s, /^\d{2}\/\d{2}\/2027$/);
  const iso = s.split("/").reverse().join("-");
  assert.equal(new Date(iso).toISOString().slice(0,10), iso);
  return iso;
};
type Rak = {url:string; read:string; table:string[]; period:string; documentLines: Record<string,string[]>};
function rakSalary(r:Rak) {
  // The bank's PDF extracts in reverse token order. Reconcile both
  // language columns with the offer page and the explicit AED cap (§10).
  const p = r.documentLines;
  const m = /^(\d) January until (\d{2}) March (2027)$/.exec(r.period);
  assert.ok(m);
  assert.deepEqual(p[8],[m[3],m[2],m[3],m[1]]);
  assert.match(r.table[1], /Only for customers enrolled under RAKempower Payroll Solution or RAKmore/);
  assert.equal(r.table.length,5);
  const rows = [r.table[0]+r.table[1],...r.table.slice(2)].map(s=>s.match(/[\d,]+/g)!);
  const [a,b,c,d] = rows;
  assert.deepEqual(p[95],[a[1],a[0]]);
  assert.deepEqual(p[99],[a[0],a[1]]);
  assert.deepEqual(p[102],[a[2]]);
  assert.deepEqual(p[25],[b[0],p[112][0]]);
  assert.deepEqual(p[26],[a[0]]);
  for (const [line,tier] of [[103,b],[104,c]] as const)
    assert.deepEqual(p[line],[tier[2],tier[1],tier[0],tier[1],tier[0]]);
  assert.deepEqual(p[105],[d[1],d[0],d[0]]);
  assert.deepEqual(p[120],[d[1]]);
  function number(t:string) {
    const n=parseSourceNumber(t);
    assert.ok(n && Number.isInteger(n));
    return n;
  }
  return {
    validFrom:date("0"+m[1]+"/01/"+m[3]),validUntil:date(m[2]+"/03/"+m[3]),
    tenureMonths:number(p[112][0]),sourceUrl:r.url,lastVerified:r.read,
    salaryBands:rows.map((tokens,i)=>{
      assert.equal(tokens.length, i===3?2:3);
      const rewardAmount=number(tokens.at(-1)!);
      const band={minSalary:number(tokens[0]),maxSalary:i===3?null:number(tokens[1]),
        rewardAmount,rewardType:"cash",monthsToPayout:null};
      return i===0?{...band,components:[{label:"Restricted payroll tier",amount:rewardAmount,
        requires:"RAKempower Payroll or RAKmore enrolment"}]}:band;
    })
  };
}
export function salaryJanuary({fab27:f, en27:e, rak27:r}: {fab27:Receipt; en27:Receipt & {period:string}; rak27:Rak}) {
  const rate = value(f,3,0,"%"), target = value(f,43,0,"%"), cap = value(f,5,0,"AED");
  const total = value(f,5,1,"AED"), tenureMonths = value(f,64,1);
  assert.equal(tenureMonths,value(f,83));
  assert.equal(target,value(f,45,0,"%"));
  assert.equal(cap * tenureMonths,total);
  const rows = [84,85,86,87,88,89].map(line => {
    assert.equal(f.documentLines[line].tokens.length,4);
    const [salary,needed,monthly,reward] = [0,1,2,3].map(col=>value(f,line,col));
    assert.equal(needed,salary*target/100);
    assert.equal(monthly,Math.min(cap,Math.floor(salary * Math.round(rate*100) / 10000)));
    assert.equal(monthly*tenureMonths,reward);
    return {salary,monthly,reward};
  });
  assert.equal(rows[0].salary,value(f,14,1,"AED"));
  const fab = {
    validFrom:date(f.documentLines[9].tokens[0]), validUntil:date(f.documentLines[10].tokens[0]),
    tenureMonths,sourceUrl:f.url,lastVerified:f.read,
    salaryBands:rows.map(({salary,reward},i)=>{
      const next=rows[i+1]?.salary;
      assert.ok(!next || next > salary);
      return { minSalary:salary, maxSalary:next ? (next * 100 - 1) / 100 : null, rewardAmount:reward,
        rewardType:"cash", monthsToPayout:null };
    })
  };
  const period = /^(\d) January– (\d{2}) March (2027)$/.exec(e.period);
  assert.ok(period);
  const minSalary = value(e,88,0,"AED"), base = value(e,146,0,"%");
  assert.equal(minSalary,value(e,137));
  const initial = value(e,138);
  assert.equal(initial,value(e,157));
  const ceiling = value(e,180,0,"AED");
  const enbd = {
    validFrom:date(period[1].padStart(2,"0")+"/01/"+period[3]),validUntil:date(period[2]+"/03/"+period[3]),
    tenureMonths:value(e,407),sourceUrl:e.url,lastVerified:e.read,
    // Worked example at the stated minimum, without a loan. Not a flat tier.
    salaryBands:[{minSalary,maxSalary:null,rewardAmount:Math.min(ceiling,minSalary*base/100),
      rewardType:"cash",monthsToPayout:value(e,185)}]
  };
  return {fab,enbd,rak:rakSalary(r),terms:{rate,target,cap,total,prior:value(f,14),pay:value(f,67),base,initial,ceiling,
    open:parseSourceNumber(r.documentLines[30][0]),credit:parseSourceNumber(r.documentLines[116][0]),dispute:parseSourceNumber(r.documentLines[134][0]),
    balanceMonth:value(e,152),spend:value(e,159,0,"%"),fromIssue:value(e,163),
    extra:value(e,168,0,"%"),loanDays:value(e,172),loanMultiple:value(e,175),close:value(e,413)}};
}
