import type { IAuthor, IPost } from '@/shared/api/social';
import { describe, expect, it, vi } from 'vitest';
import { canDeletePost, canFollowAuthor, canPublishPost, deleteOwnedPost, validatePost } from './postRules';

const author: IAuthor = { id: 7, name: 'Анна', kind: 'user', organizationId: null, profileUrl: '/people/7' };
const post: IPost = { id: 10, author, text: 'Новость', photoUrl: null, createdAt: '2026-10-20T00:00:00Z' };
describe('post permissions and content', () => {
  it('does not offer self-subscription, publishing as another author, or organization subscriptions', () => {
    expect(canFollowAuthor({ id: 7, role: 'user' }, 7)).toBe(false);
    expect(canFollowAuthor({ id: 8, role: 'organization' }, 7)).toBe(false);
    expect(canFollowAuthor(null, 7)).toBe(false);
    expect(canFollowAuthor({ id: 8, role: 'user' }, 7)).toBe(true);
    expect(canPublishPost({ id: 8, role: 'user' }, author)).toBe(false);
    expect(canPublishPost({ id: 7, role: 'admin' }, author)).toBe(false);
    expect(canPublishPost({ id: 7, role: 'user' }, author)).toBe(true);
    expect(canPublishPost({ id: 7, role: 'organization' }, { ...author, kind: 'organization' })).toBe(true);
    expect(canDeletePost({ id: 8, role: 'user' }, post)).toBe(false);
  });
  it('allows text, photo, or both, enforcing the text boundary', () => {
    expect(validatePost('  ')).toBeTruthy();
    expect(validatePost('  ', 'photo')).toBeNull();
    expect(validatePost('text')).toBeNull();
    expect(validatePost('text', 'photo')).toBeNull();
    expect(validatePost('x'.repeat(5000))).toBeNull();
    expect(validatePost('x'.repeat(5001))).toBeTruthy();
  });
  it('blocks unauthorized deletes before the API and retains data if deletion fails', async () => {
    const remove = vi.fn<() => Promise<void>>().mockRejectedValue(new Error('Сеть'));
    const invalidate = vi.fn().mockResolvedValue(undefined);
    await expect(deleteOwnedPost(post, { id: 8, role: 'user' }, remove, invalidate)).rejects.toThrow('автор');
    expect(remove).not.toHaveBeenCalled();
    await expect(deleteOwnedPost(post, { id: 7, role: 'user' }, remove, invalidate)).rejects.toThrow('Сеть');
    expect(invalidate).not.toHaveBeenCalled();
    remove.mockResolvedValue(undefined);
    await deleteOwnedPost(post, { id: 7, role: 'user' }, remove, invalidate);
    expect(remove).toHaveBeenLastCalledWith(10);
    expect(invalidate).toHaveBeenCalledOnce();
  });
});
