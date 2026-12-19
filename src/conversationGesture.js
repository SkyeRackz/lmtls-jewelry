export function createConversationGesture() {
  let speaking = false, nextAccent = 0, accentAt = -Infinity;
  return {
    start(time) { speaking = true; accentAt = time; nextAccent = time + 2200; },
    boundary(time) {
      if (speaking && time >= nextAccent) { accentAt = time; nextAccent = time + 2800; }
    },
    stop() { speaking = false; },
    sample(time) {
      // Voices without word callbacks still get occasional gestures, with a pause between them.
      if (speaking && time >= nextAccent + 1600) { accentAt = time; nextAccent = time + 3200; }
      const progress = (time - accentAt) / 1500;
      return speaking && progress >= 0 && progress < 1 ? Math.sin(Math.PI * progress) ** 2 : 0;
    },
  };
}
