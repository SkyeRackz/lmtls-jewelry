import { useEffect, useRef, useState } from 'react';
import { handCalibration, referenceScale } from './handCalibration.js';

const instructions = ['wrist center', 'middle fingertip', 'left edge of palm at knuckles', 'right edge of palm at knuckles'];
export default function HandCalibration({ photo, onApply, onCancel }) {
  const canvas = useRef(); const [points, setPoints] = useState([]), [error, setError] = useState('');
  const [analysis, setAnalysis] = useState(null), [processing, setProcessing] = useState(false);
  const [reference, setReference] = useState([]), [markReference, setMarkReference] = useState(false), [referenceMm, setReferenceMm] = useState(''), [handedness, setHandedness] = useState('right');
  useEffect(() => {
    const element = canvas.current; element.width = photo.width; element.height = photo.height;
    const ctx = element.getContext('2d'); ctx.drawImage(photo, 0, 0);
    points.forEach((p, i) => { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(7, photo.width / 70), 0, Math.PI * 2); ctx.fillStyle = '#d6b66e'; ctx.fill(); ctx.fillStyle = '#111'; ctx.font = `${Math.max(15, photo.width / 45)}px sans-serif`; ctx.fillText(String(i + 1), p.x, p.y); });
  }, [photo, points]);
  return <section className="capture-card" aria-label="Hand shape calibration"><h3>Your photo-guided hand</h3><button className="gold-button full" disabled={processing} onClick={async () => { setProcessing(true); setError(""); try { const { analyzeHandViews } = await import("./handVision"); const result = await analyzeHandViews(photo); setPoints(result.points); setAnalysis(result); setHandedness(result.handedness); } catch (e) { setError(e.message); } finally { setProcessing(false); } }}>{processing ? "Analyzing hand locally…" : "Detect my hand automatically"}</button>{analysis && <p>Detected {analysis.handedness} hand. Analyzed {analysis.viewsAnalyzed} view(s); {analysis.viewsUsedForProportions} frontal view(s) contributed proportions. Confirm handedness below.</p>}<p>Use a straight-on photo with relaxed, extended fingers. {points.length < 4 ? `Tap the ${instructions[points.length]}.` : 'Reference points complete.'}</p><canvas ref={canvas} style={{ width: '100%', height: 'auto', cursor: 'crosshair' }} onClick={e => { if (points.length >= 4 && !markReference) return; const bounds = e.currentTarget.getBoundingClientRect(); const add = markReference ? setReference : setPoints; add(p => [...(markReference ? p.slice(-1) : p), { x: (e.clientX - bounds.left) / bounds.width * photo.width, y: (e.clientY - bounds.top) / bounds.height * photo.height }]); }}/><button className="text-button" onClick={() => { setPoints([]); setError(''); }}>Reset points</button><label>Handedness<select aria-label="Confirm handedness" value={handedness} onChange={e=>setHandedness(e.target.value)}><option value="right">Right hand</option><option value="left">Left hand</option></select></label><label>Measured reference length (mm, optional)<input type="number" min="1" max="500" value={referenceMm} onChange={e=>setReferenceMm(e.target.value)}/></label><button className="text-button" onClick={()=>{setMarkReference(v=>!v);setReference([]);}}>{markReference ? "Finish marking reference" : "Mark two reference endpoints"}</button>{markReference && <p>Click both ends of the measured ruler segment in the back-of-hand photo. Points marked: {reference.length}/2.</p>}<button className="gold-button full" disabled={points.length !== 4} onClick={() => {
    try {
      const proportions = handCalibration(points);
      const ctx = photo.getContext('2d');
      const x = Math.round((points[2].x + points[3].x) / 2), y = Math.round((points[2].y + points[3].y) / 2);
      const pixels = ctx.getImageData(Math.max(0, Math.min(photo.width - 5, x - 2)), Math.max(0, Math.min(photo.height - 5, y - 2)), 5, 5).data;
      const rgb = [0, 0, 0]; for (let i = 0; i < pixels.length; i += 4) for (let c = 0; c < 3; c++) rgb[c] += pixels[i + c] / 25;
      const color = '#' + rgb.map(c => Math.round(c).toString(16).padStart(2, '0')).join('');
      let estimatedLengthMm;
      if (referenceMm) estimatedLengthMm = referenceScale(reference, Number(referenceMm)) * Math.hypot(points[1].x-points[0].x,points[1].y-points[0].y);
      if (estimatedLengthMm && (estimatedLengthMm < 80 || estimatedLengthMm > 280)) throw new Error('Estimated hand length is outside the supported range. Check the reference and perspective.');
      onApply({ ...proportions, color, estimatedLengthMm, fingerRatios: analysis?.fingerRatios, handedness });
    } catch (e) { setError(e.message); }
  }}>Create similar hand preview</button><button className="text-button" onClick={onCancel}>Keep photo overlay</button>{error && <p role="alert">{error}</p>}<p className="notice">Uses the loaded scanned hand as a template, adjusted from your reference points and sampled color. Automatic landmarks estimate visible proportions only; hidden anatomy, nails and skin details are not reconstructed. Not accurate sizing. Photo perspective and lighting affect the result.</p></section>;
}
