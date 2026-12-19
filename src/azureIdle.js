export function createAzureIdle(random = Math.random) {
  let nextBlink = 1800 + random() * 3200, blinkStart = -Infinity;
  let nextGaze = 2500 + random() * 3000, gazeUntil = 0, gazeYaw = 0;
  return {
    sample(time) {
      if (time >= nextBlink) { blinkStart = time; nextBlink = time + 2400 + random() * 4600; }
      if (time >= nextGaze) { gazeYaw = (random() < 0.5 ? -1 : 1) * 0.10; gazeUntil = time + 450 + random() * 650; nextGaze = time + 4200 + random() * 4800; }
      const blinkTime = time - blinkStart;
      return { blink: blinkTime >= 0 && blinkTime < 160 ? Math.sin(blinkTime / 160 * Math.PI) * 0.14 : 0,
        gazeYaw: time < gazeUntil ? gazeYaw : 0,
        breath: Math.sin(time / 1000 * Math.PI * 0.48) * 0.003 };
    },
  };
}
