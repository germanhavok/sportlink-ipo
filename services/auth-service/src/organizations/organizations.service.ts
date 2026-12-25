import { Inject, Injectable } from "@nestjs/common";
import { ApiException } from "../common/api-exception";
import { Clock, CLOCK } from "../common/clock";
import { emptyToNull } from "../common/optional-text";
import { toPageRequest } from "../common/pagination";
import { normalizeSearch } from "../common/search";
import {
  TRANSACTION_RUNNER,
  TransactionRunner,
} from "../persistence/transaction-runner";
import { resolveSportSelection } from "../sports/sport-selection";
import {
  AdminOrganizationListDto,
  PublicOrganizationListDto,
} from "./dto/organization-list.dto";
import {
  AdminListOrganizationsQueryDto,
  ListPublicOrganizationsQueryDto,
} from "./dto/organization-queries.dto";
import {
  AdminOrganizationDto,
  OrganizationDto,
  PublicOrganizationDto,
} from "./dto/organization.dto";
import { UpdateOrganizationDto } from "./dto/update-organization.dto";
import { OrganizationStatus } from "./organization-status.enum";
import { notifyOrganizationApplication } from "./notify-organization-application";
import { Organization } from "./organization.entity";
import {
  approveTransition,
  rejectTransition,
  resubmitTransition,
} from "./organization-transitions";
import {
  OrganizationChanges,
  ORGANIZATIONS_REPOSITORY,
  OrganizationsRepository,
} from "./organizations.repository";

export const ORGANIZATION_NOT_FOUND_MESSAGE = "Организация не найдена";
export const OWN_ORGANIZATION_NOT_FOUND_MESSAGE =
  "Профиль организации не найден";

/**
 * Сценарии профилей организаций: просмотр и правка владельцем, публичный
 * каталог одобренных и модерация администратором. Изменения статуса и
 * профиля выполняются в транзакции с блокировкой строки, чтобы решение
 * администратора и правка владельца не перетёрли друг друга.
 */
@Injectable()
export class OrganizationsService {
  constructor(
    @Inject(ORGANIZATIONS_REPOSITORY)
    private readonly organizations: OrganizationsRepository,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactions: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * Возвращает профиль организации её владельцу в любом статусе.
   *
   * @throws ApiException 404, если у аккаунта нет профиля
   */
  async getMine(accountId: number): Promise<OrganizationDto> {
    const organization = await this.organizations.findByAccountId(accountId);
    if (!organization) {
      throw ApiException.notFound(OWN_ORGANIZATION_NOT_FOUND_MESSAGE);
    }
    return OrganizationDto.fromEntity(organization);
  }

  /**
   * Применяет частичную правку профиля. `sportIds` заменяет набор видов
   * спорта, `newSportNames` добавляет к нему (к текущему набору, если
   * `sportIds` не передан). Правка отклонённого профиля отправляет его на
   * повторную модерацию (`pending`) и сохраняет уведомления администраторам в той же транзакции.
   *
   * @throws ApiException 404, если профиля нет; 400 для неизвестного вида спорта или итога вне 1..20
   */
  async updateMine(
    accountId: number,
    dto: UpdateOrganizationDto,
  ): Promise<OrganizationDto> {
    const updated = await this.transactions.run(async (repositories) => {
      const organization = await repositories.organizations.findByAccountId(
        accountId,
        { forUpdate: true },
      );
      if (!organization) {
        throw ApiException.notFound(OWN_ORGANIZATION_NOT_FOUND_MESSAGE);
      }
      const changes: OrganizationChanges = {
        ...profileChanges(dto),
        ...resubmitTransition(organization.status),
      };
      if (dto.sportIds !== undefined || dto.newSportNames !== undefined) {
        changes.sportIds = await resolveSportSelection(
          repositories.sports,
          {
            sportIds:
              dto.sportIds ?? organization.sports.map((sport) => sport.id),
            newSportNames: dto.newSportNames ?? [],
          },
          accountId,
        );
      }
      const isResubmission =
        organization.status === OrganizationStatus.Rejected;
      const updated = await repositories.organizations.update(
        organization.id,
        changes,
      );
      if (isResubmission) {
        await notifyOrganizationApplication(
          repositories,
          updated,
          this.clock.now(),
        );
      }
      return updated;
    });
    return OrganizationDto.fromEntity(updated);
  }

  /**
   * Возвращает публичную карточку организации.
   *
   * @throws ApiException 404, если организации нет или она не одобрена
   */
  async getPublic(id: number): Promise<PublicOrganizationDto> {
    const organization = await this.organizations.findById(id);
    if (!organization || organization.status !== OrganizationStatus.Approved) {
      throw ApiException.notFound(ORGANIZATION_NOT_FOUND_MESSAGE);
    }
    return PublicOrganizationDto.fromEntity(organization);
  }

  async listPublic(
    query: ListPublicOrganizationsQueryDto,
  ): Promise<PublicOrganizationListDto> {
    const page = toPageRequest(query);
    const result = await this.organizations.listPublic({
      ...page,
      search: normalizeSearch(query.search),
      sportId: query.sportId,
    });
    return {
      items: result.items.map((item) => PublicOrganizationDto.fromEntity(item)),
      total: result.total,
      ...page,
    };
  }

  async listForAdmin(
    query: AdminListOrganizationsQueryDto,
  ): Promise<AdminOrganizationListDto> {
    const page = toPageRequest(query);
    const result = await this.organizations.listForAdmin({
      ...page,
      status: query.status,
      search: normalizeSearch(query.search),
    });
    return {
      items: result.items.map((item) => AdminOrganizationDto.fromEntity(item)),
      total: result.total,
      ...page,
    };
  }

  /**
   * Возвращает организацию в любом статусе для администратора.
   *
   * @throws ApiException 404, если организации нет
   */
  async getForAdmin(id: number): Promise<AdminOrganizationDto> {
    const organization = await this.organizations.findById(id);
    if (!organization) {
      throw ApiException.notFound(ORGANIZATION_NOT_FOUND_MESSAGE);
    }
    return AdminOrganizationDto.fromEntity(organization);
  }

  /**
   * Одобряет допуск организации от имени администратора.
   *
   * @throws ApiException 404, если организации нет; 409, если она уже одобрена
   */
  approve(adminId: number, id: number): Promise<AdminOrganizationDto> {
    return this.transition(id, (organization) =>
      approveTransition(organization.status, adminId, this.clock.now()),
    );
  }

  /**
   * Отклоняет допуск организации с причиной.
   *
   * @throws ApiException 404, если организации нет; 409, если она уже отклонена
   */
  reject(
    adminId: number,
    id: number,
    reason: string,
  ): Promise<AdminOrganizationDto> {
    return this.transition(id, (organization) =>
      rejectTransition(organization.status, adminId, reason, this.clock.now()),
    );
  }

  private async transition(
    id: number,
    decide: (organization: Organization) => OrganizationChanges,
  ): Promise<AdminOrganizationDto> {
    const updated = await this.transactions.run(async (repositories) => {
      const organization = await repositories.organizations.findById(id, {
        forUpdate: true,
      });
      if (!organization) {
        throw ApiException.notFound(ORGANIZATION_NOT_FOUND_MESSAGE);
      }
      return repositories.organizations.update(id, decide(organization));
    });
    return AdminOrganizationDto.fromEntity(updated);
  }
}

function profileChanges(dto: UpdateOrganizationDto): OrganizationChanges {
  const changes: OrganizationChanges = {};
  if (dto.name !== undefined) {
    changes.name = dto.name;
  }
  if (dto.description !== undefined) {
    changes.description = dto.description;
  }
  if (dto.city !== undefined) {
    changes.city = emptyToNull(dto.city);
  }
  if (dto.contactEmail !== undefined) {
    changes.contactEmail = emptyToNull(dto.contactEmail);
  }
  if (dto.contactPhone !== undefined) {
    changes.contactPhone = emptyToNull(dto.contactPhone);
  }
  if (dto.website !== undefined) {
    changes.website = emptyToNull(dto.website);
  }
  return changes;
}
