import { DataSource } from "typeorm";
import { CANDIDATES_REPOSITORY } from "./candidates.repository";
import { FEEDBACK_REPOSITORY } from "./feedback.repository";
import { RECOMMENDATIONS_REPOSITORY } from "./recommendations.repository";
import { TypeOrmCandidatesRepository } from "./typeorm-candidates.repository";
import { TypeOrmFeedbackRepository } from "./typeorm-feedback.repository";
import { TypeOrmRecommendationsRepository } from "./typeorm-recommendations.repository";

export const feedbackRepositoryProvider = {
  provide: FEEDBACK_REPOSITORY,
  inject: [DataSource],
  useFactory: (dataSource: DataSource) =>
    new TypeOrmFeedbackRepository(dataSource.manager),
};

export const recommendationsRepositoryProvider = {
  provide: RECOMMENDATIONS_REPOSITORY,
  inject: [DataSource],
  useFactory: (dataSource: DataSource) =>
    new TypeOrmRecommendationsRepository(dataSource.manager),
};

export const candidatesRepositoryProvider = {
  provide: CANDIDATES_REPOSITORY,
  inject: [DataSource],
  useFactory: (dataSource: DataSource) =>
    new TypeOrmCandidatesRepository(dataSource.manager),
};
