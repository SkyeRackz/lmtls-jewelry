import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
let detector;
export async function detectHand(photo) {
  if (!detector) {
    detector = (async () => {
      const files = await FilesetResolver.forVisionTasks('/hand-vision/wasm');
      return HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: '/hand-vision/hand_landmarker.task', delegate: 'CPU' }, runningMode: 'IMAGE', numHands: 1 });
    })().catch(error => { detector = null; throw error; });
  }
  const engine = await detector;
  await new Promise(resolve => requestAnimationFrame(resolve));
  const result = engine.detect(photo);
  if (!result.landmarks?.[0]) throw new Error('No clear hand detected. Use a well-lit, open hand photo or mark four points manually.');
  const points = result.landmarks[0].map(p => ({ x: p.x * photo.width, y: p.y * photo.height, z: p.z }));
  const distance = (a, b) => Math.hypot(points[a].x-points[b].x, points[a].y-points[b].y);
  const palm = distance(0,9);
  const lengths = {};
  for (const [name, ids] of Object.entries({ thumb:[1,2,3,4], index:[5,6,7,8], middle:[9,10,11,12], ring:[13,14,15,16], pinky:[17,18,19,20] })) {
    lengths[name] = ids.slice(1).reduce((sum,id,i)=>sum+distance(ids[i],id),0) / Math.max(palm,1);
  }
  return { points: [points[0],points[12],points[5],points[17]], fingerRatios:lengths, handedness:result.handedness?.[0]?.[0]?.categoryName?.toLowerCase() || 'right', confidence:result.handedness?.[0]?.[0]?.score || 0 };
}

export async function analyzeHandViews(photo) {
  const views = photo.handViews || [photo];
  const results = [], rejected = [];
  for (let i=0;i<views.length;i++) {
    try { results.push({ ...(await detectHand(views[i])), view:i }); }
    catch (error) { rejected.push({ view:i, reason:error.message }); }
  }
  const front = results.find(r=>r.view===0);
  if (!front) throw new Error('The back-of-hand view could not be analyzed. Retake it or use manual calibration.');
  // Side-view landmark lengths are foreshortened; do not average them as physical dimensions.
  const compatible = results.filter(r=>r.view<2 && r.handedness===front.handedness);
  const fingerRatios = {};
  for (const name of Object.keys(front.fingerRatios)) fingerRatios[name] = compatible.reduce((sum,r)=>sum+r.fingerRatios[name],0)/compatible.length;
  return {...front,fingerRatios,viewsAnalyzed:results.length,viewsUsedForProportions:compatible.length,rejected};
}
