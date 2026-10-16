export const MAX_CHILD_PHOTO_DATA_URL_LENGTH = 174_000;
export const MAX_CHILD_PHOTO_DIMENSION = 512;

const PHOTO_DATA_URL_PATTERN = /^data:image\\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/;
const BASE64_PAYLOAD_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

function getJpegDimensions(base64: string): { width: number; height: number } | null {
  try {
    // Browser and supported Node runtimes provide atob. Decode only this already
    // bounded (~130 KB) payload so the dimensions are checked at the server edge.
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;

    let offset = 2;
    while (offset < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset += 1;
        continue;
      }

      while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
      if (offset >= bytes.length) return null;
      const marker = bytes[offset];
      offset += 1;

      // End-of-image, start-of-scan, and standalone markers have no length field.
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 1 >= bytes.length) return null;

      const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
      if (segmentLength < 2 || offset + segmentLength > bytes.length) return null;

      const isStartOfFrame =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);

      if (isStartOfFrame) {
        if (segmentLength < 8) return null;
        const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
        const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
        if (width < 1 || height < 1) return null;
        return { width, height };
      }

      offset += segmentLength;
    }
  } catch {
    return null;
  }

  return null;
}

/** Narrowly validate optimized JPEG data URLs before rendering or persistence. */
export function isValidChildPhotoDataUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > MAX_CHILD_PHOTO_DATA_URL_LENGTH) {
    return false;
  }

  const match = PHOTO_DATA_URL_PATTERN.exec(value);
  if (!match) return false;

  const payload = match[1];
  if (payload.length === 0 || payload.length % 4 !== 0 || !BASE64_PAYLOAD_PATTERN.test(payload)) {
    return false;
  }

  const dimensions = getJpegDimensions(payload);
  return Boolean(dimensions
    && dimensions.width <= MAX_CHILD_PHOTO_DIMENSION
    && dimensions.height <= MAX_CHILD_PHOTO_DIMENSION);
}

/**
 * Validate optional, optimized profile-photo data before it enters persistence.
 * The parent dashboard converts selected JPEG/PNG/WebP files into a small JPEG.
 * SVG, arbitrary URLs, malformed image payloads and oversized dimensions are rejected.
 */
export function validateChildPhotoDataUrl(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;

  if (!isValidChildPhotoDataUrl(value)) {
    throw new Error(
      'A foto deve ser JPG otimizada, ter até 130 KB e dimensões máximas de 512 × 512 pixels. Escolha outra imagem.'
    );
  }

  return value;
}
