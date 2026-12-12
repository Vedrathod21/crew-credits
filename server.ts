/**
 * CLOUD DYNASTY — CREW CREDITS
 * Server Entry Point (Port 3000)
 */

import { createApp } from "./src/app.js";

const app = createApp();
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";

app.listen(PORT, HOST, () => {
  console.log(
    `CLOUD DYNASTY — CREW CREDITS listening on http://${HOST}:${PORT}`
  );
});
