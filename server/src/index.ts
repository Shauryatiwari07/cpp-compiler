import app from "./app.js";
import { getCompilers } from "./lib/compilers.js";

const port = Number(process.env.PORT ?? 5000);
if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${process.env.PORT}"`);
}

app.listen(port, async () => {
  console.log(`[CodeForge] Server listening on http://localhost:${port}`);
  const compilers = await getCompilers();
  if (compilers.length === 0) {
    console.warn("[CodeForge] Warning: No compilers detected in PATH.");
  } else {
    console.log(
      `[CodeForge] Detected ${compilers.length} compiler(s): ${compilers.map((c) => `${c.id} (${c.language})`).join(", ")}`,
    );
  }
});
