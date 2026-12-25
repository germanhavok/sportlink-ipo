import { cn } from '@/shared/lib/cn';
import { Skeleton as HeroSkeleton } from '@heroui/react';
import { CSSProperties, PropsWithChildren, ReactNode } from 'react';

export interface ISkeletonProps extends PropsWithChildren {
  width?: string | number;
  height?: string | number;
  inline?: boolean;
  circle?: boolean;
  count?: number;
  className?: string;
  containerClassName?: string;
  loading?: boolean;
}

export const Skeleton = ({
  count = 1,
  className,
  containerClassName,
  width,
  height,
  loading = true,
  children,
  inline = false,
  circle,
}: ISkeletonProps) => {
  if (!loading) {
    return children;
  }

  const elementStyle: CSSProperties = { maxWidth: width, height, borderRadius: circle ? '50%' : undefined };
  // flex-auto, а не flex-1: у flex-1 основа 0%, и в колонке с неопределённой высотой пустой элемент схлопывается в 0px, игнорируя h-*
  const elements: ReactNode[] = Array.from({ length: Math.ceil(count) }, (_, index) => (
    <HeroSkeleton key={index} className={cn('flex-auto', className)} style={elementStyle} />
  ));

  return (
    <div className={cn('flex', inline ? 'flex-row' : 'flex-col', containerClassName)} aria-live="polite">
      {elements}
    </div>
  );
};
