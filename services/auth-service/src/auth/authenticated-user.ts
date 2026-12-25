import { UserRole } from "../users/user-role.enum";

export interface AuthenticatedUser {
  id: number;
  role: UserRole;
  sessionId: string;
}

export interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: AuthenticatedUser;
}
