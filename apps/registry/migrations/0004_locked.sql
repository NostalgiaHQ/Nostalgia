-- Whether players need a password to join: 1 or 0. The password itself never comes here.
ALTER TABLE servers ADD COLUMN locked INTEGER NOT NULL DEFAULT 0;
