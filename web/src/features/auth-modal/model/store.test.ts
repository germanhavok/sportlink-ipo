import { beforeEach, describe, expect, it } from 'vitest';
import { useAuthModalStore } from './store';

describe('useAuthModalStore', () => {
  beforeEach(() => {
    useAuthModalStore.setState({ isOpen: false, returnTo: null });
  });

  it('запоминает внутренний адрес возврата', () => {
    useAuthModalStore.getState().openWithReturn('/events/new');

    expect(useAuthModalStore.getState()).toMatchObject({ isOpen: true, returnTo: '/events/new' });
  });

  it('не принимает чужой адрес', () => {
    useAuthModalStore.getState().openWithReturn('https://example.com');
    expect(useAuthModalStore.getState().returnTo).toBeNull();

    useAuthModalStore.getState().openWithReturn('//example.com');
    expect(useAuthModalStore.getState().returnTo).toBeNull();
  });

  it('обычное открытие и закрытие сбрасывают адрес возврата', () => {
    useAuthModalStore.getState().openWithReturn('/events/new');
    useAuthModalStore.getState().open();
    expect(useAuthModalStore.getState()).toMatchObject({ isOpen: true, returnTo: null });

    useAuthModalStore.getState().openWithReturn('/events/new');
    useAuthModalStore.getState().close();

    expect(useAuthModalStore.getState()).toMatchObject({ isOpen: false, returnTo: null });
  });
});
