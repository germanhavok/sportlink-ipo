import { SportInterestView } from "../profiles/profiles.repository";
import { FeaturedStatus } from "./user-public-profile.entity";

export interface PublicProfileRecord {
  userId: number;
  name: string;
  isPublic: boolean;
  featuredOptIn: boolean;
  showUpcoming: boolean;
  bio: string;
  quote: string;
  photoMime: string | null;
  photoEventId: number | null;
  featuredStatus: FeaturedStatus;
  moderationReason: string | null;
  updatedAt: Date | null;
}

export interface PublicProfileChanges {
  isPublic?: boolean;
  featuredOptIn?: boolean;
  showUpcoming?: boolean;
  bio?: string;
  quote?: string;
  photo?: { data: Buffer; mime: string; eventId: number } | null;
}

export interface PublicProfileEvent {
  id: number;
  title: string;
  startsAt: string;
  endsAt: string | null;
  sport: { id: number; name: string };
}

export interface PublicProfileHistory {
  interests: SportInterestView[];
  pastEventsCount: number;
  recentEvents: PublicProfileEvent[];
  upcomingEvents: PublicProfileEvent[];
}

export interface FeaturedPersonRecord {
  profile: PublicProfileRecord;
  interests: SportInterestView[];
  pastEventsCount: number;
  commonSport: boolean;
  sameLevel: boolean;
  convenientTime: boolean;
  sharedMeetingOrOrganizer: boolean;
}

export interface PublicProfilesRepository {
  find(userId: number): Promise<PublicProfileRecord | null>;
  update(
    userId: number,
    changes: PublicProfileChanges,
    now: Date,
  ): Promise<PublicProfileRecord>;
  findPublicPhoto(
    userId: number,
  ): Promise<{ data: Buffer; mime: string } | null>;
  history(
    userId: number,
    showUpcoming: boolean,
    now: Date,
  ): Promise<PublicProfileHistory>;
  featured(
    viewerId: number | undefined,
    limit: number,
    now: Date,
  ): Promise<FeaturedPersonRecord[]>;
  list(
    status: FeaturedStatus,
    page: number,
    limit: number,
  ): Promise<{ items: PublicProfileRecord[]; total: number }>;
  moderate(
    userId: number,
    status: FeaturedStatus.Approved | FeaturedStatus.Hidden,
    reason: string | null,
    now: Date,
  ): Promise<PublicProfileRecord>;
}

export const PUBLIC_PROFILES_REPOSITORY = Symbol("PUBLIC_PROFILES_REPOSITORY");

/** Создаёт непубличные значения по умолчанию без записи в хранилище. */
export function emptyPublicProfile(
  userId: number,
  name: string,
): PublicProfileRecord {
  return {
    userId,
    name,
    isPublic: false,
    featuredOptIn: false,
    showUpcoming: false,
    bio: "",
    quote: "",
    photoMime: null,
    photoEventId: null,
    featuredStatus: FeaturedStatus.None,
    moderationReason: null,
    updatedAt: null,
  };
}

/** Применяет независимые согласия и возвращает изменённый контент на повторную модерацию. */
export function applyPublicProfileChanges(
  current: PublicProfileRecord,
  changes: PublicProfileChanges,
  now: Date,
): PublicProfileRecord {
  const next = { ...current, updatedAt: now };
  for (const field of [
    "isPublic",
    "featuredOptIn",
    "showUpcoming",
    "bio",
    "quote",
  ] as const) {
    if (changes[field] !== undefined)
      Object.assign(next, { [field]: changes[field] });
  }
  if (changes.photo !== undefined) {
    next.photoMime = changes.photo?.mime ?? null;
    next.photoEventId = changes.photo?.eventId ?? null;
  }
  const contentChanged =
    (changes.bio !== undefined && changes.bio !== current.bio) ||
    (changes.quote !== undefined && changes.quote !== current.quote) ||
    changes.photo !== undefined;
  if (!next.featuredOptIn) {
    next.featuredStatus = FeaturedStatus.None;
    next.moderationReason = null;
  } else if (!current.featuredOptIn || contentChanged) {
    next.featuredStatus = FeaturedStatus.Pending;
    next.moderationReason = null;
  }
  return next;
}

export interface FeaturedReason {
  code: string;
  text: string;
}

/** Считает подбор людей по весам 40/25/20/15, раскрывая не больше трёх общих причин. */
export function scoreFeaturedPerson(person: FeaturedPersonRecord): {
  score: number;
  reasons: FeaturedReason[];
} {
  const matches: [boolean, number, string, string][] = [
    [person.commonSport, 40, "sport", "У вас есть общие виды спорта"],
    [person.sameLevel, 25, "level", "У вас похожий уровень подготовки"],
    [person.convenientTime, 20, "time", "Вам удобно заниматься в одно время"],
    [
      person.sharedMeetingOrOrganizer,
      15,
      "history",
      "Вы встречались на мероприятиях или выбираете одного организатора",
    ],
  ];
  return {
    score: matches.reduce(
      (sum, [matched, weight]) => sum + (matched ? weight : 0),
      0,
    ),
    reasons: matches
      .filter(([matched]) => matched)
      .slice(0, 3)
      .map(([, , code, text]) => ({ code, text })),
  };
}
