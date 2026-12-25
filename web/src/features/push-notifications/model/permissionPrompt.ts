const PERMISSION_REQUESTED_KEY = 'push-permission-requested';

/**
 * Разрешает спросить о уведомлениях один раз за сессию вкладки: повторные запросы на каждой странице
 * раздражают, а после нескольких отказов браузер блокирует запросы сайта сам.
 */
export const takePermissionPromptSlot = () => {
  try {
    if (sessionStorage.getItem(PERMISSION_REQUESTED_KEY)) {
      return false;
    }
    sessionStorage.setItem(PERMISSION_REQUESTED_KEY, '1');
    return true;
  } catch {
    return true;
  }
};
