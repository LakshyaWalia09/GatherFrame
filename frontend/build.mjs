import { build } from "esbuild";
import { fileURLToPath } from "node:url";

await build({
  entryPoints: [fileURLToPath(new URL("src/main.jsx", import.meta.url))],
  outfile: fileURLToPath(new URL("../web/react-app.js", import.meta.url)),
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020"],
  define: { "process.env.NODE_ENV": '"production"' },
});
