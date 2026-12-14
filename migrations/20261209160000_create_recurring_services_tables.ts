import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  // 1. recurring_groups
  await knex.schema.createTable("recurring_groups", (table) => {
    table.increments("id").primary();
    table.string("name", 120).notNullable().unique();
    table.string("code", 40).nullable();
    table.text("description").nullable();
    table.string("default_sku", 60).notNullable().defaultTo("telkom5gb");
    table.integer("default_billing_day").nullable();
    table.boolean("is_active").notNullable().defaultTo(true);
    table.timestamps(true, true);
  });

  // Seed 1 default group if empty
  const existingCount = await knex("recurring_groups").count("* as cnt").first();
  const count = Number(existingCount?.cnt || 0);
  if (count === 0) {
    await knex("recurring_groups").insert({
      name: "Paket Data Mesin (Non-Onlimo)",
      code: "NON-ONLIMO",
      description: "Layanan paket data berkala bulanan di luar stasiun ONLIMO",
      default_sku: "telkom5gb",
      is_active: true,
    });
  }

  // 2. recurring_targets
  await knex.schema.createTable("recurring_targets", (table) => {
    table.increments("id").primary();
    table
      .integer("group_id")
      .unsigned()
      .notNullable()
      .references("id")
      .inTable("recurring_groups")
      .onDelete("RESTRICT");
    table.string("nama_lokasi", 160).notNullable();
    table.string("customer_no", 40).notNullable();
    table.string("default_sku", 60).notNullable().defaultTo("telkom5gb");
    table.integer("billing_day").nullable();
    table.string("pic_name", 120).nullable();
    table.string("pic_wa", 40).nullable();
    table.text("keterangan").nullable();
    table.boolean("is_active").notNullable().defaultTo(true);
    table.string("last_trx_status", 20).nullable();
    table.timestamp("last_trx_at").nullable();
    table.timestamps(true, true);

    table.index(["group_id", "is_active"]);
    table.index(["customer_no"]);
  });

  // 3. trx_recurring
  await knex.schema.createTable("trx_recurring", (table) => {
    table.string("ref_id", 64).primary().unique();
    table
      .integer("target_id")
      .unsigned()
      .notNullable()
      .references("id")
      .inTable("recurring_targets")
      .onDelete("RESTRICT");
    table
      .integer("group_id")
      .unsigned()
      .notNullable()
      .references("id")
      .inTable("recurring_groups")
      .onDelete("RESTRICT");
    table.string("group_name_snapshot", 120).notNullable();
    table.string("lokasi_snapshot", 160).notNullable();
    table.string("customer_no", 40).notNullable();
    table.string("sku", 60).notNullable();
    table.string("product_name_snapshot", 200).nullable();
    table.decimal("price", 14, 2).notNullable().defaultTo(0);
    table.enum("status", ["PENDING", "SUCCESS", "FAILED"]).notNullable().defaultTo("PENDING");
    table.text("sn_ref").nullable();
    table.text("message").nullable();
    table.text("raw_response").nullable();
    table.boolean("is_billed").notNullable().defaultTo(false);
    table.string("executed_by", 80).nullable();
    table.timestamps(true, true);

    table.index(["target_id", "created_at"]);
    table.index(["group_id", "created_at"]);
    table.index(["status", "created_at"]);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("trx_recurring");
  await knex.schema.dropTableIfExists("recurring_targets");
  await knex.schema.dropTableIfExists("recurring_groups");
}
