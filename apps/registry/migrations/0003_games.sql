-- Which game each server runs; the servers from before there was a second one run Counter-Strike. `edition` is Quake III
-- Arena's: 'demo' or 'full', the files the server runs on.
ALTER TABLE servers ADD COLUMN game TEXT NOT NULL DEFAULT 'cs16';
ALTER TABLE servers ADD COLUMN edition TEXT;
