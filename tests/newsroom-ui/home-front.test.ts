import test from "node:test";
import assert from "node:assert/strict";
import { frontEdition, homePhoto, palmPressSlug } from "../../src/lib/homeFront";
import { listingPhoto } from "../../src/lib/editionPhotos";
import { getStockEntry } from "../../src/lib/stockManifest";

const now = new Date("2026-12-18T04:00:00Z");
const day = 86400000;
function item(id: string, age: number, staleAfter?: Date) {
  const date = new Date(+now - age * day);
  return { id, data: { category: "programme-change", publishedAt: date, updatedAt: date, staleAfter } };
}
const photo = (id: string) => id.startsWith("photo") ? {slug: "shared"} : undefined;
const illustrated = ({id}: {id:string}) => id.startsWith("guide");

test("a later text report stays visible beside a recent photo; expired and future items cannot lead", () => {
  const news = [item("photo-due", 0, now), item("photo-future", -1), item("photo", 6), item("latest", 0)];
  const edition = frontEdition(news, [], now, photo);
  assert.equal(edition.featured?.id, "photo");
  assert.equal(edition.secondary?.id, "latest");
  assert.deepEqual(edition.extra, []);
});

test("a real guide beyond three unillustrated updates can lead without relabelling the latest items", () => {
  const guides = [item("g1", 0), item("g2", 1), item("g3", 2), item("guide-art", 4)];
  const news = [item("photo-old", 8), item("text", 0)];
  const result = frontEdition(news, guides, now, photo, illustrated);
  assert.equal(result.featured, undefined);
  assert.equal(result.guideLead?.id, "guide-art");
  assert.equal(result.secondary?.id, "text");
  assert.deepEqual(result.rows.map(x => x.id), ["g1"]);
  assert.deepEqual(result.extra.map(x => x.id), ["photo-old"]);
});

test("leave the feature for a programme when no timely photograph is available", () => {
  const guides = [item("guide-old", 31), item("guide-future", -1), item("guide-due", 1, now)];
  const selection = frontEdition([], guides, now, photo, illustrated);
  assert.equal(selection.guideLead, undefined);
  assert.equal(selection.featured, undefined);
  assert.equal(selection.secondary, undefined);
  assert.deepEqual(selection.rows.map(x => x.id), ["guide-old"]);
  assert.deepEqual(frontEdition([], [], now).rows, []);
});

test("press art is only associated with the correct homepage story and credited to its photographer", () => {
  const id = "anantara-palm-year-end-sale-resident-rate-december-2026";
  assert.equal(homePhoto(id)?.slug, palmPressSlug);
  assert.match(homePhoto(id)?.caption ?? "", /File photo.*pool closed/);
  assert.equal(getStockEntry(palmPressSlug)?.photographer, "Paul Thuysbaert");
  assert.equal(listingPhoto(id), undefined);
  assert.equal(homePhoto("etihad-abu-dhabi-malta-summer-2027"), undefined);
});

test("do not keep promoting a recently edited festival guide after its cut-off", () => {
  const after = new Date("2027-01-17T00:00:00+04:00");
  const edited = new Date(+after - day);
  const festival = {id: "dubai-shopping-festival-2026", data: {publishedAt: now, updatedAt: edited}};
  const result = frontEdition([], [festival], after, photo, () => true);
  assert.equal(result.guideLead, undefined);
  assert.deepEqual(result.rows, []);
});

test("a different photograph cannot displace the next report in editorial order", () => {
  const edition = frontEdition([item("photo-1",0),item("photo-2",1),item("different",2)],[],now,
    id => id === "different" ? {slug:"other"} : photo(id));
  assert.equal(edition.featured?.id,"photo-1");
  assert.equal(edition.secondary?.id,"photo-2");
  assert.deepEqual(edition.extra.map(n => n.id),["different"]);
});
