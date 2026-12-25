import { Inject, Injectable } from "@nestjs/common";
import { ApiException } from "../common/api-exception";
import {
  SportTermDto,
  CreateSportTermDto,
  UpdateSportTermDto,
} from "./dto/sport-term.dto";
import {
  SPORT_TERMS_REPOSITORY,
  SportTermsRepository,
} from "./sport-terms.repository";

/** Проверяет ввод и управляет терминологией вида спорта. */
@Injectable()
export class SportTermsService {
  constructor(
    @Inject(SPORT_TERMS_REPOSITORY)
    private readonly terms: SportTermsRepository,
  ) {}

  async list(sportId: number): Promise<SportTermDto[]> {
    return (await this.terms.list(sportId)).map(SportTermDto.fromEntity);
  }

  async create(
    sportId: number,
    dto: CreateSportTermDto,
  ): Promise<SportTermDto> {
    return SportTermDto.fromEntity(
      await this.terms.create(
        sportId,
        dto.name.trim(),
        dto.text.trim(),
        dto.sortOrder,
      ),
    );
  }

  async update(
    sportId: number,
    termId: number,
    dto: UpdateSportTermDto,
  ): Promise<SportTermDto> {
    if (Object.values(dto).every((value) => value === undefined))
      throw ApiException.badRequest("Передайте хотя бы одно изменяемое поле");
    return SportTermDto.fromEntity(
      await this.terms.update(sportId, termId, {
        ...(dto.name === undefined ? {} : { name: dto.name.trim() }),
        ...(dto.text === undefined ? {} : { text: dto.text.trim() }),
        ...(dto.sortOrder === undefined ? {} : { sortOrder: dto.sortOrder }),
      }),
    );
  }

  delete(sportId: number, termId: number): Promise<void> {
    return this.terms.delete(sportId, termId);
  }
  async order(sportId: number, termIds: number[]): Promise<SportTermDto[]> {
    return (await this.terms.order(sportId, termIds)).map(
      SportTermDto.fromEntity,
    );
  }
}
