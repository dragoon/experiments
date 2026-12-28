import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sheet, characters, columns, rowsPerPage } from './sheet.js';

function write(sheet, text) {
  for (const char of characters(text)) sheet.edit(char);
}

test('wrap at the strike, even within a word', () => {
  const sheet = new Sheet(' '.repeat(columns - 4));
  write(sheet, 'typewriter');
  assert.equal(sheet.text().trimStart(), 'type\nwriter');
  assert.equal(sheet.column, 6);
  assert.equal(new Sheet(sheet.text()).text(), sheet.text());
});

test('save the corrected text even during an automatic return', () => {
  const sheet = new Sheet();
  write(sheet, 'x'.repeat(columns) + 'ab');
  sheet.edit('Backspace');
  sheet.edit('c');
  assert.equal(new Sheet(sheet.text()).text(), 'x'.repeat(columns) + '\nac');
});

test('reverse a wrapped line and erase its last letter in one action', () => {
  const sheet = new Sheet();
  write(sheet, 'a'.repeat(columns));
  assert.equal(sheet.column, 0);
  const action = sheet.edit('Backspace');
  assert.deepEqual(action, { kind: 'erase', erased: 'a', column: columns - 1, reverse: true });
  assert.equal(sheet.text(), 'a'.repeat(columns - 1));
  sheet.edit('b');
  assert.equal(sheet.line, 1);
});

test('manual returns, empty lines and spaces can be removed individually', () => {
  const sheet = new Sheet('A \n\n');
  assert.equal(sheet.edit('Backspace').kind, 'reverse');
  assert.equal(sheet.edit('Backspace').column, 2);
  assert.equal(sheet.edit('Backspace').erased, ' ');
  assert.equal(sheet.text(), 'A');
  sheet.edit('Backspace');
  assert.equal(sheet.edit('Backspace'), undefined);
  assert.ok(sheet.empty);
});

test('accents and multi-codepoint characters each take one strike', () => {
  const sheet = new Sheet();
  write(sheet, 'Zürich e\u0301🌧️');
  assert.equal(sheet.column, 9);
  sheet.edit('Backspace');
  assert.equal(sheet.text(), 'Zürich é');
});

test('manual returns feed a new page and backspace restores the previous page', () => {
  const first = '\n'.repeat(rowsPerPage - 1) + 'last line';
  const sheet = new Sheet(first);
  assert.equal(sheet.page, 0);
  assert.equal(sheet.pageLine, rowsPerPage - 1);
  sheet.edit('\n');
  assert.equal(sheet.page, 1);
  assert.equal(sheet.pageLine, 0);
  assert.deepEqual(sheet.pageRows(), [[]]);
  assert.equal(sheet.pageRows(0).length, rowsPerPage);
  assert.deepEqual(sheet.edit('Backspace'), { kind: 'reverse', column: 9 });
  assert.equal(sheet.text(), first);
  assert.equal(sheet.page, 0);
});

test('filling the last cell wraps and reverses in a single keystroke', () => {
  const sheet = new Sheet();
  write(sheet, 'X'.repeat(columns * rowsPerPage));
  assert.equal(sheet.page, 1);
  assert.equal(sheet.pageLine, 0);
  const restored = new Sheet(sheet.text());
  assert.equal(restored.edit('Backspace').reverse, true);
  assert.equal(restored.page, 0);
  assert.equal(restored.pageLine, rowsPerPage - 1);
  assert.equal(restored.column, columns - 1);
});

test('long existing drafts are paginated without changing their saved text', () => {
  const text = Array.from({ length: rowsPerPage * 2 + 3 }, (_, i) => String(i)).join('\n');
  const sheet = new Sheet(text);
  assert.equal(sheet.page, 2);
  assert.equal(sheet.pageLine, 2);
  assert.equal(sheet.pageRows().length, 3);
  assert.equal(sheet.pageRows(1)[0].join(''), String(rowsPerPage));
  assert.equal(sheet.text(), text);
});
