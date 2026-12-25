'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  createFirstVisitDraft,
  FIRST_VISIT_DRAFT_KEY,
  LEGACY_FIRST_VISIT_DRAFT_KEY,
  parseFirstVisitDraft,
  resolveFirstVisitDraft,
  type IFirstVisitDraft,
} from './draft';

const CHANGE_EVENT = 'championship:first-visit-change';
const SERVER_SNAPSHOT = '__server__';
const UNAVAILABLE_SNAPSHOT = '__unavailable__';
const STORAGE_MESSAGE =
  'Браузер не разрешает сохранять ответы. Разрешите хранилище для этого сайта и попробуйте снова.';

const subscribe = (listener: () => void) => {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
};

const getSnapshot = () => {
  try {
    return sessionStorage.getItem(FIRST_VISIT_DRAFT_KEY) ?? sessionStorage.getItem(LEGACY_FIRST_VISIT_DRAFT_KEY) ?? '';
  } catch {
    return UNAVAILABLE_SNAPSHOT;
  }
};

/** Удаляет черновик первой версии после переноса; ошибка удаления не мешает работе с новым ключом. */
const removeLegacyDraft = () => {
  try {
    sessionStorage.removeItem(LEGACY_FIRST_VISIT_DRAFT_KEY);
  } catch {
    // Старая запись без нового ключа не читается повторно: новый ключ уже записан и имеет приоритет.
  }
};

/**
 * Хранит ответы в текущей вкладке и привязывает сохранения к текущему участнику.
 * Без ownerUserId показывает только гостевые ответы. При первом входе разрешает продолжить гостевой черновик.
 * Черновик первой версии читается, пока нет нового, и переносится в новый ключ при первом сохранении.
 * Ошибки хранилища сохраняют ответы в памяти; сброс очищает их локально, даже если удалить запись не удалось.
 */
export const useFirstVisitDraft = (ownerUserId?: number) => {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  const [localDraft, setLocalDraft] = useState<IFirstVisitDraft | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const emptyDraft = useMemo(() => createFirstVisitDraft(ownerUserId), [ownerUserId]);
  const draft = resolveFirstVisitDraft(localDraft ?? parseFirstVisitDraft(snapshot), ownerUserId) ?? emptyDraft;

  const saveDraft = (next: IFirstVisitDraft): boolean => {
    const identified = { ...next, id: next.id || crypto.randomUUID(), ownerUserId: ownerUserId ?? null };
    setLocalDraft(identified);
    try {
      sessionStorage.setItem(FIRST_VISIT_DRAFT_KEY, JSON.stringify(identified));
      removeLegacyDraft();
      window.dispatchEvent(new Event(CHANGE_EVENT));
      setStorageError(null);
      return true;
    } catch {
      setStorageError('Не удалось сохранить ответы в браузере. Разрешите хранилище и повторите попытку.');
      return false;
    }
  };

  const clearDraft = () => {
    setLocalDraft(createFirstVisitDraft(ownerUserId));
    try {
      sessionStorage.removeItem(FIRST_VISIT_DRAFT_KEY);
      sessionStorage.removeItem(LEGACY_FIRST_VISIT_DRAFT_KEY);
      window.dispatchEvent(new Event(CHANGE_EVENT));
      setStorageError(null);
    } catch {
      setStorageError('Не удалось удалить локальный черновик. Ответы в этой вкладке сброшены.');
    }
  };

  return {
    draft,
    ready: snapshot !== SERVER_SNAPSHOT,
    storageError: storageError ?? (snapshot === UNAVAILABLE_SNAPSHOT ? STORAGE_MESSAGE : null),
    saveDraft,
    clearDraft,
  };
};
