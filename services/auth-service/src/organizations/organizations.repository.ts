import { Page, PageRequest } from "../common/pagination";
import { OrganizationStatus } from "./organization-status.enum";
import { Organization } from "./organization.entity";

export interface NewOrganization {
  accountId: number;
  name: string;
  description: string;
  city: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  sportIds: number[];
}

export interface OrganizationChanges {
  name?: string;
  description?: string;
  city?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  website?: string | null;
  status?: OrganizationStatus;
  rejectionReason?: string | null;
  reviewedByUserId?: number | null;
  reviewedAt?: Date | null;
  sportIds?: number[];
}

export interface PublicOrganizationFilter extends PageRequest {
  search?: string;
  sportId?: number;
}

export interface AdminOrganizationFilter extends PageRequest {
  status?: OrganizationStatus;
  search?: string;
}

export interface FindOrganizationOptions {
  forUpdate?: boolean;
}

/**
 * Хранилище профилей организаций. Все методы чтения возвращают профиль с
 * загруженными `sports`, `account` и `reviewedBy`. `forUpdate` блокирует
 * строку до конца транзакции и допустим только внутри неё.
 */
export interface OrganizationsRepository {
  findById(
    id: number,
    options?: FindOrganizationOptions,
  ): Promise<Organization | null>;
  findByAccountId(
    accountId: number,
    options?: FindOrganizationOptions,
  ): Promise<Organization | null>;
  create(data: NewOrganization): Promise<Organization>;
  /** Применяет изменения (`sportIds` заменяет набор видов спорта) и возвращает обновлённый профиль. */
  update(id: number, changes: OrganizationChanges): Promise<Organization>;
  /** Одобренные организации: поиск по названию, фильтр по виду спорта, сортировка по названию. */
  listPublic(filter: PublicOrganizationFilter): Promise<Page<Organization>>;
  /** Все организации: сначала `pending`, затем по дате создания, новые первыми. */
  listForAdmin(filter: AdminOrganizationFilter): Promise<Page<Organization>>;
}

export const ORGANIZATIONS_REPOSITORY = Symbol("ORGANIZATIONS_REPOSITORY");
