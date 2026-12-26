import assert from "node:assert/strict";
import test from "node:test";
import { isGuidesIndex,isMeasuredShell,smallShellHeadings } from "../../scripts/build/site-shell-style-delivery.mjs";
test("Guides index delivery excludes articles, missing topics and duplicate headings",()=>{
  const html='<div class="intel-pagehead-inner"><h1>UAE points and banking guides</h1></div><section data-guide-topic></section>';
  assert.equal(isGuidesIndex(html,"/guides/"),true);
  assert.equal(isGuidesIndex(html,"/guides/expat-starter/"),false);
  assert.equal(isGuidesIndex(html.replace("data-guide-topic","data-other"),"/guides/"),false);
  assert.equal(isGuidesIndex(html+"<h1>Other</h1>","/guides/"),false);
  assert.equal(isGuidesIndex(html.replace("intel-pagehead-inner","wrong"),"/guides/"),false);
});
test("small site shell scope fails closed on unrelated forms or changed headings",()=>{
  assert.deepEqual(Object.keys(smallShellHeadings),["/partnership/","/press/","/search/","/team/","/tip/","/valuations/methodology/"]);
  const html= '<header class="dp-pagehead dp-utility-head"><h1>What are you looking for?</h1></header><form><input></form>';
  assert.equal(isMeasuredShell(html,"/search/"),true);
  assert.equal(isMeasuredShell(html.replace("dp-utility-head","fake"),"/search/"),false);
  assert.equal(isMeasuredShell(html.replace("?","!"),"/search/"),false);
  assert.equal(isMeasuredShell(html,"/cards/"),false);
  assert.equal(isMeasuredShell(html+"<h1>Other</h1>","/search/"),false);
});
