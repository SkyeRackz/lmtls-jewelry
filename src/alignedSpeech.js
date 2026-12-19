export function createAlignedSpeech() {
  let controller, audio, url, frame, timeout, generation = 0;
  const clear = () => {
    controller?.abort(); controller = null; cancelAnimationFrame(frame); clearTimeout(timeout);
    if (audio) { audio.onended = audio.onerror = null; audio.pause(); audio.removeAttribute('src'); audio.load(); audio = null; }
    if (url) URL.revokeObjectURL(url); url = null;
  };
  return {
    stop() { generation++; clear(); },
    async speak(payload, { start, sample, end, fallback }) {
      this.stop(); const current = generation; controller = new AbortController();
      let settled = false;
      const fail = () => { if (generation !== current || settled) return; settled = true; clear(); fallback(); };
      timeout = setTimeout(fail, 8000);
      try {
        const response = await fetch('/api/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal, body: JSON.stringify(payload) });
        if (!response.ok) throw new Error('Aligned speech unavailable');
        const data = await response.json(); if (generation !== current || settled) return;
        const bytes = Uint8Array.from(atob(data.audio), c => c.charCodeAt(0));
        url = URL.createObjectURL(new Blob([bytes], { type: data.mime })); audio = new Audio(url);
        const finish = () => { if (generation !== current || settled) return; settled = true; clear(); end(); };
        audio.onended = finish; audio.onerror = fail;
        await audio.play(); if (generation !== current || settled) return; clearTimeout(timeout); start();
        let index = 0;
        const tick = () => {
          if (generation !== current || !audio) return;
          const time = audio.currentTime;
          while (index < data.cues.length && data.cues[index].end <= time) index++;
          const cue = data.cues[index]; sample(cue && time >= cue.start && time < cue.end ? cue.value : 'X');
          frame = requestAnimationFrame(tick);
        };
        tick();
      } catch (error) { if (error.name !== 'AbortError') fail(); }
    },
  };
}
