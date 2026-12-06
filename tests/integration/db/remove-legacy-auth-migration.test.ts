// @vitest-environment node

import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";

import { Client } from "pg";
import { expect, it } from "vitest";

const databaseUrl =
  process.env.DATABASE_URL ?? "postgresql://colaqui:colaqui_dev@localhost:55432/colaqui";
const migrations = new URL("../../../prisma/migrations/", import.meta.url);
const initialMigration = "20261030022134_initial_domain";
const removalMigration = "20261206003000_remove_legacy_auth";
const catalogTables = [
  "Product",
  "ProductPhoto",
  "ChannelConnection",
  "Listing",
  "ListingAttempt",
  "AssistedTask",
  "Sale",
];

async function readCatalog(client: Client) {
  return Promise.all(catalogTables.map(async (table) => {
    const result = await client.query(`SELECT * FROM "${table}" ORDER BY id`);
    return result.rows;
  }));
}

it("removes the legacy auth tables and preserves existing catalog records", async () => {
  const client = new Client({ connectionString: databaseUrl });
  const schema = `migration_${randomUUID().replaceAll("-", "")}`;
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    await client.query(`SET search_path TO "${schema}"`);
    await client.query(
      await readFile(new URL(`${initialMigration}/migration.sql`, migrations), "utf8"),
    );
    await client.query(`
      INSERT INTO "Owner" ("id", "email", "passwordHash", "updatedAt")
        VALUES ('00000000-0000-4000-8000-000000000001', 'owner@example.test', 'hash', now());
      INSERT INTO "OwnerSession" ("id", "ownerId", "tokenHash", "expiresAt")
        VALUES ('00000000-0000-4000-8000-000000000002',
                '00000000-0000-4000-8000-000000000001', 'token-hash', now());
      INSERT INTO "LoginAttempt" ("id", "identityHash", "ipHash", "updatedAt")
        VALUES ('00000000-0000-4000-8000-000000000003', 'identity-hash', 'ip-hash', now());
      INSERT INTO "Product" ("id", "title", "description", "condition", "priceCents", "updatedAt")
        VALUES ('00000000-0000-4000-8000-000000000004', 'Cadeira', 'Cadeira usada', 'GOOD', 12000, now());
      INSERT INTO "ProductPhoto" (
        "id", "productId", "objectKey", "processedObjectKey", "bucket", "mimeType", "sizeBytes",
        "width", "height", "checksum", "sortOrder", "updatedAt"
      ) VALUES ('00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000004',
                'original.jpg', 'processed.webp', 'colaqui', 'image/jpeg', 100, 20, 20, 'sha256', 0, now());
      INSERT INTO "ChannelConnection" ("id", "platform", "mode", "updatedAt")
        VALUES ('00000000-0000-4000-8000-000000000006', 'MERCADO_LIVRE', 'API', now());
      INSERT INTO "Listing" ("id", "productId", "platform", "mode", "updatedAt")
        VALUES ('00000000-0000-4000-8000-000000000007',
                '00000000-0000-4000-8000-000000000004', 'MERCADO_LIVRE', 'API', now());
      INSERT INTO "ListingAttempt" ("id", "listingId", "operation", "idempotencyKey")
        VALUES ('00000000-0000-4000-8000-000000000008',
                '00000000-0000-4000-8000-000000000007', 'PUBLISH', 'publish-1');
      INSERT INTO "AssistedTask" ("id", "listingId", "type", "preparedPayload", "updatedAt")
        VALUES ('00000000-0000-4000-8000-000000000009',
                '00000000-0000-4000-8000-000000000007', 'PUBLISH', '{}', now());
      INSERT INTO "Sale" ("id", "productId", "sourceType", "sourceListingId", "status", "updatedAt")
        VALUES ('00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000004',
                'LISTING', '00000000-0000-4000-8000-000000000007', 'PAID', now());
    `);
    const before = await readCatalog(client);
    expect(before.map((rows) => rows.length)).toEqual([1, 1, 1, 1, 1, 1, 1]);

    for (const name of (await readdir(migrations)).sort()) {
      if (name > initialMigration && name <= removalMigration) {
        await client.query(await readFile(new URL(`${name}/migration.sql`, migrations), "utf8"));
      }
    }

    const { rows: legacyTables } = await client.query(
      `SELECT tablename FROM pg_tables
        WHERE schemaname = $1 AND tablename IN ('Owner', 'OwnerSession', 'LoginAttempt')`,
      [schema],
    );
    expect(legacyTables).toEqual([]);
    expect(await readCatalog(client)).toEqual(before);
  } finally {
    await client.query("ROLLBACK");
    try {
      await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await client.end();
    }
  }
});
