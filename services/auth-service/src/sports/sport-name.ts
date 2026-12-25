/**
 * Приводит название вида спорта к виду для отображения: Unicode NFC,
 * обрезка краёв и схлопывание пробелов. Регистр сохраняется.
 */
export function cleanSportName(name: string): string {
  return name.normalize("NFC").trim().replace(/\s+/g, " ");
}

/**
 * Возвращает ключ уникальности вида спорта: очищенное название в нижнем
 * регистре с заменой `ё` на `е`. «  Настольный   ТЕННИС » и «настольный
 * теннис» дают один ключ.
 */
export function normalizeSportName(name: string): string {
  return cleanSportName(name).toLowerCase().replace(/ё/g, "е");
}
