const types = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };

function mime(file) {
  return types[file.split('.').at(-1).toLowerCase()];
}

function encode(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(reader.result.split(',')[1]), { once: true });
    reader.addEventListener('error', () => reject(new Error('The image could not be read.')), { once: true });
    reader.readAsDataURL(blob);
  });
}

async function replacement(image, target, type) {
  const scale = Math.max(target.naturalWidth / image.width, target.naturalHeight / image.height);
  const canvas = document.createElement('canvas');
  canvas.width = target.naturalWidth;
  canvas.height = target.naturalHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image conversion is unavailable.');
  const width = image.width * scale;
  const height = image.height * scale;
  context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => {
    if (blob?.type === type) resolve(blob);
    else reject(new Error('This browser cannot encode the existing image format.'));
  }, type, 0.88));
}

export async function prepareImage(upload, file, variants, original, base, maxBytes) {
  if (!Object.values(types).includes(upload.type)) throw new Error('Choose a PNG, JPEG, WebP or GIF.');
  if (upload.size > maxBytes * 4) throw new Error('Choose a smaller source image.');
  const bitmap = await createImageBitmap(upload);
  try {
    const targets = [{ file, url: original }, ...variants.map((variant) => ({
      ...variant, url: new URL(variant.url, base).href,
    }))];
    return await Promise.all(targets.map(async (target) => {
      const type = mime(target.file);
      const image = new Image();
      image.src = target.url;
      await image.decode();
      if (type === 'image/gif' && (upload.type !== type ||
          image.naturalWidth !== bitmap.width || image.naturalHeight !== bitmap.height)) {
        throw new Error(`Choose a GIF that is ${image.naturalWidth} × ${image.naturalHeight} pixels.`);
      }
      const blob = type === 'image/gif' ? upload : await replacement(bitmap, image, type);
      if (blob.size > maxBytes) throw new Error('The replacement is larger than the image upload limit.');
      return { file: target.file, contents: await encode(blob), blob };
    }));
  } finally {
    bitmap.close();
  }
}
