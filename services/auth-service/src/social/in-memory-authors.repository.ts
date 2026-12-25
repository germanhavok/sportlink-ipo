import { AuthorsRepository } from "./authors.repository";
import { AuthorDto, PostsQueryDto } from "./social.dto";
import type { InMemoryStore } from "../testing/in-memory-persistence";
export class InMemoryAuthorsRepository implements AuthorsRepository {
  constructor(private readonly store: InMemoryStore) {}
  async list(query: PostsQueryDto): Promise<AuthorDto[]> {
    const s = this.store.state;
    return s.users
      .flatMap((user): AuthorDto[] => {
        if (query.beforeId && user.id >= query.beforeId) return [];
        if (
          user.role === "user" &&
          s.userProfiles.some((p) => p.userId === user.id && p.isPublic)
        )
          return [
            {
              id: user.id,
              name: user.name,
              kind: "user",
              organizationId: null,
              profileUrl: `/people/${user.id}`,
            },
          ];
        const org = s.organizations.find(
          (o) => o.accountId === user.id && o.status === "approved",
        );
        return user.role === "organization" && org
          ? [
              {
                id: user.id,
                name: org.name,
                kind: "organization",
                organizationId: org.id,
                profileUrl: `/organizations/${org.id}`,
              },
            ]
          : [];
      })
      .sort((a, b) => b.id - a.id)
      .slice(0, (query.limit ?? 20) + 1);
  }
}
