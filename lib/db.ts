import "server-only";
import { FAMILY } from "@/data/family";
import { STARTER_ITEMS } from "@/data/items";
import { MEALS, type MealType } from "@/lib/meals";

type Row = Record<string, unknown>;
type Db = {
  query: <T extends Row>(sql: string, params?: unknown[]) => Promise<T[]>;
  script: (sql: string) => Promise<unknown>;
};

const SCHEMA = `
  SELECT pg_advisory_xact_lock(711271);
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    joined_on DATE NOT NULL
  );
  CREATE TABLE IF NOT EXISTS items (
    id SERIAL PRIMARY KEY,
    meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner')),
    name TEXT NOT NULL,
    usage_count INTEGER NOT NULL DEFAULT 0,
    UNIQUE (meal_type, name)
  );
  CREATE TABLE IF NOT EXISTS meals (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    meal_date DATE NOT NULL,
    meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner')),
    eaten_at TIME NOT NULL,
    items TEXT[] NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, meal_date, meal_type)
  );
`;

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  let db: Db;
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 5 });
    // Without a listener, a dropped idle connection would crash the process.
    pool.on("error", (e) => console.error("Postgres pool error", e));
    db = {
      query: async <T extends Row>(sql: string, params?: unknown[]) => (await pool.query<T>(sql, params)).rows,
      script: (sql) => pool.query(sql),
    };
  } else if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Connect a Postgres database to this project.");
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { mkdirSync } = await import("node:fs");
    mkdirSync(".data", { recursive: true });
    const lite = await PGlite.create(".data/pg");
    db = {
      query: async <T extends Row>(sql: string, params?: unknown[]) => (await lite.query<T>(sql, params)).rows,
      script: (sql) => lite.exec(`BEGIN; ${sql} COMMIT;`),
    };
  }

  await db.script(SCHEMA);
  // Names used to be typed in. Match earlier spellings to the fixed list so their meals carry over.
  for (const { key, label } of FAMILY) {
    await db.query(
      `UPDATE users SET name = $1
       WHERE id = (SELECT min(id) FROM users WHERE lower(name) = lower($1) OR name = $2)
         AND NOT EXISTS (SELECT 1 FROM users WHERE name = $1)`,
      [key, label],
    );
  }
  for (const { type } of MEALS) {
    const names = STARTER_ITEMS[type].map((n) => n.normalize("NFC").trim());
    if (names.length === 0) continue;
    await db.query(
      `INSERT INTO items (meal_type, name)
       SELECT $1, n FROM unnest($2::text[]) WITH ORDINALITY AS t (n, pos) ORDER BY pos
       ON CONFLICT DO NOTHING`,
      [type, names],
    );
  }
  return db;
}

// Kept on globalThis so dev reloads do not open the embedded database twice.
const store = globalThis as unknown as { dietDb?: Promise<Db> };

function getDb(): Promise<Db> {
  store.dietDb ??= connect().catch((e) => {
    store.dietDb = undefined;
    throw e;
  });
  return store.dietDb;
}

export type User = { id: number; name: string; joinedOn: string };
export type Meal = { date: string; type: MealType; time: string; items: string[] };

const USER_COLUMNS = `id, name, joined_on::text AS "joinedOn"`;

export async function findUser(id: number): Promise<User | undefined> {
  return (await (await getDb()).query<User>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]))[0];
}

/** Finds the person, or adds them on their first visit. Missed meals count from that day. */
export async function findOrAddUser(name: string, today: string): Promise<User> {
  const rows = await (await getDb()).query<User>(
    `INSERT INTO users (name, joined_on) VALUES ($1, $2)
     ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
     RETURNING ${USER_COLUMNS}`,
    [name, today],
  );
  return rows[0];
}

export async function listMeals(userId: number, from: string, to: string): Promise<Meal[]> {
  return (await getDb()).query<Meal>(
    `SELECT meal_date::text AS date, meal_type AS type, to_char(eaten_at, 'HH24:MI') AS time, items
     FROM meals WHERE user_id = $1 AND meal_date BETWEEN $2 AND $3
     ORDER BY meal_date, array_position(ARRAY['breakfast', 'lunch', 'dinner'], meal_type)`,
    [userId, from, to],
  );
}

/** Item names per meal, most used first across everyone. */
export async function listItems(): Promise<Record<MealType, string[]>> {
  const rows = await (await getDb()).query<{ type: MealType; name: string }>(
    `SELECT meal_type AS type, name FROM items ORDER BY usage_count DESC, id`,
  );
  const result: Record<MealType, string[]> = { breakfast: [], lunch: [], dinner: [] };
  for (const r of rows) result[r.type].push(r.name);
  return result;
}

/** Saves the meal and counts its items in one statement. False when that meal already exists. */
export async function insertMeal(userId: number, meal: Meal): Promise<boolean> {
  const rows = await (await getDb()).query<{ saved: number }>(
    `WITH m AS (
       INSERT INTO meals (user_id, meal_date, meal_type, eaten_at, items)
       VALUES ($1, $2, $3::text, $4, $5::text[])
       ON CONFLICT DO NOTHING RETURNING id
     ), i AS (
       INSERT INTO items (meal_type, name, usage_count)
       SELECT $3::text, n, 1 FROM unnest($5::text[]) AS n WHERE EXISTS (SELECT 1 FROM m) ORDER BY n
       ON CONFLICT (meal_type, name) DO UPDATE SET usage_count = items.usage_count + 1
     )
     SELECT count(*)::int AS saved FROM m`,
    [userId, meal.date, meal.type, meal.time, meal.items],
  );
  return rows[0].saved === 1;
}
