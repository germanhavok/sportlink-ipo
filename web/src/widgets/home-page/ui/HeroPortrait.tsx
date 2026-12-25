'use client';

import Image, { type ImageProps } from 'next/image';

type IHeroPortraitProps = Omit<ImageProps, 'alt' | 'fill' | 'unoptimized'>;

export const HeroPortrait = (props: IHeroPortraitProps) => {
  return <Image {...props} alt="" fill />;
};
