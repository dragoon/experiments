"use strict";

// Script tags let the catalog work from file:// as well as static hosting.
async function decompress(encoded) {
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream);
}

function normalize(text) {
  return text
    .toLowerCase()
    .replaceAll("×", "x")
    .replace(/(\d)\s*x\s*(?=\d)/g, "$1x")
    .replace(/[^a-z0-9.]+/g, " ")
    .trim()
    .replace(/\btire/g, "tyre")
    .replace(/grey/g, "gray");
}

// Use catalog names rather than RGB so that, for example, Sand Blue stays
// with the blues and transparent pieces are easy to find as a group.
const colorFamilies = [
  ["Neutrals", /Black|White|Gray/i],
  ["Reds & pinks", /Red|Pink|Rose|Salmon|Coral|Magenta|Rust/i],
  ["Oranges & yellows", /Orange|Yellow|Lemon|Curry/i],
  ["Greens", /Green|Lime/i],
  ["Blues & aquas", /Blue|Azure|Turquoise|Aqua|Cyan/i],
  ["Purples", /Purple|Violet|Lavender|Lilac/i],
  ["Browns & tans", /Brown|Tan|Nougat|Buff|Terracotta/i],
];

function colorGroups(variants, colors) {
  const groups = colorFamilies.map(([label]) => ({ label, ids: [] }));
  const transparent = { label: "Transparent", ids: [] };
  const special = { label: "Metallics & special finishes", ids: [] };
  const other = { label: "Other", ids: [] };
  for (const { color } of variants) {
    const name = colors[color][0];
    // Finish takes priority over hue. For solids use the final word,
    // which distinguishes Reddish Brown, Blue Violet and Yellowish Green.
    if (/Trans-|Clear/i.test(name)) transparent.ids.push(color);
    else if (/Chrome|Pearl|Metal|Glitter|Glow|Speckle|Gold|Silver|Copper|Titanium/i.test(name))
      special.ids.push(color);
    else {
      const shade = name.split(/[ -]/).at(-1);
      const family = colorFamilies.findIndex(([, pattern]) => pattern.test(shade));
      (groups[family] ?? other).ids.push(color);
    }
  }
  groups.push(transparent, special, other);
  for (const { ids } of groups) ids.sort((a, b) => colors[a][0].localeCompare(colors[b][0], "en"));
  return groups.filter((group) => group.ids.length);
}

class BrickIndex {
  constructor(data, bytes) {
    this.data = data;
    this.bytes = bytes;
    this.byId = new Map();
    this.colorTerms = Object.entries(data.colors)
      .map(([id, [name]]) => [Number(id), normalize(name)])
      .filter(([, name]) => name)
      .sort((a, b) => b[1].length - a[1].length);
    let offset = 0;
    this.parts = data.parts.map(([id, name, category, variants, aliases]) => {
      const colors = variants.map(([color, image, length]) => {
        const start = offset;
        offset += length;
        return { color, image, start, end: offset };
      });
      // Printed variants usually have a Rebrickable pr number. Some have
      // their own design number and are identified only by their name.
      const printed = /pr\d/i.test(id) || /(?<!\b3d )\bprint(?:s|ed|ing)?\b/i.test(name);
      const part = { id, key: normalize(id), name, category, colors, aliases, text: normalize(name), printed };
      this.byId.set(id.toLowerCase(), part);
      return part;
    });
    if (offset !== bytes.length) throw Error("Mismatched catalog and inventory files");
    const partsPacks = new Set(data.partsPacks);
    this.sets = data.sets.map(([id, name, year, theme, pieces, image], index) => ({
      id,
      name,
      year,
      theme,
      pieces,
      image,
      index,
      partsPack: partsPacks.has(index),
    }));
  }

  // Prefer IDs and exact names. Within each rank the index is in usage order.
  search(input, category = "", limit = 10) {
    let q = normalize(input);
    // Prefer the longest color name, e.g. "dark red" before "red".
    const hint = this.colorTerms.find(([, term]) => q.startsWith(term + " ") || q.endsWith(" " + term));
    if (hint)
      q = q.startsWith(hint[1] + " ") ? q.slice(hint[1].length + 1) : q.slice(0, -hint[1].length - 1);
    const words = q.split(" ");
    const reversed = words.length === 2 ? words[1] + " " + words[0] : null;
    const numeric = /^\d+$/.test(q);
    const element = this.data.elements[q];
    const buckets = [[], [], [], [], []];
    for (const part of this.parts) {
      if (part.printed) continue;
      if (category && part.category !== Number(category)) continue;
      const { id, key, text } = part;
      let rank;
      let color = hint?.[0] ?? null;
      if (key === q) rank = 0;
      else if (element?.[0] === id) {
        if (hint && color !== element[1]) continue;
        rank = 0;
        color = element[1];
      } else if (part.aliases.includes(q) || text === q) rank = 1;
      else if (key.startsWith(q) || text === reversed) rank = 2;
      else if (text.startsWith(q) || text.includes(" " + q + " ") || text.endsWith(" " + q)) rank = 3;
      else if (!numeric && words.every((word) => text.includes(word))) rank = 4;
      else continue;
      if (hint && !part.colors.some((v) => v.color === color)) continue;
      buckets[rank].push({ part, color });
      if (!q && buckets[rank].length === limit) break;
    }
    return buckets.flat().slice(0, limit);
  }

  // Never guess at a partial ID when someone pastes several numbers.
  batch(input) {
    const ids = input
      .trim()
      .toLowerCase()
      .split(/[\s,;]+/)
      .filter(Boolean);
    if (ids.length < 2) return null;
    const rows = [];
    for (const id of ids) {
      const element = this.data.elements[id];
      const direct = this.byId.get(id);
      const part = direct ?? (element && this.byId.get(element[0].toLowerCase()));
      if (!part || part.printed) return null;
      rows.push({ part, color: direct ? null : element[1] });
    }
    return rows;
  }

  // Each color has a list of (inventory ID delta, quantity) pairs.
  each({ start, end }, visit) {
    let i = start;
    const read = () => {
      let n = 0,
        shift = 0,
        byte;
      do {
        byte = this.bytes[i++];
        n |= (byte & 127) << shift;
        shift += 7;
      } while (byte & 128);
      return n;
    };
    let inventory = 0;
    while (i < end) {
      inventory += read();
      visit(inventory, read());
    }
  }

  match(selection) {
    const { mapping } = this.data;
    const viable = new Uint8Array(mapping.length).fill(1);
    const grouped = new Map();
    for (const { part, color, qty } of selection) {
      if (!grouped.has(part)) grouped.set(part, new Map());
      const counts = grouped.get(part);
      counts.set(color, (counts.get(color) || 0) + qty);
    }
    for (const [part, counts] of grouped) {
      // Specific colors must meet their own minima. The total reserves those
      // pieces so that an "Any color" row cannot reuse the same physical piece.
      const total = new Uint32Array(mapping.length);
      const required = [...counts.values()].reduce((a, b) => a + b, 0);
      const neededColors = counts.size - Number(counts.has(null));
      const satisfied = new Uint16Array(mapping.length);
      for (const variant of part.colors) {
        const min = counts.get(variant.color);
        if (!min && !counts.has(null)) continue;
        this.each(variant, (i, qty) => {
          total[i] += qty;
          if (qty >= min) satisfied[i]++;
        });
      }
      for (let i = 0; i < viable.length; i++) {
        if (total[i] < required || satisfied[i] !== neededColors) viable[i] = 0;
      }
    }
    // Collapse versions only after applying every constraint.
    const versions = new Map();
    viable.forEach((ok, i) => {
      if (ok && !versions.has(mapping[i])) versions.set(mapping[i], i);
    });
    return versions;
  }

  // Expand all owned sets in a single pass through the part index. The
  // catalog stores inventory versions in ascending order for each set.
  expandSets(copies) {
    const weights = new Float64Array(this.data.mapping.length);
    this.data.mapping.forEach((index, version, mapping) => {
      if (mapping[version - 1] !== index) weights[version] = copies.get(this.sets[index]) ?? 0;
    });
    const stock = new Map();
    let total = 0;
    for (const part of this.parts) {
      for (const variant of part.colors) {
        let count = 0;
        this.each(variant, (i, qty) => {
          count += weights[i] * qty;
        });
        if (!count) continue;
        total += count;
        if (!Number.isSafeInteger(total)) throw Error("The set quantities are too large.");
        if (!stock.has(part)) stock.set(part, new Map());
        stock.get(part).set(variant.color, count);
      }
    }
    return { stock, total };
  }

  // A collection limits which part numbers we check. For those numbers,
  // every required color counts, even if the collection only has other colors.
  compare(stock) {
    const { mapping } = this.data;
    const have = new Uint32Array(mapping.length);
    const needed = new Uint32Array(mapping.length);
    for (const [part, counts] of stock) {
      for (const variant of part.colors) {
        const available = counts.get(variant.color) ?? 0;
        this.each(variant, (i, qty) => {
          needed[i] += qty;
          have[i] += Math.min(qty, available);
        });
      }
    }

    // Break equal scores by the number of physical pieces matched.
    const compare = (a, b) => have[b] * needed[a] - have[a] * needed[b] || have[b] - have[a];
    function best(minimum = 1, abovePercent = 0) {
      const versions = new Map();
      mapping.forEach((set, i) => {
        if (!have[i] || have[i] < minimum) return;
        // Compare before rounding the percentage for the set card.
        if ((100 * have[i]) / needed[i] <= abovePercent) return;
        const previous = versions.get(set);
        if (previous === undefined || compare(i, previous) < 0) versions.set(set, i);
      });
      return versions;
    }
    return { have, needed, compare, best };
  }

  contents(part, version) {
    const matches = [];
    for (const variant of part.colors) {
      this.each(variant, (i, qty) => {
        if (i === version) matches.push({ ...variant, qty });
      });
    }
    return matches;
  }

  inventory(version) {
    const rows = [];
    for (const part of this.parts) {
      for (const { color, qty } of this.contents(part, version)) rows.push({ part, color, qty });
    }
    return rows.sort((a, b) => b.qty - a.qty);
  }
}
