'use client';

import Link from 'next/link';
import { ComponentProps, memo, useCallback } from 'react';
import { useTransitionRouter } from '../lib/useTransitionRouter';
import { shouldPreserveDefault } from '../model/shouldPreserveDefault';

export type ITransitionLinkProps = ComponentProps<typeof Link> & {
  enableTransition?: boolean;
};

export const TransitionLink = memo(({ onClick, enableTransition = true, ...props }: ITransitionLinkProps) => {
  const transitionRouter = useTransitionRouter({ enableTransition });
  const { href, as, replace, scroll } = props;
  const onLinkClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (onClick) {
        onClick(e);
      }

      if ('startViewTransition' in document) {
        if (shouldPreserveDefault(e)) {
          return;
        }

        e.preventDefault();
        const navigate = replace ? transitionRouter.replace : transitionRouter.push;
        navigate(String(as || href), {
          scroll: scroll ?? true,
        });
      }
    },
    [onClick, replace, transitionRouter.replace, transitionRouter.push, as, href, scroll],
  );

  return <Link {...props} onClick={onLinkClick} />;
});

TransitionLink.displayName = 'TransitionLink';
