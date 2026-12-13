CREATE TABLE snapshots (
  source TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated INTEGER NOT NULL,
  retry_after INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX snapshots_age ON snapshots(updated);
--> statement-breakpoint
CREATE TABLE ribbons (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  settings TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_served_at TEXT,
  installed_at TEXT
);
--> statement-breakpoint
CREATE INDEX ribbons_source ON ribbons(source);
--> statement-breakpoint
CREATE TABLE quotas (
  bucket TEXT PRIMARY KEY,
  expires INTEGER NOT NULL,
  hits INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX quotas_expires ON quotas(expires);
