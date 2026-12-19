export const collections = ['All creations', 'Engagement', 'Rings', 'Necklaces', 'Bracelets & earrings', 'Men’s'];

// Development inventory only. Prices and specifications are illustrative, never purchasable.
export const seedProducts = [
  { id: 'aureole', name: 'The Auréole', subtitle: 'A singular expression of forever.', collection: 'Engagement', price: 680000, kind: 'ring', metal: '18k yellow gold', stone: 'Illustrative round center stone', dimensions: 'Visualization reference: 18 mm inner diameter', description: 'A luminous solitaire held above an architectural gold band. An original placeholder design for the LMTLS collection.', showcase: 'engagement', featured: true, variants: ['Yellow gold', 'White gold'], inventory: 3 },
  { id: 'eternelle', name: 'Éternelle', subtitle: 'An uninterrupted line of light.', collection: 'Rings', price: 320000, kind: 'band', metal: '18k yellow gold', stone: 'Illustrative pavé stones', dimensions: 'Visualization reference: 18 mm inner diameter', description: 'A sculptural eternity band with an understated rhythm of light. Development sample; specifications require owner verification.', showcase: 'rings', featured: true, variants: ['Yellow gold', 'White gold'], inventory: 5 },
  { id: 'solstice', name: 'Solstice', subtitle: 'The extraordinary, close to heart.', collection: 'Necklaces', price: 245000, kind: 'necklace', metal: '18k yellow gold', stone: 'Illustrative pendant stone', dimensions: 'Visualization reference: 42 cm chain', description: 'A delicate gold chain and suspended luminous pendant. An elegant visualization placeholder for future CAD assets.', showcase: 'necklaces', featured: true, variants: ['Yellow gold'], inventory: 4 },
  { id: 'nocturne', name: 'Nocturne', subtitle: 'Quiet confidence. Enduring presence.', collection: 'Men’s', price: 195000, kind: 'signet', metal: '18k yellow gold', stone: 'Black enamel visualization', dimensions: 'Visualization reference: 20 mm inner diameter', description: 'A bold oval signet with a dark polished face, imagined in warm gold. Development sample, not an offered manufacturing specification.', showcase: 'mens', featured: true, variants: ['Yellow gold', 'White gold'], inventory: 2 },
  { id: 'lumiere', name: 'Lumière', subtitle: 'A little light, everywhere you go.', collection: 'Bracelets & earrings', price: 280000, kind: 'earrings', metal: '18k yellow gold', stone: 'Illustrative brilliant stones', dimensions: 'Visualization reference: 22 mm drop', description: 'Matched gold drop earrings with a refined gem-set silhouette. Placeholder geometry for display and interaction development.', showcase: 'earrings', featured: false, variants: ['Yellow gold', 'White gold'], inventory: 6 },
  { id: 'infini', name: 'Infini', subtitle: 'Made for a life without limits.', collection: 'Bracelets & earrings', price: 420000, kind: 'bracelet', metal: '18k yellow gold', stone: 'No gemstone specification', dimensions: 'Visualization reference: 60 mm inner diameter', description: 'A flowing gold bangle with a polished, uninterrupted profile. An original sample design for the virtual boutique.', showcase: 'earrings', featured: false, variants: ['Yellow gold'], inventory: 3 },
].map(p => ({ ...p, currency: 'CAD', published: true, demo: true, assetUrl: null }));

export const consultants = [{ id: "azure", name: "Azure Rossi", pronouns: "she/her", languages: ["English", "Spanish", "French", "Arabic"], specialty: "Your personal jewelry associate", intro: "Let’s find something that feels entirely yours.", skin: "#d9b093", hair: "#49372a", style: "Warm, professional and attentive" }];

export const zones = [
  { id: 'featured', name: 'Signature collections', x: -3, z: -7, rotation: 0 },
  { id: 'engagement', name: 'Engagement', x: -6, z: 3, rotation: Math.PI / 2 },
  { id: 'rings', name: 'Fine rings', x: -6, z: -2, rotation: Math.PI / 2 },
  { id: 'necklaces', name: 'Necklaces & pendants', x: 6, z: 3, rotation: -Math.PI / 2 },
  { id: 'earrings', name: 'Bracelets & earrings', x: 6, z: -2, rotation: -Math.PI / 2 },
  { id: 'mens', name: 'Men’s collection', x: 3, z: -7, rotation: 0 },
  { id: 'studio', name: 'Bespoke studio', x: -5.5, z: -9 },
  { id: 'vip', name: 'Private lounge', x: 5.5, z: -9 },
  { id: 'checkout', name: 'Front counter', x: 5.5, z: 7 },
];

export function casePoint(zone, across = 0, forward = 0) {
  const angle = zone.rotation || 0;
  return { x: zone.x + Math.cos(angle) * across + Math.sin(angle) * forward,
    z: zone.z - Math.sin(angle) * across + Math.cos(angle) * forward };
}
