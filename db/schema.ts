import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const clothes = sqliteTable("clothes", {
  id: integer("id").primaryKey({ autoIncrement: true }), name: text("name").notNull(), type: text("type").notNull(),
  brand: text("brand").notNull().default(""), description: text("description").notNull().default(""), imageKey: text("image_key").notNull(),
  deprecated: integer("deprecated", { mode: "boolean" }).notNull().default(false), createdAt: text("created_at").notNull(),
});
export const outfits = sqliteTable("outfits", {
  id: integer("id").primaryKey({ autoIncrement: true }), description: text("description").notNull().default(""),
  imageKey: text("image_key").notNull(), createdAt: text("created_at").notNull(),
});
export const outfitClothes = sqliteTable("outfit_clothes", {
  outfitId: integer("outfit_id").notNull(), clothingId: integer("clothing_id").notNull(),
});

