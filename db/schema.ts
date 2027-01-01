import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// One two-person library per Site. Only the Site-scoped IDs are stored.
export const members=sqliteTable('members',{
  slot:text('slot').primaryKey().notNull(),
  user:text('user_id').notNull().unique(),
  joined:integer('joined_at').notNull()
});
export const invitations=sqliteTable('invitations',{
  slot:text('slot').primaryKey().notNull(),
  digest:text('digest').notNull(),
  expires:integer('expires_at').notNull()
});
export const versions=sqliteTable('versions',{
  id:text('id').primaryKey().notNull(),
  author:text('author').notNull(),
  name:text('name').notNull(),
  note:text('note').notNull(),
  scene:text('scene').notNull(),
  created:integer('created_at').notNull(),
  updated:integer('updated_at').notNull(),
  revision:integer('revision').notNull().default(1)
});
