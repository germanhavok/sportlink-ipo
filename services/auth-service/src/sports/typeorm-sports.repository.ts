import { cleanSportName, normalizeSportName } from "./sport-name";
import { EntityManager, Repository } from "typeorm";
import { ActivityFormat } from "../events/activity-format";
import { ApiException } from "../common/api-exception";
import { assertResourceVersion } from "../common/resource-version";
import { escapeLike } from "../common/search";
import { Sport } from "./sport.entity";
import { mergeSportTemplate } from "./sport-template";
import { pageOffset, Page } from "../common/pagination";
import { AdminCustomSportDto } from "./dto/admin-custom-sport.dto";
import {
  FindOrCreateSportResult,
  NewSport,
  SportsRepository,
  SportChanges,
  AdminCustomSportsFilter,
} from "./sports.repository";

/**
 * Реализация `SportsRepository` на TypeORM. Создание вида спорта идёт через
 * `INSERT ... ON CONFLICT DO NOTHING`, поэтому параллельные
 * запросы с одним названием не падают на уникальном индексе и не обрывают
 * транзакцию.
 */
export class TypeOrmSportsRepository implements SportsRepository {
  constructor(private readonly manager: EntityManager) {}

  private get repository(): Repository<Sport> {
    return this.manager.getRepository(Sport);
  }

  /** Возвращает только официальные виды в стабильном порядке. */
  listCatalog(normalizedSearch?: string): Promise<Sport[]> {
    return this.listByKind(true, normalizedSearch);
  }

  /** Возвращает только варианты пользователей. */
  listCustom(normalizedSearch?: string): Promise<Sport[]> {
    return this.listByKind(false, normalizedSearch);
  }

  private listByKind(
    isAdminDefined: boolean,
    normalizedSearch?: string,
  ): Promise<Sport[]> {
    const query = this.repository
      .createQueryBuilder("s")
      .where("s.isAdminDefined = :isAdminDefined", { isAdminDefined });
    if (normalizedSearch) {
      query.andWhere("s.normalizedName LIKE :search", {
        search: `%${escapeLike(normalizedSearch)}%`,
      });
    }
    return query
      .orderBy("s.isSystem", "DESC")
      .addOrderBy("s.name", "ASC")
      .addOrderBy("s.id", "ASC")
      .getMany();
  }

  findCatalogById(id: number): Promise<Sport | null> {
    return this.repository.findOneBy({ id, isAdminDefined: true });
  }

  findById(id: number): Promise<Sport | null> {
    return this.repository.findOneBy({ id });
  }

  /** Создаёт официальный вид идемпотентно, не принимая пользовательские варианты в обход очереди. */
  findOrCreateCatalog(data: NewSport): Promise<FindOrCreateSportResult> {
    return this.manager.transaction((manager) =>
      new TypeOrmSportsRepository(manager).insertOrRead(data, true),
    );
  }

  /** Нормализует ввод и возвращает существующий официальный или свой вид в текущей транзакции. */
  async findOrCreateCustom(name: string, userId: number): Promise<Sport> {
    const result = await this.insertOrRead(
      {
        name: cleanSportName(name),
        normalizedName: normalizeSportName(name),
        createdByUserId: userId,
      },
      false,
    );
    return result.sport;
  }

  private async insertOrRead(
    data: NewSport,
    isAdminDefined: boolean,
  ): Promise<FindOrCreateSportResult> {
    const official = await this.repository.findOneBy({
      normalizedName: data.normalizedName,
      isAdminDefined: true,
    });
    if (official) return { sport: official, created: false };
    if (isAdminDefined) {
      const custom = await this.repository.findOneBy({
        normalizedName: data.normalizedName,
        isAdminDefined: false,
      });
      if (custom)
        throw ApiException.conflict(
          "Такое название уже предложено пользователями — примите его в справочник в очереди предложенных",
        );
    }
    const inserted: unknown[] = await this.manager.query(
      `INSERT INTO sports (name, normalized_name, is_system, created_by_user_id, default_format, is_admin_defined, beginner_friendly_default, allow_late_join_default, default_location_type)
       VALUES ($1, $2, false, $3, $4, $5, CASE WHEN $5 THEN true END, CASE WHEN $5 THEN false END, CASE WHEN $5 THEN 'offline' END)
       ON CONFLICT DO NOTHING RETURNING id`,
      [
        data.name,
        data.normalizedName,
        data.createdByUserId,
        data.defaultFormat ?? ActivityFormat.OpenGroup,
        isAdminDefined,
      ],
    );
    const savedOfficial = await this.repository.findOneBy({
      normalizedName: data.normalizedName,
      isAdminDefined: true,
    });
    const sport =
      savedOfficial ??
      (isAdminDefined
        ? null
        : await this.repository.findOneBy({
            normalizedName: data.normalizedName,
            isAdminDefined: false,
          }));
    if (!sport)
      throw new Error(
        `Вид спорта "${data.normalizedName}" не найден после вставки`,
      );
    if (inserted.length > 0 && isAdminDefined) {
      sport.template = mergeSportTemplate(undefined, data.template);
      await this.repository.save(sport);
    }
    return { sport, created: inserted.length > 0 };
  }

  /** Блокирует строку и изменяет ровно ожидаемую версию направления. */
  async updateVersioned(
    id: number,
    expectedVersion: number,
    changes: SportChanges,
  ): Promise<Sport> {
    return this.manager.transaction(async (manager) => {
      const repository = manager.getRepository(Sport);
      const sport = await repository
        .createQueryBuilder("s")
        .where("s.id = :id", { id })
        .andWhere("s.isAdminDefined = true")
        .setLock("pessimistic_write")
        .getOne();
      if (!sport) throw ApiException.notFound("Вид спорта не найден");
      assertResourceVersion(sport.version, expectedVersion);
      if (
        changes.normalizedName !== undefined &&
        changes.normalizedName !== sport.normalizedName
      ) {
        const custom = await repository.findOneBy({
          normalizedName: changes.normalizedName,
          isAdminDefined: false,
        });
        if (custom)
          throw ApiException.conflict(
            "Вид спорта с таким названием уже существует",
          );
      }
      const { template, ...fields } = changes;
      Object.assign(sport, fields);
      if (template !== undefined)
        sport.template = mergeSportTemplate(sport.template, template);
      sport.version++;
      return repository.save(sport);
    });
  }

  /** Запрещает удаление интересов организаций и направлений уже созданных событий. */
  async deleteVersioned(id: number, expectedVersion: number): Promise<void> {
    await this.manager.transaction(async (manager) => {
      const repository = manager.getRepository(Sport);
      const sport = await repository
        .createQueryBuilder("s")
        .where("s.id = :id", { id })
        .andWhere("s.isAdminDefined = true")
        .setLock("pessimistic_write")
        .getOne();
      if (!sport) throw ApiException.notFound("Вид спорта не найден");
      assertResourceVersion(sport.version, expectedVersion);
      const references: { used: boolean }[] = await manager.query(
        `SELECT EXISTS(SELECT 1 FROM organization_sports WHERE sport_id=$1) OR EXISTS(SELECT 1 FROM events WHERE sport_id=$1) AS used`,
        [id],
      );
      if (references[0]?.used)
        throw ApiException.conflict(
          "Вид спорта используется организацией или мероприятием",
        );
      await repository.delete(id);
    });
  }

  /** Считает связи подзапросами, чтобы объединения не умножали количество строк. */
  async listCustomForAdmin(
    filter: AdminCustomSportsFilter,
  ): Promise<Page<AdminCustomSportDto>> {
    const query = this.repository
      .createQueryBuilder("s")
      .where("s.isAdminDefined = false");
    if (filter.search)
      query.andWhere("s.normalizedName LIKE :search", {
        search: `%${escapeLike(filter.search)}%`,
      });
    const total = await query.getCount();
    const rows = await query
      .select("s.id", "id")
      .addSelect("s.name", "name")
      .addSelect("s.normalizedName", "normalizedName")
      .addSelect("s.createdAt", "createdAt")
      .leftJoin("users", "u", "u.id = s.createdByUserId")
      .addSelect("u.id", "authorId")
      .addSelect("u.name", "authorName")
      .addSelect(
        "(SELECT count(*)::int FROM events e WHERE e.sport_id = s.id)",
        "eventsCount",
      )
      .addSelect(
        "(SELECT count(*)::int FROM organization_sports os WHERE os.sport_id = s.id)",
        "organizationsCount",
      )
      .orderBy("s.createdAt", "DESC")
      .addOrderBy("s.id", "DESC")
      .offset(pageOffset(filter))
      .limit(filter.limit)
      .getRawMany<{
        id: number;
        name: string;
        normalizedName: string;
        createdAt: Date;
        authorId: number | null;
        authorName: string | null;
        eventsCount: number;
        organizationsCount: number;
      }>();
    return {
      total,
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        normalizedName: row.normalizedName,
        createdAt: row.createdAt.toISOString(),
        createdBy:
          row.authorId === null
            ? null
            : { id: row.authorId, name: row.authorName! },
        eventsCount: row.eventsCount,
        organizationsCount: row.organizationsCount,
      })),
    };
  }

  /** Блокирует вариант перед конвертацией; уникальность имени проверяет PostgreSQL. */
  convertCustom(id: number, changes: SportChanges): Promise<Sport> {
    return this.manager.transaction(async (manager) => {
      const repository = manager.getRepository(Sport);
      const sport = await repository
        .createQueryBuilder("s")
        .where("s.id = :id", { id })
        .setLock("pessimistic_write")
        .getOne();
      if (!sport) throw ApiException.notFound("Вид спорта не найден");
      if (sport.isAdminDefined)
        throw ApiException.badRequest("Вид спорта уже официальный");
      const { template, ...fields } = changes;
      Object.assign(sport, fields, {
        isAdminDefined: true,
        template: mergeSportTemplate(undefined, template),
        version: sport.version + 1,
      });
      return repository.save(sport);
    });
  }

  /** Переносит все связи атомарно; упорядоченные блокировки предотвращают взаимную блокировку. */
  linkCustom(id: number, sportId: number): Promise<void> {
    return this.manager.transaction(async (manager) => {
      const rows = await manager
        .getRepository(Sport)
        .createQueryBuilder("s")
        .where("s.id IN (:...ids)", { ids: [id, sportId] })
        .orderBy("s.id", "ASC")
        .setLock("pessimistic_write")
        .getMany();
      const source = rows.find((sport) => sport.id === id);
      const target = rows.find((sport) => sport.id === sportId);
      if (!source || !target)
        throw ApiException.notFound("Вид спорта не найден");
      if (source.isAdminDefined || !target.isAdminDefined)
        throw ApiException.badRequest(
          "Привязать можно только свой вариант к официальному виду спорта",
        );
      await manager.query(
        "UPDATE events SET sport_id = $2 WHERE sport_id = $1",
        [id, sportId],
      );
      await manager.query(
        "INSERT INTO organization_sports (organization_id, sport_id) SELECT organization_id, $2 FROM organization_sports WHERE sport_id = $1 ON CONFLICT (organization_id, sport_id) DO NOTHING",
        [id, sportId],
      );
      await manager.query(
        "DELETE FROM organization_sports WHERE sport_id = $1",
        [id],
      );
      await manager.getRepository(Sport).delete(id);
    });
  }
}
