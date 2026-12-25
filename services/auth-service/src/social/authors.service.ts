import { Inject, Injectable } from "@nestjs/common";
import { USERS_REPOSITORY, UsersRepository } from "../users/users.repository";
import {
  PROFILES_REPOSITORY,
  ProfilesRepository,
} from "../profiles/profiles.repository";
import {
  ORGANIZATIONS_REPOSITORY,
  OrganizationsRepository,
} from "../organizations/organizations.repository";
import { ApiException } from "../common/api-exception";
import { UserRole } from "../users/user-role.enum";
import { OrganizationStatus } from "../organizations/organization-status.enum";
import { AUTHORS_REPOSITORY, AuthorsRepository } from "./authors.repository";
import { AuthorPageDto, PostsQueryDto, AuthorDto } from "./social.dto";
@Injectable()
export class AuthorsService {
  constructor(
    @Inject(AUTHORS_REPOSITORY) private readonly authors: AuthorsRepository,
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
    @Inject(PROFILES_REPOSITORY) private readonly profiles: ProfilesRepository,
    @Inject(ORGANIZATIONS_REPOSITORY)
    private readonly organizations: OrganizationsRepository,
  ) {}
  async list(query: PostsQueryDto): Promise<AuthorPageDto> {
    const rows = await this.authors.list(query);
    const items = rows.slice(0, query.limit ?? 20);
    return {
      items,
      nextCursor: rows.length > items.length ? items.at(-1)!.id : null,
    };
  }
  async findPublic(id: number): Promise<AuthorDto> {
    const user = await this.users.findById(id);
    if (
      user?.role === UserRole.User &&
      (await this.profiles.findProfile(id))?.isPublic
    ) {
      return {
        id,
        name: user.name,
        kind: "user",
        organizationId: null,
        profileUrl: `/people/${id}`,
      };
    }
    if (user?.role === UserRole.Organization) {
      const org = await this.organizations.findByAccountId(id);
      if (org?.status === OrganizationStatus.Approved)
        return {
          id,
          name: org.name,
          kind: "organization",
          organizationId: org.id,
          profileUrl: `/organizations/${org.id}`,
        };
    }
    throw ApiException.notFound("Публичный профиль не найден");
  }
  async requirePublisher(id: number): Promise<AuthorDto> {
    try {
      return await this.findPublic(id);
    } catch (error) {
      if (error instanceof ApiException && error.getStatus() === 404)
        throw ApiException.forbidden(
          "Чтобы писать посты, включите публичный профиль. Организация должна быть одобрена.",
        );
      throw error;
    }
  }
}
