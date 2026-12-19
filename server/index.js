import { createApp } from './app.js';
import { createStore } from './store.js';

const port = Number(process.env.PORT || 3001);
const store = createStore(process.env.DATABASE_PATH || './data/lmtls.sqlite');
const server = createApp(store).listen(port, '127.0.0.1', () => console.log(`LMTLS boutique: http://127.0.0.1:${port}`));
const stop = () => server.close(() => { store.db.close(); process.exit(0); });
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
