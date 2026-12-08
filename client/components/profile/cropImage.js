// Turns any photo the user picks into a small square JPEG before it is uploaded: the centre of the picture is
// cropped to a square and scaled to SIZE×SIZE. A 6 MB phone photo becomes ~20 KB, uploads instantly and never
// trips the server's 2 MB limit.
const SIZE = 256;
export const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export class ImageError extends Error {}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new ImageError('That image could not be opened. Try a different file.'));
    };
    img.src = url;
  });
}

export async function cropToSquare(file) {
  if (!ACCEPTED_TYPES.includes(file.type)) throw new ImageError('Use a JPG, PNG or WebP image.');
  if (file.size > MAX_SOURCE_BYTES) throw new ImageError('That image is larger than 10 MB.');

  const img = await loadImage(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  if (side < 32) throw new ImageError('That image is too small. Use one at least 32×32 pixels.');

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; // transparent PNGs get a white background instead of black in the JPEG
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new ImageError('That image could not be processed.'))), 'image/jpeg', 0.88),
  );
}
