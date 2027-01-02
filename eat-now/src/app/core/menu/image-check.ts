/** Item photos: only what the file store accepts, and only a file that really is a picture. */
export const ITEM_IMAGE_TYPES = 'image/jpeg,image/png,image/webp';

export async function isItemImage(file: File): Promise<boolean> {
  if (!ITEM_IMAGE_TYPES.split(',').includes(file.type) || file.size > 2 * 1024 * 1024) return false;
  try {
    (await createImageBitmap(file)).close(); // a text file renamed to .jpg does not decode
    return true;
  } catch {
    return false;
  }
}
