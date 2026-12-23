// Run with node --test test.cjs. No package installation is needed.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const context = vm.createContext({ window: {}, atob, Blob, Response, DecompressionStream });
for (const file of ["engine.js", "collection.js", "parts.js", "catalog.js", "inventories.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, file), "utf8"), context);
}
const catalog = vm.runInContext(
  `(async () => new BrickIndex(
  await (await decompress(window.catalog)).json(),
  new Uint8Array(await (await decompress(window.inventories)).arrayBuffer())
))()`,
  context,
);

test("parts packs span multiple themes and remain searchable alongside regular builds", async () => {
  const db = await catalog;
  const byId = new Map(db.sets.map((s) => [s.id, s]));
  for (const id of ["991426-1", "10061-1", "5217-1", "6116-1", "4421-1", "10698-1"]) {
    assert.equal(byId.get(id).partsPack, true, id);
  }
  for (const set of db.sets) {
    if (/black plates|box of bricks/i.test(set.name)) assert.equal(set.partsPack, true, set.name);
  }
  // Bucket Wheel Excavator, Buildable Brick Box, Police Brick Box, BULK Drill Machine.
  for (const id of ["42055-1", "40118-1", "60270-1", "44025-1"]) {
    assert.equal(byId.get(id).partsPack, false, id);
  }
  const plate = db.byId.get("3020");
  const matches = db.match([{ part: plate, color: 0, qty: 1 }]);
  assert.ok(matches.has(byId.get("3483-1").index));
});

test("names, colors, design numbers and element numbers", async () => {
  const index = await catalog;
  for (const query of ["Brick 2 x 4", "2×4 brick", "3001", "#3001"]) {
    assert.equal(index.search(query)[0].part.id, "3001");
  }
  for (const query of ["300121", "red brick 2x4", "3001 red"]) {
    const row = index.search(query)[0];
    assert.equal(row.part.id, "3001");
    assert.equal(row.color, 4);
  }
  assert.equal(index.search("1122M")[0].part.id, "1122M");
  assert.equal(index.batch("3001 999999999999"), null);
});

test("printed variants are excluded from part searches and pasted numbers", async () => {
  const index = await catalog;
  for (const id of ["3069bpr0100", "3626cpr1966", "12053"]) {
    assert.equal(index.byId.get(id).printed, true);
    assert.ok(index.search(id).every(({ part }) => part.id !== id));
    assert.equal(index.batch(`3001 ${id}`), null);
  }
  for (const query of ["82317", "6642354", "4589708"]) {
    assert.ok(index.search(query).every(({ part }) => !part.printed));
    assert.equal(index.batch(`3001 ${query}`), null);
  }
  assert.ok(index.search("tile 1x2", "19", Infinity).some(({ part }) => part.id === "3069b"));
  assert.ok(index.search("", "", Infinity).every(({ part }) => !part.printed));
  assert.equal(index.search("85959pat0003")[0].part.id, "85959pat0003");
  assert.equal(index.search("107401")[0].part.id, "107401");
  assert.equal(index.batch("3001 300121").length, 2);
});

test("each added part narrows the result and a known set survives", async () => {
  const index = await catalog;
  const rows = index.batch("3001, 3003, 3020 3039 3641");
  const house = index.sets.find((set) => set.id === "5899-1");
  const selected = [];
  let previous = index.match(selected);
  for (const row of rows) {
    selected.push({ ...row, qty: 1 });
    const matches = index.match(selected);
    assert.ok(matches.size < previous.size);
    for (const i of matches.keys()) assert.ok(previous.has(i));
    assert.ok(matches.has(house.index));
    previous = matches;
  }
  const parts = index.inventory(previous.get(house.index));
  assert.equal(parts.find((x) => x.part.id === "3001" && x.color === 14).qty, 4);
});

test("no mixing variants, no reuse of pieces for multiple requirements", () => {
  // Set A has a red brick OR a blue brick depending on version. B has both.
  const index = vm.runInContext(
    `new BrickIndex({
    parts:[["1","Brick",11,[[4,"",4],[1,"",4]],[]]], sets:[],
    mapping:[0,0,1], colors:{4:["Red"],1:["Blue"]}},[0,1,2,1,1,1,1,1])`,
    context,
  );
  const row = { part: index.parts[0], color: 4, qty: 1 };
  assert.deepEqual([...index.match([row]).keys()], [0, 1]);
  assert.deepEqual([...index.match([row, { ...row, color: 1 }]).keys()], [1]);
  assert.deepEqual([...index.match([row, { ...row, color: null }]).keys()], [1]);
  assert.equal(index.match([row, row]).size, 0);
  assert.equal(index.match([{ ...row, color: null, qty: 3 }]).size, 0);
});

test("pickers group every available shade without reordering the inventory", async () => {
  const index = await catalog;
  const variants = index.byId.get("3001").colors;
  const original = variants.map((v) => v.color);
  const groups = context.colorGroups(variants, index.data.colors);
  const names = (label) =>
    Array.from(groups.find((g) => g.label === label).ids, (id) => index.data.colors[id][0]);
  assert.ok(names("Blues & aquas").includes("Sand Blue"));
  assert.ok(names("Browns & tans").includes("Reddish Brown"));
  assert.ok(names("Transparent").includes("Trans-Neon Green"));
  assert.ok(names("Metallics & special finishes").includes("Chrome Gold"));
  for (const { label } of groups) {
    const colors = names(label);
    assert.deepEqual(
      colors,
      [...colors].sort((a, b) => a.localeCompare(b, "en")),
    );
  }
  assert.deepEqual([...groups].flatMap((g) => g.ids).sort(), original.slice().sort());
  assert.deepEqual(
    variants.map((v) => v.color),
    original,
  );
});

const SetCollection = vm.runInContext("SetCollection", context);
test("existing hearts survive, backups merge by full set number and invalid files leave saves intact", () => {
  const sets = [
    { id: "100-1", name: "First" },
    { id: "100-2", name: "Second" },
    { id: "101-1", name: "Third" },
  ];
  const store = new Map([["brickmatch-saved", '["100-1"]']]);
  const storage = () => ({
    getItem: (key) => store.get(key),
    setItem: (key, value) => store.set(key, value),
  });
  const original = new SetCollection(sets, storage);
  original.setSaved("100-2", true);
  const backup = new SetCollection(sets, storage).backup();
  assert.deepEqual(
    JSON.parse(backup).sets.map((row) => row.id),
    ["100-1", "100-2"],
  );
  original.setSaved("100-1", false);
  original.setSaved("101-1", true);
  assert.equal(original.restore(backup).added, 1);
  assert.equal(original.restore(backup).added, 0);
  assert.throws(() => original.restore('{"sets":[]}'));
  assert.throws(() => original.restore("bad json"));
  assert.deepEqual([...new SetCollection(sets, storage).ids], ["100-2", "101-1", "100-1"]);
  const older = new SetCollection(sets.slice(0, 1), () => ({ getItem: () => null, setItem: () => {} }));
  assert.equal(older.restore(backup).unavailable, 1);
  assert.deepEqual([...older.ids], ["100-1"]);
});

test("storage errors keep a downloadable in-memory copy and preserve unreadable storage", () => {
  const sets = [{ id: "300-1", name: "Test" }];
  let writes = 0;
  for (const storage of [
    () => {
      throw Error("Blocked");
    },
    () => ({ getItem: () => "invalid", setItem: () => writes++ }),
    () => ({
      getItem: () => null,
      setItem: () => {
        throw Error("Quota");
      },
    }),
  ]) {
    const collection = new SetCollection(sets, storage);
    collection.setSaved("300-1", true);
    assert.equal(collection.persistent, false);
    assert.deepEqual(JSON.parse(collection.backup()).sets, sets);
  }
  assert.equal(writes, 0);
});

test("CSV imports combine quantities, recognize names and IDs, and only persist canonical rows", async () => {
  const db = await catalog;
  const data = context.parseParts(
    '\uFEFFPart Number;Colour;Count;Notes\r\n3001;Red;3;"a; b"\r\n' +
      '3001;4;2;"two\n""lines"""\r\n3062B;0;1;\r\n3003;Blue;0;\n' +
      "unknown;Red;1;\n3003;UnknownColor;2;\n",
    db,
  );
  assert.equal(data.total, 6);
  assert.equal(data.skipped, 2);
  assert.equal(data.stock.size, 2);
  assert.equal(data.stock.get(db.byId.get("3001")).get(4), 5);
  assert.equal(data.stock.get(db.byId.get("3062b")).get(0), 1);
  const store = new Map([["brickmatch-saved", '["5899-1"]']]);
  context.saveParts(data.stock, { setItem: (k, v) => store.set(k, v) });
  assert.equal(store.get("brickmatch-saved"), '["5899-1"]');
  assert.equal(store.get("brickmatch-parts"), "Part,Color,Quantity\n3001,4,5\n3062b,0,1");
  assert.deepEqual(context.parseParts(store.get("brickmatch-parts"), db).stock, data.stock);
  assert.throws(
    () =>
      context.saveParts(data.stock, {
        setItem() {
          throw Error("quota");
        },
      }),
    /quota/,
  );
});

test("Rebrickable headers, headerless rows, and invalid collections", async () => {
  const db = await catalog;
  const csv = "quantity,part_num,color_id,is_spare\n3,3001,4,False\n2,3001,1,False";
  const expected = context.parseParts("3001\tRed\t3\n3001\tBlue\t2", db);
  assert.deepEqual(context.parseParts(csv, db), expected);
  for (const input of [
    "",
    "Part,Color,Quantity",
    "Part,Quantity\n3001,1",
    "3001,red,0",
    "3001,4,-1",
    "3001,red,1.5",
    "3001,red,",
    "3001,,1",
    '3001,"Red,5',
    "unknown,red,5",
    "3001,notacolor,1",
    "3001,4,1\n3001,red",
  ]) {
    assert.throws(() => context.parseParts(input, db), input);
  }
});

test("collection scores ignore absent IDs, count all colors of listed IDs and choose one eligible inventory", () => {
  // Set A has either 1 red or 4 red and 1 blue. B needs 2 red.
  // C needs blue only, D only unlisted parts. E requires 3 red and 1 blue.
  const db = vm.runInContext(
    `new BrickIndex({
      parts: [
        ["x","Brick",11,[[4,"",8],[1,"",6]],[]],
        ["y","Plate",11,[[1,"",6]],[]]
      ],
      sets:[], mapping:[0,0,1,2,3,4], colors:{4:["Red"],1:["Blue"]}
    }, [0,1,1,4,1,2,3,3, 1,1,2,1,2,1, 0,70,2,12,2,7])`,
    context,
  );
  const scores = db.compare(context.parseParts("x,red,2", db).stock);
  assert.deepEqual([...scores.have], [1, 2, 2, 0, 0, 2]);
  assert.deepEqual([...scores.needed], [1, 5, 2, 1, 0, 4]);
  assert.deepEqual([...scores.best().values()].sort(scores.compare), [2, 0, 5]);
  assert.deepEqual([...scores.best(2).values()].sort(scores.compare), [2, 5, 1]);
  assert.equal(scores.best(3).size, 0);
  assert.deepEqual([...scores.best(1, 50).values()], [0, 2]);
  assert.deepEqual([...scores.best(2, 40).values()], [2, 5]);
  assert.deepEqual([...scores.best(2, 39.99).values()], [1, 2, 5]);
  assert.equal(scores.best(1, 100).size, 0);
});

test("match above uses the unrounded percentage and excludes equality", () => {
  const db = vm.runInContext(
    `new BrickIndex({
      parts:[["x","Brick",11,[[4,"",4]],[]]],
      sets:[], mapping:[0,1], colors:{4:["Red"]}
    }, [0,3,1,5])`,
    context,
  );
  const scores = db.compare(context.parseParts("x,red,2", db).stock);
  assert.deepEqual([...scores.best(1, 40).keys()], [0]);
  assert.deepEqual([...scores.best(1, 66.66).keys()], [0]);
  assert.equal(scores.best(1, 66.67).size, 0);
});

test("collection totals match an independent count from the expanded set inventory", async () => {
  const db = await catalog;
  const { stock } = context.parseParts(fs.readFileSync(path.join(__dirname, "example.csv"), "utf8"), db);
  const scores = db.compare(stock);
  const version = scores.best().get(db.sets.find((s) => s.id === "8156-1").index);
  const rows = db.inventory(version).filter((row) => stock.has(row.part));
  assert.ok(rows.some((row) => !stock.get(row.part).has(row.color)));
  assert.equal(
    scores.needed[version],
    rows.reduce((sum, row) => sum + row.qty, 0),
  );
  assert.equal(
    scores.have[version],
    rows.reduce((sum, row) => sum + Math.min(row.qty, stock.get(row.part).get(row.color) || 0), 0),
  );
});

test("My sets routes CSVs into collection previews and JSON into favorites", async () => {
  const db = await catalog;
  const sets = "\uFEFFSet Number,Quantity,Notes\n5899-1,2,House";
  const parts = "part_num;color_id;quantity\n3001;14;3";
  const backup = '{"format":"brickmatch-sets","version":1,"sets":[{"id":"5899-1"}]}';
  const first = context.parseCollectionImport([sets, "8156-1,1"], db);
  assert.equal(first.source, "sets");
  assert.equal(first.data.sets.count, 3);
  const next = context.parseCollectionImport([parts], db, first.data);
  assert.equal(next.source, "loose");
  assert.equal(next.data.total, first.data.total + 3);
  assert.equal(context.importKind("3001,Yellow,3"), "loose");
  const json = context.parseCollectionImport(["\uFEFF" + backup], db, next.data);
  assert.equal(json.source, "backup");
  assert.equal(json.text, backup);
  assert.throws(() => context.parseCollectionImport([sets, parts], db), /separately/);
  assert.throws(() => context.parseCollectionImport([backup, sets], db), /separately/);
  assert.throws(() => context.parseCollectionImport([parts, parts], db), /one parts CSV/);
});

test("owned set CSVs expand exact set numbers once per copy, including multiple files", async () => {
  const db = await catalog;
  const imported = context.parseOwnedSets(
    [
      '\uFEFFSet Number,Quantity,Name\r\n5899-1,2,"House, small"\r\n5899-1,1,House\nunknown,1,Missing',
      "Quantity;Set_Num\n1;8156\n0;3001-1",
      "Set,Qty\n71054-2,1",
    ],
    db,
  );
  assert.equal(imported.count, 5);
  assert.equal(imported.copies.size, 3);
  assert.deepEqual([...imported.unknown], ["unknown"]);
  const find = (id) => db.sets.find((s) => s.id === id);
  assert.equal(imported.copies.get(find("5899-1")), 3);
  assert.equal(imported.copies.get(find("8156-1")), 1);
  assert.equal(imported.copies.get(find("71054-2")), 1);
  const expected = new Map();
  let total = 0;
  for (const [set, copies] of imported.copies) {
    const version = db.data.mapping.indexOf(set.index);
    for (const { part, color, qty } of db.inventory(version)) {
      const key = part.id + ":" + color;
      expected.set(key, (expected.get(key) ?? 0) + copies * qty);
      total += copies * qty;
    }
  }
  assert.equal(imported.total, total);
  for (const [part, colors] of imported.stock) {
    for (const [color, qty] of colors) {
      const key = part.id + ":" + color;
      assert.equal(qty, expected.get(key));
      expected.delete(key);
    }
  }
  assert.equal(expected.size, 0);
});

test("40 owned sets use only the first inventory of each set, even across a reload", async () => {
  const db = await catalog;
  const versions = new Set();
  const multiple = new Set();
  for (const i of db.data.mapping) {
    if (versions.has(i)) multiple.add(i);
    versions.add(i);
  }
  const sample = [...multiple].slice(0, 40).map((i) => db.sets[i]);
  const imported = context.parseOwnedSets([sample.map((set) => set.id).join("\n")], db);
  assert.equal(imported.count, 40);
  const scores = db.compare(imported.stock);
  for (const set of sample) {
    const v = db.data.mapping.indexOf(set.index);
    assert.ok(scores.needed[v] > 0);
    assert.equal(scores.have[v], scores.needed[v]);
  }
  const store = new Map([
    ["brickmatch-parts", "3001,4,8"],
    ["brickmatch-saved", '["5899-1"]'],
  ]);
  context.saveOwnedSets(imported.copies, { setItem: (key, value) => store.set(key, value) });
  const restored = context.parseOwnedSets([store.get("brickmatch-owned-sets")], db);
  assert.deepEqual(restored, imported);
  assert.equal(store.get("brickmatch-parts"), "3001,4,8");
  assert.equal(store.get("brickmatch-saved"), '["5899-1"]');
});

test("combining loose and owned set parts is reversible and repeat imports do not accumulate", async () => {
  const db = await catalog;
  const loose = context.parseParts("3001,Yellow,3", db);
  const sets = context.parseOwnedSets(["Set,Quantity\n5899-1,2"], db);
  const part = db.byId.get("3001");
  const combined = context.combineParts(loose, sets);
  assert.equal(combined.stock.get(part).get(14), 11);
  assert.equal(combined.total, loose.total + sets.total);
  assert.equal(context.combineParts(combined.loose, sets).stock.get(part).get(14), 11);
  assert.equal(context.combineParts(loose, null).stock.get(part).get(14), 3);
  assert.equal(context.combineParts(null, sets).stock.get(part).get(14), 8);
  assert.equal(context.combineParts(null, null), null);
});

test("invalid set lists and unsafe counts cannot silently replace owned sets", async () => {
  const db = await catalog;
  for (const csv of [
    "",
    "Set,Quantity",
    "Part,Color,Quantity\n3001,Red,1",
    "unknown,2",
    "5899-1,0",
    "5899-1,1.5",
    "5899-1,-1",
    "5899-1,9007199254740991",
    "5899-1,1\n8156-1,",
  ]) {
    assert.throws(() => context.parseOwnedSets([csv], db), csv);
  }
});
