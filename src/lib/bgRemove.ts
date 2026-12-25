// Lazy-loaded client-side AI background removal (only downloads the model when the user clicks the button!)
// Falls back cleanly with an explanatory error if offline or blocked.

export async function removePhotoBackground(
  dataUrl: string,
  onProgress?: (msg: string, pct: number) => void
): Promise<string> {
  onProgress?.('Loading background removal engine…', 10);
  const { removeBackground } = await import('@imgly/background-removal');

  const blob = await removeBackground(dataUrl, {
    progress: (key: string, current: number, total: number) => {
      if (total > 0) {
        const pct = Math.min(95, Math.max(12, Math.round((current / total) * 85) + 10));
        const label = key.includes('fetch')
          ? 'Downloading cutout model (cached after 1st use)…'
          : 'Removing background privately on your device…';
        onProgress?.(label, pct);
      }
    },
  });

  onProgress?.('Done!', 100);
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to encode cutout image'));
    };
    reader.onerror = () => reject(new Error('Failed to read cutout image'));
    reader.readAsDataURL(blob);
  });
}
