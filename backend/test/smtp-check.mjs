// Explicit non-sending check. Excluded from the isolated test suite.
import "dotenv/config";
import { mail } from "../src/services/mail.js";
import { configureDns } from "../src/config/db.js";

try {
  configureDns(process.env.MONGO_URI || "");
  await mail.verify();
  console.log("SMTP authentication succeeded. No email sent.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
