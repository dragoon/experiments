// Both the animated machine and the saved sheet consume the same ordered edits.
export const columns = 60;
export const rowsPerPage = 39;
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function characters(text) {
  return Array.from(segmenter.segment(text.normalize('NFC')), part => part.segment);
}

export class Sheet {
  constructor(text = '') {
    this.rows = text.split('\n').map(characters);
    if (this.rows.some(row => row.length > columns) || this.column === columns) {
      throw new Error('Invalid sheet dimensions');
    }
  }

  get line() { return this.rows.length - 1; }
  get page() { return Math.floor(this.line / rowsPerPage); }
  get pageLine() { return this.line % rowsPerPage; }
  get column() { return this.rows.at(-1).length; }
  get empty() { return !this.line && !this.column; }

  pageRows(page = this.page) {
    return this.rows.slice(page * rowsPerPage, (page + 1) * rowsPerPage);
  }

  edit(key) {
    const row = this.rows.at(-1);
    if (key === 'Backspace') {
      if (this.empty) return;
      const reverse = !row.length;
      if (reverse) {
        this.rows.pop();
        if (this.column < columns) return { kind: 'reverse', column: this.column };
      }
      const erased = this.rows.at(-1).pop();
      return { kind: 'erase', column: this.column, erased, reverse };
    }
    if (key === '\n') {
      this.rows.push([]);
      return { kind: 'return', column: row.length };
    }
    row.push(key);
    if (row.length === columns) this.rows.push([]);
    return { kind: 'print', column: row.length - 1, key };
  }

  text() {
    return this.rows.map(row => row.join('')).join('\n');
  }
}
