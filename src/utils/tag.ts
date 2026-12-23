export function tagInk(hex: string): string {
  const channels = [1, 3, 5].map((offset) =>
    Number.parseInt(hex.slice(offset, offset + 2), 16) / 255,
  );
  const linear = channels.map((channel) =>
    channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4,
  );
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  const darkInkContrast = (luminance + 0.05) / 0.05;
  const lightInkContrast = 1.05 / (luminance + 0.05);
  return darkInkContrast >= lightInkContrast ? '#111111' : '#FFFFFF';
}
