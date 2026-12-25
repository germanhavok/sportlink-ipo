/** Варианты «Как далеко готовы ехать?», км. */
export const SEARCH_RADIUS_OPTIONS_KM = [2, 5, 10, 20] as const;

/** Радиус, который сервер отдаёт, пока участник его не выбрал. */
export const DEFAULT_SEARCH_RADIUS_KM = 10;

export const formatSearchRadius = (km: number): string => `До ${km} км`;

/** Варианты для выбора; радиус вне списка (задан раньше другим способом) остаётся среди вариантов, чтобы не потеряться. */
export const getSearchRadiusOptions = (currentKm?: number | null): number[] => {
  const options: number[] = [...SEARCH_RADIUS_OPTIONS_KM];
  if (currentKm != null && !options.includes(currentKm)) {
    options.push(currentKm);
  }

  return options.sort((a, b) => a - b);
};
