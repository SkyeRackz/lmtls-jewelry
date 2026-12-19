export function handCalibration(points) {
  if (points.length !== 4) throw new Error('Mark all four reference points.');
  const length = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
  const width = Math.hypot(points[3].x - points[2].x, points[3].y - points[2].y);
  if (length < 20 || width < 10) throw new Error('Reference points are too close together. Please mark them again.');
  return { width: Math.max(0.7, Math.min(1.35, width / length / 0.43)), length: 1 };
}

export function referenceScale(points, millimeters) {
  if(points.length!==2 || !Number.isFinite(millimeters) || millimeters<=0 || millimeters>500) throw new Error('Mark two ends of a measured reference and enter its length in millimeters.');
  const pixels=Math.hypot(points[1].x-points[0].x,points[1].y-points[0].y);
  if(pixels<10) throw new Error('Reference points are too close together.');
  return millimeters/pixels;
}
