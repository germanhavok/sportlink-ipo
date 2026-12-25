import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeProfileCompleteness,
  ProfileCompletenessInput,
} from "./profile-completeness";
import { ProfileStep, SkillLevel } from "./profile-enums";

const SATURDAY_MORNING = { from: 7560, to: 7920 };
const FRIDAY_EVENING = { from: 6780, to: 7140 };

const empty: ProfileCompletenessInput = {
  searchRadiusKm: null,
  preferredTimeRanges: [],
  interests: [],
};

describe("computeProfileCompleteness", () => {
  const cases: Array<{
    name: string;
    input: ProfileCompletenessInput;
    missingSteps: ProfileStep[];
    completeness: number;
  }> = [
    {
      name: "пустой профиль — 0 %, все шаги по порядку",
      input: empty,
      missingSteps: [
        ProfileStep.Sports,
        ProfileStep.Times,
        ProfileStep.Radius,
        ProfileStep.Level,
      ],
      completeness: 0,
    },
    {
      name: "вид спорта без уровня закрывает только шаг sports",
      input: { ...empty, interests: [{ level: null }] },
      missingSteps: [ProfileStep.Times, ProfileStep.Radius, ProfileStep.Level],
      completeness: 25,
    },
    {
      name: "вид спорта с уровнем закрывает sports и level",
      input: { ...empty, interests: [{ level: SkillLevel.Beginner }] },
      missingSteps: [ProfileStep.Times, ProfileStep.Radius],
      completeness: 50,
    },
    {
      name: "хотя бы один интерес без уровня оставляет level",
      input: {
        searchRadiusKm: 5,
        preferredTimeRanges: [FRIDAY_EVENING],
        interests: [{ level: SkillLevel.Advanced }, { level: null }],
      },
      missingSteps: [ProfileStep.Level],
      completeness: 75,
    },
    {
      name: "время и радиус без видов спорта",
      input: {
        searchRadiusKm: 20,
        preferredTimeRanges: [SATURDAY_MORNING],
        interests: [],
      },
      missingSteps: [ProfileStep.Sports, ProfileStep.Level],
      completeness: 50,
    },
    {
      name: "всё заполнено — 100 %",
      input: {
        searchRadiusKm: 10,
        preferredTimeRanges: [SATURDAY_MORNING, FRIDAY_EVENING],
        interests: [{ level: SkillLevel.Intermediate }],
      },
      missingSteps: [],
      completeness: 100,
    },
  ];

  for (const testCase of cases) {
    it(testCase.name, () => {
      assert.deepEqual(computeProfileCompleteness(testCase.input), {
        missingSteps: testCase.missingSteps,
        completeness: testCase.completeness,
      });
    });
  }
});
