import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CHILD_PHOTO_DATA_URL_LENGTH,
  MAX_CHILD_PHOTO_DIMENSION,
  validateChildPhotoDataUrl
} from './child-profile.ts';

function jpegDataUrl(width = 360, height = 360): string {
  // Minimal JPEG byte stream with a valid SOF0 header; no image body is needed
  // for the dimension-validation unit tests.
  const segment = Buffer.from([
    0xff, 0xd8,             // SOI
    0xff, 0xc0, 0x00, 0x11, // SOF0 marker and 17-byte segment
    0x08,                   // precision
    (height >> 8) & 0xff, height & 0xff,
    (width >> 8) & 0xff, width & 0xff,
    0x03,                   // number of components
    0x01, 0x11, 0x00,
    0x02, 0x11, 0x01,
    0x03, 0x11, 0x01,
    0xff, 0xd9              // EOI
  ]);
  return `data:image/jpeg;base64,${segment.toString('base64')}`;
}

test('allows an omitted photo and an explicit photo removal', () => {
  assert.equal(validateChildPhotoDataUrl(undefined), undefined);
  assert.equal(validateChildPhotoDataUrl(null), undefined);
  assert.equal(validateChildPhotoDataUrl(''), undefined);
});

test('accepts bounded JPEGs and preserves the supplied data URL', () => {
  const jpeg = jpegDataUrl(360, 280);
  assert.equal(validateChildPhotoDataUrl(jpeg), jpeg);
});

test('rejects SVG, remote URLs, unsupported data URL types and malformed payloads', () => {
  for (const value of [
    'data:image/svg+xml;base64,PHN2Zz4=',
    'https://example.test/child.jpg',
    '<img src=x onerror=alert(1)>',
    'data:image/jpeg;base64,',
    'data:image/png;base64,iVBORw0KGgo=',
    'data:image/webp;base64,UklGRg==',
    'data:text/html;base64,PHNjcmlwdD4=',
    'data:image/jpeg;base64,not-valid-base64',
    42,
    {}
  ]) {
    assert.throws(() => validateChildPhotoDataUrl(value), /A foto deve ser JPG/);
  }
});

test('rejects oversized data URLs', () => {
  const oversized = `data:image/jpeg;base64,${'A'.repeat(MAX_CHILD_PHOTO_DATA_URL_LENGTH)}`;
  assert.throws(() => validateChildPhotoDataUrl(oversized), /até 130 KB/);
});

test('rejects image dimensions above the allowed maximum', () => {
  assert.throws(
    () => validateChildPhotoDataUrl(jpegDataUrl(MAX_CHILD_PHOTO_DIMENSION + 1, 360)),
    /dimensões máximas/
  );
  assert.throws(
    () => validateChildPhotoDataUrl(jpegDataUrl(360, MAX_CHILD_PHOTO_DIMENSION + 1)),
    /dimensões máximas/
  );
});

test('rejects payloads without a JPEG frame header', () => {
  const invalidJpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64')}`;
  assert.throws(() => validateChildPhotoDataUrl(invalidJpeg), /dimensões máximas/);
});
