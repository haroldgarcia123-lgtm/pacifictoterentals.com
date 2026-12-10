import fs from "fs";
import path from "path";

/** SQLite file used by the server. Unset or blank keeps the original ./data.db location. */
export function resolveDatabasePath(envValue: string | undefined = process.env.DATABASE_PATH): string {
  const configured = envValue?.trim();
  return configured ? configured : "./data.db";
}

/** Creates the folder that will hold the database file. Existing folders are left as they are. */
export function ensureDatabaseDirectory(databasePath: string): void {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
}
