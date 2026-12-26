import type { NextConfig } from "next";
const config: NextConfig = {
  ...(process.env.MILKFISH_BUILD_DIR === ".next-build" && { distDir: ".next-build" }),
  webpack(config) {
    config.resolve.extensionAlias = { ...config.resolve.extensionAlias, ".js": [".js", ".ts", ".tsx"] };
    return config;
  },
  serverExternalPackages: ["@ffmpeg-installer/ffmpeg", "@ffprobe-installer/ffprobe"],
  transpilePackages: [
    "@milkfish/asr-bridge", "@milkfish/director", "@milkfish/media-memory",
    "@milkfish/visual-kit", "@milkfish/jianying-cua",
    "@milkfish/schema",
    "@milkfish/planner",
    "@milkfish/catalog",
    "@milkfish/mcp-server",
  ],
};
export default config;
