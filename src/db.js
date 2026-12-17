const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(path.join(dataDir, 'guild.sqlite'));

db.exec(`
CREATE TABLE IF NOT EXISTS professions (
  guild_id    TEXT NOT NULL,
  user_id     TEXT NOT NULL,
  profession  TEXT NOT NULL,
  skill       INTEGER NOT NULL DEFAULT 300,
  channel_id  TEXT,
  PRIMARY KEY (guild_id, user_id, profession)
);

CREATE TABLE IF NOT EXISTS crafting_requests (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id      TEXT NOT NULL,
  requester_id  TEXT NOT NULL,
  crafter_id    TEXT NOT NULL,
  profession    TEXT NOT NULL,
  item_name     TEXT NOT NULL,
  quantity      INTEGER NOT NULL DEFAULT 1,
  notes         TEXT,
  status        TEXT NOT NULL DEFAULT 'pending', -- pending | accepted | completed | cancelled
  channel_id    TEXT,
  message_id    TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS raid_signups (
  guild_id  TEXT NOT NULL,
  user_id   TEXT NOT NULL,
  role      TEXT NOT NULL DEFAULT 'member', -- tank | healer | dps | member
  active    INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (guild_id, user_id)
);

CREATE TABLE IF NOT EXISTS consumable_tickets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id    TEXT NOT NULL,
  created_by  TEXT NOT NULL,
  title       TEXT NOT NULL,
  details     TEXT,
  status      TEXT NOT NULL DEFAULT 'open', -- open | fulfilled | closed
  channel_id  TEXT,
  message_id  TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

module.exports = db;