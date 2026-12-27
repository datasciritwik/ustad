-- Which trainer took over during a workout, and why. Nothing anyone said.
CREATE TABLE switches (
  switch_id TEXT PRIMARY KEY,
  workout_id TEXT NOT NULL REFERENCES workouts(workout_id) ON DELETE CASCADE,
  trainer TEXT NOT NULL,
  reason TEXT NOT NULL
);
CREATE INDEX switches_by_workout ON switches(workout_id);
