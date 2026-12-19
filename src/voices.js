// Authored delivery choices, independent of ethnicity or gender identity.
export const voiceProfiles = {
  azure: { preferred: ['Samantha', 'Serena', 'Karen'], rate: 0.92, pitch: 1, description: 'Warm, poised and conversational' },
  sofia: { preferred: ['Samantha', 'Monica', 'Paulina'], rate: 0.94, pitch: 1.04, description: 'Warm, clear and conversational' },
  james: { preferred: ['Daniel', 'Thomas'], rate: 0.88, pitch: 0.94, description: 'Measured, resonant and composed' },
  mei: { preferred: ['Karen', 'Amelie'], rate: 0.92, pitch: 1.01, description: 'Soft-spoken, clear and precise' },
  alex: { preferred: ['Avery', 'Alex'], rate: 0.97, pitch: 1, description: 'Relaxed, direct and expressive' },
  amira: { preferred: ['Moira', 'Laila', 'Maged'], rate: 0.9, pitch: 1.02, description: 'Gracious, unhurried and assured' },
  rafael: { preferred: ['Diego', 'Jorge', 'Aaron'], rate: 0.96, pitch: 0.98, description: 'Lively, confident and welcoming' },
  imani: { preferred: ['Nicky', 'Rishi'], rate: 0.98, pitch: 1.03, description: 'Expressive, open and encouraging' },
  oliver: { preferred: ['Oliver', 'Arthur', 'Gordon'], rate: 0.86, pitch: 0.95, description: 'Calm, deliberate and reassuring' },
  priya: { preferred: ['Veena', 'Stephanie'], rate: 0.93, pitch: 1.02, description: 'Warm, thoughtful and articulate' },
  noor: { preferred: ['Evan', 'Majed'], rate: 0.91, pitch: 1, description: 'Reflective, gentle and conversational' },
  kenji: { preferred: ['Tom', 'Lee'], rate: 0.9, pitch: 0.98, description: 'Quiet, exact and even-paced' },
  elena: { preferred: ['Serena', 'Tessa', 'Audrey'], rate: 0.87, pitch: 0.99, description: 'Poised, mature and reassuring' },
};

export function assignVoices(voices, language, roster, overrides = {}) {
  const candidates = voices.filter(v => v.lang.toLowerCase().split(/[-_]/)[0] === language)
    .sort((a, b) => a.voiceURI.localeCompare(b.voiceURI));
  const assigned = {}, used = new Set();
  // Reserve explicit user choices first, then prefer a distinct voice for each profile.
  for (const person of roster) {
    const voice = candidates.find(v => v.voiceURI === overrides[`${person.id}:${language}`]);
    if (voice) { assigned[person.id] = voice; used.add(voice.voiceURI); }
  }
  for (const person of roster) {
    if (assigned[person.id]) continue;
    const available = candidates.filter(v => !used.has(v.voiceURI));
    const preferred = voiceProfiles[person.id].preferred;
    const voice = preferred.map(name => available.find(v => v.name.toLowerCase().includes(name.toLowerCase()))).find(Boolean) || available[0] || candidates[roster.indexOf(person) % candidates.length];
    assigned[person.id] = voice || null;
    if (voice) used.add(voice.voiceURI);
  }
  return assigned;
}
