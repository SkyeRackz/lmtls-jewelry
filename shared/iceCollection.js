export const iceCollection = [
  ['queen-1kt', 'Ice Queen 1kt Princess', 'Nominal 1 ct princess center; source documentation specifies 5.6 × 5.6 × 4.0 mm.'],
  ['queen-2kt', 'Ice Queen 2kt Princess', 'Nominal 2 ct design target; provisional center envelope 7.0 × 7.0 × 5.0 mm.'],
  ['queen-3kt', 'Ice Queen 3kt', '3kt designation supplied by the owner; actual stone weight and dimensions require verification.'],
  ['queen-4kt', 'Ice Queen 4kt', '4kt designation supplied by the owner; actual stone weight and dimensions require verification.'],
  ['king-1kt', 'Ice King 1kt Princess', 'Nominal 1 ct princess center; source documentation specifies 5.6 × 5.6 × 4.0 mm.'],
].map(([id, name, stone]) => ({ id, name, stone, subtitle: 'An original LMTLS design.', collection: 'Rings', kind: 'ring', price: null, currency: 'CAD', metal: 'Pale champagne gold visualization', dimensions: 'Source coordinates in millimeters; display is enlarged for inspection.', description: 'Your original Ice collection design, converted from the Desktop Blender master into an optimized browser display copy. Source manufacturing files are unchanged. Jeweler approval and actual-stone fitting are required before manufacture.', showcase: 'rings', featured: true, variants: ['Original gold appearance'], inventory: 0, published: true, demo: false, quoteOnly: true, assetUrl: `/models/${id}.glb` }));
