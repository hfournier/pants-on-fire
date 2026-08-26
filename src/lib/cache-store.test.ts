import { NetlifyDB } from "@netlify/database-dev";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { submitPost, type EmbedMetadata } from "./cache-store";

const migrationsDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../netlify/database/migrations"
);

const embed: EmbedMetadata = {
  embedHtml: "<blockquote>Some post</blockquote>",
  authorName: "Jack",
  authorUrl: "https://x.com/jack",
};

describe("submitPost", () => {
  let db: NetlifyDB;

  beforeAll(async () => {
    db = new NetlifyDB();
    await db.start();
    await db.applyMigrations(migrationsDir);
  });

  afterEach(async () => {
    await db.query("TRUNCATE TABLE cache");
  });

  afterAll(async () => {
    await db.stop();
  });

  it("creates a new Cache row on first submission, with an empty FactCheck history", async () => {
    const result = await submitPost(
      "https://x.com/jack/status/123",
      "Some tombstone text",
      embed,
      { pool: db }
    );

    expect(result.created).toBe(true);
    expect(result.entry).toEqual({
      canonicalUrl: "https://x.com/jack/status/123",
      tombstoneText: "Some tombstone text",
      embed,
      factCheckHistory: [],
    });
  });

  it("performs no write and returns the existing row's data unchanged on a later submission of the same canonical URL", async () => {
    const first = await submitPost(
      "https://x.com/jack/status/123",
      "Original tombstone text",
      embed,
      { pool: db }
    );

    const second = await submitPost(
      "https://x.com/jack/status/123",
      "A different visitor's edit that should be discarded",
      { ...embed, authorName: "Someone else" },
      { pool: db }
    );

    expect(second.created).toBe(false);
    expect(second.entry).toEqual(first.entry);
  });

  it("creates independent rows for different canonical URLs", async () => {
    const first = await submitPost(
      "https://x.com/jack/status/123",
      "First post text",
      embed,
      { pool: db }
    );

    const second = await submitPost(
      "https://truthsocial.com/@realDonaldTrump/456",
      "Second post text",
      { ...embed, authorName: "Someone else" },
      { pool: db }
    );

    expect(first.created).toBe(true);
    expect(second.created).toBe(true);
    expect(second.entry.canonicalUrl).not.toBe(first.entry.canonicalUrl);
  });
});
