import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), "..");

const lockVersion = (name: string) =>
  readFileSync(path.join(root, "uv.lock"), "utf8").match(new RegExp(`name = "${name}"\\nversion = "([^"]+)"`))![1];

const npmVersion = (name: string) =>
  JSON.parse(readFileSync(path.join(process.cwd(), "node_modules", name, "package.json"), "utf8")).version as string;

const countFiles = (dir: string, ext: string) =>
  readdirSync(path.join(root, "datavault_dbt", dir)).filter((f) => f.endsWith(ext)).length;

export const stack = [
  { group: "Transform", tools: [["dbt-core", lockVersion("dbt-core")], ["dbt-duckdb", lockVersion("dbt-duckdb")]] },
  { group: "Storage", tools: [["DuckDB", lockVersion("duckdb")], ["pandas", lockVersion("pandas")]] },
  { group: "Site", tools: [["Next.js", npmVersion("next")], ["React", npmVersion("react")], ["Tailwind CSS", npmVersion("tailwindcss")], ["Recharts", npmVersion("recharts")], ["MapLibre GL", npmVersion("maplibre-gl")]] },
  { group: "Checks", tools: [["pytest", lockVersion("pytest")], ["Vitest", npmVersion("vitest")]] },
];

export const modelCounts = {
  staging: countFiles("models/staging", ".sql"),
  intermediate: countFiles("models/intermediate", ".sql"),
  marts: countFiles("models/marts", ".sql"),
};
