const PHOTO_SIDE = 256;

/** Decupează centrul și îl micșorează. Redesenarea scoate și metadatele, inclusiv locația. */
export async function toSquareJpeg(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PHOTO_SIDE;
  canvas.getContext('2d')!.drawImage(
    image,
    (image.width - side) / 2, (image.height - side) / 2, side, side,
    0, 0, PHOTO_SIDE, PHOTO_SIDE,
  );
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Imaginea nu a putut fi convertită.'))),
      'image/jpeg',
      0.85,
    ),
  );
}
