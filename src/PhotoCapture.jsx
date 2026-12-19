import { useEffect, useRef, useState } from 'react';

export default function PhotoCapture({ kind, onPhoto, onClose }) {
  const ring = ['ring', 'band', 'signet'].includes(kind);
  const video = useRef(), stream = useRef(), generation = useRef(0), alive = useRef(true);
  const [consent, setConsent] = useState(false), [error, setError] = useState(''), [active, setActive] = useState(false);
  const [multi, setMulti] = useState(ring), [views, setViews] = useState([]), [side, setSide] = useState(false);
  const [processing, setProcessing] = useState(false);
  const stop = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  const cancel = () => { generation.current++; stop(); setActive(false); setProcessing(false); };
  useEffect(() => () => { alive.current = false; generation.current++; stop(); }, []);
  const ready = multi && views.length >= 2;
  const captureAllowed = consent && !processing && (!multi || views.length < 2 || (side && views.length < 3));
  const start = async () => {
    if (!captureAllowed) return;
    setError(''); cancel(); const version = generation.current;
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: kind === 'necklace' ? 'user' : 'environment' }, audio: false });
      if (!alive.current || version !== generation.current) { media.getTracks().forEach(t => t.stop()); return; }
      stream.current = media; video.current.srcObject = media; await video.current.play();
      if (alive.current && version === generation.current) setActive(true);
    } catch { if (alive.current && version === generation.current) setError('Camera unavailable or permission declined. Choose a photo instead.'); }
  };
  const accept = source => {
    const w = source.videoWidth || source.naturalWidth, h = source.videoHeight || source.naturalHeight;
    if (!w || !h) { setError('Wait for the camera image before taking a photo.'); return; }
    const canvas = document.createElement('canvas'), scale = Math.min(1, 1600 / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    stop(); setActive(false); setProcessing(false);
    if (multi) setViews(previous => [...previous, canvas].slice(0, 3));
    else { onPhoto(canvas); onClose(); }
  };
  const reset = () => { cancel(); setViews([]); setSide(false); setError(''); };
  return <section className="capture-card" aria-label="Private photo capture">
    <button className="text-button" onClick={() => { cancel(); onClose(); }}>Close capture</button>
    <h3>{multi ? 'Two photos of your hand' : kind === 'necklace' ? 'Your personal mirror' : ['bracelet', 'watch'].includes(kind) ? 'Your wrist, in view' : 'Your hand, in view'}</h3>
    <p>{multi ? 'Photograph the back, then the palm of the same hand. Keep your wrist visible, fingers relaxed and slightly separated, with even lighting and the camera straight above the hand.' : kind === 'necklace' ? 'Include your face, neck and shoulders in a well-lit photo.' : ['bracelet', 'watch'].includes(kind) ? 'Include your wrist and lower forearm.' : 'Use a straight-on photo of the back of your hand.'}</p>
    <label className="checkbox"><input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); if (!e.target.checked) reset(); }}/><span>I consent to local processing of these photos for my preview. They stay in browser memory, are not uploaded or saved, and are discarded when I end try-on or reload.</span></label>
    {ring && <button className="outline-button" onClick={() => { reset(); setMulti(v => !v); }}>{multi ? 'Use a single photo instead' : 'Use two photos: back and palm'}</button>}
    {multi && <p aria-live="polite">{views.length === 0 ? 'Photo 1 of 2: back of hand.' : views.length === 1 ? 'Photo 2 of 2: palm of the same hand.' : side && views.length === 2 ? 'Optional photo: side of the same hand.' : views.length === 3 ? 'Back, palm and optional side captured.' : 'Both required photos captured. You can continue now.'}</p>}
    {multi && <p className="notice">For optional scale calibration, include a ruler in the back-of-hand photo, beside the hand and in the same plane.</p>}
    {ready && <><button className="gold-button full" disabled={!consent || processing} onClick={() => { cancel(); const first = views[0]; first.handViews = [...views]; onPhoto(first); onClose(); }}>Continue with {views.length} photos</button>{views.length === 2 && !side && <button className="text-button" onClick={() => setSide(true)}>Add optional side photo</button>}<button className="text-button" onClick={reset}>Retake photos</button></>}
    <video ref={video} playsInline muted className={active ? '' : 'hidden'}/>
    <div className="capture-actions"><button className="gold-button" disabled={!captureAllowed} onClick={start}>Open camera</button>{active && <button className="gold-button" disabled={!captureAllowed} onClick={() => accept(video.current)}>Take photo</button>}
      <label className="outline-button">Choose photo<input aria-label="Choose hand or try-on photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={!captureAllowed} onChange={e => {
        const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
        if (file.size > 15 * 1024 * 1024) { setError('Choose a photo smaller than 15 MB.'); return; }
        const version = generation.current; setProcessing(true); setError('');
        const url = URL.createObjectURL(file), image = new Image();
        image.onload = () => { URL.revokeObjectURL(url); if (alive.current && version === generation.current) accept(image); };
        image.onerror = () => { URL.revokeObjectURL(url); if (alive.current && version === generation.current) { setProcessing(false); setError('This photo could not be opened.'); } }; image.src = url;
      }}/></label></div>
    {processing && <p role="status">Preparing photo…</p>}{error && <p role="alert">{error}</p>}
    <p className="notice">Back and palm images improve estimated visible proportions. Thickness and hidden anatomy remain estimates; the optional side image is retained for analysis but does not currently reconstruct depth. This is not verified ring sizing.</p>
  </section>;
}
