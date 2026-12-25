export type IPluralForms = readonly [one: string, few: string, many: string];

/** Подбирает форму слова по числу: 1 человек, 2 человека, 5 человек. */
export const pluralRu = (count: number, [one, few, many]: IPluralForms): string => {
  const abs = Math.abs(Math.trunc(count));
  const lastTwo = abs % 100;
  const last = abs % 10;
  if (lastTwo >= 11 && lastTwo <= 14) {
    return many;
  }
  if (last === 1) {
    return one;
  }
  return last >= 2 && last <= 4 ? few : many;
};
