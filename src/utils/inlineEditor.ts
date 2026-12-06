import type React from 'react';
import type { InlineElementOverride, SiteConfig } from '../types';

export function getInlineOverride(
  siteConfig: SiteConfig | undefined,
  id: string
): InlineElementOverride | undefined {
  return siteConfig?.inlineElements?.[id];
}

export function getInlineText(
  siteConfig: SiteConfig | undefined,
  id: string,
  fallback: string
): string {
  const txt = siteConfig?.inlineElements?.[id]?.text;
  return typeof txt === 'string' && txt.length > 0 ? txt : fallback;
}

export function getInlineStyle(
  siteConfig: SiteConfig | undefined,
  id: string
): React.CSSProperties {
  const ov = siteConfig?.inlineElements?.[id];
  if (!ov) return {};
  const style: React.CSSProperties = {};
  if (ov.color) style.color = ov.color;
  if (ov.bg) style.backgroundColor = ov.bg;
  if (ov.borderColor) style.borderColor = ov.borderColor;
  if (ov.fontSizePx && ov.fontSizePx > 0) style.fontSize = `${ov.fontSizePx}px`;
  if (typeof ov.paddingPx === 'number' && ov.paddingPx >= 0) style.padding = `${ov.paddingPx}px`;
  if (typeof ov.fontWeight === 'number' && ov.fontWeight >= 400) style.fontWeight = ov.fontWeight;
  if (typeof ov.radiusPx === 'number' && ov.radiusPx >= 0) style.borderRadius = `${ov.radiusPx}px`;
  if (ov.hidden) style.display = 'none';
  return style;
}
