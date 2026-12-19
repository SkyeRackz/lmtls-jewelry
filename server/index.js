import { createApp } from './app.js';
import { createStore } from './store.js';

const port = Number(process.env.PORT || 3001);
const host = process.env.BIND_HOST || '127.0.0.1';
const store = createStore(process.env.DATABASE_PATH || './data/lmtls.sqlite');
const server = createApp(store).listen(port, host, () => console.log(`LMTLS boutique: http://${host}:${port}`));
const stop = () => server.close(() => { store.db.close(); process.exit(0); });
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
