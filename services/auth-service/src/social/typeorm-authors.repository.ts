import { EntityManager } from "typeorm";
import { AuthorsRepository } from "./authors.repository";
import { AuthorDto, PostsQueryDto } from "./social.dto";
import { PUBLIC_AUTHOR_SQL } from "./social-projection";
export class TypeOrmAuthorsRepository implements AuthorsRepository {
  constructor(private readonly manager: EntityManager) {}
  async list(query: PostsQueryDto): Promise<AuthorDto[]> {
    const rows: {
      id: number;
      name: string;
      role: "user" | "organization";
      organization_id: number | null;
    }[] = await this.manager.query(
      `
      SELECT author.id, CASE WHEN author.role = 'organization' THEN organization.name ELSE author.name END AS name,
             author.role, organization.id AS organization_id
      FROM users author LEFT JOIN user_profiles profile ON profile.user_id = author.id
      LEFT JOIN organizations organization ON organization.account_id = author.id
      WHERE ${PUBLIC_AUTHOR_SQL} AND ($1::int IS NULL OR author.id < $1)
      ORDER BY author.id DESC LIMIT $2`,
      [query.beforeId ?? null, (query.limit ?? 20) + 1],
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      kind: row.role,
      organizationId: row.organization_id,
      profileUrl:
        row.role === "organization"
          ? `/organizations/${row.organization_id}`
          : `/people/${row.id}`,
    }));
  }
}
