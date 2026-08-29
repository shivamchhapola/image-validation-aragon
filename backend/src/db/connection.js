const knex = require('knex');
const config = require('../config');
const fs = require('fs');
const path = require('path');

let db = null;

function getDbInstance() {
  if (db) return db;

  if (config.databaseUrl) {
    console.log('[Database] Connecting to PostgreSQL database via DATABASE_URL...');
    db = knex({
      client: 'pg',
      connection: config.databaseUrl,
      pool: { min: 2, max: 10 }
    });
  } else {
    console.log('[Database] DATABASE_URL not set. Initializing local database engine via Knex ORM...');
    const dbDir = path.join(__dirname, '../../.data');
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    const sqlitePath = path.join(dbDir, 'app.sqlite');

    db = knex({
      client: 'sqlite3',
      connection: {
        filename: sqlitePath
      },
      useNullAsDefault: true
    });
  }

  return db;
}

async function initDbSchema() {
  const instance = getDbInstance();

  const hasTable = await instance.schema.hasTable('images');

  if (!hasTable) {
    console.log('[Database] Creating "images" table schema via Knex ORM...');
    await instance.schema.createTable('images', (table) => {
      table.string('id', 36).primary();
      table.string('original_name', 255).notNullable();
      table.string('stored_filename', 255).notNullable();
      table.string('mime_type', 100).notNullable();
      table.bigInteger('file_size').notNullable();
      table.integer('width').defaultTo(0);
      table.integer('height').defaultTo(0);
      table.string('status', 20).notNullable().defaultTo('PROCESSING').index();
      table.text('rejection_reason').nullable();
      table.text('s3_key').nullable();
      table.text('s3_url').nullable();
      table.string('perceptual_hash', 64).nullable().index();
      table.float('blur_score').defaultTo(0);
      table.integer('face_count').defaultTo(0);
      table.float('face_area_ratio').defaultTo(0);
      table.text('thumbnail_data').nullable();
      table.timestamp('created_at').defaultTo(instance.fn.now()).index();
      table.timestamp('updated_at').defaultTo(instance.fn.now());
    });
    console.log('[Database] "images" table schema created successfully.');
  } else {
    const hasThumb = await instance.schema.hasColumn('images', 'thumbnail_data');
    if (!hasThumb) {
      console.log('[Database] Adding "thumbnail_data" column to "images" table...');
      await instance.schema.alterTable('images', (table) => {
        table.text('thumbnail_data').nullable();
      });
    }
  }

  return instance;
}

module.exports = {
  getDbInstance,
  initDbSchema
};
