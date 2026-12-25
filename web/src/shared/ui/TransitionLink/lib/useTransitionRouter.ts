import { NavigateOptions } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo } from 'react';

export interface IUseTransitionRouterOptions {
  enableTransition?: boolean;
}

export const useTransitionRouter = (options: IUseTransitionRouterOptions = {}) => {
  const { enableTransition = true } = options;
  const router = useRouter();

  const toggleClass = useCallback(() => {
    if (enableTransition) {
      document.documentElement.classList.remove('disable-view-transitions');
    } else {
      document.documentElement.classList.add('disable-view-transitions');
    }
  }, [enableTransition]);

  const push = useCallback(
    (href: string, navigateOptions: NavigateOptions = {}) => {
      toggleClass();
      router.push(href, navigateOptions);
    },
    [router, toggleClass],
  );

  const replace = useCallback(
    (href: string, navigateOptions: NavigateOptions = {}) => {
      toggleClass();
      router.replace(href, navigateOptions);
    },
    [router, toggleClass],
  );

  return useMemo(
    () => ({
      ...router,
      push,
      replace,
    }),
    [push, replace, router],
  );
};
