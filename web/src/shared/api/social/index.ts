import { env } from '@/shared/lib/env';
import type { IAuthServiceSchemas } from '../authServiceSchemas';
import { authApiClient, authApiClientNoAuth } from '../client';
import { handleTanstackApiResponse } from '../handleResponse';

export type IPost = IAuthServiceSchemas['PostDto'];
export type IAuthor = IAuthServiceSchemas['AuthorDto'];
export type IPostPage = IAuthServiceSchemas['PostPageDto'];
export type IAuthorPage = IAuthServiceSchemas['AuthorPageDto'];
export type ICreatePost = IAuthServiceSchemas['CreatePostDto'];
export type ISocialQuery = { beforeId?: number; limit?: number };
/** All social caches share a prefix so deletes, new posts and privacy changes invalidate all views. */
export const socialKeys = {
  all: ['social'] as const,
  author: (id: number) => ['social', 'author', id] as const,
  posts: (id: number) => ['social', 'author-posts', id] as const,
  post: (id: number) => ['social', 'post', id] as const,
  subscription: (id: number, viewerId: number) => ['social', 'subscription', id, viewerId] as const,
  feed: (viewerId: number) => ['social', 'feed', viewerId] as const,
  authors: ['social', 'authors'] as const,
};
export const getAuthor = async (id: number, signal?: AbortSignal): Promise<IAuthor> =>
  handleTanstackApiResponse(
    await authApiClientNoAuth.GET('/api/v1/authors/{id}', { params: { path: { id } }, signal, cache: 'no-store' }),
  );
export const getAuthors = async (query: ISocialQuery = {}, signal?: AbortSignal): Promise<IAuthorPage> =>
  handleTanstackApiResponse(
    await authApiClientNoAuth.GET('/api/v1/authors', { params: { query }, signal, cache: 'no-store' }),
  );
export const getAuthorPosts = async (id: number, query: ISocialQuery = {}, signal?: AbortSignal): Promise<IPostPage> =>
  handleTanstackApiResponse(
    await authApiClientNoAuth.GET('/api/v1/authors/{id}/posts', {
      params: { path: { id }, query },
      signal,
      cache: 'no-store',
    }),
  );
export const getPost = async (id: number, signal?: AbortSignal): Promise<IPost> =>
  handleTanstackApiResponse(
    await authApiClientNoAuth.GET('/api/v1/posts/{id}', { params: { path: { id } }, signal, cache: 'no-store' }),
  );
export const createPost = async (body: ICreatePost): Promise<IPost> =>
  handleTanstackApiResponse(await authApiClient.POST('/api/v1/posts', { body }));
export const deletePost = async (id: number): Promise<void> => {
  handleTanstackApiResponse(await authApiClient.DELETE('/api/v1/posts/{id}', { params: { path: { id } } }));
};
export const getSubscription = async (id: number, signal?: AbortSignal) =>
  handleTanstackApiResponse(
    await authApiClient.GET('/api/v1/authors/{id}/subscription', {
      params: { path: { id } },
      signal,
      cache: 'no-store',
    }),
  );
export const followAuthor = async (id: number) =>
  handleTanstackApiResponse(await authApiClient.PUT('/api/v1/authors/{id}/subscription', { params: { path: { id } } }));
export const unfollowAuthor = async (id: number): Promise<void> => {
  handleTanstackApiResponse(
    await authApiClient.DELETE('/api/v1/authors/{id}/subscription', { params: { path: { id } } }),
  );
};
export const getFeed = async (query: ISocialQuery = {}, signal?: AbortSignal): Promise<IPostPage> =>
  handleTanstackApiResponse(await authApiClient.GET('/api/v1/feed', { params: { query }, signal, cache: 'no-store' }));
export const getFollowing = async (
  query: ISocialQuery = {},
  signal?: AbortSignal,
): Promise<IAuthServiceSchemas['SubscribedAuthorPageDto']> =>
  handleTanstackApiResponse(
    await authApiClient.GET('/api/v1/subscriptions', { params: { query }, signal, cache: 'no-store' }),
  );
/** Backend returns a guarded relative path; never route through Next image caching. */
export const getPostPhotoUrl = (path: string): string => new URL(path, env.NEXT_PUBLIC_BACKEND_BASE_URL).toString();
