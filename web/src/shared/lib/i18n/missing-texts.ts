type Dictionary = Record<string, string>;

// Names every text that one of the languages lacks: "ru: nav.home".
export function missingTexts(dictionaries: Record<string, Dictionary>) {
  const keys = new Set(Object.values(dictionaries).flatMap(Object.keys));
  const problems: string[] = [];

  for (const key of keys) {
    for (const [locale, texts] of Object.entries(dictionaries)) {
      if (!texts[key]?.trim()) problems.push(`${locale}: ${key}`);
    }
  }

  return problems;
}
