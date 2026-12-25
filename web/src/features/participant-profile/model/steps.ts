import type { IProfileStep } from '@/shared/api/profile/model/types';

/** Вопросы знакомства по порядку. Уровень по виду спорта спрашиваем не здесь, а при первой записи (E-WEB6). */
export const ONBOARDING_STEPS = ['sports', 'times', 'radius'] as const satisfies readonly IProfileStep[];

export type IOnboardingStep = (typeof ONBOARDING_STEPS)[number];

/**
 * Следующий вопрос знакомства: первый незаполненный по `missingSteps` из профиля, кроме тех,
 * что человек уже пропустил в этот раз. `null` — спрашивать больше нечего.
 */
export const getNextOnboardingStep = (
  missingSteps: readonly IProfileStep[],
  skippedSteps: readonly IProfileStep[] = [],
): IOnboardingStep | null =>
  ONBOARDING_STEPS.find((step) => missingSteps.includes(step) && !skippedSteps.includes(step)) ?? null;
