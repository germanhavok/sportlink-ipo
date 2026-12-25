import { ActivityFormat } from "../events/activity-format";
import { Sport } from "./sport.entity";
import { SportTemplate } from "./sport-template";
import { Page, PageRequest } from "../common/pagination";
import { AdminCustomSportDto } from "./dto/admin-custom-sport.dto";

export interface AdminCustomSportsFilter extends PageRequest {
  search?: string;
}

export interface NewSport {
  name: string;
  normalizedName: string;
  createdByUserId: number | null;
  defaultFormat?: ActivityFormat;
  template?: Partial<SportTemplate>;
}

export interface FindOrCreateSportResult {
  sport: Sport;
  created: boolean;
}

/**
 * Хранилище справочника видов спорта. Списки отсортированы: сначала
 * системные, затем по названию.
 */
export interface SportsRepository {
  listCustomForAdmin(
    filter: AdminCustomSportsFilter,
  ): Promise<Page<AdminCustomSportDto>>;
  convertCustom(id: number, changes: SportChanges): Promise<Sport>;
  linkCustom(id: number, sportId: number): Promise<void>;
  /** Возвращает виды спорта, нормализованное название которых содержит `normalizedSearch`. */
  listCatalog(normalizedSearch?: string): Promise<Sport[]>;
  findCatalogById(id: number): Promise<Sport | null>;
  listCustom(normalizedSearch?: string): Promise<Sport[]>;
  findById(id: number): Promise<Sport | null>;
  findOrCreateCustom(name: string, userId: number): Promise<Sport>;
  updateVersioned(
    id: number,
    expectedVersion: number,
    changes: SportChanges,
  ): Promise<Sport>;
  deleteVersioned(id: number, expectedVersion: number): Promise<void>;
  /** Находит вид по нормализованному названию или создаёт его; устойчиво к гонке вставок. */
  findOrCreateCatalog(data: NewSport): Promise<FindOrCreateSportResult>;
}

export interface SportChanges {
  isPopular?: boolean;
  template?: Partial<SportTemplate>;
  name?: string;
  normalizedName?: string;
  defaultFormat?: ActivityFormat;
}

export const SPORTS_REPOSITORY = Symbol("SPORTS_REPOSITORY");
