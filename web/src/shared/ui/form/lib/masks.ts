import { IMaskInput } from 'react-imask';

type IMaskProps = Parameters<typeof IMaskInput>[0] & {
  mask: Parameters<typeof IMaskInput>[0];
};

export const createPostfixNumericMask = (postfix: string): IMaskProps =>
  ({
    mask: [
      { mask: '' },
      {
        mask: `num ${postfix}`,
        lazy: false,
        blocks: {
          num: {
            mask: Number,
            thousandsSeparator: ' ',
            radix: ',',
            mapToRadix: ['.'],
          },
        },
      },
    ],
    unmask: true,
  }) satisfies IMaskProps;

export const createPrefixNumericMask = (prefix: string) =>
  ({
    mask: [
      { mask: '' },
      {
        mask: `${prefix} num`,
        lazy: false,
        blocks: {
          num: {
            mask: Number,
            thousandsSeparator: ' ',
            radix: ',',
            mapToRadix: ['.'],
          },
        },
      },
    ],
    unmask: true,
  }) satisfies IMaskProps;

export const createTelegramMask = () =>
  ({
    mask: [
      { mask: '' },
      {
        mask: `@r`,
        lazy: false,
        blocks: {
          r: {
            repeat: Infinity,
            mask: /[^@]/,
          },
        },
      },
    ],
    unmask: true,
  }) satisfies IMaskProps;
