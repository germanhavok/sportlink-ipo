import { AuthorDto, PostDto } from "./social.dto";
import { AuthorPost } from "./post.entity";
/** Единый SQL-фильтр для публичных постов, ленты и фотографий. */
export const PUBLIC_AUTHOR_SQL =
  "((author.role = 'user' AND profile.is_public = true) OR (author.role = 'organization' AND organization.status = 'approved'))";
export const PUBLIC_POST_SQL = `post.status = 'published' AND ${PUBLIC_AUTHOR_SQL}`;
export function toPostDto(post: AuthorPost, author: AuthorDto): PostDto {
  return {
    id: post.id,
    author,
    text: post.text,
    photoUrl: post.photoMime ? `/api/v1/posts/${post.id}/photo` : null,
    createdAt: post.createdAt.toISOString(),
  };
}
