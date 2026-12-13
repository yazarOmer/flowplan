import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config } from "dotenv";

const envTestPath = resolve(__dirname, "../../.env.test");

if (existsSync(envTestPath)) {
  config({ path: envTestPath, override: true, quiet: true });
} else if (!process.env.CI) {
  throw new Error(
    ".env.test bulunamadı. Integration testleri production veritabanına " +
      "bağlanmasın diye yalnızca .env.test ile çalışır.",
  );
}
