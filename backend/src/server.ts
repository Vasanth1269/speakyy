import "dotenv/config";
import http from "http";
import app from "./app.js";
import { initSocketServer } from "./realtime/socket.js";

const port = Number(process.env.PORT) || 5000;

async function startServer(): Promise<void> {
  try {
    const { verifySupabaseConnection } = await import("./lib/supabase.js");

    await verifySupabaseConnection();

    const server = http.createServer(app);
    initSocketServer(server);

    server.listen(port, () => {
      console.log(`[Backend] Server running on http://localhost:${port}`);
      console.log(`[Backend] Started at: ${new Date().toISOString()}`);
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Backend startup failed";
    console.error(`[Backend] Startup failed: ${message}`);
    process.exitCode = 1;
  }
}

void startServer();
