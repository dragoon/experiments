import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sheet, characters, columns } from './sheet.js';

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
