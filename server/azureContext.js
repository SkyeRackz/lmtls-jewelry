export function resolveContext(message, products, previous = {}, supplied = {}, language = 'en') {
  const text = message.toLowerCase();
  const choose = translations => translations[language] || translations.en;
  const preferences = { ...previous.preferences };
  const metals = { 'yellow gold': /yellow gold|oro amarillo|or jaune/, 'white gold': /white gold|oro blanco|or blanc/, 'rose gold': /rose gold|oro rosa|or rose/, platinum: /platinum|platino|platine/ };
  const metal = Object.keys(metals).find(m => metals[m].test(text));
  if (metal) preferences.metal = metal;
  if (/diamond|diamante|diamant/.test(text)) preferences.stone = 'diamond';
  if (/elegant|elegante/.test(text)) preferences.style = 'elegant';
  const ordinal = /(?:first|primer|premier)/.test(text) ? 0 : /(?:second|segund|deuxi)/.test(text) ? 1 : /(?:third|tercer|troisi)/.test(text) ? 2 : -1;
  const explicit = products.find(p => text.includes(p.id) || text.includes(p.name.toLowerCase()));
  const ranked = ordinal >= 0 && products.find(p => p.id === previous.recommendations?.[ordinal]);
  const current = explicit || ranked || products.find(p => p.id === supplied.productId) || products.find(p => p.id === previous.productId);
  const base = { preferences, recommendations: (previous.recommendations || []).filter(id => products.some(p => p.id === id)) };
  if (!current) {
    if (metal || preferences.stone || /recommend|suggest|elegant|options|opciones/.test(text)) {
      const picks = products.filter(p => (!preferences.metal || p.variants.some(v => v.toLowerCase() === preferences.metal)) && (!preferences.stone || /diamond/i.test(p.stone))).slice(0, 3);
      base.recommendations = picks.map(p => p.id);
      return { context: base, response: { text: picks.length ? choose({ en: 'These catalog pieces match your stated metal and gemstone preferences. Which would you like to see more closely?', es: 'Estas piezas coinciden con sus preferencias de metal y gema. ¿Cuál desea ver de cerca?', fr: 'Ces pièces correspondent à vos préférences de métal et de pierre. Laquelle souhaitez-vous examiner ?', ar: 'هذه القطع تطابق تفضيلاتك للمعدن والأحجار. أي قطعة تريد رؤيتها؟' }) : choose({ en: 'I could not find a catalog match for those preferences. Would you like help with a custom brief?', es: 'No encuentro una pieza que coincida. ¿Desea un diseño personalizado?', fr: 'Je ne trouve pas de pièce correspondante. Souhaitez-vous une création sur mesure ?', ar: 'لم أجد قطعة مطابقة. هل ترغب في تصميم خاص؟' }), productIds: base.recommendations, action: null } };
    }
    return { context: base };
  }
  const variant = current.variants.includes(supplied.variant) ? supplied.variant : current.variants.includes(previous.variant) ? previous.variant : current.variants[0];
  const context = { ...base, productId: current.id, variant };
  if (ranked) return { context, response: { text: choose({ en: `Here is ${current.name}. ${current.description}`, es: `Aquí tiene ${current.name}.`, fr: `Voici ${current.name}.`, ar: `هذه هي ${current.name}.` }), productIds: [current.id], actions: [{ type: 'open_product', productId: current.id }], action: null } };
  if (metal && !explicit) {
    const approved = current.variants.find(v => v.toLowerCase() === metal);
    if (!approved) return { context, response: { text: choose({ en: `${current.name} does not have an approved ${metal} configuration in the catalog. I can help you submit a custom brief for an owner quote.`, es: `${current.name}: ${metal} no figura entre las opciones aprobadas. Podemos solicitar un presupuesto personalizado.`, fr: `${current.name} : ${metal} ne figure pas parmi les options approuvées. Nous pouvons demander un devis personnalisé.`, ar: `${current.name}: هذا المعدن غير متاح ضمن الخيارات المعتمدة. يمكن طلب عرض خاص.` }), productIds: [current.id], action: 'bespoke' } };
    context.variant = approved;
    return { context, response: { text: choose({ en: `${approved} is a listed option for ${current.name}. I can show that preview; it does not confirm manufacturing availability or a final quote.`, es: `${approved} es una opción de ${current.name}. La vista previa no confirma disponibilidad ni precio final.`, fr: `${approved} est une option de ${current.name}. Cet aperçu ne confirme ni la disponibilité ni le prix final.`, ar: `${approved} خيار مدرج لقطعة ${current.name}. المعاينة لا تؤكد التوفر أو السعر النهائي.` }), productIds: [current.id], action: null, variant: approved, actions: [{ type: 'set_variant', productId: current.id, variant: approved }] } };
  }
  if (/\btry (it|this|that)( on)?\b|probar|essayer/.test(text)) return { context, response: { text: choose({ en: `We are looking at ${current.name}, ${context.variant}. I can open its visual try-on. A photo preview does not establish fit or ring size.`, es: `Podemos probar ${current.name}, ${context.variant}. Una foto no determina la talla.`, fr: `Essayons ${current.name}, ${context.variant}. Une photo ne détermine pas la taille.`, ar: `يمكن معاينة ${current.name}. الصورة لا تحدد مقاس الخاتم.` }), productIds: [current.id], action: null, actions: [{ type: 'try_on', productId: current.id }] } };
  return { context };
}
