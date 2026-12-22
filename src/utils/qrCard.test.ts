import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRINT_CARD_PRESETS,
  PRINT_CARD_SIZES,
  buildPrintCardFilename,
  buildQrTargetUrl,
  escapeXml,
  formatPrintableUrl,
  getPrintCardPreset,
  getPrintCardSize,
  wrapTextLines,
} from './qrCard';

describe('qrCard helpers', () => {
  it('builds a clean root custom URL without query parameters', () => {
    const url = buildQrTargetUrl({
      origin: 'https://bivaha-hub.vercel.app/',
      invitation: {
        slug: 'aarav-prisha-patan',
        customDomain: '',
        seo: { cleanRootUrl: true },
      },
    });
    assert.equal(url, 'https://bivaha-hub.vercel.app/aarav-prisha-patan');
  });

  it('builds a legacy /i/ path when cleanRootUrl is disabled', () => {
    const url = buildQrTargetUrl({
      origin: 'https://bivaha-hub.vercel.app',
      invitation: {
        slug: 'aarav-prisha-patan',
        seo: { cleanRootUrl: false },
      },
    });
    assert.equal(url, 'https://bivaha-hub.vercel.app/i/aarav-prisha-patan');
  });

  it('uses custom domain when toggled on and adds guest personalization', () => {
    const url = buildQrTargetUrl({
      origin: 'https://bivaha-hub.vercel.app',
      invitation: {
        slug: 'aarav-prisha-patan',
        customDomain: 'https://aaravprisha.com.np/',
        seo: { cleanRootUrl: true },
      },
      useCustomDomain: true,
      guestName: 'Shrestha Family',
      guestToken: 'shrestha-12ab',
    });
    assert.equal(
      url,
      'https://aaravprisha.com.np?invite=shrestha-12ab&guest=Shrestha+Family',
    );
  });

  it('formats printable URL cleanly without protocol or trailing slash', () => {
    assert.equal(
      formatPrintableUrl('https://bivaha-hub.vercel.app/aarav-prisha-patan/'),
      'bivaha-hub.vercel.app/aarav-prisha-patan',
    );
  });

  it('generates clean kebab-case filenames for card and raw QR exports', () => {
    assert.equal(
      buildPrintCardFilename({
        slug: 'aarav-prisha-patan',
        presetId: 'ivory-crimson',
        sizeId: 'insert-card',
        mode: 'card',
        format: 'png',
      }),
      'aarav-prisha-patan-ivory-crimson-insert-card.png',
    );

    assert.equal(
      buildPrintCardFilename({
        slug: 'aarav-prisha-patan',
        presetId: 'obsidian-gold',
        sizeId: 'square-card',
        mode: 'card',
        format: 'svg',
        guestName: 'Shrestha Family!',
      }),
      'aarav-prisha-patan-shrestha-family-obsidian-gold-square-card.svg',
    );

    assert.equal(
      buildPrintCardFilename({
        slug: 'aarav-prisha-patan',
        presetId: 'minimal-white',
        sizeId: 'mini-seal',
        mode: 'qr-only',
        format: 'svg',
      }),
      'aarav-prisha-patan-qr.svg',
    );
  });

  it('falls back to default preset and size when unknown ids are requested', () => {
    assert.equal(getPrintCardPreset('ivory-crimson').id, PRINT_CARD_PRESETS[0].id);
    assert.equal(getPrintCardSize('insert-card').id, PRINT_CARD_SIZES[0].id);
  });

  it('escapes XML special characters safely for SVG card export', () => {
    assert.equal(
      escapeXml('Aarav & Prisha <"Patan"> \'2027\''),
      'Aarav &amp; Prisha &lt;&quot;Patan&quot;&gt; &apos;2027&apos;',
    );
  });

  it('wraps long titles cleanly into bounded lines', () => {
    const lines = wrapTextLines('Aarav Adhikari & Prisha Shrestha', 20, 2);
    assert.equal(lines.length, 2);
    assert.equal(lines[0], 'Aarav Adhikari &');
    assert.equal(lines[1], 'Prisha Shrestha');
  });
});
