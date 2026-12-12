import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSafeExamBrowser, sebVersion } from './src/engine/seb.ts';

const chrome = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

test('an ordinary browser is not Safe Exam Browser', () => {
  assert.equal(isSafeExamBrowser({ navigator: { userAgent: chrome } }), false);
  assert.equal(isSafeExamBrowser({}), false);
  assert.equal(isSafeExamBrowser(undefined), false);
  assert.equal(sebVersion({ navigator: { userAgent: chrome } }), null);
});

test('SEB is recognised by its user agent suffix', () => {
  const host = { navigator: { userAgent: `${chrome} SEB/3.7.3` } };
  assert.equal(isSafeExamBrowser(host), true);
  assert.equal(sebVersion(host), '3.7.3');
});

test('SEB is recognised by its JavaScript API', () => {
  const host = { navigator: { userAgent: chrome }, SafeExamBrowser: { version: 'SEB_macOS_3.7.3' } };
  assert.equal(isSafeExamBrowser(host), true);
  assert.equal(sebVersion(host), '3.7.3');
});

test('words that merely contain "SEB" do not count', () => {
  assert.equal(isSafeExamBrowser({ navigator: { userAgent: `${chrome} WEBSEB/1.0` } }), false);
  assert.equal(isSafeExamBrowser({ navigator: { userAgent: `${chrome} SEB/` } }), false);
});
