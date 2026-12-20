import "dotenv/config";
import { startServer, stopServer } from "./app";
startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
});
process.on("SIGINT", async () => {
    await stopServer();
    process.exit(0);
});
process.on("SIGTERM", async () => {
    await stopServer();
    process.exit(0);
});
//# sourceMappingURL=index.js.map