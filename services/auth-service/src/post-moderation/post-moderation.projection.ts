import { AdminPostDto, AuthorDto } from "../social/social.dto";
import { AuthorPost, PostStatus } from "../social/post.entity";
import { toPostDto } from "../social/social-projection";
import { UserRole } from "../users/user-role.enum";

/** Модерация видит автора даже после закрытия публичного профиля. */
export function moderationAuthor(
  id: number,
  user?: { name: string; role: UserRole } | null,
  organization?: { id: number; name: string } | null,
): AuthorDto {
  const isOrganization = user?.role === UserRole.Organization;
  return {
    id,
    name:
      isOrganization && organization
        ? organization.name
        : (user?.name ?? "Удалённый пользователь"),
    kind: isOrganization ? "organization" : "user",
    organizationId: isOrganization ? (organization?.id ?? null) : null,
    profileUrl:
      isOrganization && organization
        ? `/organizations/${organization.id}`
        : `/people/${id}`,
  };
}

export function toAdminPostDto(
  post: AuthorPost,
  author: AuthorDto,
): AdminPostDto {
  return {
    ...toPostDto(post, author),
    photoUrl:
      post.status === PostStatus.Published && post.photoMime
        ? `/api/v1/posts/${post.id}/photo`
        : null,
    status: post.status,
    hiddenReason: post.hiddenReason,
    hiddenAt: post.hiddenAt?.toISOString() ?? null,
  };
}
