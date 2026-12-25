import { Inject, Injectable } from "@nestjs/common";
import { toPageRequest } from "../common/pagination";
import { normalizeSearch } from "../common/search";
import {
  AdminListUsersQueryDto,
  AdminUserListDto,
} from "../users/dto/admin-users.dto";
import { UserSummaryDto } from "../users/dto/user-summary.dto";
import { USERS_REPOSITORY, UsersRepository } from "../users/users.repository";

/**
 * Список пользователей платформы для администратора: поиск по логину или
 * имени, фильтр по роли, новые аккаунты первыми.
 */
@Injectable()
export class AdminUsersService {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
  ) {}

  async list(query: AdminListUsersQueryDto): Promise<AdminUserListDto> {
    const page = toPageRequest(query);
    const result = await this.users.list({
      ...page,
      search: normalizeSearch(query.search),
      role: query.role,
    });
    return {
      items: result.items.map((user) => UserSummaryDto.fromEntity(user)),
      total: result.total,
      ...page,
    };
  }
}
