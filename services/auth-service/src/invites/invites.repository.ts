import { EventInvite } from "./event-invite.entity";

export type NewInvite = Omit<
  EventInvite,
  "id" | "createdAt" | "usedCount" | "revokedAt"
>;
export interface InvitesRepository {
  findByToken(token: string): Promise<EventInvite | null>;
  findById(id: number): Promise<EventInvite | null>;
  list(eventId: number): Promise<EventInvite[]>;
  create(data: NewInvite): Promise<EventInvite>;
  update(
    id: number,
    changes: Pick<EventInvite, "usedCount" | "revokedAt">,
  ): Promise<EventInvite>;
}
export const INVITES_REPOSITORY = Symbol("INVITES_REPOSITORY");
