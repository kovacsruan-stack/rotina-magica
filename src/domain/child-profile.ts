export const MAX_CHILD_PHOTO_DATA_URL_LENGTH = 174_000;

const PHOTO_DATA_URL_PATTERN = /^data:image\/(?:jpeg|webp|png);base64,([A-Za-z0-9+/]+={0,2})$/;
const BASE64_PAYLOAD_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

/** Narrowly validate optimized raster data URLs before rendering or persistence. */
export function isValidChildPhotoDataUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > MAX_CHILD_PHOTO_DATA_URL_LENGTH) {
    return false;
  }

  const match = PHOTO_DATA_URL_PATTERN.exec(value);
  if (!match) return false;
  const payload = match[1];
  return payload.length > 0 && payload.length % 4 === 0 && BASE64_PAYLOAD_PATTERN.test(payload);
}

/**
 * Validate optional, optimized profile-photo data before it enters persistence.
 * Photos are explicit opt-in; arbitrary URLs and SVG payloads are never accepted.
 */
export function validateChildPhotoDataUrl(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;

  if (!isValidChildPhotoDataUrl(value)) {
    throw new Error(
      'A foto deve ser JPG, PNG ou WebP otimizada e ter no máximo 130 KB. Remova a foto ou escolha outra imagem.'
    );
  }

  return value;
}
