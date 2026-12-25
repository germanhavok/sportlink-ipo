import {
  EntityManager,
  FindOptionsRelations,
  In,
  Repository,
  SelectQueryBuilder,
} from "typeorm";
import { Page, pageOffset } from "../common/pagination";
import { escapeLike } from "../common/search";
import { Sport } from "../sports/sport.entity";
import { OrganizationStatus } from "./organization-status.enum";
import { Organization } from "./organization.entity";
import {
  AdminOrganizationFilter,
  FindOrganizationOptions,
  NewOrganization,
  OrganizationChanges,
  OrganizationsRepository,
  PublicOrganizationFilter,
} from "./organizations.repository";

const RELATIONS: FindOptionsRelations<Organization> = {
  sports: true,
  account: true,
  reviewedBy: true,
};

/**
 * Реализация `OrganizationsRepository` на TypeORM. Списки строятся в два
 * запроса: страница идентификаторов с фильтрами и сортировкой, затем
 * загрузка профилей со связями — так пагинация не ломается из-за JOIN
 * с видами спорта.
 */
export class TypeOrmOrganizationsRepository implements OrganizationsRepository {
  constructor(private readonly manager: EntityManager) {}

  private get repository(): Repository<Organization> {
    return this.manager.getRepository(Organization);
  }

  async findById(
    id: number,
    options?: FindOrganizationOptions,
  ): Promise<Organization | null> {
    if (options?.forUpdate) {
      await this.lock("o.id = :id", { id });
    }
    return this.repository.findOne({ where: { id }, relations: RELATIONS });
  }

  async findByAccountId(
    accountId: number,
    options?: FindOrganizationOptions,
  ): Promise<Organization | null> {
    if (options?.forUpdate) {
      await this.lock("o.accountId = :accountId", { accountId });
    }
    return this.repository.findOne({
      where: { accountId },
      relations: RELATIONS,
    });
  }

  async create(data: NewOrganization): Promise<Organization> {
    const { sportIds, ...fields } = data;
    const saved = await this.repository.save(
      this.repository.create({
        ...fields,
        status: OrganizationStatus.Pending,
        rejectionReason: null,
        reviewedByUserId: null,
        reviewedAt: null,
        sports: sportIds.map((id) => ({ id }) as Sport),
      }),
    );
    return this.findExisting(saved.id);
  }

  async update(
    id: number,
    changes: OrganizationChanges,
  ): Promise<Organization> {
    const { sportIds, ...fields } = changes;
    const definedFields = Object.fromEntries(
      Object.entries(fields).filter(([, value]) => value !== undefined),
    );
    await this.manager
      .createQueryBuilder()
      .update(Organization)
      .set({ ...definedFields, updatedAt: () => "now()" })
      .where("id = :id", { id })
      .execute();
    if (sportIds) {
      await this.replaceSports(id, sportIds);
    }
    return this.findExisting(id);
  }

  async listPublic(
    filter: PublicOrganizationFilter,
  ): Promise<Page<Organization>> {
    const query = this.idsQuery().where("o.status = :status", {
      status: OrganizationStatus.Approved,
    });
    if (filter.search) {
      query.andWhere("o.name ILIKE :search", {
        search: `%${escapeLike(filter.search)}%`,
      });
    }
    if (filter.sportId !== undefined) {
      query.andWhere(
        "EXISTS (SELECT 1 FROM organization_sports os WHERE os.organization_id = o.id AND os.sport_id = :sportId)",
        { sportId: filter.sportId },
      );
    }
    query.orderBy("o.name", "ASC").addOrderBy("o.id", "ASC");
    return this.page(query, filter.page, filter.limit);
  }

  async listForAdmin(
    filter: AdminOrganizationFilter,
  ): Promise<Page<Organization>> {
    const query = this.idsQuery();
    if (filter.status) {
      query.andWhere("o.status = :status", { status: filter.status });
    }
    if (filter.search) {
      query.andWhere("o.name ILIKE :search", {
        search: `%${escapeLike(filter.search)}%`,
      });
    }
    query
      .orderBy(
        `CASE WHEN o.status = '${OrganizationStatus.Pending}' THEN 0 ELSE 1 END`,
        "ASC",
      )
      .addOrderBy("o.createdAt", "DESC")
      .addOrderBy("o.id", "DESC");
    return this.page(query, filter.page, filter.limit);
  }

  private idsQuery(): SelectQueryBuilder<Organization> {
    return this.repository.createQueryBuilder("o").select("o.id", "id");
  }

  private async page(
    query: SelectQueryBuilder<Organization>,
    page: number,
    limit: number,
  ): Promise<Page<Organization>> {
    const total = await query.clone().getCount();
    const rows = await query
      .offset(pageOffset({ page, limit }))
      .limit(limit)
      .getRawMany<{ id: number }>();
    const ids = rows.map((row) => Number(row.id));
    if (ids.length === 0) {
      return { items: [], total };
    }
    const organizations = await this.repository.find({
      where: { id: In(ids) },
      relations: RELATIONS,
    });
    const byId = new Map(
      organizations.map((organization) => [organization.id, organization]),
    );
    const items = ids.flatMap((id) => {
      const organization = byId.get(id);
      return organization ? [organization] : [];
    });
    return { items, total };
  }

  private async lock(
    where: string,
    parameters: Record<string, unknown>,
  ): Promise<void> {
    await this.repository
      .createQueryBuilder("o")
      .select("o.id")
      .where(where, parameters)
      .setLock("pessimistic_write")
      .getRawOne();
  }

  private async replaceSports(
    id: number,
    sportIds: readonly number[],
  ): Promise<void> {
    const relation = this.manager
      .createQueryBuilder()
      .relation(Organization, "sports")
      .of(id);
    const current = await relation.loadMany<Sport>();
    const currentIds = new Set(current.map((sport) => sport.id));
    const nextIds = new Set(sportIds);
    const added = sportIds.filter((sportId) => !currentIds.has(sportId));
    const removed = [...currentIds].filter((sportId) => !nextIds.has(sportId));
    if (added.length > 0 || removed.length > 0) {
      await relation.addAndRemove(added, removed);
    }
  }

  private async findExisting(id: number): Promise<Organization> {
    const organization = await this.findById(id);
    if (!organization) {
      throw new Error(`Организация ${id} не найдена после записи`);
    }
    return organization;
  }
}
