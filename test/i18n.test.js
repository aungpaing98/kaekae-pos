import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { t, tServer } from '../public/js/i18n.js';
import { serverMessages, text } from '../public/js/my.js';

const root = path.join(import.meta.dirname, '..');
const read = (dir, ext) =>
  readdirSync(path.join(root, dir))
    .filter((name) => name.endsWith(ext))
    .map((name) => [name, readFileSync(path.join(root, dir, name), 'utf8')]);

const unescape = (s) => s.replaceAll('&amp;', '&');
const braces = (s) => (s.match(/\{\w+\}/g) ?? []).sort();

test('every phrase on the pages has a Burmese version', () => {
  const missing = [];
  for (const [file, html] of read('public', '.html')) {
    const body = html.slice(html.indexOf('<body')).replace(/<script[\s\S]*?<\/script>/g, '');
    const phrases = [
      ...[...body.matchAll(/>([^<]+)</g)].map((m) => m[1]),
      ...[...body.matchAll(/(?:placeholder|title|aria-label)="([^"]+)"/g)].map((m) => m[1]),
      /<title>(.*?) · /.exec(html)[1],
    ].map((s) => unescape(s).trim().replace(/\s+/g, ' '));
    for (const phrase of phrases) {
      const skip = !/[a-z]/i.test(phrase) || ['ကဲကဲ POS', 'English', '0 Ks'].includes(phrase);
      if (!skip && !text[phrase]) missing.push(`${file}: ${phrase}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('every phrase in the scripts has a Burmese version', () => {
  const missing = [];
  let found = 0;
  for (const [file, js] of read('public/js', '.js')) {
    for (const [, , phrase] of js.matchAll(/\bt\(\s*(['"])((?:(?!\1).)+)\1/g)) {
      found += 1;
      if (!text[phrase]) missing.push(`${file}: ${phrase}`);
    }
  }
  assert.ok(found > 60, `only found ${found} phrases`);
  assert.deepEqual(missing, []);
});

test('every server message has a Burmese version', () => {
  const missing = [];
  for (const [file, js] of read('src', '.js')) {
    const messages = [...js.matchAll(/(?:HttpError\(\s*\d+,\s*|error: )(['`])((?:(?!\1).)+)\1/g)].map((m) => m[2]);
    for (const message of messages) {
      const sample = message.replace(/\$\{bound\}/, '').replace(/\$\{shortages.*$/, 'A: 1 left, 2 ordered').replace(/\$\{[^}]*\}/g, '7');
      if (tServer(sample, 'my') === sample) missing.push(`${file}: ${message}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('translations keep the same {details} as the English', () => {
  for (const [english, burmese] of [...Object.entries(text), ...Object.entries(serverMessages)]) {
    assert.deepEqual(braces(burmese), braces(english), english);
  }
});

test('fills in details, including inside server messages', () => {
  assert.equal(t('{n} left', { n: 5 }, 'my'), 'လက်ကျန် 5');
  assert.equal(t('{n} left', { n: 5 }, 'en'), '5 left');
  assert.equal(tServer('Price must be a whole number of at least 0', 'my'), 'ဈေးနှုန်း သည် အနည်းဆုံး 0 ရှိသော ကိန်းပြည့် ဖြစ်ရမည်');
  assert.equal(
    tServer('Not enough stock. Beef: 2 left, 3 ordered; Pork: 0 left, 1 ordered', 'my'),
    'လက်ကျန် မလုံလောက်ပါ။ Beef: လက်ကျန် 2၊ မှာယူ 3၊ Pork: လက်ကျန် 0၊ မှာယူ 1',
  );
  assert.equal(tServer('Product not found', 'en'), 'Product not found');
});
