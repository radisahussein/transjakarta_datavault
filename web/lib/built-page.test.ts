import { DuckDBInstance } from "@duckdb/node-api";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

// Carries the intent of the removed tests/test_dashboard.py: the page shows Unique riders equal to
// the distinct cards, and all four sections render. Run after `pnpm build`.
test("built page shows the distinct-card count as Unique riders in all four sections", async () => {
  const web = process.cwd();
  // The staging views read data/raw/transjakarta.csv relative to the repository root
  process.chdir(path.join(web, ".."));
  const instance = await DuckDBInstance.create("datavault.duckdb", { access_mode: "READ_ONLY" });
  const con = await instance.connect();
  const reader = await con.runAndReadAll("SELECT COUNT(DISTINCT card_id) AS n FROM main_intermediate.int_trips_enriched");
  const riders = Number((reader.getRowObjectsJson()[0] as { n: string }).n);
  con.closeSync();
  instance.closeSync();

  process.chdir(web);
  const html = readFileSync(path.join(web, "out", "index.html"), "utf8");
  expect(html).toMatch(new RegExp(`Unique riders</dt><dd[^>]*>${riders.toLocaleString("en-US")}<`));
  for (const id of ["ridership", "fares", "stops", "peaks"]) expect(html).toContain(`<section id="${id}"`);
});
