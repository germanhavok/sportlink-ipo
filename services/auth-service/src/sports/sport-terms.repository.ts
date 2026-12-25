import { SportTerm } from "./sport-term.entity";

/** Операции хранения терминологии с проверкой принадлежности виду. */
export interface SportTermsRepository {
  list(sportId: number): Promise<SportTerm[]>;
  create(
    sportId: number,
    name: string,
    text: string,
    sortOrder?: number,
  ): Promise<SportTerm>;
  update(
    sportId: number,
    termId: number,
    changes: { name?: string; text?: string; sortOrder?: number },
  ): Promise<SportTerm>;
  delete(sportId: number, termId: number): Promise<void>;
  order(sportId: number, termIds: number[]): Promise<SportTerm[]>;
}

export const SPORT_TERMS_REPOSITORY = Symbol("SPORT_TERMS_REPOSITORY");
