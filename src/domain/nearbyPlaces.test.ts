import { districtTitles, distanceKm, interleave, parseListings, pickCommons, plain, toNearby, withWikipediaPhotos } from "./nearbyPlaces";

const udupi = { lat: 13.34, lng: 74.74 };
const guide = `== See ==
{{see | name=Sri Krishna Temple and Mutt | lat=13.34112 | long=74.75201 | content=The ''famous'' [[Krishna]] [[temple|shrine]] of Udupi.<ref>x</ref> }}
{{See|name=Malpe beach|lat=13.3565|long=74.7015|content=Visit {{nowrap|Malpe}} beach.}}
== Do ==
{{go | name=Kapu Beach | lat=13.2216 | long=74.7382 | content=A lighthouse beach. }}
=== Beaches ===
{{marker | name=Om Beach | lat=13.2 | long=74.7 }}
== Eat ==
{{eat | name=Woodlands | lat=13.3393 | long=74.7512 | content=Vegetarian thalis. }}
{{eat | name=Kushi | lat= | long= | content=One of Udupi's most famous vegetarian restaurants. }}
{{eat | name=Near cafe | lat=13.3401 | long=74.7401 | content=Coffee. }}
{{eat | name=Woodlands | lat=13.3 | long=74.7 | content=A repeat. }}
{{see also|South Asian cuisine}}
== Sleep ==
{{sleep | name=Hotel | lat=13.3 | long=74.7 }}
{{listing | name=Paryaya | content=in the wrong section }}`;

test("US-04 distance between two points is in kilometres", () => {
  expect(distanceKm(udupi, udupi)).toBe(0);
  expect(distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(111.2, 0);
});

test("US-04 the guide's See, Do and Eat listings are read with their fields, whatever the template is called, and listings outside those sections are ignored", () => {
  const l = parseListings(guide);
  expect(l.map((x) => `${x.type}:${x.fields.name}`)).toEqual(["see:Sri Krishna Temple and Mutt", "see:Malpe beach", "do:Kapu Beach", "do:Om Beach", "eat:Woodlands", "eat:Kushi", "eat:Near cafe", "eat:Woodlands"]);
  expect(l[0].fields).toMatchObject({ lat: "13.34112", long: "74.75201" });
  expect(l[1].fields.content).toBe("Visit {{nowrap|Malpe}} beach.");   // a nested template does not cut the field short
});

test("US-04 wiki markup is taken out of a description", () => {
  expect(plain("The ''famous'' [[Krishna]] [[temple|shrine]] of Udupi.<ref>x</ref> See [https://x.example the site] {{nowrap|now}}")).toBe("The famous Krishna shrine of Udupi. See the site");
});

test("US-04 places to visit are the See listings then the Do ones, in the guide's order, with distance, and no restaurants", () => {
  const r = toNearby(parseListings(guide), "Udupi", udupi, "see");
  expect(r.map((p) => p.title)).toEqual(["Sri Krishna Temple and Mutt", "Malpe beach", "Kapu Beach", "Om Beach"]);
  expect(r[0]).toMatchObject({ kind: "see", label: "Place to visit", summary: "The famous Krishna shrine of Udupi.", source: "Wikivoyage", url: "https://en.wikivoyage.org/wiki/Udupi", lat: 13.34112, lng: 74.75201 });
  expect(r[0].km).toBeCloseTo(1.3, 0);
  expect(r[2].label).toBe("Place to visit");
});

test("US-04 restaurants are the Eat listings, nearest first, a listing without a position is kept without a distance, and a name is listed once", () => {
  const r = toNearby(parseListings(guide), "Udupi", udupi, "eat");
  expect(r.map((p) => p.title)).toEqual(["Near cafe", "Woodlands", "Kushi"]);
  expect(r[2]).toMatchObject({ lat: null, lng: null, km: null, label: "Place to eat" });
});

test("US-04 with no known centre nothing has a distance, a nameless listing is dropped, a long description is cut, and a position out of range is ignored", () => {
  const long = "word ".repeat(80);
  const r = toNearby(parseListings(`== See ==
{{see|name=|lat=1|long=1}}{{see|name=Far|lat=999|long=5|content=${long}}}{{see|name=Near|lat=13|long=74}}`), "G", null, "see");
  expect(r.map((p) => p.title)).toEqual(["Far", "Near"]);
  expect(r[0]).toMatchObject({ lat: null, km: null });
  expect(r[0].summary.endsWith("…")).toBe(true);
  expect(r[0].summary.length).toBeLessThanOrEqual(241);
  expect(r[1].km).toBeNull();
});

test("US-04 a place gets the photo of the Wikipedia article with its name only if that article is about somewhere nearby", () => {
  const places = toNearby(parseListings("== See ==\n{{see|name=Om Beach|lat=14.519|long=74.322}}{{see|name=Diana|lat=13.336|long=74.749}}{{see|name=Mystery}}"), "G", udupi, "see");
  const pages = [
    { title: "Om Beach", thumbnail: { source: "https://img/om.jpg" }, coordinates: [{ lat: 14.52, lon: 74.32 }] },
    { title: "Diana (mythology)", thumbnail: { source: "https://img/diana.jpg" }, coordinates: [{ lat: 41.9, lon: 12.5 }] },
    { title: "Mystery", thumbnail: { source: "https://img/m.jpg" } },
  ];
  const r = withWikipediaPhotos(places, pages, { Diana: "Diana (mythology)" }, udupi);
  expect(r.map((p) => p.photo)).toEqual(["https://img/om.jpg", null, null]);
});

test("US-04 the nearby Commons photo chosen is an ordinary photo whose file name mentions the place, not a map, a drawing or something else nearby", () => {
  const pages = [
    { index: 1, title: "File:Newspaper.jpg", imageinfo: [{ mime: "image/jpeg", thumburl: "https://img/paper.jpg" }] },
    { index: 2, title: "File:Kudle plan.svg", imageinfo: [{ mime: "image/svg+xml", thumburl: "https://img/plan.png" }] },
    { index: 3, title: "File:Sunset at Kudle Beach.jpg", imageinfo: [{ mime: "image/jpeg", thumburl: "https://img/kudle.jpg" }] },
  ];
  expect(pickCommons(pages, "Kudle Beach")).toBe("https://img/kudle.jpg");
  expect(pickCommons(pages, "Om Beach")).toBeNull();
  expect(pickCommons(pages, "The Beach")).toBeNull();   // nothing in the name to match on
  expect(pickCommons([], "Kudle Beach")).toBeNull();
});

test("US-04 a big city's guide names its district guides, each once, in the order given", () => {
  const city = "{{Regionlist | region1name=[[Kyoto/Central|Central]] | region2name=[[Kyoto/Higashiyama]] }} see [[Kyoto/Central]], [[Kyoto/North#See|north]] and [[Osaka/Kita]], [[Kyoto]].";
  expect(districtTitles(city, "Kyoto")).toEqual(["Kyoto/Central", "Kyoto/Higashiyama", "Kyoto/North"]);
  expect(districtTitles("no districts, only [[Udupi District]]", "Udupi")).toEqual([]);
});

test("US-04 lists from several districts are mixed, one from each in turn", () => {
  expect(interleave([["a", "b", "c"], [], ["d"], ["e", "f"]])).toEqual(["a", "d", "e", "b", "f", "c"]);
});
