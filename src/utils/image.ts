export function isImageValue(value: string): boolean {
  return (
    value.startsWith('data:image/') ||
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('/')
  );
}

export function compressImageFile(
  file: File,
  options: {
    maxSize: number;
    quality: number;
    squareCrop?: boolean;
    mimeType?: 'image/jpeg' | 'image/png';
  }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File không phải ảnh hợp lệ.'));
      img.onload = () => {
        const { maxSize, quality, squareCrop, mimeType = 'image/jpeg' } = options;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        let dw = img.width;
        let dh = img.height;

        if (squareCrop) {
          const side = Math.min(img.width, img.height);
          sx = Math.floor((img.width - side) / 2);
          sy = Math.floor((img.height - side) / 2);
          sw = side;
          sh = side;
          const target = Math.min(side, maxSize);
          dw = target;
          dh = target;
        } else {
          const largest = Math.max(img.width, img.height);
          if (largest > maxSize) {
            const scale = maxSize / largest;
            dw = Math.round(img.width * scale);
            dh = Math.round(img.height * scale);
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = dw;
        canvas.height = dh;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh.'));
          return;
        }

        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
        resolve(canvas.toDataURL(mimeType, quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
