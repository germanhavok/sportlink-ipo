import { EntityManager } from "typeorm";
import { ApiException } from "../common/api-exception";
import { isUniqueViolation } from "../persistence/pg-errors";
import { SportTerm } from "./sport-term.entity";
import { SportTermsRepository } from "./sport-terms.repository";

/** PostgreSQL хранение терминологии. */
export class TypeOrmSportTermsRepository implements SportTermsRepository {
  constructor(private readonly manager: EntityManager) {}

  private async assertSport(sportId: number): Promise<void> {
    const rows: { id: number }[] = await this.manager.query(
      "SELECT id FROM sports WHERE id = $1 AND is_admin_defined = true",
      [sportId],
    );
    if (!rows.length) throw ApiException.notFound("Вид спорта не найден");
  }

  async list(sportId: number): Promise<SportTerm[]> {
    await this.assertSport(sportId);
    return this.manager
      .getRepository(SportTerm)
      .find({ where: { sportId }, order: { sortOrder: "ASC", id: "ASC" } });
  }

  async create(
    sportId: number,
    name: string,
    text: string,
    sortOrder?: number,
  ): Promise<SportTerm> {
    await this.assertSport(sportId);
    try {
      const repo = this.manager.getRepository(SportTerm);
      return await repo.save(
        repo.create({ sportId, name, text, sortOrder: sortOrder ?? 0 }),
      );
    } catch (error) {
      if (isUniqueViolation(error))
        throw ApiException.conflict("Термин с таким названием уже существует");
      throw error;
    }
  }

  async update(
    sportId: number,
    termId: number,
    changes: { name?: string; text?: string; sortOrder?: number },
  ): Promise<SportTerm> {
    await this.assertSport(sportId);
    const repo = this.manager.getRepository(SportTerm);
    const term = await repo.findOneBy({ id: termId, sportId });
    if (!term) throw ApiException.notFound("Термин не найден");
    try {
      return await repo.save(Object.assign(term, changes));
    } catch (error) {
      if (isUniqueViolation(error))
        throw ApiException.conflict("Термин с таким названием уже существует");
      throw error;
    }
  }

  async delete(sportId: number, termId: number): Promise<void> {
    await this.assertSport(sportId);
    const result = await this.manager
      .getRepository(SportTerm)
      .delete({ id: termId, sportId });
    if (!result.affected) throw ApiException.notFound("Термин не найден");
  }

  async order(sportId: number, termIds: number[]): Promise<SportTerm[]> {
    return this.manager.transaction(async (manager) => {
      const repo = new TypeOrmSportTermsRepository(manager);
      const terms = await repo.list(sportId);
      if (
        termIds.length !== terms.length ||
        new Set(termIds).size !== terms.length ||
        terms.some((term) => !termIds.includes(term.id))
      )
        throw ApiException.badRequest(
          "Передайте полный список терминов вида спорта",
        );
      for (const [sortOrder, id] of termIds.entries())
        await manager
          .getRepository(SportTerm)
          .update({ id, sportId }, { sortOrder });
      return repo.list(sportId);
    });
  }
}
