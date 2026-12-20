-- Apply after 003 and before deploying the transactional Player Hub handler.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS kaos_player_characters_owner_id
  ON kaos_player_characters (user_id, id);

ALTER TABLE kaos_player_profiles
  ALTER COLUMN active_character_id DROP DEFAULT,
  ALTER COLUMN active_character_id DROP NOT NULL;

UPDATE kaos_player_profiles AS profile SET active_character_id = NULL
WHERE active_character_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM kaos_player_characters AS character
  WHERE character.user_id = profile.user_id AND character.id = profile.active_character_id
);

CREATE UNIQUE INDEX IF NOT EXISTS kaos_clan_cps_clan_id
  ON kaos_clan_cps (clan_id, id);

UPDATE kaos_clan_members AS member SET cp_id = NULL
WHERE cp_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM kaos_clan_cps AS party WHERE party.clan_id = member.clan_id AND party.id = member.cp_id
);

UPDATE kaos_clan_invites AS invite SET cp_id = NULL, revoked_at = COALESCE(revoked_at, now())
WHERE cp_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM kaos_clan_cps AS party WHERE party.clan_id = invite.clan_id AND party.id = invite.cp_id
);

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'kaos_profiles_active_character_owner'
      AND conrelid = 'kaos_player_profiles'::regclass
  ) THEN
    ALTER TABLE kaos_player_profiles ADD CONSTRAINT kaos_profiles_active_character_owner
      FOREIGN KEY (user_id, active_character_id) REFERENCES kaos_player_characters (user_id, id)
      ON DELETE SET NULL (active_character_id);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'kaos_members_party_clan'
      AND conrelid = 'kaos_clan_members'::regclass
  ) THEN
    ALTER TABLE kaos_clan_members ADD CONSTRAINT kaos_members_party_clan
      FOREIGN KEY (clan_id, cp_id) REFERENCES kaos_clan_cps (clan_id, id) ON DELETE SET NULL (cp_id);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'kaos_invites_party_clan'
      AND conrelid = 'kaos_clan_invites'::regclass
  ) THEN
    ALTER TABLE kaos_clan_invites ADD CONSTRAINT kaos_invites_party_clan
      FOREIGN KEY (clan_id, cp_id) REFERENCES kaos_clan_cps (clan_id, id) ON DELETE SET NULL (cp_id);
  END IF;
END
$migration$;

COMMIT;
