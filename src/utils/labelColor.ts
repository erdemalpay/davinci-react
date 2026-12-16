const DARK_TEXT = "#111827";
const LIGHT_TEXT = "#ffffff";
const FALLBACK_BACKGROUND = "#e5e7eb";
// Above this luminance white text gets hard to read (contrast below ~2.6).
const LIGHT_BACKGROUND_LUMINANCE = 0.35;

// WCAG relative luminance (0 black, 1 white) of a #rgb / #rrggbb / #rrggbbaa
// color; undefined for anything else.
const getLuminance = (color: string): number | undefined => {
  const hex = color.trim().replace(/^#/, "");
  if (!/^([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(hex)) return undefined;
  const full = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
  const [r, g, b] = [0, 2, 4].map((start) => {
    const channel = parseInt(full.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const getLabelTextColor = (backgroundColor?: string): string => {
  if (!backgroundColor) return DARK_TEXT;
  const luminance = getLuminance(backgroundColor);
  return luminance !== undefined && luminance > LIGHT_BACKGROUND_LUMINANCE
    ? DARK_TEXT
    : LIGHT_TEXT;
};

// Style of a label whose background is picked in the panel: the text turns
// dark on light colors, and a label without a color gets a light gray one.
export const getLabelStyle = (backgroundColor?: string) => ({
  backgroundColor: backgroundColor || FALLBACK_BACKGROUND,
  color: getLabelTextColor(backgroundColor),
});
