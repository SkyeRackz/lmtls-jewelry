import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { resolve } from 'node:path';
import { consultants } from '../shared/catalog.js';
import { reply } from './consultant.js';
import { resolveContext } from './azureContext.js';
import { validateActions } from '../shared/azureActions.js';
import { notifyAssistance } from './notifications.js';
import { speechCapability, synthesizeAligned } from './speech.js';
import { installMembers } from './members.js';

const lineSchema = z.object({ productId: z.string().max(100), variant: z.string().max(80), size: z.string().max(10).optional(), quantity: z.number().int().min(1).max(10) });
export function createApp(store) {
  const app = express();
  app.disable('x-powered-by');
  const production = process.env.NODE_ENV === 'production';
  // Render terminates TLS at one reverse proxy and forwards the client address.
  if (production) app.set('trust proxy', 1);
  app.use(helmet({
    strictTransportSecurity: production,
    contentSecurityPolicy: { directives: {
      'script-src': ["'self'", "'wasm-unsafe-eval'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:'],
      'connect-src': ["'self'", 'blob:'],
      'worker-src': ["'self'", 'blob:'],
      'media-src': ["'self'", 'blob:'],
      // Safari upgrades loopback asset requests too; local preview has no TLS.
      'upgrade-insecure-requests': production ? [] : null,
    } },
  }));
  app.use('/api', rateLimit({ windowMs: 60000, limit: 100, standardHeaders: 'draft-8', legacyHeaders: false }));
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const developmentOrigin = process.env.NODE_ENV !== 'production' && req.headers.origin === 'http://127.0.0.1:5173';
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin && !developmentOrigin && new URL(req.headers.origin).host !== req.headers.host) return res.status(403).json({ error: 'Cross-origin request rejected.' });
    next();
  });
  const session = (req, res, next) => {
    const token = req.headers.cookie?.split(';').map(s => s.trim()).find(s => s.startsWith('lmtls_session='))?.slice(14);
    req.session = store.session(token);
    if (!req.session) {
      const fresh = store.createSession(); req.session = store.session(fresh);
      res.cookie('lmtls_session', fresh, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 30 * 86400000, path: '/' });
    }
    next();
  };
  const admin = (req, res, next) => {
    const secret = process.env.ADMIN_TOKEN;
    if (!secret || secret.length < 24) return res.status(503).json({ error: 'Owner access is disabled. Configure an ADMIN_TOKEN of at least 24 characters.' });
    const supplied = Buffer.from(req.headers.authorization?.replace(/^Bearer /, '') || '');
    const expected = Buffer.from(secret);
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return res.status(401).json({ error: 'Owner authentication required.' });
    next();
  };
  installMembers(app, store, session, admin);
  app.get('/api/local-azure-model', (req, res) => {
    const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    const localHost = ['127.0.0.1', 'localhost', '[::1]'].includes(req.hostname);
    if (production || !loopback || !localHost || req.headers['sec-fetch-site'] === 'cross-site') return res.status(403).json({ error: 'Local workstation preview only.' });
    const file = req.query.quality === 'mobile' ? 'azure-runtime-1024.glb' : req.query.quality === 'desktop' ? 'azure-runtime-2048.glb' : 'rp_carla_rigged_001.glb';
    res.sendFile(resolve('private-character-work', file), { dotfiles: 'allow' }, err => {
      if (err && !res.headersSent) res.status(404).json({ error: 'Azure model is not installed on this workstation.' });
    });
  });
  app.get('/api/health', (req, res) => res.json({ status: 'ok', stage: 'development', payments: false, consultant: process.env.OPENAI_API_KEY ? 'ai' : 'guided' }));
  app.get('/api/speech/capability', async (req, res) => res.json(await speechCapability()));
  let activeSpeechJobs = 0;
  app.post('/api/speech', session, rateLimit({ windowMs: 60000, limit: 12 }), async (req, res) => {
    const body = z.object({ text: z.string().trim().min(1).max(4000), voice: z.string().min(1).max(100), language: z.enum(['en', 'es', 'fr', 'ar']), rate: z.number().min(0.7).max(1.2).default(0.92) }).parse(req.body);
    if (!(await speechCapability()).aligned) return res.status(503).json({ error: 'Aligned speech is unavailable on this server.' });
    if (activeSpeechJobs >= 2) return res.status(429).json({ error: 'Speech generation is busy. Browser speech remains available.' });
    activeSpeechJobs++;
    const controller = new AbortController();
    res.on('close', () => { if (!res.writableEnded) controller.abort(); });
    try { const result = await synthesizeAligned(body, controller.signal); if (!res.destroyed) res.json(result); }
    catch { if (!res.destroyed) res.status(503).json({ error: 'Aligned audio could not be generated. Browser speech remains available.' }); }
    finally { activeSpeechJobs--; }
  });
  app.post('/api/assistance', session, async (req, res) => {
    const body = z.object({ message: z.string().trim().min(3).max(2000), email: z.union([z.literal(''), z.string().email().max(254)]).default(''), consent: z.literal(true), productId: z.string().max(100).optional(), requestKey: z.string().uuid().optional() }).parse(req.body);
    if (body.productId && !store.get(body.productId)?.published) return res.status(400).json({ error: 'Unknown product.' });
    const existing = body.requestKey && store.assistance(req.session).find(r => r.requestKey === body.requestKey);
    if (existing) return res.json(existing);
    const id = store.requestAssistance(req.session, body);
    const delivery = await notifyAssistance({ id, productId: body.productId });
    store.db.prepare('UPDATE assistance SET delivery=? WHERE id=?').run(JSON.stringify(delivery), id);
    res.status(201).json({ id, status: 'waiting', delivery, message: 'Saved to the owner assistance queue. No representative is connected yet. Delivery status is shown separately.' });
  });
  app.get('/api/assistance', session, (req, res) => res.json(store.assistance(req.session)));
  app.delete('/api/assistance/:id', session, (req, res) => {
    const result = store.db.prepare('DELETE FROM assistance WHERE id=? AND session=?').run(req.params.id, req.session);
    res.status(result.changes ? 200 : 404).json(result.changes ? { deleted: true } : { error: 'Request not found.' });
  });
  app.get('/api/admin/assistance', admin, (req, res) => res.json(store.assistance()));
  app.patch('/api/admin/assistance/:id', admin, (req, res) => {
    const body = z.object({ reply: z.string().trim().max(4000).default(''), status: z.enum(['accepted', 'answered', 'closed']) }).refine(b => b.status !== 'answered' || b.reply.length > 0).parse(req.body);
    const result = store.db.prepare('UPDATE assistance SET reply=?,status=? WHERE id=?').run(body.reply, body.status, req.params.id);
    res.status(result.changes ? 200 : 404).json(result.changes ? { saved: true } : { error: 'Request not found.' });
  });
  app.get('/api/products', (req, res) => res.json(store.all().filter(p => p.published)));
  app.get('/api/consultants', (req, res) => res.json(consultants));
  app.get('/api/cart', session, (req, res) => res.json(store.totals(req.session)));
  app.put('/api/cart', session, (req, res) => {
    const items = z.array(lineSchema).max(40).parse(req.body.items);
    const counts = new Map();
    for (const item of items) {
      const product = store.get(item.productId);
      if (product?.quoteOnly || product?.price === null) return res.status(409).json({ error: 'This original design is price on request. Please ask your consultant for a quote.' });
      if (!product?.published || !product.variants.includes(item.variant)) return res.status(400).json({ error: 'This product or variant is unavailable.' });
      counts.set(product.id, (counts.get(product.id) || 0) + item.quantity);
      if (counts.get(product.id) > product.inventory) return res.status(409).json({ error: `Only ${product.inventory} of ${product.name} are available in development inventory.` });
    }
    store.setCart(req.session, items);
    res.json(store.totals(req.session));
  });
  app.post('/api/checkout', session, (req, res) => res.status(503).json({ error: 'Payments are not enabled. No order has been created and no funds have been collected.' }));
  app.get('/api/conversation/:consultant', session, (req, res) => res.json(store.history(req.session, req.params.consultant)));
  app.delete('/api/conversation/:consultant', session, (req, res) => {
    store.db.prepare('DELETE FROM messages WHERE session=? AND consultant=?').run(req.session, req.params.consultant); store.db.prepare('DELETE FROM azure_context WHERE session=?').run(req.session); res.json({ deleted: true });
  });
  const conversationVersions = new Map();
  app.post('/api/consultant', session, rateLimit({ windowMs: 60000, limit: 15 }), async (req, res) => {
    const body = z.object({ message: z.string().trim().min(1).max(2000), consultant: z.string(), language: z.enum(['en', 'es', 'fr', 'ar']).default('en'), context: z.object({ productId: z.string().max(100).optional(), variant: z.string().max(80).optional() }).optional() }).parse(req.body);
    const consultant = consultants.find(c => c.id === body.consultant);
    if (!consultant) return res.status(400).json({ error: 'Unknown consultant.' });
    const token = Symbol(); conversationVersions.set(req.session, token);
    try {
      const products = store.all().filter(p => p.published);
      const resolved = resolveContext(body.message, products, store.context(req.session), body.context, body.language);
      const response = resolved.response ? { ...resolved.response, mode: 'guided' } : await reply({ ...body, context: resolved.context, consultant, history: store.history(req.session, consultant.id), products });
      if (res.destroyed || conversationVersions.get(req.session) !== token) { if (!res.destroyed) res.status(409).json({ error: 'Superseded by your newer request.' }); return; }
      response.actions = validateActions(response.actions, products);
      if (response.productIds?.length) resolved.context.recommendations = response.productIds;
      response.context = resolved.context;
      store.setContext(req.session, resolved.context);
      store.message(req.session, consultant.id, 'user', body.message);
      store.message(req.session, consultant.id, 'assistant', response.text);
      res.json(response);
    } catch (error) { if (!res.destroyed) res.status(502).json({ error: error.message }); }
    finally { if (conversationVersions.get(req.session) === token) conversationVersions.delete(req.session); }
  });
  app.post('/api/bespoke', session, (req, res) => {
    const brief = z.object({ name: z.string().trim().min(2).max(120), email: z.string().email().max(254), idea: z.string().trim().min(20).max(5000), metal: z.string().max(100), budget: z.string().max(100), references: z.array(z.string().url().max(2000).refine(value => /^https?:\/\//i.test(value))).max(8).default([]), consent: z.literal(true) }).parse(req.body);
    const id = store.createBrief(req.session, brief);
    res.status(201).json({ id, status: 'brief_received', feePaid: false, message: 'Brief saved. Design work has not started. Owner-approved terms and confirmed fee payment are required.' });
  });
  app.get('/api/bespoke', session, (req, res) => res.json(store.briefs(req.session)));
  app.get('/api/admin/products', admin, (req, res) => res.json(store.all()));
  app.get('/api/admin/briefs', admin, (req, res) => res.json(store.briefs()));
  app.put('/api/admin/products/:id', admin, (req, res) => {
    const existing = store.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Product not found.' });
    const patch = z.object({ name: z.string().trim().min(1).max(100), price: z.number().int().min(0).max(100000000), inventory: z.number().int().min(0).max(100000), published: z.boolean(), showcase: z.enum(['featured', 'engagement', 'rings', 'necklaces', 'earrings', 'mens']), placement: z.object({ rotation: z.number().min(-180).max(180), elevation: z.number().min(0).max(0.5), light: z.number().min(0.2).max(3) }).optional() }).parse(req.body);
    store.saveProduct({ ...existing, ...patch }); res.json(store.get(existing.id));
  });
  app.use(express.static(resolve('dist')));
  app.use(express.static(resolve('public')));
  app.get('/{*path}', (req, res, next) => req.path.startsWith('/api/') ? res.status(404).json({ error: 'Not found.' }) : res.sendFile(resolve('dist/index.html'), err => err && next(err)));
  app.use((err, req, res, next) => {
    if (err instanceof z.ZodError) return res.status(400).json({ error: 'Please check the submitted information.', fields: err.flatten() });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
    console.error(err.message); res.status(500).json({ error: 'The request could not be completed.' });
  });
  return app;
}
