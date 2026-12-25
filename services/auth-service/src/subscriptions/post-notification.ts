import { AuthorDto } from "../social/social.dto";
import { AuthorPost } from "../social/post.entity";

/** Не сохраняет содержимое поста, которое впоследствии может быть скрыто. */
export function postNotification(post: AuthorPost, author: AuthorDto) {
  return {
    title: "Новый пост",
    body: `${author.name} публикует новый пост.`,
    link: `/posts/${post.id}`,
    payload: { postId: post.id, authorUserId: post.authorUserId },
  };
}
