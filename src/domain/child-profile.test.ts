import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_CHILD_PHOTO_DATA_URL_LENGTH, validateChildPhotoDataUrl } from './child-profile.ts';

test('allows an omitted photo and an explicit photo removal', () => {
  assert.equal(validateChildPhotoDataUrl(undefined), undefined);
  assert.equal(validateChildPhotoDataUrl(null), undefined);
  assert.equal(validateChildPhotoDataUrl(''), undefined);
});

test('accepts supported base64 raster data URLs', () => {
  const jpeg = 'data:image/jpeg;base64,/9j/2Q==';
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const webp = 'data:image/webp;base64,UklGRg==';
  assert.equal(validateChildPhotoDataUrl(jpeg), jpeg);
  assert.equal(validateChildPhotoDataUrl(png), png);
  assert.equal(validateChildPhotoDataUrl(webp), webp);
});

test('rejects SVG, remote URLs, malformed payloads and unsupported media', () => {
  for (const value of [
    'data:image/svg+xml;base64,PHN2Zz4=',
    'https://example.test/child.jpg',
    '<img src=x onerror=alert(1)>',
    'data:image/jpeg;base64,',
    'data:text/html;base64,PHNjcmlwdD4=',
    42,
    {}
  ]) {
    assert.throws(() => validateChildPhotoDataUrl(value), /A foto deve ser JPG/);
  }
});

test('rejects oversized payloads', () => {
  const oversized = 'data:image/jpeg;base64,' + 'A'.repeat(MAX_CHILD_PHOTO_DATA_URL_LENGTH);
  assert.throws(() => validateChildPhotoDataUrl(oversized), /no máximo 130 KB/);
});
