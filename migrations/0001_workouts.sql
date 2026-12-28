-- No names, emails, voice or video in these two tables. user_id is a hash of a random number your browser made up.
CREATE TABLE users (
  user_id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);
CREATE TABLE workouts (
  workout_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  exercise TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  seconds INTEGER NOT NULL,
  counted INTEGER NOT NULL,
  refused INTEGER NOT NULL
);
CREATE INDEX workouts_by_user ON workouts(user_id, started_at DESC);
