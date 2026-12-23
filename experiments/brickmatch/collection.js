"use strict";

class SetCollection {
  constructor(sets, storage = () => window.localStorage) {
    this.catalog = new Map(sets.map((set) => [set.id, set]));
    this.storage = storage;
    // Preserve the original heart bookmarks and their insertion order.
    this.key = "brickmatch-saved";
    this.ids = new Set();
    this.persistent = true;
    this.read();
  }

  read() {
    try {
      const ids = JSON.parse(this.storage().getItem(this.key) ?? "[]");
      if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string")) throw Error();
      this.ids = new Set(ids);
    } catch {
      // Never overwrite a collection that could not be read.
      this.persistent = false;
    }
  }

  write() {
    if (!this.persistent) return;
    try {
      this.storage().setItem(this.key, JSON.stringify([...this.ids]));
    } catch {
      this.persistent = false;
    }
  }

  setSaved(id, on) {
    if (!this.catalog.has(id)) return;
    if (this.persistent) this.read();
    if (on) this.ids.add(id);
    else this.ids.delete(id);
    this.write();
  }

  get rows() {
    return [...this.ids]
      .reverse()
      .map((id) => this.catalog.get(id))
      .filter(Boolean);
  }

  backup() {
    const sets = [...this.ids].map((id) => {
      const { name, year, pieces } = this.catalog.get(id) || {};
      return { id, name, year, pieces };
    });
    return JSON.stringify({ format: "brickmatch-sets", version: 1, sets }, null, 2);
  }

  restore(text) {
    const data = JSON.parse(text);
    if (
      data?.format !== "brickmatch-sets" ||
      data.version !== 1 ||
      !Array.isArray(data.sets) ||
      data.sets.some((item) => typeof item?.id !== "string" || !item.id)
    ) {
      throw Error("Invalid BrickMatch backup");
    }
    // Accept only catalog IDs. Display names and photos come from the local index.
    if (this.persistent) this.read();
    const before = this.ids.size;
    let unavailable = 0;
    for (const id of new Set(data.sets.map((item) => item.id))) {
      if (this.catalog.has(id)) this.ids.add(id);
      else unavailable++;
    }
    const added = this.ids.size - before;
    if (added) this.write();
    return { added, unavailable };
  }
}
