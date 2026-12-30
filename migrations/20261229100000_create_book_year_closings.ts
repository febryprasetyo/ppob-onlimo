import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  // Satu baris per tahun buku yang sudah ditutup. Tahun tanpa baris = masih terbuka.
  await knex.schema.createTable("book_year_closings", (table) => {
    table.integer("year").primary();
    table.string("closed_by", 80).notNullable();
    table.timestamp("closed_at").notNullable().defaultTo(knex.fn.now());
    table.jsonb("summary").notNullable().comment("Rekap total tahun buku saat ditutup");
  });

  // History dan rekap difilter per tahun lewat created_at
  await knex.schema.alterTable("trx_pln", (table) => table.index(["created_at"]));
  await knex.schema.alterTable("trx_orbit", (table) => table.index(["created_at"]));
  await knex.schema.alterTable("trx_emoney", (table) => table.index(["created_at"]));
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("trx_emoney", (table) => table.dropIndex(["created_at"]));
  await knex.schema.alterTable("trx_orbit", (table) => table.dropIndex(["created_at"]));
  await knex.schema.alterTable("trx_pln", (table) => table.dropIndex(["created_at"]));
  await knex.schema.dropTableIfExists("book_year_closings");
}
