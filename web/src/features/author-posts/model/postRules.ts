import type { IAuthor, IPost } from '@/shared/api/social';

export const MAX_POST_PHOTO_BYTES = 1024 * 1024;
export const MAX_POST_TEXT = 5000;
export interface IPostViewer {
  id: number;
  role: string;
}

export const canPublishPost = (viewer: IPostViewer | null | undefined, author: IAuthor) =>
  viewer?.id === author.id && (author.kind === 'user' ? viewer.role === 'user' : viewer.role === 'organization');
export const canFollowAuthor = (viewer: IPostViewer | null | undefined, authorId: number) =>
  viewer?.role === 'user' && viewer.id !== authorId;
export const canDeletePost = (viewer: IPostViewer | null | undefined, post: IPost) => viewer?.id === post.author.id;

export const validatePost = (text: string, photoBase64?: string): string | null => {
  if (text.trim().length > MAX_POST_TEXT) return 'Текст должен быть не длиннее 5000 символов.';
  if (!text.trim() && !photoBase64) return 'Напишите текст или добавьте фото.';
  return null;
};

/** Keep a failed delete visible; invalidate all social views only after server confirmation. */
export const deleteOwnedPost = async (
  post: IPost,
  viewer: IPostViewer | null | undefined,
  remove: (id: number) => Promise<void>,
  invalidate: () => Promise<unknown>,
): Promise<void> => {
  if (!canDeletePost(viewer, post)) throw new Error('Удалить пост может только его автор.');
  await remove(post.id);
  await invalidate();
};
