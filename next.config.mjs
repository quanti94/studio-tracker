import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// App Control blocks Next's Windows native binding on this machine. Point
// Next's local SWC fallback at the installed WASM files directly.
const wasmDir = join(dirname(fileURLToPath(import.meta.url)), "node_modules", "@next", "swc-wasm-nodejs");
if (existsSync(join(wasmDir, "wasm.js"))) {
  process.env.NEXT_TEST_WASM_DIR = wasmDir;
}

/** @type {import('next').NextConfig} */
const nextConfig = {};

export default nextConfig;
