import { Page, PageRequest } from "../common/pagination";
import { EventComment } from "./event-comment.entity";

export interface NewComment {
  eventId: number;
  authorUserId: number;
  body: string;
  parentId: number | null;
  createdAt: Date;
}
export interface CommentsRepository {
  restore(id: number): Promise<EventComment>;
  findById(id: number): Promise<EventComment | null>;
  list(eventId: number, page: PageRequest): Promise<Page<EventComment>>;
  create(data: NewComment): Promise<EventComment>;
  hide(
    id: number,
    moderatorId: number,
    reason: string,
    at: Date,
  ): Promise<EventComment>;
  deleteOwn(
    eventId: number,
    id: number,
    authorId: number,
    at: Date,
  ): Promise<void>;
}
export const COMMENTS_REPOSITORY = Symbol("COMMENTS_REPOSITORY");
