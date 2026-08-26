import { getDatabase } from "@netlify/database";

export interface EmbedMetadata {
  embedHtml: string;
  authorName: string;
  authorUrl: string;
}

export type FactCheckRecord = Record<string, unknown>;

export interface CacheEntry {
  canonicalUrl: string;
  tombstoneText: string;
  embed: EmbedMetadata;
  factCheckHistory: FactCheckRecord[];
}

export interface SubmitPostResult {
  entry: CacheEntry;
  created: boolean;
}

/**
 * Matches both `pg.Pool.query` (the real `getDatabase().pool` used in
 * production) and `NetlifyDB.query` (the embedded test/local Postgres from
 * `@netlify/database-dev`), so store functions work unchanged against either.
 */
export interface QueryExecutor {
  query<Row>(text: string, params?: unknown[]): Promise<{ rows: Row[] }>;
}

export interface CacheStoreDeps {
  pool: QueryExecutor;
}

let defaultPool: QueryExecutor | undefined;

function getDefaultPool(): QueryExecutor {
  const existing = defaultPool;
  if (existing) return existing;

  const created = getDatabase().pool;
  defaultPool = created;
  return created;
}

interface CacheRow {
  canonical_url: string;
  tombstone_text: string;
  embed: EmbedMetadata;
  fact_check_history: FactCheckRecord[];
}

function toCacheEntry(row: CacheRow): CacheEntry {
  return {
    canonicalUrl: row.canonical_url,
    tombstoneText: row.tombstone_text,
    embed: row.embed,
    factCheckHistory: row.fact_check_history,
  };
}

/**
 * A Post's first submission of a canonical URL creates its Tombstone and
 * Cache row. Any later submission of the same canonical URL is a read of the
 * existing row, never a write — the passed-in `tombstoneText`/`embed` are
 * ignored once a row already exists.
 */
export async function submitPost(
  canonicalUrl: string,
  tombstoneText: string,
  embed: EmbedMetadata,
  deps: CacheStoreDeps = { pool: getDefaultPool() }
): Promise<SubmitPostResult> {
  const { pool } = deps;

  const inserted = await pool.query<CacheRow>(
    `INSERT INTO cache (canonical_url, tombstone_text, embed, fact_check_history)
     VALUES ($1, $2, $3::jsonb, '[]'::jsonb)
     ON CONFLICT (canonical_url) DO NOTHING
     RETURNING canonical_url, tombstone_text, embed, fact_check_history`,
    [canonicalUrl, tombstoneText, JSON.stringify(embed)]
  );

  if (inserted.rows.length > 0) {
    return { entry: toCacheEntry(inserted.rows[0]), created: true };
  }

  const existing = await pool.query<CacheRow>(
    `SELECT canonical_url, tombstone_text, embed, fact_check_history
     FROM cache
     WHERE canonical_url = $1`,
    [canonicalUrl]
  );

  return { entry: toCacheEntry(existing.rows[0]), created: false };
}
