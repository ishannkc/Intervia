export const formatLevelText = (text: string): string => {
  if (!text) return '';

  const formatted = text
    .toLowerCase()
    .split(/[\s-]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  // ends techstack with "level"
  const levelRegex = /\blevel\s*$/i;
  if (!levelRegex.test(formatted)) {
    return `${formatted} Level`;
  }
  return formatted;
};
