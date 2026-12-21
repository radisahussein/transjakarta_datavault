import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  // The DuckDB engine is a native module read only while building; it must not be bundled
  serverExternalPackages: ["@duckdb/node-api"],
};

export default config;
