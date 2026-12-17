import { initDb } from './db/index.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';

initDb();

const app = createApp();

app.listen(PORT, HOST, () => {
  console.log(`KILO server listening on http://${HOST}:${PORT}`);
});
