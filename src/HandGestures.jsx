import { useRef } from 'react';

export default function HandGestures({ settings, onChange }) {
  const pointers = useRef(new Map()), previous = useRef(null);
  const snapshot = () => {
    const points = [...pointers.current.values()];
    return points.length > 1 ? { distance: Math.hypot(points[0].x-points[1].x, points[0].y-points[1].y) } : points[0];
  };
  const release = e => { pointers.current.delete(e.pointerId); previous.current = snapshot(); };
  return <div role="group" aria-label="Drag hand or pinch to zoom" style={{ position:'absolute', inset:'22% 28% 18% 28%', zIndex:3, touchAction:'none', cursor:'grab' }}
    onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});previous.current=snapshot();}}
    onPointerMove={e=>{
      if (!pointers.current.has(e.pointerId)) return;
      pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY}); const next=snapshot(), before=previous.current;
      if (next?.distance && before?.distance) onChange({zoom:Math.max(0.3,Math.min(0.8,(settings.zoom||0.52)*before.distance/next.distance))});
      else if (next?.x != null && before?.x != null) onChange({turn:(settings.turn||0)+(next.x-before.x)*0.008,tilt:Math.max(-1.5,Math.min(1.5,(settings.tilt||0)+(next.y-before.y)*0.008))});
      previous.current=next;
    }} onPointerUp={release} onPointerCancel={release}
    onWheel={e=>onChange({zoom:Math.max(0.3,Math.min(0.8,(settings.zoom||0.52)+e.deltaY*0.0004))})}>
    <span style={{position:'absolute',bottom:0,width:'100%',textAlign:'center',fontSize:10,pointerEvents:'none'}}>Drag to turn · Pinch or scroll to zoom</span>
  </div>;
}
