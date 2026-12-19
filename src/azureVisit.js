const key = 'lmtls-azure-visit';
export function readVisit(storage) {
  try { return JSON.parse(storage.getItem(key)) || {}; } catch { return {}; }
}
export function saveVisit(storage, patch) {
  const visit = { ...readVisit(storage), ...patch }; storage.setItem(key, JSON.stringify(visit)); return visit;
}
export function claimGreeting(storage) {
  if (readVisit(storage).greeted) return false;
  saveVisit(storage, { greeted: true }); return true;
}
export function greeting(language, quiet) {
  const greetings = {
    en: quiet ? 'Welcome to LMTLS Jewelry. I’m Azure. Please take your time exploring our collections. I’ll give you some space to browse, but I’m right here if you need anything.' : 'Welcome to LMTLS Jewelry! I’m Azure, and it’s a pleasure to have you here. I’d love to show you around and help you discover something special. Are you shopping for anything in particular, or would you like a tour?',
    es: quiet ? 'Bienvenido a LMTLS Jewelry. Soy Azure. Explore nuestras colecciones con tranquilidad. Le daré espacio y estaré aquí cuando necesite ayuda.' : 'Bienvenido a LMTLS Jewelry. Soy Azure. Será un placer ayudarle. ¿Busca algo en particular o prefiere una pequeña visita?',
    fr: quiet ? 'Bienvenue chez LMTLS Jewelry. Je suis Azure. Prenez votre temps pour découvrir nos collections. Je vous laisse de l’espace et reste disponible.' : 'Bienvenue chez LMTLS Jewelry. Je suis Azure, ravie de vous accueillir. Cherchez-vous quelque chose en particulier ou souhaitez-vous une petite visite ?',
    ar: quiet ? 'مرحباً بك في LMTLS Jewelry. أنا Azure. خذ وقتك في استكشاف مجموعاتنا. سأترك لك مساحة وأنا هنا متى احتجت إلى المساعدة.' : 'مرحباً بك في LMTLS Jewelry. أنا Azure ويسعدني استقبالكم. هل تبحث عن شيء محدد أم ترغب في جولة قصيرة؟',
  };
  return greetings[language] || greetings.en;
}

export function localIntent(text, product, zones) {
  const value = text.trim().toLowerCase();
  if (/^(wait|pause|stop speaking|stop talking)[.!]?$/.test(value)) return { type: 'wait' };
  if (/^(keep going|continue|let.s continue)[.!]?$/.test(value)) return { type: 'resume' };
  if (/(?:end|stop) (the )?tour|stop following|give me space|leave me alone|(?:browse|look around|explore)(?: by myself| alone| on my own)|quiet (?:please|service)|mirar a solas|explorar solo|regarder seul|tranquillement/.test(value)) return { type: 'space' };
  if (/real person|human representative|human assistance|speak to a human|talk to (?:the )?owner|hablar.*persona|parler.*(?:personne|responsable)/.test(value)) return { type: 'human' };
  if (/^(go back|let.s go back|previous stop)[.!]?$/.test(value)) return { type: 'previous' };
  if (/^(skip this|next stop)[.!]?$/.test(value)) return { type: 'next' };
  if (/give me a tour|stay with me|full tour/.test(value)) return { type: 'offer-hands-on' };
  if (/^(can i )?try (it|this|that)( on)?[?!.]?$/.test(value) && product) return { type: 'tryon', productId: product.id };
  const route = /show me.*rings|take me.*rings/.test(value) ? 'rings' : /show me.*necklaces|take me.*necklaces/.test(value) ? 'necklaces' : null;
  if (route && zones.some(z => z.id === route)) return { type: 'guide', zone: route };
  return null;
}
