import "server-only";
import { FAMILY, familyLabel } from "@/data/family";
import { STARTER_ITEMS } from "@/data/items";
import { groupSharedMeals, MEALS, type MealType, type Quantities, type Quantity, type SharedMeal } from "@/lib/meals";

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
  ALTER TABLE meals ADD COLUMN IF NOT EXISTS quantities JSONB NOT NULL DEFAULT '{}';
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
export type Meal = { date: string; type: MealType; time: string; items: string[]; quantities: Quantities };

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
    `SELECT meal_date::text AS date, meal_type AS type, to_char(eaten_at, 'HH24:MI') AS time, items, quantities
     FROM meals WHERE user_id = $1 AND meal_date BETWEEN $2 AND $3
     ORDER BY meal_date, array_position(ARRAY['breakfast', 'lunch', 'dinner'], meal_type)`,
    [userId, from, to],
  );
}

export type FamilyMeal = Meal & { name: string };

/** Meals of everyone on the family list, optionally leaving one person out. */
export async function listFamilyMeals(from: string, to: string, exceptUserId = 0): Promise<FamilyMeal[]> {
  return (await getDb()).query<FamilyMeal>(
    `SELECT u.name, m.meal_date::text AS date, m.meal_type AS type, to_char(m.eaten_at, 'HH24:MI') AS time, m.items, m.quantities
     FROM meals m JOIN users u ON u.id = m.user_id
     WHERE m.user_id <> $1 AND m.meal_date BETWEEN $2 AND $3 AND u.name = ANY($4::text[])
     ORDER BY m.meal_date, m.created_at`,
    [exceptUserId, from, to, FAMILY.map((p) => p.key)],
  );
}

/** The day the first family member joined. */
export async function familySince(): Promise<string | null> {
  const rows = await (await getDb()).query<{ since: string | null }>(
    `SELECT min(joined_on)::text AS since FROM users WHERE name = ANY($1::text[])`,
    [FAMILY.map((p) => p.key)],
  );
  return rows[0].since;
}

/** What the rest of the family logged, by meal. */
export async function listSharedMeals(userId: number, from: string, to: string): Promise<Map<string, SharedMeal[]>> {
  const rows = await listFamilyMeals(from, to, userId);
  return groupSharedMeals(rows.map((r) => ({ ...r, name: familyLabel(r.name) ?? r.name })));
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

/** The quantity this person last entered for each item, in any meal. */
export async function listLastQuantities(userId: number): Promise<Quantities> {
  const rows = await (await getDb()).query<{ item: string; quantity: Quantity }>(
    `SELECT DISTINCT ON (q.key) q.key AS item, q.value AS quantity
     FROM meals m, jsonb_each(m.quantities) q WHERE m.user_id = $1
     ORDER BY q.key, m.created_at DESC, m.id DESC`,
    [userId],
  );
  return Object.fromEntries(rows.map((r) => [r.item, r.quantity]));
}

/** Saves the meal and counts its items in one statement. False when that meal already exists. */
export async function insertMeal(userId: number, meal: Meal): Promise<boolean> {
  const rows = await (await getDb()).query<{ saved: number }>(
    `WITH m AS (
       INSERT INTO meals (user_id, meal_date, meal_type, eaten_at, items, quantities)
       VALUES ($1, $2, $3::text, $4, $5::text[], $6::jsonb)
       ON CONFLICT DO NOTHING RETURNING id
     ), i AS (
       INSERT INTO items (meal_type, name, usage_count)
       SELECT $3::text, n, 1 FROM unnest($5::text[]) AS n WHERE EXISTS (SELECT 1 FROM m) ORDER BY n
       ON CONFLICT (meal_type, name) DO UPDATE SET usage_count = items.usage_count + 1
     )
     SELECT count(*)::int AS saved FROM m`,
    [userId, meal.date, meal.type, meal.time, meal.items, JSON.stringify(meal.quantities)],
  );
  return rows[0].saved === 1;
}

/** Drops typed-in names that no meal uses any more, such as a corrected typo. Starter items stay. */
async function dropUnusedItems(type: MealType) {
  await (await getDb()).query(
    `DELETE FROM items WHERE meal_type = $1 AND usage_count = 0 AND NOT (name = ANY($2::text[]))`,
    [type, STARTER_ITEMS[type].map((n) => n.normalize("NFC").trim())],
  );
}

/** Updates a saved meal and moves usage counts from removed items to added ones. */
export async function changeMeal(userId: number, meal: Meal): Promise<boolean> {
  const rows = await (await getDb()).query<{ changed: number }>(
    `WITH old AS (
       SELECT id, items FROM meals WHERE user_id = $1 AND meal_date = $2 AND meal_type = $3::text FOR UPDATE
     ), m AS (
       UPDATE meals SET eaten_at = $4, items = $5::text[], quantities = $6::jsonb FROM old WHERE meals.id = old.id RETURNING meals.id
     ), removed AS (
       UPDATE items SET usage_count = greatest(usage_count - 1, 0)
       WHERE meal_type = $3::text
         AND name IN (SELECT unnest(old.items) FROM old EXCEPT SELECT unnest($5::text[]))
     ), added AS (
       INSERT INTO items (meal_type, name, usage_count)
       SELECT $3::text, n, 1 FROM (SELECT unnest($5::text[]) EXCEPT SELECT unnest(old.items) FROM old) AS t (n)
       WHERE EXISTS (SELECT 1 FROM old) ORDER BY n
       ON CONFLICT (meal_type, name) DO UPDATE SET usage_count = items.usage_count + 1
     )
     SELECT count(*)::int AS changed FROM m`,
    [userId, meal.date, meal.type, meal.time, meal.items, JSON.stringify(meal.quantities)],
  );
  await dropUnusedItems(meal.type);
  return rows[0].changed === 1;
}

/** Deletes a saved meal and takes its items out of the usage counts. */
export async function removeMeal(userId: number, date: string, type: MealType): Promise<boolean> {
  const rows = await (await getDb()).query<{ removed: number }>(
    `WITH d AS (
       DELETE FROM meals WHERE user_id = $1 AND meal_date = $2 AND meal_type = $3::text RETURNING items
     ), u AS (
       UPDATE items SET usage_count = greatest(usage_count - 1, 0)
       WHERE meal_type = $3::text AND name IN (SELECT unnest(d.items) FROM d)
     )
     SELECT count(*)::int AS removed FROM d`,
    [userId, date, type],
  );
  await dropUnusedItems(type);
  return rows[0].removed === 1;
}
