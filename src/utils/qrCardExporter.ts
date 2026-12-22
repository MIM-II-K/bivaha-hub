import type { Invitation } from '../types/invitation';
import {
  buildPrintCardFilename,
  escapeXml,
  formatPrintableUrl,
  getPrintCardPreset,
  getPrintCardSize,
  type PrintCardPresetId,
  type PrintCardSizeId,
  type QrExportMode,
  wrapTextLines,
} from './qrCard';

export interface PrintCardRenderOptions {
  invitation: Invitation;
  targetUrl: string;
  presetId: PrintCardPresetId;
  sizeId: PrintCardSizeId;
  mode: QrExportMode;
  eyebrowText: string;
  footerNote: string;
  showNepali: boolean;
  showDate: boolean;
  showUrlText: boolean;
  showCropMarks: boolean;
  guestName?: string;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function extractInnerSvgContent(svgEl: SVGSVGElement): { viewBox: string; inner: string } {
  const vb = svgEl.getAttribute('viewBox') || `0 0 ${svgEl.getAttribute('width') || 256} ${svgEl.getAttribute('height') || 256}`;
  return {
    viewBox: vb,
    inner: svgEl.innerHTML,
  };
}

export function buildPrintCardSvgString(
  qrSvgEl: SVGSVGElement,
  options: PrintCardRenderOptions,
): string {
  if (options.mode === 'qr-only') {
    const serialized = new XMLSerializer().serializeToString(qrSvgEl);
    return serialized;
  }

  const preset = getPrintCardPreset(options.presetId);
  const size = getPrintCardSize(options.sizeId);
  const { widthPx: W, heightPx: H } = size;
  const isTall = options.sizeId === 'insert-card';
  const isMini = options.sizeId === 'mini-seal';
  const { viewBox: qrViewBox, inner: qrInner } = extractInnerSvgContent(qrSvgEl);

  const outerPad = Math.round(W * 0.055);
  const innerPad = Math.round(W * 0.072);
  const cx = W / 2;

  const eyebrow = options.eyebrowText.trim().toUpperCase();
  const coupleEn = `${options.invitation.couple.partner1.en} & ${options.invitation.couple.partner2.en}`;
  const coupleNe =
    options.showNepali && options.invitation.couple.partner1.ne && options.invitation.couple.partner2.ne
      ? `${options.invitation.couple.partner1.ne} र ${options.invitation.couple.partner2.ne}`
      : '';
  const dateDisplay = options.showDate ? options.invitation.hero.dateDisplay.en : '';
  const guestLabel = options.guestName?.trim() ? `For ${options.guestName.trim()}` : '';
  const shortUrl = options.showUrlText ? formatPrintableUrl(options.targetUrl) : '';
  const footer = options.footerNote.trim();

  const qrBoxSize = isTall ? Math.round(W * 0.54) : isMini ? Math.round(W * 0.54) : Math.round(W * 0.48);
  const qrFramePad = Math.round(qrBoxSize * 0.065);
  const qrFrameSize = qrBoxSize + qrFramePad * 2;
  const qrFrameX = cx - qrFrameSize / 2;
  const qrFrameY = isTall ? Math.round(H * 0.355) : isMini ? Math.round(H * 0.255) : Math.round(H * 0.295);

  const titleLines = wrapTextLines(coupleEn, isMini ? 18 : 22, 2);
  const titleFontSize = isTall ? 56 : isMini ? 32 : 44;
  const titleLineHeight = Math.round(titleFontSize * 1.15);
  const titleStartY = isTall
    ? Math.round(H * 0.21)
    : isMini
      ? Math.round(H * 0.165)
      : Math.round(H * 0.175);

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(coupleEn)} QR Card">`,
  );
  parts.push(`<rect width="${W}" height="${H}" fill="${preset.background}"/>`);

  // Outer & inner hairline stationery frames
  parts.push(
    `<rect x="${outerPad}" y="${outerPad}" width="${W - outerPad * 2}" height="${H - outerPad * 2}" fill="none" stroke="${preset.outerBorder}" stroke-width="${isMini ? 2.5 : 3}"/>`,
  );
  parts.push(
    `<rect x="${innerPad}" y="${innerPad}" width="${W - innerPad * 2}" height="${H - innerPad * 2}" fill="none" stroke="${preset.innerBorder}" stroke-width="1.5"/>`,
  );

  // Subtle crop marks for print shops
  if (options.showCropMarks) {
    const m = Math.round(W * 0.025);
    const len = Math.round(W * 0.022);
    const stroke = preset.secondaryText;
    parts.push(`<g stroke="${stroke}" stroke-width="1.5" opacity="0.55">`);
    parts.push(`<line x1="${m}" y1="${m + len}" x2="${m}" y2="${m}"/><line x1="${m}" y1="${m}" x2="${m + len}" y2="${m}"/>`);
    parts.push(`<line x1="${W - m}" y1="${m + len}" x2="${W - m}" y2="${m}"/><line x1="${W - m}" y1="${m}" x2="${W - m - len}" y2="${m}"/>`);
    parts.push(`<line x1="${m}" y1="${H - m - len}" x2="${m}" y2="${H - m}"/><line x1="${m}" y1="${H - m}" x2="${m + len}" y2="${H - m}"/>`);
    parts.push(`<line x1="${W - m}" y1="${H - m - len}" x2="${W - m}" y2="${H - m}"/><line x1="${W - m}" y1="${H - m}" x2="${W - m - len}" y2="${H - m}"/>`);
    parts.push(`</g>`);
  }

  // Eyebrow
  if (eyebrow && !isMini) {
    parts.push(
      `<text x="${cx}" y="${isTall ? Math.round(H * 0.14) : Math.round(H * 0.118)}" text-anchor="middle" fill="${preset.accentText}" font-family="Inter, Helvetica, Arial, sans-serif" font-size="${isTall ? 20 : 16}" font-weight="600" letter-spacing="4">${escapeXml(eyebrow)}</text>`,
    );
  }

  // Couple Names (EN)
  titleLines.forEach((line, idx) => {
    parts.push(
      `<text x="${cx}" y="${titleStartY + idx * titleLineHeight}" text-anchor="middle" fill="${preset.primaryText}" font-family="Cormorant Garamond, Georgia, serif" font-size="${titleFontSize}" font-weight="600">${escapeXml(line)}</text>`,
    );
  });

  let belowTitleY = titleStartY + titleLines.length * titleLineHeight;

  // Bilingual Nepali names
  if (coupleNe && !isMini) {
    parts.push(
      `<text x="${cx}" y="${belowTitleY + (isTall ? 6 : 2)}" text-anchor="middle" fill="${preset.accentText}" font-family="Noto Serif Devanagari, serif" font-size="${isTall ? 28 : 22}" font-weight="500">${escapeXml(coupleNe)}</text>`,
    );
    belowTitleY += isTall ? 44 : 32;
  }

  // Guest label on tall card
  if (guestLabel && isTall) {
    parts.push(
      `<text x="${cx}" y="${belowTitleY + 4}" text-anchor="middle" fill="${preset.secondaryText}" font-family="Inter, Helvetica, Arial, sans-serif" font-size="22" font-style="italic">${escapeXml(guestLabel)}</text>`,
    );
  }

  // QR backing frame (guarantees high scan contrast)
  parts.push(
    `<rect x="${qrFrameX}" y="${qrFrameY}" width="${qrFrameSize}" height="${qrFrameSize}" rx="${isMini ? 16 : 22}" fill="${preset.qrFrameBg}" stroke="${preset.qrFrameBorder}" stroke-width="2"/>`,
  );

  // Embedded vector QR code
  parts.push(
    `<svg x="${qrFrameX + qrFramePad}" y="${qrFrameY + qrFramePad}" width="${qrBoxSize}" height="${qrBoxSize}" viewBox="${escapeXml(qrViewBox)}">${qrInner}</svg>`,
  );

  // Bottom details
  let bottomY = qrFrameY + qrFrameSize + (isTall ? 68 : isMini ? 44 : 50);

  if (footer && !isMini) {
    parts.push(
      `<text x="${cx}" y="${bottomY}" text-anchor="middle" fill="${preset.primaryText}" font-family="Inter, Helvetica, Arial, sans-serif" font-size="${isTall ? 23 : 18}" font-weight="500">${escapeXml(footer)}</text>`,
    );
    bottomY += isTall ? 42 : 30;
  }

  if (dateDisplay && isTall) {
    parts.push(
      `<text x="${cx}" y="${bottomY}" text-anchor="middle" fill="${preset.secondaryText}" font-family="Inter, Helvetica, Arial, sans-serif" font-size="20" letter-spacing="1.5">${escapeXml(dateDisplay)}</text>`,
    );
    bottomY += 46;
  }

  if (shortUrl) {
    const urlLines = wrapTextLines(shortUrl, isMini ? 28 : 42, 2);
    const urlFontSize = isTall ? 21 : isMini ? 16 : 18;
    urlLines.forEach((line, idx) => {
      parts.push(
        `<text x="${cx}" y="${bottomY + idx * (urlFontSize + 8)}" text-anchor="middle" fill="${preset.accentText}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="${urlFontSize}" font-weight="600">${escapeXml(line)}</text>`,
      );
    });
  }

  if (guestLabel && !isTall && isMini) {
    parts.push(
      `<text x="${cx}" y="${H - outerPad - 22}" text-anchor="middle" fill="${preset.secondaryText}" font-family="Inter, Helvetica, Arial, sans-serif" font-size="14">${escapeXml(guestLabel)}</text>`,
    );
  }

  parts.push('</svg>');
  return parts.join('');
}

export function downloadPrintCardSvg(
  qrSvgEl: SVGSVGElement,
  options: PrintCardRenderOptions,
): string {
  const svgString = buildPrintCardSvgString(qrSvgEl, options);
  const filename = buildPrintCardFilename({
    slug: options.invitation.slug,
    presetId: options.presetId,
    sizeId: options.sizeId,
    mode: options.mode,
    format: 'svg',
    guestName: options.guestName,
  });
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, filename);
  return filename;
}

export function downloadPrintCardPng(
  qrSvgEl: SVGSVGElement,
  options: PrintCardRenderOptions,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const size = getPrintCardSize(options.sizeId);
    const filename = buildPrintCardFilename({
      slug: options.invitation.slug,
      presetId: options.presetId,
      sizeId: options.sizeId,
      mode: options.mode,
      format: 'png',
      guestName: options.guestName,
    });

    const isQrOnly = options.mode === 'qr-only';
    const targetW = isQrOnly ? 1024 : size.widthPx;
    const targetH = isQrOnly ? 1024 : size.heightPx;

    const qrSerialized = new XMLSerializer().serializeToString(qrSvgEl);
    const qrBlob = new Blob([qrSerialized], { type: 'image/svg+xml;charset=utf-8' });
    const qrUrl = URL.createObjectURL(qrBlob);
    const qrImg = new Image();

    qrImg.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(qrUrl);
        reject(new Error('Canvas context unavailable'));
        return;
      }

      if (isQrOnly) {
        const pad = 96;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(qrImg, pad, pad, targetW - pad * 2, targetH - pad * 2);
      } else {
        const preset = getPrintCardPreset(options.presetId);
        const isTall = options.sizeId === 'insert-card';
        const isMini = options.sizeId === 'mini-seal';
        const cx = targetW / 2;
        const outerPad = Math.round(targetW * 0.055);
        const innerPad = Math.round(targetW * 0.072);

        // Background
        ctx.fillStyle = preset.background;
        ctx.fillRect(0, 0, targetW, targetH);

        // Outer border
        ctx.strokeStyle = preset.outerBorder;
        ctx.lineWidth = isMini ? 2.5 : 3;
        ctx.strokeRect(outerPad, outerPad, targetW - outerPad * 2, targetH - outerPad * 2);

        // Inner hairline border
        ctx.strokeStyle = preset.innerBorder;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(innerPad, innerPad, targetW - innerPad * 2, targetH - innerPad * 2);

        // Crop marks
        if (options.showCropMarks) {
          const m = Math.round(targetW * 0.025);
          const len = Math.round(targetW * 0.022);
          ctx.save();
          ctx.strokeStyle = preset.secondaryText;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(m, m + len); ctx.lineTo(m, m); ctx.lineTo(m + len, m);
          ctx.moveTo(targetW - m, m + len); ctx.lineTo(targetW - m, m); ctx.lineTo(targetW - m - len, m);
          ctx.moveTo(m, targetH - m - len); ctx.lineTo(m, targetH - m); ctx.lineTo(m + len, targetH - m);
          ctx.moveTo(targetW - m, targetH - m - len); ctx.lineTo(targetW - m, targetH - m); ctx.lineTo(targetW - m - len, targetH - m);
          ctx.stroke();
          ctx.restore();
        }

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Eyebrow
        const eyebrow = options.eyebrowText.trim().toUpperCase();
        if (eyebrow && !isMini) {
          ctx.fillStyle = preset.accentText;
          ctx.font = `600 ${isTall ? 20 : 16}px Inter, system-ui, sans-serif`;
          ctx.fillText(eyebrow, cx, isTall ? Math.round(targetH * 0.13) : Math.round(targetH * 0.11));
        }

        // Couple names
        const coupleEn = `${options.invitation.couple.partner1.en} & ${options.invitation.couple.partner2.en}`;
        const titleLines = wrapTextLines(coupleEn, isMini ? 18 : 22, 2);
        const titleFontSize = isTall ? 58 : isMini ? 32 : 44;
        const titleLineHeight = Math.round(titleFontSize * 1.16);
        const titleStartY = isTall
          ? Math.round(targetH * 0.2)
          : isMini
            ? Math.round(targetH * 0.15)
            : Math.round(targetH * 0.17);

        ctx.fillStyle = preset.primaryText;
        ctx.font = `600 ${titleFontSize}px "Cormorant Garamond", Georgia, serif`;
        titleLines.forEach((line, idx) => {
          ctx.fillText(line, cx, titleStartY + idx * titleLineHeight);
        });

        let cursorY = titleStartY + titleLines.length * titleLineHeight;

        // Bilingual Nepali names
        const coupleNe =
          options.showNepali && options.invitation.couple.partner1.ne && options.invitation.couple.partner2.ne
            ? `${options.invitation.couple.partner1.ne} र ${options.invitation.couple.partner2.ne}`
            : '';
        if (coupleNe && !isMini) {
          ctx.fillStyle = preset.accentText;
          ctx.font = `500 ${isTall ? 30 : 22}px "Noto Serif Devanagari", serif`;
          ctx.fillText(coupleNe, cx, cursorY + 4);
          cursorY += isTall ? 46 : 32;
        }

        // Optional guest label
        const guestLabel = options.guestName?.trim() ? `For ${options.guestName.trim()}` : '';
        if (guestLabel && isTall) {
          ctx.fillStyle = preset.secondaryText;
          ctx.font = 'italic 23px "Cormorant Garamond", Georgia, serif';
          ctx.fillText(guestLabel, cx, cursorY + 6);
        }

        // QR Frame
        const qrBoxSize = isTall ? Math.round(targetW * 0.54) : Math.round(targetW * 0.48);
        const qrFramePad = Math.round(qrBoxSize * 0.065);
        const qrFrameSize = qrBoxSize + qrFramePad * 2;
        const qrFrameX = cx - qrFrameSize / 2;
        const qrFrameY = isTall ? Math.round(targetH * 0.355) : isMini ? Math.round(targetH * 0.255) : Math.round(targetH * 0.295);
        const radius = isMini ? 16 : 22;

        ctx.fillStyle = preset.qrFrameBg;
        ctx.strokeStyle = preset.qrFrameBorder;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(qrFrameX, qrFrameY, qrFrameSize, qrFrameSize, radius);
        ctx.fill();
        ctx.stroke();

        ctx.drawImage(qrImg, qrFrameX + qrFramePad, qrFrameY + qrFramePad, qrBoxSize, qrBoxSize);

        // Footer caption, date, and printable custom URL
        let bottomY = qrFrameY + qrFrameSize + (isTall ? 68 : isMini ? 44 : 50);

        if (options.footerNote.trim() && !isMini) {
          ctx.fillStyle = preset.primaryText;
          ctx.font = `500 ${isTall ? 23 : 18}px Inter, system-ui, sans-serif`;
          ctx.fillText(options.footerNote.trim(), cx, bottomY);
          bottomY += isTall ? 44 : 30;
        }

        if (options.showDate && options.invitation.hero.dateDisplay.en && isTall) {
          ctx.fillStyle = preset.secondaryText;
          ctx.font = '400 20px Inter, system-ui, sans-serif';
          ctx.fillText(options.invitation.hero.dateDisplay.en, cx, bottomY);
          bottomY += 48;
        }

        if (options.showUrlText) {
          const shortUrl = formatPrintableUrl(options.targetUrl);
          const urlLines = wrapTextLines(shortUrl, isMini ? 28 : 40, 2);
          const urlFontSize = isTall ? 21 : isMini ? 15 : 17;
          ctx.fillStyle = preset.accentText;
          ctx.font = `600 ${urlFontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          urlLines.forEach((line, idx) => {
            ctx.fillText(line, cx, bottomY + idx * (urlFontSize + 9));
          });
        }
      }

      URL.revokeObjectURL(qrUrl);
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('PNG export failed'));
          return;
        }
        triggerDownload(blob, filename);
        resolve(filename);
      }, 'image/png');
    };

    qrImg.onerror = () => {
      URL.revokeObjectURL(qrUrl);
      reject(new Error('Could not render QR image'));
    };

    qrImg.src = qrUrl;
  });
}

export function printCardSheet(
  qrSvgEl: SVGSVGElement,
  options: PrintCardRenderOptions,
): void {
  const svgString = buildPrintCardSvgString(qrSvgEl, options);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  const pageWidthIn = options.sizeId === 'insert-card' ? '4in' : options.sizeId === 'square-card' ? '3.5in' : '2.5in';
  const pageHeightIn = options.sizeId === 'insert-card' ? '6in' : options.sizeId === 'square-card' ? '3.5in' : '2.5in';

  doc.open();
  doc.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeXml(options.invitation.couple.partner1.en)} &amp; ${escapeXml(options.invitation.couple.partner2.en)} — Print QR Card</title>
    <style>
      @page { margin: 0.4in; }
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #ffffff;
      }
      .card-frame {
        width: ${pageWidthIn};
        height: ${pageHeightIn};
        box-shadow: 0 0 0 0.5pt #d6d3d1;
      }
      .card-frame svg {
        width: 100%;
        height: 100%;
        display: block;
      }
    </style>
  </head>
  <body>
    <div class="card-frame">${svgString}</div>
  </body>
</html>`);
  doc.close();

  window.setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => {
      if (iframe.parentNode) {
        document.body.removeChild(iframe);
      }
    }, 1500);
  }, 250);
}
