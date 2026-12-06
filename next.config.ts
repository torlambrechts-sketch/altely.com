import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Put <title> and metadata in the initial <head> for every visitor instead of streaming it in later:
  // screen readers (and axe) otherwise briefly see an untitled page on slower, database-bound pages.
  htmlLimitedBots: /.*/,
};

export default nextConfig;
