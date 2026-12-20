import test from "node:test";
import assert from "node:assert/strict";
import {selected,errorBp,summary,csv} from "../web/model.mjs";
const sample = [
  {target:"2025-06",published:"2025-04-20",actual:2.5,median:2.25},
  {target:"2025-06",published:"2025-03-20",actual:2.5,median:2.5},
  {target:"2025-07",published:"2025-05-20",actual:2.25,median:2.25},
  {target:"2025-09",published:"2025-05-20",actual:null,median:2.5},
];
test("completed decisions each count once with latest eligible forecast",()=>{
  const rows=selected(sample,"","latest");
  assert.equal(rows.length,2);
  assert.deepEqual(summary(rows),{hits:1,total:2,mae:12.5});
});
test("keeps pending values separate from zero",()=>{
  assert.equal(errorBp(sample[3]),null);
  assert.deepEqual(summary([sample[3]]),{hits:0,total:0,mae:null});
  assert.match(csv([sample[3]]),/2.5,,,,/);
});

import {withBaseline,history,compare,scale} from "../web/model.mjs";
test("both guesses use information public before the survey publication day",()=>{
 const data={decisions:{"2025-02-01":4,"2025-03-20":3.5,"2025-06-20":2.5},
  announcements:{"2025-02-01":"first","2025-03-20":"second","2025-06-20":"actual"},
  receipts:sample.slice(0,2).map(r=>({...r,decision:"2025-06-20",low:2,high:2.5}))};
 const rows=withBaseline(data);
 assert.equal(rows[1].baseline,4);
 assert.equal(rows[0].baseline,3.5);
 assert.equal(history(rows,"first")[0].median,2.5);
 assert.equal(history(rows,"90")[0].days,92);
 assert.equal(history(rows,"latest","2024").length,0);
 assert.equal(compare(history(rows)).inside,1);
 assert.equal(compare(history(rows)).closer,1);
 assert.match(csv(rows),/baseline_source,decision_source/);
});
test("chart keeps a usable scale for agreement and pending outcomes",()=>{
 const a=scale([{low:2.5,high:2.5,actual:null}]);
 assert.equal(a.min,2.5);assert.ok(a.max>a.min);
 const b=scale([{low:3.5,high:4,actual:3.25}]);
 assert.ok(b.position(3.25)>=0);assert.ok(b.position(4)<=100);
});

import {byGap} from "../web/model.mjs";
test("gap sorting treats high and low misses equally and preserves the original rows",()=>{
  const rows = [
    {target:"2024-02", median:2.5, actual:2.5},
    {target:"2024-03", median:2, actual:2.5},
    {target:"2024-06", median:3, actual:2.5},
    {target:"2024-01", median:2, actual:3},
  ];
  assert.deepEqual(byGap(rows),[rows[3],rows[2],rows[1],rows[0]]);
  assert.equal(rows[0].target,"2024-02");
});
