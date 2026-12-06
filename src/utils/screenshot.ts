import { toBlob } from 'html-to-image';

export interface CapturedScreenshot {
  file: File;
  url: string;
  width: number;
  height: number;
  mode: 'app' | 'screen';
}

function makeScreenshotFilename(prefix: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(
    now.getHours()
  )}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  return `${prefix}_${stamp}.png`;
}

export async function captureAppViewport(): Promise<CapturedScreenshot> {
  const target = (document.querySelector('.wrap') as HTMLElement) || document.body;
  const bg =
    getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#0f172a';

  const blob = await toBlob(target, {
    backgroundColor: bg,
    pixelRatio: Math.min(2, window.devicePixelRatio || 1.5),
    cacheBust: true,
    filter: (node) => {
      if (node instanceof HTMLElement && node.dataset.screenshotIgnore === '1') {
        return false;
      }
      return true;
    },
  });

  if (!blob) {
    throw new Error('აპის ეკრანის სურათის გადაღება ვერ მოხერხდა.');
  }

  const file = new File([blob], makeScreenshotFilename('screenshot_app'), {
    type: 'image/png',
  });
  const url = URL.createObjectURL(file);

  const dims = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: target.clientWidth, height: target.clientHeight });
    img.src = url;
  });

  return {
    file,
    url,
    width: dims.width,
    height: dims.height,
    mode: 'app',
  };
}

export async function captureDisplayScreen(): Promise<CapturedScreenshot> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
    throw new Error('ბრაუზერს არ აქვს ეკრანის გადაღების (getDisplayMedia) მხარდაჭერა.');
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: 30 },
    audio: false,
  });

  try {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => {
        video
          .play()
          .then(() => resolve())
          .catch(reject);
      };
      video.onerror = () => reject(new Error('ვიდეო ნაკადის ჩატვირთვა ვერ მოხერხდა.'));
    });

    // Small settle delay so compositor delivers the actual frame
    await new Promise((r) => setTimeout(r, 140));

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas კონტექსტი მიუწვდომელია.');

    ctx.drawImage(video, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    );
    if (!blob) throw new Error('სქრინშოთის ფაილი ვერ შეიქმნა.');

    const file = new File([blob], makeScreenshotFilename('screenshot_screen'), {
      type: 'image/png',
    });
    const url = URL.createObjectURL(file);

    return {
      file,
      url,
      width,
      height,
      mode: 'screen',
    };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}
