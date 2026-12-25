'use client';

import { EventTime } from '@/shared/ui/EventTime';

import { getPostPhotoUrl, type IPost } from '@/shared/api/social';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import type { ReactNode } from 'react';
import { PostPhoto } from './PostPhoto';

export interface IPostCardProps {
  post: IPost;
  actions?: ReactNode;
}

/** Guarded photos bypass image optimizers and their persistent caches. */
export const PostCard = ({ post, actions }: IPostCardProps) => (
  <article id={`post-${post.id}`} className="sl-panel flex min-w-0 flex-col gap-4 p-4 tablet-sm:p-6">
    <header className="flex min-w-0 flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <TransitionLink
          href={post.author.profileUrl}
          className="inline-flex min-h-11 items-center text-lg font-semibold [overflow-wrap:anywhere] underline-offset-4 hover:underline"
        >
          {post.author.name}
        </TransitionLink>
        <div>
          <TransitionLink
            href={`/posts/${post.id}`}
            className="inline-flex min-h-11 items-center text-base text-zinc-600 underline-offset-4 hover:underline"
          >
            <EventTime startsAt={post.createdAt} />
          </TransitionLink>
        </div>
      </div>
      {actions}
    </header>
    {post.text && <p className="whitespace-pre-wrap text-body-large [overflow-wrap:anywhere]">{post.text}</p>}
    {post.photoUrl && <PostPhoto src={getPostPhotoUrl(post.photoUrl)} alt={`Фото к посту ${post.author.name}`} />}
  </article>
);
