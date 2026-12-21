import type { NextConfig } from "next";
import { existsSync } from "node:fs";
const config: NextConfig = {
  env: {
    NEXT_PUBLIC_ARCHIVE_AVAILABLE: existsSync("public/toolverse.zip")
      ? "yes"
      : "no",
  },
};
export default config;
