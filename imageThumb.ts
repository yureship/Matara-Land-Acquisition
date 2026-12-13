export async function compressBlobToTinyThumbnail(
  blob: Blob,
  maxDimension = 220,
  quality = 0.45
): Promise<string | undefined> {
  if (!blob.type.startsWith('image/')) return undefined;
  return new Promise<string | undefined>((resolve) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          URL.revokeObjectURL(objectUrl);
          resolve(undefined);
          return;
        }
        const scale = Math.min(1, maxDimension / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(undefined);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl.length <= 11500 ? dataUrl : undefined);
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(undefined);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(undefined);
    };
    img.src = objectUrl;
  });
}

export async function compressBytesToTinyThumbnail(
  bytes: Uint8Array,
  mimeType: string,
  filename: string
): Promise<string | undefined> {
  const lower = filename.toLowerCase();
  const resolvedMime =
    mimeType.startsWith('image/')
      ? mimeType
      : /\.(jpe?g)$/.test(lower)
        ? 'image/jpeg'
        : /\.png$/.test(lower)
          ? 'image/png'
          : /\.webp$/.test(lower)
            ? 'image/webp'
            : '';
  if (!resolvedMime) return undefined;
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: resolvedMime });
  return compressBlobToTinyThumbnail(blob);
}

export async function compressFileToLetterheadImage(
  file: File,
  maxChars = 42000
): Promise<string | undefined> {
  if (!file.type.startsWith('image/')) return undefined;
  return new Promise<string | undefined>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          URL.revokeObjectURL(objectUrl);
          resolve(undefined);
          return;
        }
        const widths = [1100, 900, 720, 560];
        const qualities = [0.75, 0.58, 0.42];
        for (const maxW of widths) {
          const scale = Math.min(1, maxW / w);
          const targetW = Math.max(1, Math.round(w * scale));
          const targetH = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          for (const q of qualities) {
            const out = canvas.toDataURL('image/jpeg', q);
            if (out.length <= maxChars) {
              URL.revokeObjectURL(objectUrl);
              resolve(out);
              return;
            }
          }
        }
        URL.revokeObjectURL(objectUrl);
        resolve(undefined);
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(undefined);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(undefined);
    };
    img.src = objectUrl;
  });
}

