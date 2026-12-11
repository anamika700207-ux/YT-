const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska']);
const ALLOWED_AUDIO_TYPES = new Set(['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/mp4', 'audio/aac']);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB

export function validateImageFile(file: File, lang: 'en' | 'bn' = 'en'): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return lang === 'bn'
      ? `"${file.name}" সমর্থিত ছবির ফরম্যাট নয়। অনুগ্রহ করে JPG, PNG বা WebP দিন।`
      : `"${file.name}" is not a supported image format. Please use JPG, PNG, or WebP.`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    return lang === 'bn'
      ? `"${file.name}" ১০ MB-এর বেশি (${mb} MB)। মোবাইলের জন্য ছোট ছবি দিন।`
      : `"${file.name}" exceeds the 10 MB limit (${mb} MB). Use a smaller image to keep mobile RAM fast.`;
  }
  return null;
}

export function validateVideoFile(file: File, lang: 'en' | 'bn' = 'en'): string | null {
  if (!ALLOWED_VIDEO_TYPES.has(file.type) && !file.name.match(/\.(mp4|webm|mov|mkv)$/i)) {
    return lang === 'bn'
      ? `"${file.name}" সমর্থিত ভিডিও ফরম্যাট নয়। MP4, WebM বা MOV দিন।`
      : `"${file.name}" is not a supported video format. Please upload MP4, WebM, or MOV.`;
  }
  if (file.size > MAX_VIDEO_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    return lang === 'bn'
      ? `"${file.name}" ১০০ MB-এর বেশি (${mb} MB)।`
      : `"${file.name}" exceeds 100 MB (${mb} MB). Please use clips under 100 MB for mobile browser editing.`;
  }
  return null;
}

export function validateAudioFile(file: File, lang: 'en' | 'bn' = 'en'): string | null {
  if (!ALLOWED_AUDIO_TYPES.has(file.type) && !file.name.match(/\.(mp3|wav|ogg|m4a|aac|webm)$/i)) {
    return lang === 'bn'
      ? `"${file.name}" সমর্থিত অডিও ফরম্যাট নয়। MP3, WAV বা OGG দিন।`
      : `"${file.name}" is not a supported audio format. Please use MP3, WAV, or OGG.`;
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return lang === 'bn'
      ? `"${file.name}" অডিও ফাইল ২৫ MB-এর বেশি।`
      : `"${file.name}" audio file exceeds 25 MB.`;
  }
  return null;
}

export function readAndOptimizeImage(file: File, maxDimension = 1440): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        if (scale >= 1) {
          resolve(dataUrl);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
