-- Only people who asked to be on the public board. The name is one we made up, or one they typed.
CREATE TABLE board (
  user_id TEXT PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
  name TEXT NOT NULL UNIQUE,
  joined_at INTEGER NOT NULL
);
