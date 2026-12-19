import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { seedProducts } from '../shared/catalog.js';
import { iceCollection } from '../shared/iceCollection.js';

export function createStore(path = './data/lmtls.sqlite') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS carts (session TEXT PRIMARY KEY REFERENCES sessions(id), body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, session TEXT NOT NULL REFERENCES sessions(id), consultant TEXT NOT NULL, role TEXT NOT NULL, body TEXT NOT NULL, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS briefs (id TEXT PRIMARY KEY, session TEXT NOT NULL REFERENCES sessions(id), body TEXT NOT NULL, status TEXT NOT NULL, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, action TEXT NOT NULL, target TEXT NOT NULL, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS assistance (id TEXT PRIMARY KEY, session TEXT NOT NULL REFERENCES sessions(id), body TEXT NOT NULL, status TEXT NOT NULL, reply TEXT NOT NULL DEFAULT '', created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS azure_context (session TEXT PRIMARY KEY REFERENCES sessions(id), body TEXT NOT NULL);
  `);
  if (!db.prepare('PRAGMA table_info(assistance)').all().some(c => c.name === 'delivery')) {
    db.exec("ALTER TABLE assistance ADD COLUMN delivery TEXT NOT NULL DEFAULT '{}'");
  }
  const insert = db.prepare('INSERT OR IGNORE INTO products VALUES (?, ?)');
  for (const product of [...seedProducts, ...iceCollection]) insert.run(product.id, JSON.stringify(product));
  const all = () => db.prepare('SELECT body FROM products').all().map(row => JSON.parse(row.body));
  const get = id => { const row = db.prepare('SELECT body FROM products WHERE id=?').get(id); return row ? JSON.parse(row.body) : null; };
  const cart = session => JSON.parse(db.prepare('SELECT body FROM carts WHERE session=?').get(session)?.body || '[]');
  return {
    db, all, get, cart,
    context(session) { return JSON.parse(db.prepare('SELECT body FROM azure_context WHERE session=?').get(session)?.body || '{}'); },
    setContext(session, body) { db.prepare('INSERT INTO azure_context VALUES (?,?) ON CONFLICT(session) DO UPDATE SET body=excluded.body').run(session, JSON.stringify(body)); },
    requestAssistance(session, body) {
      const id = randomUUID();
      db.prepare('INSERT INTO assistance(id,session,body,status,created) VALUES (?,?,?,?,?)').run(id, session, JSON.stringify(body), 'waiting', new Date().toISOString());
      return id;
    },
    assistance(session) {
      return db.prepare(`SELECT id,body,status,reply,created,delivery FROM assistance ${session ? 'WHERE session=?' : ''} ORDER BY created DESC`).all(...(session ? [session] : [])).map(row => ({ ...row, ...JSON.parse(row.body), delivery: JSON.parse(row.delivery), body: undefined }));
    },
    session(token) {
      const id = token && createHash('sha256').update(token).digest('hex');
      return id && db.prepare('SELECT id FROM sessions WHERE id=?').get(id) ? id : null;
    },
    createSession() {
      const token = randomUUID() + randomUUID();
      db.prepare('INSERT INTO sessions VALUES (?, ?)').run(createHash('sha256').update(token).digest('hex'), new Date().toISOString());
      return token;
    },
    setCart(session, items) { db.prepare('INSERT INTO carts VALUES (?, ?) ON CONFLICT(session) DO UPDATE SET body=excluded.body').run(session, JSON.stringify(items)); },
    totals(session) {
      const items = cart(session).map(item => {
        const product = get(item.productId);
        return { ...item, product, lineTotal: product.price * item.quantity, available: product.published && product.inventory >= item.quantity };
      });
      return { items, currency: 'CAD', subtotal: items.reduce((sum, item) => sum + item.lineTotal, 0), tax: null, shipping: null, paymentEnabled: false };
    },
    saveProduct(product) {
      db.prepare('INSERT INTO products VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(product.id, JSON.stringify(product));
      db.prepare('INSERT INTO audit(action,target,created) VALUES (?,?,?)').run('product.updated', product.id, new Date().toISOString());
    },
    history(session, consultant) { return db.prepare('SELECT role,body FROM (SELECT id,role,body FROM messages WHERE session=? AND consultant=? ORDER BY id DESC LIMIT 16) ORDER BY id').all(session, consultant).map(m => ({ role: m.role, content: m.body })); },
    message(session, consultant, role, text) { db.prepare('INSERT INTO messages(session,consultant,role,body,created) VALUES (?,?,?,?,?)').run(session, consultant, role, text, new Date().toISOString()); },
    createBrief(session, body) {
      const id = randomUUID();
      db.prepare('INSERT INTO briefs VALUES (?,?,?,?,?)').run(id, session, JSON.stringify(body), 'brief_received', new Date().toISOString());
      return id;
    },
    briefs(session) { return db.prepare(`SELECT id,body,status,created FROM briefs ${session ? 'WHERE session=?' : ''} ORDER BY created DESC`).all(...(session ? [session] : [])).map(b => ({ ...b, ...JSON.parse(b.body), body: undefined })); },
  };
}
