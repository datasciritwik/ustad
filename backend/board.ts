// The public board: only people who asked to be on it, under their own name if they typed one or a made-up one, with their streak and days trained.
import { cleanName } from "../frontend/name.js";
import { fit } from "./names.ts";
import { hash, isId, read, reply, type Database, type Limit } from "./workouts.ts";

// Funny and kind. Nothing about bodies, caste, religion, gender, region or politics.
export const FIRST = ["Sleepy", "Cheerful", "Mighty", "Brave", "Dancing", "Giggly", "Jolly", "Happy", "Zippy", "Bouncy", "Sparkly", "Sunny", "Breezy", "Curious", "Dashing", "Gentle", "Humble", "Lucky", "Merry", "Peppy", "Snazzy", "Speedy", "Cosmic", "Crispy", "Electric", "Fearless", "Funky", "Groovy", "Hopeful", "Jazzy", "Patient", "Plucky", "Quirky", "Singing", "Steady", "Whistling", "Chatty", "Dreamy", "Bubbly", "Turbo"];
export const SECOND = ["Samosa", "Jalebi", "Pakora", "Idli", "Dosa", "Vada", "Paratha", "Chutney", "Lassi", "Chai", "Kulfi", "Barfi", "Poha", "Upma", "Biscuit", "Mango", "Guava", "Papaya", "Coconut", "Banana", "Litchi", "Chikoo", "Papad", "Momo", "Halwa", "Sharbat", "Toffee", "Popcorn", "Rickshaw", "Scooter", "Kite", "Peacock", "Parrot", "Squirrel", "Tiger", "Panda", "Otter", "Tiffin", "Teapot", "Rocket"];

const INDIA = 5.5 * 3600_000, DAY = 86_400_000, TOP = 50;

export const makeName = (random = Math.random) => {
  const pick = (list: string[]) => list[Math.floor(random() * list.length)];
  return `${pick(FIRST)} ${pick(SECOND)} ${1 + Math.floor(random() * 99)}`;
};

// Days are numbered by India's calendar. Days in a row share the same "day minus its place", which makes a run.
const BOARD = `
WITH days AS (
  SELECT DISTINCT user_id, CAST((started_at + ${INDIA}) / ${DAY} AS INTEGER) AS day FROM workouts
  WHERE counted > 0 AND user_id IN (SELECT user_id FROM board)
), runs AS (
  SELECT user_id, day, day - row_number() OVER (PARTITION BY user_id ORDER BY day) AS run FROM days
), streaks AS (
  SELECT user_id, count(*) AS length, max(day) AS last FROM runs GROUP BY user_id, run
), people AS (
  SELECT user_id, max(CASE WHEN last >= ? THEN length ELSE 0 END) AS streak, sum(length) AS days FROM streaks GROUP BY user_id
), ranked AS (
  SELECT board.user_id, name, coalesce(streak, 0) AS streak, coalesce(days, 0) AS days,
    row_number() OVER (ORDER BY coalesce(streak, 0) DESC, coalesce(days, 0) DESC, joined_at, board.user_id) AS rank
  FROM board LEFT JOIN people ON people.user_id = board.user_id
)
SELECT rank, name, streak, days, user_id = ? AS you FROM ranked WHERE rank <= ${TOP} OR user_id = ? ORDER BY rank`;
type Row = { rank: number; name: string; streak: number; days: number; you: number };

/** The name they typed, with a number if someone else has it: "Rahul", then "Rahul 2". */
async function freeName(DB: Database, name: string, user: string): Promise<string> {
  // Everything that starts with "Rahul " sorts before "Rahul!".
  const { results } = await DB.prepare("SELECT name FROM board WHERE (name = ? OR (name > ? AND name < ?)) AND user_id <> ?").bind(name, `${name} `, `${name}!`, user).all<{ name: string }>();
  const taken = new Set(results.map((r) => r.name));
  let free = name;
  for (let n = 2; taken.has(free); n++) free = `${name} ${n}`;
  return free;
}

/** POST /api/board joins, or with `rename` changes the name of someone on it; `name` is the one they typed, if any. DELETE leaves. POST /api/board/list reads the board. */
export async function board(req: Request, url: URL, env: { DB?: Database; SAVE_LIMIT?: Limit }, now = Date.now(), random = Math.random): Promise<Response> {
  const list = url.pathname === "/api/board/list";
  if (req.method !== "POST" && (list || req.method !== "DELETE")) return reply({ error: "Not found" }, 404);
  const m = await read(req, url, env);
  if (m instanceof Response) return m;
  // You can look at the board without saying who you are.
  if (list ? !m || (m.user !== undefined && !isId(m.user)) : !isId(m?.user)) return reply({ error: "That doesn't look right" }, 400);
  const DB = env.DB!, user = m.user === undefined ? "" : await hash(m.user);

  if (list) {
    const yesterday = Math.floor((now + INDIA) / DAY) - 1; // a streak lives until the end of the next day
    const { results } = await DB.prepare(BOARD).bind(yesterday, user, user).all<Row>();
    const mine = results.find((r) => r.you);
    return reply({
      rows: results.filter((r) => r.rank <= TOP).map(({ name, streak, days, you }) => ({ name, streak, days, you: !!you })),
      you: mine ? { rank: mine.rank, name: mine.name, streak: mine.streak, days: mine.days } : null,
    });
  }
  if (req.method === "DELETE") {
    await DB.batch([DB.prepare("DELETE FROM board WHERE user_id = ?").bind(user)]);
    return reply({ deleted: true });
  }

  // Our page checks the name too, but anyone can write to this address.
  const typed = m.name === undefined ? undefined : cleanName(m.name);
  if (typed === null) return reply({ error: "That name won't work" }, 400);
  if (typed && !fit(typed)) return reply({ error: "Try another name" }, 422);

  const mine = () => DB.prepare("SELECT name FROM board WHERE user_id = ?").bind(user).first<{ name: string }>();
  const old = (await mine())?.name;
  if (!old && m.rename === true) return reply({ name: null }); // a new name never puts you on the board
  // Joining again keeps what you have, unless you've typed a different name since.
  if (old && m.rename !== true && (!typed || old.replace(/ \d+$/, "") === typed || old === typed)) return reply({ name: old });
  // Someone else may have the name already, or take it this very moment, so try a few.
  for (let tries = 0; tries < 20; tries++) {
    const name = typed ? await freeName(DB, typed, user) : makeName(random);
    if (name === old && typed) return reply({ name });
    await DB.batch(old
      ? [DB.prepare("UPDATE OR IGNORE board SET name = ? WHERE user_id = ?").bind(name, user)]
      : [DB.prepare("INSERT OR IGNORE INTO users (user_id, created_at) VALUES (?, ?)").bind(user, now),
         DB.prepare("INSERT OR IGNORE INTO board (user_id, name, joined_at) VALUES (?, ?, ?)").bind(user, name, now)]);
    const got = (await mine())?.name;
    if (got && got !== old) return reply({ name: got });
  }
  return reply({ error: "Couldn't find a free name. Try again." }, 503);
}
