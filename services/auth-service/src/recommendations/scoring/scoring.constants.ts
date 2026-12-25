/**
 * Параметры подсчёта рекомендаций (workspace `docs/plan/04-recommendations.md`).
 * Меняются только вместе с алгоритмом и таблицей приёмочных кейсов в 04:
 * эталонные числа таблицы посчитаны ровно с этими значениями.
 */

/** Базовые веса компонентов оценки (шаг 2), сумма — 100. */
export const SPECIAL_GROUP_BONUS = 10;

export const WEIGHTS = {
  sport: 35,
  level: 20,
  role: 15,
  distance: 15,
  time: 10,
  spots: 3,
  trust: 2,
} as const;

/** Уровень: штраф за ступень сложнее своего уровня и легче своего. */
export const LEVEL_UP_PENALTY = 0.6;
export const LEVEL_DOWN_PENALTY = 0.3;
/** Вероятности уровней Новичок / Любитель / Опытный, если уровень не указан. */
export const UNKNOWN_LEVEL_WEIGHTS = [0.6, 0.3, 0.1] as const;
/** Нижняя граница `f_ур` для «Подходит новичкам» и для чужого вида спорта. */
export const BEGINNER_LEVEL_FLOOR = 0.75;

/** Расстояние: `h = max(MIN_DISTANCE_HALF_KM, R_эфф / 2)`. */
export const MIN_DISTANCE_HALF_KM = 2;
/** `f_расст` онлайн-мероприятия. */
export const ONLINE_DISTANCE_FACTOR = 0.67;
/** Офлайн дальше `HARD_DISTANCE_FACTOR · R_эфф` не показывается. */
export const HARD_DISTANCE_FACTOR = 2;
/** Причина «N км от вас» — при `f_расст` не меньше этого значения. */
export const DISTANCE_REASON_MIN = 0.5;
/** Причина «… — вам удобно» — при `f_время` не меньше этого значения. */
export const TIME_REASON_MIN = 0.5;
/** Причины «Вы занимаетесь» и про уровень — при `m_вид` не меньше этого значения. */
export const SPORT_REASON_MIN = 0.5;
/** Причина «Осталось N мест» — при `spotsLeft` от 1 до этого значения. */
export const URGENT_SPOTS_MAX = 2;

/** Отказы: полураспад, окно учёта и насыщение `m = max(0, 1 − (E / s)²)`. */
export const FEEDBACK_HALF_LIFE_DAYS = 21;
export const FEEDBACK_WINDOW_DAYS = 90;
export const FEEDBACK_SATURATION = 1.7;
/** `too_far`: `R_эфф = R · max(TOO_FAR_MIN_SHARE, TOO_FAR_BASE^E)`. */
export const TOO_FAR_BASE = 0.85;
export const TOO_FAR_MIN_SHARE = 0.5;

/** Множитель, если места только в листе ожидания (`spotsLeft = 0`). */
export const WAITLIST_MULTIPLIER = 0.8;
/** «Понравилось» / «Не понравилось» по виду спорта или организатору (P2). */
export const LIKED_MULTIPLIER = 1.05;
export const DISLIKED_MULTIPLIER = 0.85;
export const MAX_SCORE = 100;

/** Выдача (шаг 4). */
export const SCORE_THRESHOLD = 20;
export const DIVERSITY_DECAY = 0.85;
export const MAX_SAME_SPORT_RUN = 3;
export const SAME_SPORT_RUN_WINDOW = 10;
export const MAX_REASONS = 3;
export const DEFAULT_LIMIT = 10;
export const MAX_LIMIT = 50;

/** Холодный старт: `S₀ = 40·[новичкам] + 25·2^(−Δt/72) + 20·f_расст + 15·популярность`. */
export const COLD_START_WEIGHTS = {
  beginner: 40,
  soon: 25,
  distance: 20,
  popular: 15,
} as const;
export const COLD_START_SOON_HALF_LIFE_HOURS = 72;
/** Причина «Скоро» — начало в ближайшие N часов. */
export const COLD_START_SOON_HOURS = 48;
/** Причина «Популярно» — не меньше N участников. */
export const COLD_START_POPULAR_MIN = 5;
export const DEFAULT_RADIUS_KM = 10;

/** Без геолокации — центр Москвы. */
export const MOSCOW_CENTER = { lat: 55.755826, lng: 37.6173 } as const;
/** Москва живёт в UTC+3 без перехода на летнее время. */
export const MOSCOW_UTC_OFFSET_MINUTES = 180;
/** Длительность мероприятия без `endsAt` и длительности из шаблона. */
export const DEFAULT_DURATION_MINUTES = 60;
