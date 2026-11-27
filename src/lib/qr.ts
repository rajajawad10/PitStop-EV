import QRCode from "qrcode";

export function chargerScanUrl(code: string, base?: string): string {
  const origin =
    base ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
  return `${origin.replace(/\/$/, "")}/c/${encodeURIComponent(code.toUpperCase())}`;
}

export async function qrDataUrl(
  text: string,
  opts?: { width?: number; margin?: number }
): Promise<string> {
  return QRCode.toDataURL(text, {
    width: opts?.width ?? 512,
    margin: opts?.margin ?? 2,
    errorCorrectionLevel: "H",
    color: { dark: "#050505", light: "#FFFFFF" },
  });
}

export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, {
    type: "svg",
    margin: 2,
    errorCorrectionLevel: "H",
    color: { dark: "#050505", light: "#FFFFFF" },
  });
}

/** Draw a print-ready Pitstop EV Club charger sticker (1080×1350). */
export async function renderStickerCanvas(
  chargerCode: string,
  opts?: { baseUrl?: string }
): Promise<HTMLCanvasElement> {
  try {
    if (document.fonts?.load) {
      await Promise.all([
        document.fonts.load("900 64px Orbitron"),
        document.fonts.load("700 28px Orbitron"),
        document.fonts.load("900 92px Orbitron"),
      ]);
    }
  } catch {
    /* fall back to system fonts */
  }

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  // Outer racing border
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 16;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Accent strip
  ctx.fillStyle = "#0A9D00";
  ctx.fillRect(24, 24, W - 48, 18);

  // Logo box
  const logoSize = 110;
  const logoX = W / 2 - 200;
  const logoY = 70;
  ctx.fillStyle = "#050505";
  ctx.fillRect(logoX, logoY, logoSize, logoSize);
  ctx.strokeStyle = "#39FF14";
  ctx.lineWidth = 4;
  ctx.strokeRect(logoX, logoY, logoSize, logoSize);

  // Lightning bolt
  ctx.fillStyle = "#39FF14";
  ctx.beginPath();
  ctx.moveTo(logoX + 62, logoY + 16);
  ctx.lineTo(logoX + 28, logoY + 62);
  ctx.lineTo(logoX + 50, logoY + 62);
  ctx.lineTo(logoX + 42, logoY + 96);
  ctx.lineTo(logoX + 82, logoY + 46);
  ctx.lineTo(logoX + 60, logoY + 46);
  ctx.closePath();
  ctx.fill();

  // Wordmark
  ctx.fillStyle = "#0A9D00";
  ctx.font = "italic 900 64px Orbitron, sans-serif";
  ctx.fillText("PITSTOP", logoX + logoSize + 24, logoY + 58);
  ctx.fillStyle = "#111111";
  ctx.font = "500 22px Orbitron, sans-serif";
  ctx.fillText("E V   C L U B", logoX + logoSize + 24, logoY + 92);

  // Checkered flag bar
  const flagY = 210;
  const cell = 28;
  for (let x = 48; x < W - 48; x += cell) {
    for (let row = 0; row < 2; row++) {
      const on = ((Math.floor(x / cell) + row) % 2) === 0;
      ctx.fillStyle = on ? "#111111" : "#FFFFFF";
      ctx.fillRect(x, flagY + row * cell, cell, cell);
    }
  }
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 2;
  ctx.strokeRect(48, flagY, W - 96, cell * 2);

  // Charger code
  ctx.fillStyle = "#111111";
  ctx.font = "900 92px Orbitron, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(chargerCode.toUpperCase(), W / 2, 380);
  ctx.textAlign = "left";

  // QR
  const url = chargerScanUrl(chargerCode, opts?.baseUrl);
  const qr = await qrDataUrl(url, { width: 640, margin: 1 });
  const img = await loadImage(qr);
  const qrSize = 620;
  const qrX = (W - qrSize) / 2;
  const qrY = 430;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32);
  ctx.strokeStyle = "#0A9D00";
  ctx.lineWidth = 8;
  ctx.strokeRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32);
  ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

  // CTA
  ctx.fillStyle = "#0A9D00";
  ctx.fillRect(80, 1120, W - 160, 90);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 28px Orbitron, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SCAN TO CHECK IN & TRACK CHARGING", W / 2, 1176);

  // Footer URL
  ctx.fillStyle = "#555555";
  ctx.font = "400 20px system-ui, sans-serif";
  ctx.fillText(url, W / 2, 1270);
  ctx.textAlign = "left";

  return canvas;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string) {
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = filename;
  a.click();
}

export async function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob failed"))), "image/png");
  });
}
