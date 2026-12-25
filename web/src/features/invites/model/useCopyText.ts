import { useEffect, useRef, useState } from 'react';

export type ICopyStatus = 'idle' | 'copied' | 'failed';

const RESET_MS = 4000;

/** Запасной путь для браузеров без Clipboard API и для страниц без https. */
const copyWithSelection = (text: string): boolean => {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
};

/** Кладёт текст в буфер обмена; `false` — не вышло, пользователю нужно скопировать вручную. */
export const copyText = async (text: string): Promise<boolean> => {
  if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Доступ запрещён или нет фокуса документа: пробуем запасной путь
    }
  }
  return copyWithSelection(text);
};

/** Копирование с итогом для интерфейса: «Скопировано» или «Скопируйте вручную»; через пару секунд состояние сбрасывается. */
export const useCopyText = () => {
  const [status, setStatus] = useState<ICopyStatus>('idle');
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async (text: string): Promise<boolean> => {
    const ok = await copyText(text);
    setStatus(ok ? 'copied' : 'failed');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus('idle'), RESET_MS);
    return ok;
  };

  return { status, copy };
};
