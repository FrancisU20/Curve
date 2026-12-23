const redactedText = '[redacted]';

const personalDataPatterns: ReadonlyArray<readonly [RegExp, string]> = [
  [/"[\s\S]*"(?=.*is not valid JSON)/g, redactedText],
  [/(invalid input [^:]*: )"[\s\S]*"/g, `$1${redactedText}`],
  [/Value '[\s\S]*?' at /g, `Value ${redactedText} at `],
  [/[^\s"'<>(),:;=/]+@[^\s"'<>(),:;=/]+/g, redactedText],
  [/\+?\b\d{9,}\b/g, redactedText],
];

export function redactText(text: string): string {
  return personalDataPatterns.reduce(
    (redacted, [pattern, replacement]) =>
      redacted.replace(pattern, replacement),
    text,
  );
}
