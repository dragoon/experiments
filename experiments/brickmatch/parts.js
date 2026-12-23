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

function parseParts(text, db) {
  const rows = csvRows(text);
  const first = rows.next().value;
  if (!first) throw Error("The CSV is empty.");
  const headers = first.map((s) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .replace("colour", "color"),
  );
  const columns = [
    ["partnum", "partnumber", "partid", "partno", "part"],
    ["colorid", "color", "colorname"],
    ["quantity", "qty", "count"],
  ].map((names) => names.map((name) => headers.indexOf(name)).find((i) => i >= 0));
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
function saveParts(stock, storage = window.localStorage) {
  const rows = ["Part,Color,Quantity"];
  for (const [part, counts] of stock) {
    for (const [color, qty] of counts) rows.push(`${part.id},${color},${qty}`);
  }
  storage.setItem(partsKey, rows.join("\n"));
}
