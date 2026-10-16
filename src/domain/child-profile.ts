export const MAX_CHILD_PHOTO_DATA_URL_LENGTH = 180_000;

/**
 * Validate optional, optimized profile-photo data before it enters persistence.
 * Photos are explicit opt-in; arbitrary URLs and SVG payloads are never accepted.
 */
export function validateChildPhotoDataUrl(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;

  if (
    typeof value !== 'string' ||
    value.length > MAX_CHILD_PHOTO_DATA_URL_LENGTH ||
    !/^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
    throw new Error(
      'A foto deve ser JPG, PNG ou WebP otimizada e ter no máximo 130 KB. Remova a foto ou escolha outra imagem.'
    );
  }

  return value;
}
