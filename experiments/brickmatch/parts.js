"use strict";

// Read quoted fields (including newlines and escaped quotes) without keeping
// extra columns such as descriptions and notes in browser storage.
function* csvRows(text) {
  text = text.trim();
  const separator = text.match(/[,;\t]/)?.[0] ?? ",";
  let row = [],
    field = "",
    quoted = false,
    closed = false;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? "\n";
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (c === separator || c === "\n" || c === "\r") {
      row.push(field.trim());
      field = "";
      closed = false;
      if (c !== separator) {
        if (row.some(Boolean)) yield row;
        row = [];
      }
    } else if (c === '"' && !field.trim() && !closed) {
      quoted = true;
    } else if ((closed && !/\s/.test(c)) || c === '"') {
      throw Error("Check the quotation marks in your CSV.");
    } else field += c;
  }
  if (quoted) throw Error("Missing closing quote in your CSV.");
}

function csvColumns(text, aliases) {
  const rows = csvRows(text);
  const first = rows.next().value;
  if (!first) throw Error("The CSV is empty.");
  const headers = first.map((s) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .replace("colour", "color"),
  );
  const columns = aliases.map((names) => names.map((name) => headers.indexOf(name)).find((i) => i >= 0));
  return { first, rows, columns };
}

const quantityHeaders = ["quantity", "qty", "count"];
const partHeaders = ["partnum", "partnumber", "partid", "partno", "part"];
const colorHeaders = ["colorid", "color", "colorname"];
const setHeaders = ["setnum", "setnumber", "setno", "setid", "set", "number"];

// Route by contents. Browser file pickers can report a CSV as plain text.
function importKind(text) {
  if (/^\s*[\[{]/.test(text)) return "backup";
  const { first, columns: [part, color, set] } = csvColumns(text, [partHeaders, colorHeaders, setHeaders]);
  if (part !== undefined || color !== undefined) return "loose";
  if (set !== undefined || first.length <= 2) return "sets";
  return "loose";
}

function parseCollectionImport(texts, db, existing) {
  const kinds = new Set(texts.map(importKind));
  if (kinds.size !== 1) throw Error("Import set lists, loose parts and backups separately.");
  const [source] = kinds;
  if (source === "sets") {
    return { source, data: combineParts(existing?.loose, parseOwnedSets(texts, db)) };
  }
  if (texts.length !== 1) throw Error("Choose one parts CSV or one JSON backup at a time.");
  if (source === "backup") return { source, text: texts[0].trim() };
  return { source, data: combineParts(parseParts(texts[0], db), existing?.sets) };
}

function parseParts(text, db) {
  const { first, rows, columns } = csvColumns(text, [partHeaders, colorHeaders, quantityHeaders]);
  const hasHeader = columns.some((i) => i !== undefined);
  if ((hasHeader && columns.includes(undefined)) || (!hasHeader && first.length !== 3))
    throw Error("Use three columns named Part, Color and Quantity.");

  const colorKey = (s) =>
    s
      .toLowerCase()
      .replace(/grey/g, "gray")
      .replace(/[^a-z0-9]/g, "");
  const colors = new Map(Object.entries(db.data.colors).map(([id, [name]]) => [colorKey(name), +id]));
  const stock = new Map();
  let total = 0,
    skipped = 0,
    line = 1;
  const examples = new Set();
  function add(id, shade, count) {
    if (!id || !shade || !/^\d+$/.test(count) || !Number.isSafeInteger(total + Number(count)))
      throw Error(`Row ${line} needs a part number, a color and a whole, non-negative quantity.`);
    const qty = Number(count);
    if (!qty) return;
    const part = db.byId.get(id.toLowerCase());
    const color = /^-?\d+$/.test(shade) ? Number(shade) : colors.get(colorKey(shade));
    if (!part || !Object.hasOwn(db.data.colors, color)) {
      skipped++;
      if (examples.size < 3) examples.add(!part ? "#" + id : shade);
      return;
    }
    if (!stock.has(part)) stock.set(part, new Map());
    const counts = stock.get(part);
    counts.set(color, (counts.get(color) ?? 0) + qty);
    total += qty;
  }
  if (!hasHeader) add(...first);
  for (const row of rows) {
    line++;
    if (row.length !== first.length) throw Error(`Check the number of columns in row ${line}.`);
    add(...(hasHeader ? columns.map((i) => row[i]) : row));
  }
  if (!total) throw Error("No matching parts. Check the part numbers, colors and quantities.");
  return { stock, total, skipped, examples: [...examples] };
}

// Part IDs in the catalog are alphanumeric with optional dots, dashes and
// underscores. Store a compact, canonical CSV, independent of saved sets.
const partsKey = "brickmatch-parts";
const ownedSetsKey = "brickmatch-owned-sets";
function saveParts(stock, storage = window.localStorage) {
  const rows = ["Part,Color,Quantity"];
  for (const [part, counts] of stock) {
    for (const [color, qty] of counts) rows.push(`${part.id},${color},${qty}`);
  }
  storage.setItem(partsKey, rows.join("\n"));
}

// Treat the selected files as one snapshot. Each import replaces just the
// owned-set list, so repeating an export can't add the same stock twice.
function parseOwnedSets(files, db) {
  const catalog = new Map(db.sets.map((set) => [set.id.toLowerCase(), set]));
  const copies = new Map();
  const unknown = new Set();
  let count = 0;
  for (const text of files) {
    const { first, rows, columns } = csvColumns(text, [
      setHeaders,
      [...quantityHeaders, "owned", "quantityowned"],
    ]);
    let [idColumn, qtyColumn] = columns;
    const headerless = idColumn === undefined;
    if (headerless) {
      if (qtyColumn !== undefined || first.length > 2)
        throw Error("Choose a set list with Set Number and Quantity columns.");
      idColumn = 0;
      if (first.length === 2) qtyColumn = 1;
    }
    function add(row, line) {
      const id = row[idColumn]?.replace(/^#/, "").toLowerCase();
      const quantity = qtyColumn === undefined ? "1" : row[qtyColumn];
      if (
        row.length !== first.length ||
        !id ||
        !/^\d+$/.test(quantity) ||
        !Number.isSafeInteger(+quantity)
      )
        throw Error(`Check the set number and whole, non-negative quantity in row ${line}.`);
      if (!+quantity) return;
      const set = catalog.get(id) ?? (/^\d+$/.test(id) ? catalog.get(id + "-1") : undefined);
      if (!set) {
        unknown.add(row[idColumn]);
        return;
      }
      copies.set(set, (copies.get(set) ?? 0) + Number(quantity));
      count += Number(quantity);
    }
    let line = 1;
    if (headerless) add(first, line);
    for (const row of rows) add(row, ++line);
  }
  if (!copies.size) throw Error("No sets found. Check your set numbers and quantities.");
  return { copies, count, unknown: [...unknown], ...db.expandSets(copies) };
}

function saveOwnedSets(copies, storage = window.localStorage) {
  const rows = ["Set,Quantity"];
  for (const [set, qty] of copies) rows.push(`${set.id},${qty}`);
  storage.setItem(ownedSetsKey, rows.join("\n"));
}

function combineParts(loose, sets) {
  if (!loose && !sets) return null;
  const total = (loose?.total ?? 0) + (sets?.total ?? 0);
  if (!Number.isSafeInteger(total)) throw Error("The combined quantities are too large.");
  if (!loose || !sets) return { loose, sets, total, stock: (loose ?? sets).stock };

  // Leave both sources untouched so previewing or cancelling is reversible.
  const stock = new Map(loose.stock);
  for (const [part, colors] of sets.stock) {
    const counts = new Map(stock.get(part));
    for (const [color, qty] of colors) counts.set(color, (counts.get(color) ?? 0) + qty);
    stock.set(part, counts);
  }
  return { loose, sets, total, stock };
}
