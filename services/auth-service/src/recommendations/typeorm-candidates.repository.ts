import { EntityManager } from "typeorm";
import { SkillLevel } from "../profiles/profile-enums";
import {
  formatMultirange,
  parseMultirange,
} from "../profiles/weekly-time-ranges";
import { CandidateQuery, CandidatesRepository } from "./candidates.repository";
import { CANDIDATE_WEIGHTS, CandidateProfile } from "./scoring/candidates";

interface CandidateRow {
  user_id: number;
  name: string;
  level: SkillLevel | null;
  role_codes: string[];
  preferred_time_ranges: string;
  attended_organizer: boolean;
}

/**
 * Отбор одним запросом: интересы по `user_sport_interests_sport_id_idx`,
 * исключения — `NOT EXISTS`, удобное время — `&&` по `int4multirange`.
 * Сортировка — по тем же баллам, что и точный подсчёт, поэтому лучшие
 * кандидаты не теряются при ограничении числа строк.
 */
export class TypeOrmCandidatesRepository implements CandidatesRepository {
  constructor(private readonly manager: EntityManager) {}

  async listCandidates(query: CandidateQuery): Promise<CandidateProfile[]> {
    const rows: CandidateRow[] = await this.manager.query(
      `SELECT c.user_id, c.name, c.level, c.role_codes, c.preferred_time_ranges, c.attended_organizer
       FROM (
         SELECT u.id AS user_id,
                u.name,
                i.level,
                i.role_codes,
                COALESCE(p.preferred_time_ranges, '{}'::int4multirange)::text AS preferred_time_ranges,
                (i.level IS NOT NULL AND i.level = ANY($4::text[])) AS level_match,
                (i.role_codes ?| $5::text[]) AS role_match,
                COALESCE(p.preferred_time_ranges && $6::int4multirange, false) AS time_match,
                EXISTS (
                  SELECT 1
                  FROM event_participations op
                  JOIN events oe ON oe.id = op.event_id
                  WHERE op.user_id = u.id
                    AND op.status = 'confirmed'
                    AND oe.organizer_user_id = $3
                    AND oe.id <> $1
                ) AS attended_organizer
         FROM user_sport_interests i
         JOIN users u ON u.id = i.user_id
         LEFT JOIN user_profiles p ON p.user_id = i.user_id
         WHERE i.sport_id = $2
           AND u.role = 'user'
           AND u.id <> $3
           AND NOT EXISTS (
             SELECT 1 FROM event_participations ep
             WHERE ep.event_id = $1 AND ep.user_id = u.id
           )
           AND NOT EXISTS (
             SELECT 1 FROM event_bans b
             WHERE b.event_id = $1 AND b.user_id = u.id
           )
           AND NOT EXISTS (
             SELECT 1 FROM event_feedback f
             WHERE f.event_id = $1 AND f.user_id = u.id AND f.type = 'not_interested'
           )
       ) c
       ORDER BY (CASE WHEN c.level_match THEN $7::int ELSE 0 END)
              + (CASE WHEN c.role_match THEN $8::int ELSE 0 END)
              + (CASE WHEN c.time_match THEN $9::int ELSE 0 END)
              + (CASE WHEN c.attended_organizer THEN $10::int ELSE 0 END) DESC,
                c.user_id ASC
       LIMIT $11`,
      [
        query.eventId,
        query.sportId,
        query.organizerUserId,
        [...query.levels],
        [...query.roleCodes],
        formatMultirange(
          // int4multirange: границы с секундами расширяются до целых минут
          query.eventIntervals.map(({ from, to }) => ({
            from: Math.floor(from),
            to: Math.ceil(to),
          })),
        ),
        CANDIDATE_WEIGHTS.level,
        CANDIDATE_WEIGHTS.role,
        CANDIDATE_WEIGHTS.time,
        CANDIDATE_WEIGHTS.organizer,
        query.limit,
      ],
    );
    return rows.map((row) => ({
      userId: Number(row.user_id),
      name: row.name,
      level: row.level,
      roleCodes: row.role_codes,
      preferredTimeRanges: parseMultirange(row.preferred_time_ranges),
      attendedOrganizer: row.attended_organizer,
    }));
  }
}
