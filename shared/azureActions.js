import { z } from 'zod';
import { zones } from './catalog.js';

const productId = z.string().min(1).max(100);
export const azureActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('open_product'), productId }).strict(),
  z.object({ type: z.literal('set_variant'), productId, variant: z.string().max(80) }).strict(),
  z.object({ type: z.literal('try_on'), productId }).strict(),
  z.object({ type: z.literal('guide'), zone: z.string().max(40) }).strict(),
  z.object({ type: z.literal('service'), mode: z.enum(['quiet', 'attentive']) }).strict(),
  z.object({ type: z.literal('human_help') }).strict(),
  z.object({ type: z.literal('bespoke') }).strict(),
]);

export function validateActions(input, products) {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 4).flatMap(value => {
    const result = azureActionSchema.safeParse(value);
    if (!result.success) return [];
    const action = result.data;
    const product = action.productId && products.find(p => p.id === action.productId && p.published !== false);
    if (action.productId && !product) return [];
    if (action.type === 'set_variant' && !product.variants.includes(action.variant)) return [];
    if (action.type === 'try_on' && !['ring', 'band', 'signet', 'necklace', 'bracelet', 'watch'].includes(product.kind)) return [];
    if (action.type === 'guide' && !zones.some(z => z.id === action.zone)) return [];
    return [action];
  });
}
