const maxTextLength = 300;
const invalidJsonSuffix = 'is not valid JSON';

const personalDataPatterns: ReadonlyArray<readonly [RegExp, string]> = [
  [/: "[\s\S]*$/, ': [redacted]'],
  [/Value '[\s\S]*?(?:' at |$)/g, 'Value [redacted] at '],
  [/\?\S+/g, '?[redacted]'],
  [/[^\s"'<>(),:;=/]+@[^\s"'<>(),:;=/]+/g, '[redacted]'],
  [/\b\d{9,}\b/g, '[redacted]'],
];

export function redactText(text: string): string {
  if (text.endsWith(invalidJsonSuffix)) return `Body ${invalidJsonSuffix}`;

  return personalDataPatterns.reduce(
    (redacted, [pattern, replacement]) =>
      redacted.replace(pattern, replacement),
    text.slice(0, maxTextLength),
  );
}
