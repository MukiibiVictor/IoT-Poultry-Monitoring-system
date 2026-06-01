/**
 * Database adapter — automatically selects the right implementation:
 * - No DATABASE_URL → file-backed JSON dev store (dev-data.json)
 * - DATABASE_URL set → MySQL via Drizzle ORM
 */

export * from "./devDb";
