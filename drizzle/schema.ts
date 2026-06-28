import { mysqlTable, varchar, text, datetime, double, longtext, mediumtext } from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

export const chats = mysqlTable("chats", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  sessionId: varchar("session_id", { length: 255 }).notNull(),
  role: varchar("role", { length: 50 }).notNull(), // 'user' or 'assistant'
  content: text("content").notNull(),
  thinkingText: text("thinking_text"),
  audioBase64: longtext("audio_base64"), // Support very long base64 TTS strings
  imageUrl: longtext("image_url"),       // Support base64 image storage fallback
  timestamp: datetime("timestamp").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const userSettings = mysqlTable("user_settings", {
  sessionId: varchar("session_id", { length: 255 }).primaryKey(),
  language: varchar("language", { length: 50 }).notNull().default("en-IN"),
  lat: varchar("lat", { length: 50 }),
  lon: varchar("lon", { length: 50 }),
});

export const plantAnalysisHistory = mysqlTable("plant_analysis_history", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  sessionId: varchar("session_id", { length: 255 }).notNull(),
  imageUrl: longtext("image_url").notNull(),
  plantName: varchar("plant_name", { length: 255 }),
  plantDescription: text("plant_description"),
  plantProbability: double("plant_probability"),
  disease: varchar("disease", { length: 255 }).notNull(),
  probability: double("probability").notNull(),
  symptoms: text("symptoms"),
  treatment: text("treatment"),
  prevention: text("prevention"),
  isHealthy: varchar("is_healthy", { length: 10 }).notNull(), // stored as 'true' or 'false'
  timestamp: datetime("timestamp").default(sql`CURRENT_TIMESTAMP`).notNull(),
});
