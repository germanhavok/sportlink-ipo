import { ApiException } from "../common/api-exception";
import {
  InterestChanges,
  ProfileChanges,
  ProfilesRepository,
  SportInterestView,
} from "../profiles/profiles.repository";
import { UserProfile } from "../profiles/user-profile.entity";
import { UserSportInterest } from "../profiles/user-sport-interest.entity";
import { normalizeRanges } from "../profiles/weekly-time-ranges";
import type { InMemoryStore } from "./in-memory-persistence";

/** Повторяет upsert профиля и интересов без БД, включая проверку внешних ключей. */
export class InMemoryProfilesRepository implements ProfilesRepository {
  constructor(private readonly store: InMemoryStore) {}

  async findProfile(userId: number): Promise<UserProfile | null> {
    const profile = this.store.state.userProfiles.find(
      (item) => item.userId === userId,
    );
    return profile ? structuredClone(profile) : null;
  }

  /** Повторяет defaults и частичный upsert профиля, сохраняя явный отказ от напоминаний. */
  async saveProfile(
    userId: number,
    changes: ProfileChanges,
    now: Date,
  ): Promise<UserProfile> {
    if (!this.store.state.users.some((user) => user.id === userId)) {
      throw new Error(`FK: пользователь ${userId} не найден`);
    }
    let profile = this.store.state.userProfiles.find(
      (item) => item.userId === userId,
    );
    if (!profile) {
      profile = {
        userId,
        isPublic: false,
        searchRadiusKm: null,
        preferredTimeRanges: [],
        preferredSpecialGroupIds: [],
        onboardingCompletedAt: null,
        eventReminder24hEnabled: true,
        eventReminder1hEnabled: true,
        updatedAt: now,
      };
      this.store.state.userProfiles.push(profile);
    }
    if (changes.preferredSpecialGroupIds !== undefined) {
      profile.preferredSpecialGroupIds = [...changes.preferredSpecialGroupIds];
    }
    if (changes.isPublic !== undefined) profile.isPublic = changes.isPublic;
    if (changes.searchRadiusKm !== undefined) {
      profile.searchRadiusKm = changes.searchRadiusKm;
    }
    if (changes.preferredTimeRanges !== undefined) {
      profile.preferredTimeRanges = normalizeRanges(
        changes.preferredTimeRanges,
      );
    }
    if (changes.eventReminder24hEnabled !== undefined) {
      profile.eventReminder24hEnabled = changes.eventReminder24hEnabled;
    }
    if (changes.eventReminder1hEnabled !== undefined) {
      profile.eventReminder1hEnabled = changes.eventReminder1hEnabled;
    }
    if (changes.onboardingCompleted === true) {
      profile.onboardingCompletedAt ??= now;
    } else if (changes.onboardingCompleted === false) {
      profile.onboardingCompletedAt = null;
    }
    profile.updatedAt = now;
    return structuredClone(profile);
  }

  async listInterests(userId: number): Promise<SportInterestView[]> {
    return this.store.state.userSportInterests
      .filter((interest) => interest.userId === userId)
      .flatMap((interest) => {
        const sport = this.store.state.sports.find(
          (item) => item.id === interest.sportId,
        );
        if (!sport) {
          throw new Error(`Вид спорта ${interest.sportId} не найден`);
        }
        if (!sport.isAdminDefined) {
          return [];
        }
        return {
          sport: { id: sport.id, name: sport.name },
          level: interest.level,
          roleCodes: [...interest.roleCodes],
        };
      })
      .sort(
        (a, b) =>
          a.sport.name.localeCompare(b.sport.name, "ru") ||
          a.sport.id - b.sport.id,
      );
  }

  async saveInterest(
    userId: number,
    sportId: number,
    changes: InterestChanges,
  ): Promise<void> {
    if (!this.store.state.sports.some((sport) => sport.id === sportId)) {
      throw ApiException.notFound("Вид спорта не найден");
    }
    const existing = this.store.state.userSportInterests.find(
      (item) => item.userId === userId && item.sportId === sportId,
    );
    if (!existing) {
      const interest: UserSportInterest = {
        userId,
        sportId,
        level: changes.level ?? null,
        roleCodes: [...(changes.roleCodes ?? [])],
      };
      this.store.state.userSportInterests.push(interest);
      return;
    }
    if (changes.level !== undefined) {
      existing.level = changes.level;
    }
    if (changes.roleCodes !== undefined) {
      existing.roleCodes = [...changes.roleCodes];
    }
  }

  async deleteInterest(userId: number, sportId: number): Promise<void> {
    this.store.state.userSportInterests =
      this.store.state.userSportInterests.filter(
        (item) => !(item.userId === userId && item.sportId === sportId),
      );
  }
}
