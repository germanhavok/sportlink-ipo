import { levenshtein } from "./sport-suggestions";
import { Inject, Injectable } from "@nestjs/common";
import { ActivityFormat } from "../events/activity-format";
import { ApiException } from "../common/api-exception";
import { isUniqueViolation } from "../persistence/pg-errors";
import { UpdateSportDto } from "./dto/update-sport.dto";
import { normalizeSearch } from "../common/search";
import { SportDto } from "./dto/sport.dto";
import { cleanSportName, normalizeSportName } from "./sport-name";
import { SPORTS_REPOSITORY, SportsRepository } from "./sports.repository";
import { SportTemplate, mergeSportTemplate } from "./sport-template";
import {
  AdminCustomSportListDto,
  AdminCustomSportsQueryDto,
  ConvertCustomSportDto,
} from "./dto/admin-custom-sport.dto";
import { toPageRequest } from "../common/pagination";

export interface CreateSportResult {
  sport: SportDto;
  created: boolean;
}

/**
 * Управляет справочником, шаблонами и административной очередью своих вариантов.
 */
@Injectable()
export class SportsService {
  constructor(
    @Inject(SPORTS_REPOSITORY) private readonly sports: SportsRepository,
  ) {}

  /**
   * Возвращает виды спорта, отсортированные «сначала системные, затем по
   * названию». Поиск — по подстроке нормализованного названия, поэтому не
   * зависит от регистра и различия `ё`/`е`.
   */
  async list(search?: string): Promise<SportDto[]> {
    const normalized = normalizeSearch(search);
    const sports = await this.sports.listCatalog(
      normalized ? normalizeSportName(normalized) : undefined,
    );
    return sports.map((sport) => SportDto.fromEntity(sport));
  }

  /** Предлагает официальные виды: подстроки первыми, затем опечатки в пределах двух правок. */
  async suggest(query: string): Promise<SportDto[]> {
    const q = normalizeSportName(query);
    if (!q) return [];
    const matches = (await this.sports.listCatalog())
      .map((sport) => ({
        sport,
        substring: sport.normalizedName.includes(q),
        distance: levenshtein(q, sport.normalizedName),
      }))
      .filter((row) => row.substring || row.distance <= 2);
    matches.sort(
      (a, b) =>
        Number(b.substring) - Number(a.substring) ||
        a.distance - b.distance ||
        a.sport.name.localeCompare(b.sport.name, "ru") ||
        a.sport.id - b.sport.id,
    );
    return matches.slice(0, 5).map(({ sport }) => SportDto.fromEntity(sport));
  }

  /** Возвращает свои варианты со счётчиком 0 до подключения опубликованных мероприятий в B1. */
  async listCustom(
    search?: string,
  ): Promise<{ id: number; name: string; eventsCount: number }[]> {
    const normalized = normalizeSearch(search);
    return (
      await this.sports.listCustom(
        normalized ? normalizeSportName(normalized) : undefined,
      )
    ).map(({ id, name }) => ({ id, name, eventsCount: 0 }));
  }

  /**
   * Находит вид спорта по нормализованному названию или создаёт
   * официальный (`isAdminDefined = true`).
   *
   * @returns вид спорта и признак `created`, по которому контроллер выбирает 201 или 200
   */
  async create(
    name: string,
    createdByUserId: number,
    defaultFormat?: ActivityFormat,
    template?: Partial<SportTemplate>,
  ): Promise<CreateSportResult> {
    const { sport, created } = await this.sports.findOrCreateCatalog({
      name: cleanSportName(name),
      normalizedName: normalizeSportName(name),
      createdByUserId,
      defaultFormat,
      template: mergeSportTemplate(undefined, template),
    });
    return { sport: SportDto.fromEntity(sport), created };
  }

  /** Возвращает отдельное направление с текущей версией ресурса. */
  async findById(id: number): Promise<SportDto> {
    const sport = await this.sports.findCatalogById(id);
    if (!sport) throw ApiException.notFound("Вид спорта не найден");
    return SportDto.fromEntity(sport);
  }

  /** Обновляет название, формат и шаблон; существующие мероприятия сохраняют свои настройки. */
  async update(
    id: number,
    version: number,
    dto: UpdateSportDto,
  ): Promise<SportDto> {
    if (Object.values(dto).every((value) => value === undefined))
      throw ApiException.badRequest("Передайте хотя бы одно изменяемое поле");
    try {
      const sport = await this.sports.updateVersioned(id, version, {
        ...(dto.name !== undefined
          ? {
              name: cleanSportName(dto.name),
              normalizedName: normalizeSportName(dto.name),
            }
          : {}),
        ...(dto.defaultFormat !== undefined
          ? { defaultFormat: dto.defaultFormat }
          : {}),
        ...(dto.template !== undefined ? { template: dto.template } : {}),
        ...(dto.isPopular !== undefined ? { isPopular: dto.isPopular } : {}),
      });
      return SportDto.fromEntity(sport);
    } catch (error) {
      if (isUniqueViolation(error))
        throw ApiException.conflict(
          "Вид спорта с таким названием уже существует",
        );
      throw error;
    }
  }

  /** Удаляет только направление без связанных организаций и мероприятий. */
  delete(id: number, version: number): Promise<void> {
    return this.sports.deleteVersioned(id, version);
  }

  /** Возвращает страницу вариантов, нормализуя поиск так же, как справочник. */
  async listCustomForAdmin(
    query: AdminCustomSportsQueryDto,
  ): Promise<AdminCustomSportListDto> {
    const page = toPageRequest(query);
    const search = normalizeSearch(query.search);
    return {
      ...(await this.sports.listCustomForAdmin({
        ...page,
        search: search ? normalizeSportName(search) : undefined,
      })),
      ...page,
    };
  }

  /** Делает вариант официальным; конфликт имени возвращает 409 без частичных изменений. */
  async convertCustom(
    id: number,
    dto: ConvertCustomSportDto,
  ): Promise<SportDto> {
    try {
      return SportDto.fromEntity(
        await this.sports.convertCustom(id, {
          defaultFormat: dto.defaultFormat,
          template: mergeSportTemplate(undefined, dto.template),
          ...(dto.name === undefined
            ? {}
            : {
                name: cleanSportName(dto.name),
                normalizedName: normalizeSportName(dto.name),
              }),
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error))
        throw ApiException.conflict(
          "Вид спорта с таким названием уже существует",
        );
      throw error;
    }
  }

  /** Переносит связи на официальный вид и удаляет вариант в одной транзакции. */
  linkCustom(id: number, sportId: number): Promise<void> {
    return this.sports.linkCustom(id, sportId);
  }
}
