import { migrate } from "../src/db/migrate.js";

migrate();
console.log("DB migrations applied.");

