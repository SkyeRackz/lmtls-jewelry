import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAzureBehavior, AZURE_STATES } from '../src/azureBehavior.js';
import { createAzureRequest } from '../src/azureRequest.js';
import { validateActions } from '../shared/azureActions.js';
import { seedProducts } from '../shared/catalog.js';
import { iceCollection } from '../shared/iceCollection.js';
import { resolveContext } from '../server/azureContext.js';
import { localIntent } from '../src/azureVisit.js';
import { notifyAssistance } from '../server/notifications.js';
import { createAzureIdle } from '../src/azureIdle.js';

test('privacy interrupts a tour and stale speech completion cannot restart it', () => {
  const azure = createAzureBehavior(); azure.dispatch('READY'); azure.dispatch('ENTER', { greet: true });
  azure.dispatch('SPEECH_START'); assert.equal(azure.snapshot().canMove, false);
  azure.dispatch('SPEECH_END'); azure.dispatch('GUIDE'); assert.equal(azure.snapshot().canMove, true);
  const generation = azure.snapshot().generation;
  azure.dispatch('SERVICE', { service: 'quiet' }); azure.dispatch('ARRIVE');
  azure.dispatch('SPEECH_END', { generation }); azure.dispatch('GUIDE');
  assert.equal(azure.snapshot().state, 'QUIET_IDLE'); assert.equal(azure.snapshot().canInitiate, false);
  azure.dispatch('LISTEN'); azure.dispatch('THINK'); azure.dispatch('SPEECH_START'); azure.dispatch('SPEECH_END');
  assert.equal(azure.snapshot().state, 'QUIET_IDLE');
});
test('new conversation aborts old HTTP request and invalidates queued results', () => {
  const request = createAzureRequest(), old = request.begin(), current = request.begin();
  assert.equal(old.signal.aborted, true); assert.equal(old.current(), false); assert.equal(current.current(), true);
  request.cancel(); assert.equal(current.current(), false);
});
test('registry rejects invented products, metals, destinations and extra executable fields', () => {
  const actions = validateActions([{ type: 'open_product', productId: 'fake' }, { type: 'set_variant', productId: 'aureole', variant: 'Platinum' }, { type: 'guide', zone: 'roof' }, { type: 'human_help', script: 'bad' }, { type: 'human_help' }], seedProducts);
  assert.deepEqual(actions, []);
  assert.deepEqual(validateActions([{ type: 'set_variant', productId: 'aureole', variant: 'White gold' }], seedProducts), [{ type: 'set_variant', productId: 'aureole', variant: 'White gold' }]);
});
test('recommendation order and product context survive Spanish and French follow-ups', () => {
  const products = [{ ...seedProducts[0], stone: 'Verified diamond test fixture' }, ...iceCollection];
  const picks = resolveContext('I like yellow gold and diamonds', products);
  assert.ok(picks.context.recommendations.length);
  const first = resolveContext('Show me the first one', products, picks.context);
  assert.equal(first.response.actions[0].productId, picks.context.recommendations[0]);
  const spanish = resolveContext('¿Y en platino?', products, first.context, {}, 'es');
  assert.match(spanish.response.text, /no figura/);
  const french = resolveContext('Puis-je essayer ?', products, spanish.context, {}, 'fr');
  assert.equal(french.response.actions[0].type, 'try_on');
  assert.equal(french.context.productId, first.context.productId);
  assert.equal(resolveContext('yellow gold and diamonds', [...seedProducts, ...iceCollection]).context.recommendations.length, 0);
});
test('natural privacy and human requests resolve before AI execution', () => {
  for (const phrase of ["I'd like to browse alone", "I'd like to look around by myself", 'Stop the tour']) assert.equal(localIntent(phrase, null, []).type, 'space');
  assert.equal(localIntent('I want to talk to the owner', null, []).type, 'human');
});
test('notification failure preserves truthful channel status and excludes customer details', async () => {
  const calls = [];
  const result = await notifyAssistance({ id: 'request-1', productId: 'aureole', email: 'private@example.test' }, { SUPPORT_WEBHOOK_URL: 'https://example.test/events' }, async (url, options) => { calls.push(JSON.parse(options.body)); throw new Error('offline'); });
  assert.equal(result.dashboard, 'delivered'); assert.equal(result.webhook, 'failed'); assert.equal(result.email, 'not_configured');
  assert.equal(calls[0].email, undefined);
});
test('20-minute simulated controller session has bounded motion, no repeated entrance or active audio', () => {
  const azure = createAzureBehavior('quiet'), idle = createAzureIdle(() => 0.5);
  azure.dispatch('READY'); azure.dispatch('ENTER', { greet: true }); azure.dispatch('SPEECH_END');
  let blinks = 0, wasBlink = false;
  for (let time = 0; time < 1200000; time += 1000 / 60) {
    const pose = idle.sample(time);
    assert.ok(Math.abs(pose.breath) <= 0.003); assert.ok(Math.abs(pose.gazeYaw) <= 0.1);
    if (pose.blink > 0 && !wasBlink) blinks++;
    wasBlink = pose.blink > 0;
    assert.ok(AZURE_STATES.includes(azure.snapshot().state));
  }
  assert.ok(blinks > 150 && blinks < 350);
  assert.equal(azure.snapshot().audio, false); assert.equal(azure.snapshot().state, 'QUIET_IDLE');
});
