import { MigrationInterface, QueryRunner } from "typeorm";

/** Добавляет снимок настроек встречи и квоты команд/ролей; не переносит данные из живого справочника. */
export class EventsTemplateFields1762000900000 implements MigrationInterface {
  name = "EventsTemplateFields1762000900000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE events
        ADD COLUMN IF NOT EXISTS level_min text CHECK (level_min IN ('beginner','intermediate','advanced')),
        ADD COLUMN IF NOT EXISTS level_max text CHECK (level_max IN ('beginner','intermediate','advanced')),
        ADD COLUMN IF NOT EXISTS beginner_friendly boolean NOT NULL DEFAULT true,
        ADD COLUMN IF NOT EXISTS equipment jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(equipment) = 'array'),
        ADD COLUMN IF NOT EXISTS roles jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(roles) = 'array'),
        ADD COLUMN IF NOT EXISTS application_question varchar(300),
        ADD COLUMN IF NOT EXISTS prizes varchar(300),
        ADD COLUMN IF NOT EXISTS team_count int CHECK (team_count BETWEEN 1 AND 20),
        ADD COLUMN IF NOT EXISTS team_size int CHECK (team_size BETWEEN 1 AND 100),
        ADD COLUMN IF NOT EXISTS waitlist_enabled boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS series_source_event_id int REFERENCES events(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS template_snapshot jsonb;
      ALTER TABLE events DROP CONSTRAINT IF EXISTS events_format_rules_check;
      ALTER TABLE events ADD CONSTRAINT events_format_rules_check CHECK (
        (format <> 'player_game' OR (min_participants IS NOT NULL AND max_participants IS NOT NULL))
        AND (format <> 'head_to_head' OR (min_participants IS NOT NULL AND max_participants IS NOT NULL AND min_participants BETWEEN 2 AND 4 AND max_participants BETWEEN 2 AND 4 AND (status <> 'published' OR level_min IS NOT NULL)))
        AND (format <> 'coached_session' OR (max_participants IS NOT NULL AND host_name IS NOT NULL))
        AND (format <> 'team' OR (registration_mode = 'application' AND min_participants IS NULL AND max_participants IS NULL))
        AND (team_count IS NULL OR format IN ('player_game', 'team'))
        AND ((team_count IS NULL) = (team_size IS NULL))
        AND (level_min IS NULL OR level_max IS NULL OR array_position(ARRAY['beginner','intermediate','advanced'],level_min) <= array_position(ARRAY['beginner','intermediate','advanced'],level_max))
      ) NOT VALID;
      CREATE TABLE IF NOT EXISTS event_teams (
        id serial PRIMARY KEY,
        event_id int NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        name text NOT NULL,
        capacity int CHECK (capacity > 0),
        captain_user_id int REFERENCES users(id) ON DELETE SET NULL,
        looking_for jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(looking_for) = 'array'),
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS event_teams_event_idx ON event_teams(event_id);
      CREATE TABLE IF NOT EXISTS event_role_slots (
        id serial PRIMARY KEY,
        event_id int NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        team_id int REFERENCES event_teams(id) ON DELETE CASCADE,
        code text NOT NULL,
        name text NOT NULL,
        capacity int NOT NULL CHECK (capacity > 0)
      );
      CREATE INDEX IF NOT EXISTS event_role_slots_event_idx ON event_role_slots(event_id);
      CREATE UNIQUE INDEX IF NOT EXISTS event_role_slots_team_code_idx ON event_role_slots(team_id, code) WHERE team_id IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS event_role_slots_event_code_idx ON event_role_slots(event_id, code) WHERE team_id IS NULL;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_participations_team_fk' AND conrelid = 'event_participations'::regclass) THEN
          ALTER TABLE event_participations ADD CONSTRAINT event_participations_team_fk
            FOREIGN KEY (team_id) REFERENCES event_teams(id) ON DELETE SET NULL;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_participations_role_slot_fk' AND conrelid = 'event_participations'::regclass) THEN
          ALTER TABLE event_participations ADD CONSTRAINT event_participations_role_slot_fk
            FOREIGN KEY (role_slot_id) REFERENCES event_role_slots(id) ON DELETE SET NULL;
        END IF;
      END $$;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE event_participations DROP CONSTRAINT IF EXISTS event_participations_role_slot_fk;
      ALTER TABLE event_participations DROP CONSTRAINT IF EXISTS event_participations_team_fk;
      DROP TABLE IF EXISTS event_role_slots;
      DROP TABLE IF EXISTS event_teams;
      ALTER TABLE events DROP CONSTRAINT IF EXISTS events_format_rules_check;
      ALTER TABLE events ADD CONSTRAINT events_format_rules_check CHECK (
        (format <> 'player_game' OR (min_participants IS NOT NULL AND max_participants IS NOT NULL))
        AND (format <> 'head_to_head' OR (min_participants IS NOT NULL AND max_participants IS NOT NULL AND min_participants BETWEEN 2 AND 4 AND max_participants BETWEEN 2 AND 4 AND skill_level IS NOT NULL))
        AND (format <> 'coached_session' OR (max_participants IS NOT NULL AND host_name IS NOT NULL))
        AND (format <> 'team' OR (registration_mode = 'application' AND min_participants IS NULL AND max_participants IS NULL))
      ) NOT VALID;
      ALTER TABLE events
        DROP COLUMN IF EXISTS template_snapshot,
        DROP COLUMN IF EXISTS series_source_event_id,
        DROP COLUMN IF EXISTS waitlist_enabled,
        DROP COLUMN IF EXISTS team_size,
        DROP COLUMN IF EXISTS team_count,
        DROP COLUMN IF EXISTS prizes,
        DROP COLUMN IF EXISTS application_question,
        DROP COLUMN IF EXISTS roles,
        DROP COLUMN IF EXISTS equipment,
        DROP COLUMN IF EXISTS beginner_friendly,
        DROP COLUMN IF EXISTS level_max,
        DROP COLUMN IF EXISTS level_min;
    `);
  }
}
