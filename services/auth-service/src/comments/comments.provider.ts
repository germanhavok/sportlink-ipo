import { DataSource } from "typeorm";
import { COMMENTS_REPOSITORY } from "./comments.repository";
import { TypeOrmCommentsRepository } from "./typeorm-comments.repository";

export const commentsRepositoryProvider = {
  provide: COMMENTS_REPOSITORY,
  inject: [DataSource],
  useFactory: (dataSource: DataSource) =>
    new TypeOrmCommentsRepository(dataSource.manager),
};
