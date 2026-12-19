import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ArrowRight, X, ShoppingBag, Compass, MessageCircle, Volume2, VolumeX, Mic, Send, SlidersHorizontal, UserRound, Diamond, Check, ChevronLeft, Plus, Minus, Heart, Maximize, Headset, MapPin, LogOut, Square, Menu, Sparkles, Move, ShieldCheck } from 'lucide-react';
import Boutique from './Boutique';
import JewelView from './JewelView';
import { consultants, collections, zones } from '../shared/catalog';
import { spokenBrand } from '../shared/brand';
import { assignVoices, voiceProfiles } from './voices';
import PhotoCapture from './PhotoCapture';
import HandCalibration from './HandCalibration.jsx';
import HandViewControls from './HandViewControls.jsx';
import HandGestures from './HandGestures.jsx';
import HumanAssistance from './HumanAssistance';
import MemberPhone, { MemberAdmin, memberApi } from './MemberPhone';
import BespokeReferences from './BespokeReferences';
import { readVisit, saveVisit, claimGreeting, greeting, localIntent } from './azureVisit';
import './azureCaption.css';
import { createAzureRequest } from './azureRequest';
import { validateActions } from '../shared/azureActions';
import { createAlignedSpeech } from './alignedSpeech';

const money = value => value === null ? "Price on request" : new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(value / 100);
async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  const data = await response.json(); if (!response.ok) throw new Error(data.error || 'The request could not be completed.'); return data;
}
function Portrait({ person, small = false }) {
  return <span className={`portrait ${small ? "small" : ""}`} style={{display: "grid", placeItems: "center", minHeight: small ? 64 : 140, background: "#1c1c1c", color: "#c9ac74", fontSize: small ? 9 : 12}} aria-label={`${person.name}, voice profile`}>Voice profile</span>;
}
function Modal({ title, eyebrow, children, onClose, wide = false }) {
  const dialog = useRef();
  useEffect(() => {
    const previous = document.activeElement; dialog.current?.focus(); document.exitPointerLock?.();
    const key = e => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const elements = [...dialog.current.querySelectorAll('button:not(:disabled),input,textarea,select,a[href],[tabindex="0"]')];
        if (!elements.length) return;
        if (e.shiftKey && document.activeElement === elements[0]) { e.preventDefault(); elements.at(-1).focus(); }
        else if (!e.shiftKey && document.activeElement === elements.at(-1)) { e.preventDefault(); elements[0].focus(); }
      }
    };
    document.addEventListener('keydown', key); return () => { document.removeEventListener('keydown', key); previous?.focus(); };
  }, []);
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}><section ref={dialog} tabIndex={-1} className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}><header className="modal-header"><div><span className="eyebrow">{eyebrow || 'LMTLS / PERSONAL SERVICE'}</span><h2>{title}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={21}/></button></header>{children}</section></div>;
}

export default function App() {
  const [products, setProducts] = useState([]), [health, setHealth] = useState(null), [ready, setReady] = useState(false), [sceneError, setSceneError] = useState('');
  const [entered, setEntered] = useState(false), [panel, setPanel] = useState(null), [consultant] = useState(consultants[0]), [service, setService] = useState(() => readVisit(sessionStorage).service || 'attentive');
  const [selected, setSelected] = useState(null), [variant, setVariant] = useState('Yellow gold'), [size, setSize] = useState('7'), [filter, setFilter] = useState('All creations');
  const [cart, setCart] = useState({ items: [], subtotal: 0 }), [toast, setToast] = useState(''), [busy, setBusy] = useState(false), [command, setCommand] = useState(null);
  const [language, setLanguage] = useState('en'), [messages, setMessages] = useState([]), [message, setMessage] = useState(''), [speaking, setSpeaking] = useState(false), [muted, setMuted] = useState(false), [listening, setListening] = useState(false);
  const [sensitivity, setSensitivity] = useState(1), [position, setPosition] = useState({ x: 0, z: 19 }), [briefs, setBriefs] = useState([]), [savedBrief, setSavedBrief] = useState(null);
  const [favorites, setFavorites] = useState(() => { try { return JSON.parse(localStorage.getItem('lmtls-favorites') || '[]'); } catch { return []; } });
  const [adminToken, setAdminToken] = useState(''), [adminProducts, setAdminProducts] = useState([]), [adminBriefs, setAdminBriefs] = useState([]), [ownerProduct, setOwnerProduct] = useState(null);
  const [deviceVoices, setDeviceVoices] = useState([]);
  const [scanStatus, setScanStatus] = useState('No approved scan loaded');
  useEffect(() => {
    const canvas = document.querySelector('.boutique-canvas');
    if (!canvas) return;
    const update = () => setScanStatus(canvas.dataset.humanAsset === 'loading' ? 'Loading character…' : canvas.dataset.humanAsset === 'failed' ? 'Character failed to load' : canvas.dataset.characterSource === 'local-scan' ? 'Approved local scan loaded' : 'Azure is awaiting her approved local model');
    const observer = new MutationObserver(update); observer.observe(canvas, { attributes: true, attributeFilter: ['data-human-asset', 'data-character-source'] }); update();
    return () => observer.disconnect();
  }, []);
  const [tracedView, setTracedView] = useState(false), [traceBusy, setTraceBusy] = useState(false);
  const [fitting, setFitting] = useState(null), [capture, setCapture] = useState(false), [hasPhoto, setHasPhoto] = useState(false);
  const [handPhoto, setHandPhoto] = useState(null), [handSettings, setHandSettings] = useState(null);
  const [placement, setPlacement] = useState({ x: 0, y: -0.03, scale: 0.025, rotation: 0, tilt: 0, turn: 0 });
  const [tour, setTour] = useState(-1), [shoppingStep, setShoppingStep] = useState(0), [preferences, setPreferences] = useState({});
  const conversationRequest = useRef(createAzureRequest());
  const [thinking, setThinking] = useState(false);
  const alignedSpeech = useRef(createAlignedSpeech()), speechCapability = useRef(null);
  useEffect(() => { api('/speech/capability').then(value => { speechCapability.current = value; }).catch(() => {}); return () => alignedSpeech.current.stop(); }, []);
  const startFitting = (product = selected, metal = variant, announce = true) => {
    if (!product?.id) product = selected;
    if (!product || !['ring', 'band', 'signet', 'necklace', 'bracelet', 'watch'].includes(product.kind)) return;
    setSelected(product); setVariant(metal);
    if (!entered) { setEntered(true); world.current?.entrance(); }
    setPanel(null); setHasPhoto(false); setHandPhoto(null); setHandSettings(null); setFitting('approaching'); setTour(-1);
    world.current?.tryOn(product, metal);
    if (announce) speak(`Of course. We can preview ${product.name}. This is a visual preview, not a measurement of fit.`);
  };
  const endFitting = () => { setHandPhoto(null); setHandSettings(null); stop(); world.current?.endFitting(); setCapture(false); setFitting(null); setHasPhoto(false); };
  const tourNext = () => {
    const next = tour + 1;
    if (next >= tourStops.length) { setTour(-1); speak('That completes our introduction. What would you like to explore more closely?'); setShoppingStep(0); return; }
    setTour(next); guide(tourStops[next]);
    const destination = zones.find(z => z.id === tourStops[next])?.name;
    const text = { en: `Let's visit ${destination}. Follow me at your own pace; I will wait if you need a moment.`, es: `Vamos a ${destination}. Sígame a su ritmo; esperaré si necesita un momento.`, fr: `Allons vers ${destination}. Suivez-moi à votre rythme, je vous attendrai.`, ar: `لنذهب إلى ${destination}. اتبعني على راحتك، سأنتظرك إذا احتجت إلى وقت.` }[language];
    setMessages(m => [...m, { role: 'assistant', text }]); speak(text);
  };
  const [voiceOverrides, setVoiceOverrides] = useState(() => { try { return JSON.parse(localStorage.getItem('lmtls-voices') || '{}'); } catch { return {}; } });
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const refresh = () => setDeviceVoices(synth.getVoices());
    refresh(); synth.addEventListener('voiceschanged', refresh);
    return () => synth.removeEventListener('voiceschanged', refresh);
  }, []);
  useEffect(() => { localStorage.setItem('lmtls-voices', JSON.stringify(voiceOverrides)); }, [voiceOverrides]);
  const assignedVoices = assignVoices(deviceVoices, language, consultants, voiceOverrides);
  const availableVoices = deviceVoices.filter(v => v.lang.toLowerCase().split(/[-_]/)[0] === language);
  const world = useRef(), recognition = useRef(), talkGeneration = useRef(0), messageEnd = useRef();
  const notify = text => setToast(text);
  useEffect(() => { Promise.all([api('/products'), api('/cart'), api('/health')]).then(([p, c, h]) => { setProducts(p); setCart(c); setHealth(h); }).catch(e => notify(e.message)); }, []);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(''), 6000); return () => clearTimeout(id); }, [toast]);
  useEffect(() => { localStorage.setItem('lmtls-favorites', JSON.stringify(favorites)); }, [favorites]);
  useEffect(() => { messageEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [messages, busy]);
  useEffect(() => { let active = true; api(`/conversation/${consultant.id}`).then(data => { if (active) setMessages(data.map(m => ({ ...m, text: m.content }))); }).catch(e => notify(e.message)); return () => { active = false; }; }, [consultant.id]);
  const speechVersion = useRef(0);
  const stop = () => { alignedSpeech.current.stop(); conversationRequest.current.cancel(); setThinking(false); talkGeneration.current++; speechVersion.current++; world.current?.speech('stop'); world.current?.cancelGesture(); world.current?.behavior('INTERRUPT'); window.speechSynthesis?.cancel(); recognition.current?.abort(); setSpeaking(false); setListening(false); };
  useEffect(() => () => { conversationRequest.current.cancel(); window.speechSynthesis?.cancel(); recognition.current?.abort(); }, []);
  useEffect(() => { saveVisit(sessionStorage, { service }); world.current?.service(service); }, [service]);
  const speak = (text, lang = language, arrival = false, onFinished = null) => {
    if (!inside && !arrival) return;
    if (muted || !window.speechSynthesis) { world.current?.behavior('SPEECH_END'); onFinished?.(); return; }
    const version = ++speechVersion.current;
    alignedSpeech.current.stop(); world.current?.speech('stop'); window.speechSynthesis.cancel();
    const voice = assignVoices(window.speechSynthesis.getVoices(), lang, consultants, voiceOverrides)[consultant.id];
    if (!voice) { setSpeaking(false); world.current?.behavior('SPEECH_END'); notify('No matching voice is available for this language. Text conversation remains available.'); onFinished?.(); return; }
    const profile = voiceProfiles[consultant.id];
    const utterance = new SpeechSynthesisUtterance(spokenBrand(text)); utterance.lang = voice.lang; utterance.voice = voice; utterance.rate = profile.rate; utterance.pitch = profile.pitch;
    utterance.onstart = () => { if (version !== speechVersion.current) return; setSpeaking(true); world.current?.speech('start'); };
    utterance.onboundary = () => { if (version === speechVersion.current) world.current?.speech('boundary'); };
    const finish = () => { if (version !== speechVersion.current) return; setSpeaking(false); world.current?.speech('stop'); onFinished?.(); };
    utterance.onend = finish;
    utterance.onerror = event => { if (version !== speechVersion.current) return; if (!['canceled', 'interrupted'].includes(event.error)) notify('Audio is unavailable. Azure’s response remains in the conversation.'); finish(); };
    const aligned = speechCapability.current;
    if (aligned?.aligned && aligned.voices.some(v => v.name === voice.name && v.lang === lang)) {
      world.current?.behavior('THINK');
      alignedSpeech.current.speak({ text: utterance.text, voice: voice.name, language: lang, rate: profile.rate }, {
        start: utterance.onstart,
        sample: value => { if (version === speechVersion.current) world.current?.speech({ type: 'viseme', value }); },
        end: finish,
        fallback: () => { if (version !== speechVersion.current) return; notify('Aligned audio is unavailable; using the selected browser voice with limited mouth timing.'); window.speechSynthesis.speak(utterance); },
      });
    } else window.speechSynthesis.speak(utterance);
  };
  const [inside, setInside] = useState(false);
  const [memberAccess, setMemberAccess] = useState(false), [references, setReferences] = useState([]);
  const tourStops = ['featured', 'engagement', 'rings', 'necklaces', 'earrings', 'studio', ...(memberAccess ? ['vip'] : []), 'checkout'];
  useEffect(() => {
    let alive = true;
    const refresh = () => memberApi('/member').then(data => { if (alive) setMemberAccess(!!data.member); }).catch(() => { if (alive) setMemberAccess(false); });
    refresh(); const timer = setInterval(refresh, 60000);
    return () => { alive = false; clearInterval(timer); };
  }, []);
  const openLounge = async () => {
    stop();
    try { const data = await memberApi('/member'); setMemberAccess(!!data.member); if (data.member) { setCommand({ zone: 'vip', time: Date.now() }); setPanel(null); } else setPanel('members'); }
    catch (e) { notify(e.message); }
  };
  const openAzureHelp = () => {
    stop(); world.current?.wait(); setPanel('chat');
    const text = { en: 'Can I help you? Choose an option, or tell me what you are looking for.', es: '¿Puedo ayudarle? Elija una opción o dígame qué busca.', fr: 'Puis-je vous aider ? Choisissez une option ou dites-moi ce que vous cherchez.', ar: 'هل يمكنني مساعدتك؟ اختر أحد الخيارات أو أخبرني بما تبحث عنه.' }[language];
    setMessages(m => [...m, { role: 'assistant', text }]);
    speak(text, language, true);
  };
  const enter = () => { stop(); setPanel('arrival-service'); };
  const beginVisit = () => { saveVisit(sessionStorage, { service }); setEntered(true); setPanel(null); };
  const greetInside = () => { setInside(true); const greet = claimGreeting(sessionStorage); world.current?.behavior('ENTER', { greet }); if (!greet) { if (service === 'quiet') world.current?.space(); return; } world.current?.welcome(); };
  const welcomeReady = () => {
    const text = greeting(language, service === 'quiet');
    setMessages(m => [...m, { role: 'assistant', text }]);
    speak(text, language, true, () => { if (service === 'quiet') world.current?.space(); });
  };
  const guideArrived = id => {
    const name = zones.find(zone => zone.id === id)?.name;
    const introductions = {
      featured: 'Here are our signature collections. Take a moment to look. Are you drawn to something understated, or a piece that makes more of a statement?',
      engagement: 'This is our engagement collection. Is there a shape or style you have in mind? We can look at a favourite together and compare the metal options.',
      rings: 'Here are the fine rings, including the Ice collection. Which design catches your eye? Select one and we can take a closer look together.',
      necklaces: 'Here are our necklaces and pendants. Is this for everyday wear or a special occasion? That will help us narrow the selection.',
      earrings: 'Here we can explore bracelets and earrings. Would you like something to wear on its own, or to complement a piece you already have?',
      studio: 'This is our bespoke studio. We can start with your idea, an occasion, or a reference image. Would you like to put together a design brief?',
      vip: 'Welcome to the private lounge. Take your time; we can discuss your favourites here.',
      checkout: 'We are back at the front counter. Would you like to revisit a favourite, discuss a custom piece, or ask our team for a quote?',
    };
    const text = { en: introductions[id], es: `Estamos en ${name}. ¿Qué pieza le gustaría ver de cerca?`, fr: `Nous voici à ${name}. Quelle pièce souhaitez-vous regarder de plus près ?`, ar: `وصلنا إلى ${name}. أي قطعة تود رؤيتها عن قرب؟` }[language];
    if (!text) return;
    setMessages(m => [...m, { role: 'assistant', text }]); speak(text);
  };
  const selectProduct = id => { const product = products.find(p => p.id === id); if (!product) return; setSelected(product); setVariant(product.variants[0]); setPanel('product'); };
  const guide = zone => { if (zone === 'vip') { openLounge(); return; } if (!entered) setEntered(true); setCommand({ zone, time: Date.now() }); setPanel(null); notify(`Guidance: ${zones.find(z => z.id === zone)?.name || zone}. You can also use the floor map to orient yourself.`); };
  const add = async () => {
    setBusy(true);
    try {
      const items = cart.items.map(({ productId, variant, size, quantity }) => ({ productId, variant, size, quantity }));
      const line = items.find(i => i.productId === selected.id && i.variant === variant && i.size === size);
      if (line) line.quantity++; else items.push({ productId: selected.id, variant, size, quantity: 1 });
      setCart(await api('/cart', { method: 'PUT', body: JSON.stringify({ items }) })); notify(`${selected.name} added to your selection.`);
    } catch (e) { notify(e.message); } finally { setBusy(false); }
  };
  const updateQuantity = async (index, delta) => {
    setBusy(true); try { const items = cart.items.map(({ productId, variant, size, quantity }, i) => ({ productId, variant, size, quantity: quantity + (i === index ? delta : 0) })).filter(i => i.quantity > 0); setCart(await api('/cart', { method: 'PUT', body: JSON.stringify({ items }) })); } catch (e) { notify(e.message); } finally { setBusy(false); }
  };
  const send = async text => {
    if (!text.trim()) return; stop(); const generation = talkGeneration.current;
    const intent = localIntent(text, selected, zones);
    if (intent) {
      setMessage(''); setMessages(m => [...m, { role: 'user', text }]);
      if (intent.type === 'wait') { world.current?.wait(); return; }
      if (intent.type === 'resume') { world.current?.resume(); return; }
      if (intent.type === 'space') { setService('quiet'); saveVisit(sessionStorage, { service: 'quiet' }); setTour(-1); const acknowledgement = { en: 'Of course. Take your time, and let me know whenever you need me.', es: 'Por supuesto. Tómese su tiempo; estaré aquí si me necesita.', fr: 'Bien sûr. Prenez votre temps, je reste disponible.', ar: 'بالطبع. خذ وقتك وأنا هنا إذا احتجت إليّ.' }[language]; setMessages(m => [...m, { role: 'assistant', text: acknowledgement }]); world.current?.space(); speak(acknowledgement); return; }
      if (intent.type === 'tryon') { startFitting(); return; }
      if (intent.type === 'guide') { setService('attentive'); world.current?.service('attentive'); guide(intent.zone); return; }
      if (intent.type === 'human') { world.current?.wait(); world.current?.behavior('HANDOFF'); setPanel('human-help'); return; }
      if (intent.type === 'offer-hands-on') { world.current?.wait(); setPanel('confirm-tour'); return; }
      if (intent.type === 'next') { tourNext(); return; }
      if (intent.type === 'previous') { if (tour > 0) { setTour(tour - 1); guide(tourStops[tour - 1]); } else notify('You are at the first tour stop.'); return; }
    }
    if (/\b(give me space|leave me alone|stop talking|quiet please)\b/i.test(text)) {
      setService('quiet'); world.current?.space(); setMessage('');
      setMessages(m => [...m, { role: 'user', text }, { role: 'assistant', text: 'Of course. I’ll wait nearby. Call me whenever you need help.' }]);
      return;
    }
    const request = conversationRequest.current.begin();
    setThinking(true); world.current?.behavior('THINK'); setMessage(''); setMessages(m => [...m, { role: 'user', text }]);
    try {
      const response = await api('/consultant', { method: 'POST', signal: request.signal, body: JSON.stringify({ message: text, consultant: consultant.id, language, context: selected ? { productId: selected.id, variant } : {} }) });
      if (!request.current() || generation !== talkGeneration.current) return;
      if (response.variant && selected?.variants.includes(response.variant)) setVariant(response.variant);
      for (const action of validateActions(response.actions, products)) {
        const product = products.find(p => p.id === action.productId);
        if (action.type === 'open_product') { selectProduct(product.id); world.current?.present(product); }
        if (action.type === 'set_variant') { setSelected(product); setVariant(action.variant); if (fitting) world.current?.fittingSwitchRing(product, action.variant); }
        if (action.type === 'try_on') startFitting(product, response.context?.variant || product.variants[0], false);
        if (action.type === 'guide') { setService('attentive'); world.current?.service('attentive'); guide(action.zone); }
        if (action.type === 'service') { setService(action.mode); if (action.mode === 'quiet') { setTour(-1); world.current?.space(); } }
        if (action.type === 'human_help') { world.current?.wait(); world.current?.behavior('HANDOFF'); setPanel('human-help'); }
        if (action.type === 'bespoke') setPanel('bespoke');
      }
      setMessages(m => [...m, { role: 'assistant', ...response }]); speak(response.text, language, false, () => { if (service === 'quiet' && !response.actions?.some(a => ['try_on', 'human_help'].includes(a.type))) world.current?.space(); });
    } catch (e) { if (request.current() && e.name !== 'AbortError') { world.current?.behavior('IDLE'); notify(e.message); } } finally { if (request.current()) setThinking(false); }
  };
  const listen = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { notify('Speech recognition is not supported in this browser. Please type your message.'); return; }
    if (listening) { recognition.current?.stop(); return; }
    stop(); const rec = new SpeechRecognition(); recognition.current = rec; rec.lang = { en: 'en-CA', es: 'es-MX', fr: 'fr-FR', ar: 'ar-SA' }[language]; rec.interimResults = false;
    rec.onresult = e => { const text = e.results[0][0].transcript; setMessage(text); send(text); }; rec.onend = () => setListening(false); rec.onerror = e => { setListening(false); world.current?.behavior('IDLE'); notify(`Microphone: ${e.error}. You can continue by typing.`); }; try { rec.start(); setListening(true); world.current?.behavior('LISTEN'); } catch { notify('Microphone unavailable. Please type your message.'); }
  };
  const openAccount = async () => { setPanel('account'); try { setBriefs(await api('/bespoke')); } catch (e) { notify(e.message); } };
  const loginOwner = async e => { e.preventDefault(); setBusy(true); try { const headers = { Authorization: `Bearer ${adminToken}` }; const [p, b] = await Promise.all([api('/admin/products', { headers }), api('/admin/briefs', { headers })]); setAdminProducts(p); setAdminBriefs(b); } catch (e) { notify(e.message); } finally { setBusy(false); } };
  const toggleFavorite = id => setFavorites(f => f.includes(id) ? f.filter(x => x !== id) : [...f, id]);
  const count = cart.items.reduce((sum, i) => sum + i.quantity, 0);

  return <main className={entered ? 'app inside' : 'app'}>
    <Boutique products={products} entered={entered} consultant={consultant} service={service} command={command} speaking={speaking} sensitivity={sensitivity} paused={!!panel} memberAccess={memberAccess} onLounge={() => setPanel('members')} onInside={greetInside} onWelcomeReady={welcomeReady} onGuideArrive={guideArrived} onTryOnStage={setFitting} onProduct={selectProduct} onAssociate={openAzureHelp} onReady={() => setReady(true)} onError={setSceneError} onPosition={setPosition} apiRef={world}/>
    {inside && !panel && messages.at(-1)?.role === 'assistant' && <aside className="azure-caption" aria-label="Azure says" aria-live="polite"><strong>Azure</strong><p>{messages.at(-1).text}</p></aside>}
    <div className="scene-vignette"/>
    {tracedView && <div className="trace-notice" role="status">Live path tracing · stationary view · noise clears progressively · choose Resume walking to move</div>}
    {inside && !panel && !fitting && (service === 'attentive' || tour >= 0) && <section className="service-guide" aria-label="Guided shopping">
      <span className="eyebrow">{consultant.name} / YOUR VISIT</span>
      {tour >= 0 ? <><h3>{zones.find(z => z.id === tourStops[tour])?.name}</h3><p>Stop {tour + 1} of {tourStops.length}. Follow Azure using WASD or touch controls. She waits if you fall behind.</p><button className="gold-button" onClick={tourNext}>{tour === tourStops.length - 1 ? 'Finish tour' : 'Next stop'}</button><button className="text-button" onClick={() => { stop(); setTour(-1); world.current?.wait(); }}>Leave tour</button></> : <>
        <h3>{['What are you looking for specifically?', 'Who is this piece for?', 'Which metal feels most like you?', 'What budget feels comfortable?', 'May I suggest these pieces?'][shoppingStep]}</h3>
        <div className="guide-options">{shoppingStep < 4 && [ ['Engagement', 'Rings', 'Necklaces', 'Bracelets & earrings', 'Men’s'], ['Myself', 'A gift', 'A wedding or anniversary'], ['Yellow gold', 'White gold', 'Help me decide'], ['Under CAD $3,000', 'CAD $3,000–5,000', 'CAD $5,000+', 'Still exploring'] ][shoppingStep].map(answer => <button className="outline-button" key={answer} onClick={() => { setPreferences(p => ({ ...p, [shoppingStep]: answer })); setShoppingStep(s => s + 1); speak(['Who is this piece for?', 'Do you prefer yellow gold, white gold, or some guidance?', 'What budget in Canadian dollars would feel comfortable?', 'Let’s consider the available illustrative pieces. You can inspect one or ask me to bring a ring or necklace over.'][shoppingStep]); }}>{answer}</button>)}</div>
        {shoppingStep === 4 && <>{products.filter(p => p.collection === preferences[0] && (preferences[2] === 'Help me decide' || p.variants.includes(preferences[2])) && (preferences[3] === 'Under CAD $3,000' ? p.price < 300000 : preferences[3] === 'CAD $3,000–5,000' ? p.price >= 300000 && p.price <= 500000 : preferences[3] === 'CAD $5,000+' ? p.price > 500000 : true)).map(p => <button key={p.id} className="saved-line" onClick={() => selectProduct(p.id)}><span>{p.name}</span><span>{money(p.price)} · demo</span></button>)}<p className="notice">Only matching development inventory is shown. No match? Change your preferences or ask about a custom brief.</p><button className="text-button" onClick={() => setShoppingStep(0)}>Change preferences</button></>}
        <div className="capture-actions"><button className="text-button" onClick={() => { world.current?.service('attentive'); tourNext(); }}>Give me a tour</button><button className="text-button" onClick={openAzureHelp}>Ask a question</button></div>
      </>}
    </section>}
    {fitting && <section className="fitting-controls" aria-label="First-person try-on"><span className="eyebrow">FIRST-PERSON FITTING / {selected?.name}</span><h3>{fitting === 'approaching' ? 'Your consultant is bringing the tray.' : fitting === 'presented' ? 'May I help you try it on?' : selected?.kind === 'necklace' ? 'Your personal mirror view' : 'Your hand, in first person'}</h3>
      {fitting === 'approaching' && <p>The consultant approaches without changing your viewpoint. If a showcase blocks the approach, end fitting and move to the open aisle.</p>}
      {fitting === 'presented' && <button className="gold-button" onClick={() => { world.current?.wear(); speak(selected.kind === 'necklace' ? 'Here is the mirror-style preview. Add your selfie to see the necklace over your own photo.' : 'Here is the ring on a generic first-person hand. Add your hand photo if you would like a personal visual preview.'); }}>Accept {selected?.kind === 'necklace' ? 'necklace & mirror' : 'ring'}</button>}
      {fitting === 'wearing' && <><button className="outline-button" onClick={() => setCapture(true)}>{selected?.kind === 'necklace' ? 'Take selfie / choose photo' : 'Take hand photo / choose photo'}</button>{hasPhoto && <div className="fitting-sliders">{[['x', 'Horizontal', -0.2, 0.2, 0.005], ['y', 'Vertical', -0.2, 0.2, 0.005], ['scale', 'Visual size', 0.005, 0.18, 0.002], ['rotation', 'Rotation', -3.14, 3.14, 0.05], ['tilt', 'Tilt', -3.14, 3.14, 0.05], ['turn', 'Turn', -3.14, 3.14, 0.05]].map(([key, label, min, max, step]) => <label key={key}>{label}<input type="range" min={min} max={max} step={step} value={placement[key] || 0} onChange={e => { const next = { ...placement, [key]: Number(e.target.value) }; setPlacement(next); world.current?.fittingAdjust(next); }}/></label>)}</div>}<p className="notice">{hasPhoto ? 'Local photo overlay, not a live reflection or reconstructed hand.' : 'Generic hand / mirror placeholder until you add a photo.'} No accurate scale, fit prediction or automated placement.</p></>}
      {hasPhoto && <button className="text-button" onClick={() => { world.current?.fittingRemovePhoto(); setHasPhoto(false); setHandPhoto(null); setHandSettings(null); }}>Delete my photo</button>}<button className="text-button" onClick={endFitting}>End try-on & discard photo</button>
    </section>}
    {capture && <PhotoCapture kind={selected.kind} onClose={() => setCapture(false)} onPhoto={canvas => { if (["ring", "band", "signet"].includes(selected.kind)) setHandPhoto(canvas); setHandSettings(null); world.current?.fittingPhoto(canvas); const next = { x: 0, y: -0.03, scale: ['necklace', 'bracelet', 'watch'].includes(selected.kind) ? 0.1 : 0.025, rotation: 0, tilt: 0, turn: 0 }; setPlacement(next); world.current?.fittingAdjust(next); setHasPhoto(true); }}/>} 
      {handSettings && fitting === 'wearing' && <HandGestures settings={handSettings} onChange={patch=>{const next={...handSettings,...patch};setHandSettings(next);world.current?.fittingRotateHand(next);}}/>}
    <header className="topbar">
      {handPhoto && <HandCalibration photo={handPhoto} onCancel={() => setHandPhoto(null)} onApply={settings => { try { world.current?.fittingSimilarHand(settings); setHandSettings({ ...settings, tilt: 0, turn: 0, roll: 0, ringSize: 0.018, ringOffset: 0 }); setHandPhoto(null); } catch (error) { notify(error.message); } }}/>} 
      {handSettings && fitting === 'wearing' && <section className="capture-card" aria-label="Rotate your 3D hand"><h3>Turn your hand</h3><label>Compare another ring<select aria-label="Compare another ring" value={selected.id} onChange={e => { const product = products.find(p => p.id === e.target.value); if (!product) return; world.current?.fittingSwitchRing(product, product.variants[0]); setSelected(product); setVariant(product.variants[0]); world.current?.fittingRotateHand(handSettings); }}>{products.filter(p => ["ring","band","signet"].includes(p.kind)).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><HandViewControls settings={handSettings} onScreenshot={() => world.current?.screenshot()} onChange={patch => { const next = { ...handSettings, ...patch }; setHandSettings(next); world.current?.fittingRotateHand(next); }}/><p>Ring and hand turn together. Photo-guided approximation only.</p>{[['tilt','Tilt hand',-1.5,1.5,0.02],['turn','Turn hand',-3.14,3.14,0.02],['roll','Roll hand',-1.5,1.5,0.02],['width','Hand width',0.7,1.35,0.01],['length','Hand length',0.8,1.2,0.01],['ringSize','Ring visual size',0.008,0.04,0.001],['ringOffset','Ring placement',-0.04,0.04,0.001]].map(([key,label,min,max,step]) => <label key={key}>{label}<input type="range" min={min} max={max} step={step} value={handSettings[key]} onChange={e => { const next = { ...handSettings, [key]: Number(e.target.value) }; setHandSettings(next); world.current?.fittingRotateHand(next); }}/></label>)}<label>Skin tone<input type="color" value={handSettings.color} onChange={e => { const next = { ...handSettings, color: e.target.value }; setHandSettings(next); world.current?.fittingRotateHand(next); }}/></label><button className="text-button" onClick={endFitting}>Finish & discard photo data</button></section>}
      <select aria-label="Store language" value={language} style={{ width: 100 }} onChange={e => { stop(); setLanguage(e.target.value); }}><option value="en">English</option><option value="es">Español</option><option value="fr">Français</option><option value="ar">العربية</option></select>
      {['localhost', '127.0.0.1'].includes(location.hostname) && <button className="text-button" onClick={() => setPanel('approved-people')}>Meet Azure</button>}
      {entered && ['localhost', '127.0.0.1'].includes(location.hostname) && <label className="text-button" title="Azure’s approved model is remembered in this browser only; it is not uploaded.">Local associate<input aria-label="Load local scanned associate" type="file" accept=".glb" style={{ width: 125, fontSize: 9 }} onChange={e => { const file = e.target.files?.[0]; if (!file) return; try { world.current?.localCharacter(file); notify('Loading Azure Rossi. Her approved Carla model will be remembered in this browser; no upload.'); } catch (error) { notify(error.message); } }}/></label>}
      {entered && <button className="text-button" disabled={traceBusy} onClick={async () => { setTraceBusy(true); try { setTracedView(await world.current?.trace()); } catch (e) { notify(`Path-traced view unavailable: ${e.message}`); } finally { setTraceBusy(false); } }}>{traceBusy ? 'Preparing ray tracing…' : tracedView ? 'Resume walking' : 'Path-traced view'}</button>}
      {entered && <button className="text-button" onClick={() => setPanel('voices')} aria-label="Consultant voice settings"><Volume2 size={16}/> Voice</button>}
      <button className="brand" onClick={() => { stop(); setInside(false); setEntered(false); world.current?.exterior(); }} aria-label="Limitless Jewelry home" title="LMTLS — pronounced Limitless Jewelry"><span>LMTLS</span><small>J E W E L R Y</small></button>
      <nav className="desktop-nav" aria-label="Main navigation"><button onClick={() => setPanel('catalog')}>The collections</button><button onClick={() => setPanel('bespoke')}>Bespoke atelier <ArrowUpRight size={13}/></button><button onClick={() => setPanel('story')}>Our philosophy</button></nav>
      <div className="header-actions"><span className="currency">CAD <span> / </span> EN</span><button className="icon-button" onClick={openAccount} aria-label="Your saved pieces and requests"><UserRound size={19}/></button><button className="icon-button bag" onClick={() => setPanel('cart')} aria-label={`Shopping bag, ${count} items`}><ShoppingBag size={19}/>{count > 0 && <b>{count}</b>}</button><button className="icon-button mobile-menu" onClick={() => setPanel('catalog')} aria-label="Open collections"><Menu size={20}/></button></div>
    </header>

    {!entered ? <>
      <section className="arrival-copy"><span className="eyebrow"><i/> A WORLD WITHOUT LIMITS</span><h1>Extraordinary pieces.<br/><em>An experience</em><br/>entirely yours.</h1><p>Step inside a different kind of jewelry house.<br/>Discover exceptional design, with a personal<br className="desktop-break"/> touch at every turn.</p><div className="arrival-buttons"><button className="gold-button" onClick={enter}>Enter the boutique <ArrowUpRight size={18}/></button><button className="text-button" onClick={() => setPanel('catalog')}>Explore the collections <ArrowRight size={16}/></button></div><div className="arrival-detail"><span className="fine-line"/><span>FINE JEWELRY. INFINITE POSSIBILITIES.</span></div></section>
      <div className="arrival-location"><span className="live-dot"/> YOUR PRIVATE BOUTIQUE <span className="location-line"/><span>OPEN TO POSSIBILITY</span></div>
      <button className="skip-intro" onClick={enter}>Already acquainted? Step inside <ArrowRight size={14}/></button>
      <div className="arrival-bottom"><div><span className="eyebrow">01 / THE EXPERIENCE</span><p>Not just seen. <em>Discovered.</em></p></div><button onClick={enter} className="circle-button" aria-label="Enter and meet Azure"><ArrowUpRight size={26}/></button><div className="bottom-description">A personal consultant. A world of craftsmanship.<br/>The freedom to discover at your own pace.</div></div>
    </> : <>
      <div className="inside-label"><span className="eyebrow">WELCOME TO YOUR BOUTIQUE</span><h1>Make yourself at home.</h1><span>Drag to look · WASD to walk · Select a creation</span></div>
      <div className="location-pill"><MapPin size={14}/>{position.z > 11 ? 'The entrance' : zones.reduce((a, b) => Math.hypot(position.x - a.x, position.z - a.z) < Math.hypot(position.x - b.x, position.z - b.z) ? a : b).name}</div>
      <aside className="consultant-chip"><Portrait person={consultant} small/><div><span className="eyebrow">YOUR PERSONAL CONSULTANT</span><strong>{consultant.name}</strong><span><i className="live-dot"/>{speaking ? 'Speaking with you' : service === 'quiet' ? 'Nearby when you need me' : 'At your service'}</span></div><button className="icon-button" aria-label="Call consultant" onClick={openAzureHelp}><MessageCircle size={20}/></button></aside>
      <div className="world-tools"><button onClick={() => { stop(); setPanel('phone'); }}><MessageCircle size={18}/><span>Phone</span></button><button onClick={() => { stop(); setPanel('members'); }}><ShieldCheck size={18}/><span>Member lounge</span></button><button onClick={() => setPanel('map')}><Compass size={18}/><span>Floor map</span></button><button onClick={() => setPanel('catalog')}><Diamond size={18}/><span>Collections</span></button><button onClick={() => setPanel('settings')}><SlidersHorizontal size={18}/><span>Comfort</span></button><button onClick={async () => { try { await world.current?.vr(); } catch (e) { notify(e.message); } }}><Headset size={18}/><span>Enter VR</span></button></div>
      <div className="joystick" role="group" aria-label="Touch movement"><button aria-label="Move forward" onPointerDown={() => world.current?.joystick(0, -1)} onPointerUp={() => world.current?.joystick(0, 0)} onPointerLeave={() => world.current?.joystick(0, 0)}>↑</button><div><button aria-label="Move left" onPointerDown={() => world.current?.joystick(-1, 0)} onPointerUp={() => world.current?.joystick(0, 0)} onPointerLeave={() => world.current?.joystick(0, 0)}>←</button><Move size={16}/><button aria-label="Move right" onPointerDown={() => world.current?.joystick(1, 0)} onPointerUp={() => world.current?.joystick(0, 0)} onPointerLeave={() => world.current?.joystick(0, 0)}>→</button></div><button aria-label="Move backward" onPointerDown={() => world.current?.joystick(0, 1)} onPointerUp={() => world.current?.joystick(0, 0)} onPointerLeave={() => world.current?.joystick(0, 0)}>↓</button></div>
    </>}
    <div className="development-label">DEVELOPMENT PREVIEW <span>·</span> Illustrative jewelry & character models · Payments disabled</div>
    {!ready && !sceneError && <div className="loading-scene">Preparing your boutique…</div>}
    {sceneError && <div className="scene-error">{sceneError}<button onClick={() => setPanel('catalog')}>Open accessible collections</button></div>}


    {panel === 'catalog' && <Modal title="Objects of affection." eyebrow="THE LMTLS COLLECTIONS" wide onClose={() => setPanel(null)}><div className="catalog-top"><p className="intro">Considered forms. Lasting impressions. Discover your next signature.</p><span className="subtle-tag">Development collection · CAD</span></div><div className="collection-tabs" role="group" aria-label="Filter collections">{collections.map(c => <button key={c} className={filter === c ? 'active' : ''} onClick={() => setFilter(c)}>{c}</button>)}</div><div className="product-grid">{products.filter(p => filter === 'All creations' || p.collection === filter).map((p, i) => <article className="product-card" key={p.id}><div className="product-art"><button className="product-preview" onClick={() => selectProduct(p.id)} aria-label={`Inspect ${p.name}`}><JewelView kind={p.kind} product={p} compact/></button><span className="product-number">0{i + 1}</span><button className={`favorite icon-button ${favorites.includes(p.id) ? 'is-favorite' : ''}`} onClick={() => toggleFavorite(p.id)} aria-label={`${favorites.includes(p.id) ? 'Unsave' : 'Save'} ${p.name}`}><Heart size={17}/></button><span className="demo-piece">{p.assetUrl ? "ORIGINAL ICE COLLECTION" : "ILLUSTRATIVE DESIGN"}</span></div><button className="product-name" onClick={() => selectProduct(p.id)}><span><small>{p.collection}</small><h3>{p.name}</h3></span><ArrowUpRight size={19}/></button><p>{p.metal}</p><strong className="price">{money(p.price)} <small>{p.quoteOnly ? "Original design" : "CAD · demo price"}</small></strong></article>)}</div><div className="catalog-bespoke"><Sparkles size={24}/><div><h3>Something only you could imagine.</h3><p>Begin a conversation with our bespoke atelier.</p></div><button className="text-button" onClick={() => setPanel('bespoke')}>Create your own <ArrowUpRight size={17}/></button></div></Modal>}

    {panel === 'product' && selected && <Modal title={selected.name} eyebrow={`${selected.collection.toUpperCase()} / THE COLLECTION`} wide onClose={() => setPanel(null)}><div className="product-detail"><div className="detail-art"><JewelView kind={selected.kind} product={selected} variant={variant}/><span>DRAG TO ROTATE · SCROLL TO EXAMINE</span>{['ring', 'band', 'signet', 'necklace', 'bracelet', 'watch'].includes(selected.kind) && <button className="text-button" onClick={startFitting}><Maximize size={15}/> Try on with your consultant</button>}</div><div className="detail-info">{['ring', 'band', 'signet', 'necklace', 'bracelet', 'watch'].includes(selected.kind) && <button className="outline-button full" onClick={() => { startFitting(); world.current?.wear(); setFitting('wearing'); setCapture(true); }}>Try on with my photo</button>}<span className="eyebrow">{selected.subtitle}</span><h3>A little closer<br/>to extraordinary.</h3><p>{selected.description}</p><div className="capture-actions"><button className="text-button" onClick={() => { setPanel('bespoke'); }}>Customize this design</button><button className="text-button" onClick={async () => { if (selected.quoteOnly) { setPanel('chat'); setMessage(`I would like a purchase quote for ${selected.name}.`); } else { await add(); setPanel('cart'); } }}>{selected.quoteOnly ? 'Request purchase price' : 'Buy now — review selection'}</button></div><div className="detail-price">{money(selected.price)} <small>{selected.quoteOnly ? "Quote required" : "CAD · illustrative price"}</small></div><label>Metal<select value={variant} onChange={e => setVariant(e.target.value)}>{selected.variants.map(v => <option key={v}>{v}</option>)}</select></label>{['ring', 'band', 'signet'].includes(selected.kind) && <label>Ring size (US · sample configuration)<select value={size} onChange={e => setSize(e.target.value)}>{['4', '5', '6', '7', '8', '9', '10', '11', '12'].map(s => <option key={s}>{s}</option>)}</select></label>}<button className="gold-button full" disabled={busy || selected.quoteOnly} onClick={add}>{selected.quoteOnly ? "Price on request — ask your consultant" : "Add to your selection"} <Plus size={17}/></button><button className="outline-button full" onClick={() => { setPanel('chat'); setMessage(`Tell me about ${selected.name}.`); }}>Ask {consultant.name.split(' ')[0]} <MessageCircle size={16}/></button><details><summary>Design & specifications</summary><p>{selected.metal}<br/>{selected.stone}<br/>{selected.dimensions}</p><p>No gemstone grades or certificates are verified for this display record.</p></details><p className="notice">{selected.assetUrl ? "Original design shown as an optimized display copy. Price, availability and manufacturing approval require confirmation." : "Original visualization placeholder. Not available for purchase. White-gold previews change the display material only; manufacturing rules are not configured."}</p></div></div></Modal>}

    {panel === 'chat' && <Modal title={`A conversation with ${consultant.name.split(' ')[0]}.`} eyebrow={health?.consultant === 'ai' ? 'LIVE AI / VERIFIED DEVELOPMENT CATALOG' : 'GUIDED CONSULTANT / AI NOT CONFIGURED'} onClose={() => setPanel(null)}><div className="chat-identity"><Portrait person={consultant} small/><div><strong>{consultant.name}</strong><span>{consultant.pronouns} · {consultant.specialty}</span></div><select aria-label="Conversation language" value={language} onChange={e => { stop(); setLanguage(e.target.value); }}><option value="en">English</option><option value="es">Español</option><option value="fr">Français</option><option value="ar">العربية</option></select></div><nav className="suggestions" aria-label="Azure help menu"><button onClick={() => { stop(); setPanel('catalog'); }}>Browse jewelry</button><button onClick={() => { stop(); setService('attentive'); world.current?.service('attentive'); tourNext(); }}>Take a tour</button><button onClick={() => send('Can I try it on?')}>Virtual try-on</button><button onClick={() => { stop(); setPanel('bespoke'); }}>Custom design</button><button onClick={() => { stop(); world.current?.behavior('HANDOFF'); setPanel('human-help'); }}>Speak to our team</button></nav><div className="chat-messages" dir={language === 'ar' ? 'rtl' : 'ltr'} aria-live="polite">{!messages.length && <div className="chat-welcome"><Diamond size={26}/><h3>What brings you in today?</h3><p>Something to celebrate. Someone to surprise.<br/>Or simply a little inspiration.</p><div className="suggestions">{['Engagement jewelry', 'A gift for someone', 'Custom jewelry design', 'Just browsing'].map(t => <button disabled={busy} key={t} onClick={() => send(t)}>{t}<ArrowUpRight size={13}/></button>)}</div></div>}{messages.map((m, i) => <div className={`chat-message ${m.role}`} key={i}><span>{m.role === 'user' ? 'YOU' : consultant.name.toUpperCase()}</span><p>{m.text}</p>{m.productIds?.map(id => <button key={id} className="chat-product" onClick={() => selectProduct(id)}>{products.find(p => p.id === id)?.name}<ArrowUpRight size={14}/></button>)}{m.action && <button className="text-button" onClick={() => m.action === 'bespoke' ? setPanel('bespoke') : m.action === 'checkout' ? (guide('checkout'), setPanel('cart')) : guide(m.action)}>{m.action === 'bespoke' ? 'Open design brief' : 'Show me the way'}<ArrowRight size={14}/></button>}</div>)}{thinking && <p className="typing">Your consultant is considering your request…</p>}<div ref={messageEnd}/></div><form className="chat-input" onSubmit={e => { e.preventDefault(); send(message); }}><button type="button" className={`icon-button ${listening ? 'recording' : ''}`} onClick={listen} aria-label={listening ? 'Stop microphone' : 'Dictate message'}><Mic size={19}/></button><input dir="auto" value={message} onChange={e => setMessage(e.target.value)} maxLength={2000} placeholder="Tell me what you have in mind…" aria-label="Your message"/><button type="submit" className="icon-button" disabled={!message.trim()} aria-label="Send message"><Send size={19}/></button></form><div className="chat-controls"><button onClick={() => { stop(); setMuted(m => !m); }}>{muted ? <VolumeX size={14}/> : <Volume2 size={14}/>} {muted ? 'Unmute' : 'Mute'}</button><button onClick={stop}><Square size={12}/>Stop speaking</button><button onClick={() => { stop(); setService('quiet'); world.current?.space(); setPanel(null); }}>Give me space</button><button onClick={async () => { stop(); try { await api(`/conversation/${consultant.id}`, { method: 'DELETE' }); setMessages([]); notify('Conversation ended and saved messages deleted.'); } catch (e) { notify(e.message); } }}>End conversation</button></div><p className="notice">{health?.consultant === 'ai' ? 'Messages and development catalog records are sent to the configured AI provider.' : 'Guided dialogue is active. Configure a server-side AI key for natural conversation.'} Voice input may use your browser’s speech service. Send only information you wish to share.</p></Modal>}

    {['phone', 'members'].includes(panel) && <Modal title={panel === 'phone' ? 'Your boutique phone.' : 'The private lounge.'} eyebrow="LMTLS MEMBERS" onClose={() => setPanel(null)}><MemberPhone key={panel} initialTab={panel === 'phone' ? 'messages' : 'lounge'} onMembership={setMemberAccess} onEnterLounge={openLounge} onStudio={() => setPanel('bespoke')}/></Modal>}
    {panel === 'map' && <Modal title="A space to discover." eyebrow="THE BOUTIQUE / FLOOR GUIDE" onClose={() => setPanel(null)}><p className="intro">Select a destination for directional movement. WASD and touch controls remain available for independent exploration.</p><div className="floor-map"><div className="map-entrance">ENTRANCE</div>{zones.map(z => <button key={z.id} style={{ left: `${50 + z.x * 4.5}%`, top: `${20 + (z.z + 9) * 3.4}%` }} onClick={() => guide(z.id)}>{z.name}<ArrowUpRight size={12}/></button>)}<i className="map-you" style={{ left: `${50 + position.x * 4.5}%`, top: `${Math.min(95, 20 + (position.z + 9) * 3.4)}%` }} title="You are here"/></div><button className="outline-button full" onClick={() => { world.current?.entrance(); setPanel(null); }}>Return to entrance <ArrowRight size={15}/></button></Modal>}

    {panel === 'cart' && <Modal title="Your considered selection." eyebrow="THE FRONT COUNTER" onClose={() => setPanel(null)}>{!cart.items.length ? <div className="empty-state"><ShoppingBag size={32}/><h3>Something extraordinary awaits.</h3><p>Your selection is currently empty.</p><button className="gold-button" onClick={() => setPanel('catalog')}>Discover the collection <ArrowRight size={16}/></button></div> : <><div className="cart-lines">{cart.items.map((item, index) => <div className="cart-line" key={`${item.productId}-${item.variant}-${item.size}`}><div className="cart-art"><Diamond size={34}/></div><div><h3>{item.product.name}</h3><p>{item.variant}{['ring', 'band', 'signet'].includes(item.product.kind) ? ` · US ${item.size}` : ''}</p><div className="quantity"><button disabled={busy} aria-label={`Remove one ${item.product.name}`} onClick={() => updateQuantity(index, -1)}><Minus size={12}/></button><span>{item.quantity}</span><button disabled={busy} aria-label={`Add one ${item.product.name}`} onClick={() => updateQuantity(index, 1)}><Plus size={12}/></button></div></div><strong>{money(item.lineTotal)}</strong></div>)}</div><div className="cart-total"><span>Subtotal</span><strong>{money(cart.subtotal)} CAD</strong></div><p className="notice">Tax, shipping, duties and inventory reservations are not configured. This is a server-priced development cart, not a confirmed quote.</p><button className="gold-button full" onClick={() => { guide('checkout'); notify('The front counter awaits. Review your bag at any time. No payment is collected in this preview.'); }}>Take me to the front counter <ArrowRight size={17}/></button><button className="outline-button full" onClick={async () => { try { await api('/checkout', { method: 'POST', body: '{}' }); } catch (e) { notify(e.message); } }}>Check payment availability <ShieldCheck size={16}/></button><div className="status-note"><ShieldCheck size={18}/><span>Payments disabled. No charge, order confirmation or packaging animation will be simulated.</span></div></>}</Modal>}

    {panel === 'bespoke' && <Modal title="Entirely, unmistakably yours." eyebrow="THE BESPOKE ATELIER" wide onClose={() => setPanel(null)}><BespokeReferences references={references} onChange={setReferences}/><div className="bespoke-layout"><aside><span className="bespoke-mark">∞</span><h3>From a thought.<br/>To a treasure.</h3><p>A meaningful detail. A beautiful impossibility. Tell us what you’re imagining, and begin your personal design journey.</p><div className="fee"><strong>$350 <small>CAD</small></strong><span>DESIGN SERVICE FEE</span></div><p className="notice">The full fee is credited toward an eligible final jewelry purchase. Target: initial concept within seven business days after a complete brief and confirmed fee, subject to capacity and complexity.</p><p className="notice">Credit eligibility, cancellation, refund and revision policies require owner approval before payment. Payment and commencement of CAD work are disabled in this build. Concept approval is separate from manufacturing approval.</p></aside>{savedBrief ? <div className="brief-success"><Check size={40}/><h3>Your idea has a beginning.</h3><p>Your brief has been saved locally to this boutique’s backend.</p><code>{savedBrief.id}</code><p>{savedBrief.message}</p><button className="outline-button" onClick={openAccount}>View your request <ArrowRight size={15}/></button><button className="text-button" onClick={() => setSavedBrief(null)}>Start another brief</button></div> : <form className="brief-form" onSubmit={async e => { e.preventDefault(); const data = new FormData(e.currentTarget); setBusy(true); try { setSavedBrief(await api('/bespoke', { method: 'POST', body: JSON.stringify({ name: data.get('name'), email: data.get('email'), idea: data.get('idea'), metal: data.get('metal'), budget: data.get('budget'), references, consent: data.get('consent') === 'on' }) })); } catch (error) { notify(error.message); } finally { setBusy(false); } }}><div className="form-row"><label>Your name<input name="name" required minLength={2} maxLength={120} autoComplete="name" placeholder="First and last name"/></label><label>Email address<input name="email" type="email" required autoComplete="email" placeholder="you@example.com"/></label></div><label>The piece you’re imagining<textarea name="idea" required minLength={20} maxLength={5000} rows={6} placeholder="Tell us about the design, occasion, stones, proportions, or details that matter to you…"/></label><div className="form-row"><label>Preferred metal<select name="metal"><option>Open to guidance</option><option>Yellow gold</option><option>White gold</option><option>Rose gold</option><option>Platinum</option></select></label><label>Budget in CAD (optional)<input name="budget" maxLength={100} placeholder="Your comfortable range"/></label></div><label className="checkbox"><input name="consent" type="checkbox" required/><span>I consent to storing this brief and my contact details for this request. I understand no payment is collected and no design work begins at this stage.</span></label><button className="gold-button full" disabled={busy}>Submit your design brief <ArrowUpRight size={17}/></button><p className="notice">Reference upload, paid design agreements, design approvals and notifications are not yet enabled.</p></form>}</div></Modal>}



    {panel === 'settings' && <Modal title="At your own pace." eyebrow="COMFORT & ACCESSIBILITY" onClose={() => setPanel(null)}><label className="slider-label">Look sensitivity <span>{sensitivity.toFixed(1)}×</span><input type="range" min="0.3" max="2.5" step="0.1" value={sensitivity} onChange={e => setSensitivity(Number(e.target.value))}/></label><div className="settings-list"><button onClick={() => { setPanel(null); world.current?.lock(); }}><Move size={19}/><span>Enable mouse-look<small>Press Escape to release the pointer.</small></span><ArrowUpRight size={17}/></button><button onClick={() => setPanel('catalog')}><Diamond size={19}/><span>Accessible collections<small>Shop without navigating the 3D environment.</small></span><ArrowUpRight size={17}/></button><button onClick={() => setService(s => s === 'quiet' ? 'attentive' : 'quiet')}><UserRound size={19}/><span>Service style: {service}<small>Select to switch between quiet and attentive.</small></span><ArrowRight size={17}/></button><button onClick={() => { stop(); setMuted(m => !m); }}><VolumeX size={19}/><span>{muted ? 'Enable consultant voice' : 'Mute consultant voice'}</span><ArrowRight size={17}/></button></div><p className="notice">WebXR currently offers a development controller ray and floor teleport. Hand tracking interactions, VR try-on, in-headset checkout, snap turns and seated calibration still require implementation and headset validation.</p></Modal>}

    {panel === 'account' && <Modal title="Your personal collection." eyebrow="THIS BROWSER / GUEST SESSION" onClose={() => setPanel(null)}><p className="intro">Your cart and design requests are saved to this browser’s guest session. Membership accounts work across devices; cart and design requests remain specific to this browser.</p><button className="outline-button" onClick={() => setPanel('members')}>Membership account & levels</button><h3 className="section-heading">Saved pieces</h3>{products.filter(p => favorites.includes(p.id)).map(p => <button className="saved-line" key={p.id} onClick={() => selectProduct(p.id)}><span>{p.name}</span><span>{money(p.price)} <ArrowUpRight size={14}/></span></button>)}{!favorites.length && <p className="notice">Save a piece with the heart icon in the collection.</p>}<h3 className="section-heading">Your design requests</h3>{briefs.map(b => <article className="request-card" key={b.id}><span className="eyebrow">BRIEF RECEIVED · NOT PAID</span><p>{b.idea}</p>{b.references?.map(url => <p key={url}><a href={url} target="_blank" rel="noopener noreferrer">Design reference ↗</a></p>)}<small>{new Date(b.created).toLocaleDateString()} · {b.id.slice(0, 8)}</small><p className="notice">Awaiting owner-approved terms. No CAD work or manufacturing has been approved.</p></article>)}{!briefs.length && <p className="notice">Your bespoke journey has yet to begin.</p>}<button className="text-button" onClick={() => setPanel('admin')}>Owner administration <ArrowUpRight size={14}/></button></Modal>}

    {panel === 'story' && <Modal title="Limitless, by nature." eyebrow="THE LMTLS PHILOSOPHY" onClose={() => setPanel(null)}><div className="story-mark">L</div><p className="story-text">Jewelry is more than something you wear. It is something you carry. A moment. A promise. A piece of who you are becoming.</p><p className="intro">LMTLS is an invitation to imagine beyond the expected. A jewelry house shaped around personal expression, considered design and the quiet pleasure of discovering something that feels entirely yours.</p><button className="gold-button" onClick={() => setPanel('bespoke')}>Begin your own story <ArrowUpRight size={17}/></button></Modal>}

    {panel === 'admin' && <Modal title="The owner’s atelier." eyebrow="PROTECTED DEVELOPMENT ADMINISTRATION" wide onClose={() => { setPanel(null); setAdminToken(''); setAdminProducts([]); setOwnerProduct(null); }}><form className="admin-login" onSubmit={loginOwner}><label>Owner access token<input type="password" value={adminToken} onChange={e => setAdminToken(e.target.value)} autoComplete="off" placeholder="Configured on the server only" required/></label><button className="gold-button" disabled={busy}>Unlock <ArrowRight size={15}/></button></form>{adminProducts.length > 0 && <><div className="admin-products">{adminProducts.map(p => <button key={p.id} className="saved-line" onClick={() => setOwnerProduct(p)}><span>{p.name}</span><span>{p.published ? 'Published' : 'Unpublished'} · {p.inventory} available <ArrowUpRight size={14}/></span></button>)}</div>{ownerProduct && <form className="owner-form" onSubmit={async e => { e.preventDefault(); setBusy(true); try { const { name, price, inventory, published, showcase, placement } = ownerProduct; const updated = await api(`/admin/products/${ownerProduct.id}`, { method: 'PUT', headers: { Authorization: `Bearer ${adminToken}` }, body: JSON.stringify({ name, price, inventory, published, showcase, placement }) }); setAdminProducts(list => list.map(p => p.id === updated.id ? updated : p)); setProducts(await api('/products')); setCart(await api('/cart')); notify('Product and showroom placement saved.'); } catch (e) { notify(e.message); } finally { setBusy(false); } }}><div className="form-row"><label>Product name<input value={ownerProduct.name} onChange={e => setOwnerProduct(p => ({ ...p, name: e.target.value }))}/></label><label>Price in CAD cents<input type="number" min="0" value={ownerProduct.price} onChange={e => setOwnerProduct(p => ({ ...p, price: Number(e.target.value) }))}/></label></div><div className="form-row"><label>Inventory<input type="number" min="0" value={ownerProduct.inventory} onChange={e => setOwnerProduct(p => ({ ...p, inventory: Number(e.target.value) }))}/></label><label>Showcase<select value={ownerProduct.showcase} onChange={e => setOwnerProduct(p => ({ ...p, showcase: e.target.value }))}>{zones.filter(z => !['studio', 'vip', 'checkout'].includes(z.id)).map(z => <option value={z.id} key={z.id}>{z.name}</option>)}</select></label></div><label>Display rotation: {ownerProduct.placement?.rotation || 0}°<input type="range" min="-180" max="180" value={ownerProduct.placement?.rotation || 0} onChange={e => setOwnerProduct(p => ({ ...p, placement: { elevation: 0, light: 1, ...p.placement, rotation: Number(e.target.value) } }))}/></label><label className="checkbox"><input type="checkbox" checked={ownerProduct.published} onChange={e => setOwnerProduct(p => ({ ...p, published: e.target.checked }))}/>Published in the boutique</label><button className="gold-button" disabled={busy}>Save product <Check size={16}/></button></form>}<MemberAdmin token={adminToken}/><h3>Human assistance queue</h3><HumanAssistance ownerToken={adminToken}/><h3>Received design briefs</h3>{adminBriefs.map(b => <article className="request-card" key={b.id}><strong>{b.name} · {b.email}</strong><p>{b.idea}</p>{b.references?.map(url => <p key={url}><a href={url} target="_blank" rel="noopener noreferrer">Design reference ↗</a></p>)}<small>{b.status} · {b.metal} · {b.budget || 'Budget not supplied'}</small></article>)}</>}<p className="notice">Single-owner development access. CAD uploads, asset conversion workers, role-based staff access, tax rules, payment policies and production inventory administration are not implemented.</p></Modal>}
    {panel === 'voices' && <Modal title="A voice of their own." eyebrow="PERSONAL CONSULTANT / VOICE CASTING" onClose={() => setPanel(null)}>
      <p className="intro">Each consultant has an authored delivery style and a consistent device voice. Voice choices are independent of appearance, ethnicity and pronouns.</p>
      <p className="intro">{voiceProfiles[consultant.id].description}</p>
      <label>Language<select value={language} onChange={e => { stop(); setLanguage(e.target.value); }}><option value="en">English</option><option value="es">Español</option><option value="fr">Français</option><option value="ar">العربية</option></select></label>
      <label className="full">Voice for {consultant.name}<select value={voiceOverrides[`${consultant.id}:${language}`] || ''} onChange={e => { stop(); setVoiceOverrides(v => ({ ...v, [`${consultant.id}:${language}`]: e.target.value })); }}><option value="">Automatic casting — {assignedVoices[consultant.id]?.name || 'no matching voice installed'}</option>{availableVoices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}</option>)}</select></label>
      <button className="gold-button full" disabled={muted || !assignedVoices[consultant.id]} onClick={() => speak({ en: `Welcome to LMTLS Jewelry. I’m ${consultant.name}. ${consultant.intro}`, es: `Bienvenido a LMTLS Jewelry. Soy ${consultant.name}. Será un placer ayudarle.`, fr: `Bienvenue chez LMTLS Jewelry. Je suis ${consultant.name}. Je suis à votre disposition.`, ar: `مرحباً بك في LMTLS Jewelry. أنا ${consultant.name}. يسعدني مساعدتك.` }[language])}>Preview {consultant.name.split(' ')[0]} <Volume2 size={17}/></button>
      <button className="text-button" onClick={stop}>Stop preview <Square size={12}/></button>
      {muted && <button className="text-button" onClick={() => setMuted(false)}>Unmute consultant</button>}
      <p className="notice">{availableVoices.length} matching device voices available. {availableVoices.length < consultants.length ? 'Some consultants must share a voice on this device; their delivery settings differ. Install additional macOS voices or select a preferred voice here.' : 'Automatic casting assigns a different available voice to each consultant.'} These are browser voices, not custom recorded or cloned voices. LMTLS is spoken as Limitless.</p>
    </Modal>}
    {panel === 'approved-people' && <Modal title="Meet Azure Rossi." eyebrow="AZURE / APPROVED SCANNED ASSOCIATE" onClose={() => setPanel(null)}>
      <p className="intro">These are the exact rendered samples you approved, not illustrations or substitute characters. Their 3D counterparts must be loaded from the matching private GLB on this Mac.</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>{['carla'].map(id => <article key={id}><img src={`/associate-previews/${id}.png`} alt={`${id} — approved offline render`} style={{ width: '100%', display: 'block' }}/><h3>Azure Rossi</h3><small>Approved Blender reference — browser lighting differs</small></article>)}</div>
      <p role="status">{scanStatus}</p>
      <label>Load the matching scanned model<input type="file" accept=".glb" aria-label="Load approved scan" onChange={e => { const file = e.target.files?.[0]; if (!file) return; if (!/^rp_carla_rigged_001\.glb$/i.test(file.name)) { notify('Choose rp_carla_rigged_001.glb from private-character-work.'); return; } try { world.current?.localCharacter(file); } catch (error) { notify(error.message); } }}/></label>
      <p className="notice">Folder: lmtls-jewelry/private-character-work. Azure’s approved Carla model is stored locally in this browser and restored after refresh. It is not uploaded or served publicly. Rendered reference appearance is not a guarantee of an identical real-time result.</p>
    </Modal>}
    {panel === 'arrival-service' && <Modal title="How may Azure assist you?" eyebrow="BEFORE YOU ENTER" onClose={() => setPanel(null)}><div className="service-grid">{[['quiet', 'Quiet Service', 'A welcome, then space to browse. Call Azure whenever you need her.'], ['attentive', 'Hands-On Service', 'Personal guidance and an optional tour, at your pace.']].map(([id, title, detail]) => <button key={id} className={`service-card ${service === id ? 'selected' : ''}`} onClick={() => setService(id)}><div><strong>{title}</strong><p>{detail}</p></div></button>)}</div><button className="gold-button full" onClick={beginVisit}>Enter with Azure</button></Modal>}
    {panel === 'human-help' && <Modal title="Speak with the team." eyebrow="HUMAN ASSISTANCE" onClose={() => setPanel(null)}><HumanAssistance productId={selected?.id}/></Modal>}
    {panel === 'confirm-tour' && <Modal title="Would you like personal guidance?" eyebrow="AZURE / SERVICE PREFERENCE" onClose={() => setPanel(null)}><p>Switch to Hands-On Service and begin a tour? You can pause or end it whenever you like.</p><button className="gold-button full" onClick={() => { setService('attentive'); saveVisit(sessionStorage, { service: 'attentive' }); world.current?.service('attentive'); world.current?.resume(); tourNext(); }}>Yes, guide me</button><button className="text-button" onClick={() => setPanel(null)}>Keep my current service style</button></Modal>}
    {toast && <div className="toast" role="status"><span>{toast}</span><button className="icon-button" onClick={() => setToast('')} aria-label="Dismiss notification"><X size={16}/></button></div>}
  </main>;
}
