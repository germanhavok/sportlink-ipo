import { AuthorDto, PostsQueryDto } from "./social.dto";
export interface AuthorsRepository {
  list(query: PostsQueryDto): Promise<AuthorDto[]>;
}
export const AUTHORS_REPOSITORY = Symbol("AUTHORS_REPOSITORY");
