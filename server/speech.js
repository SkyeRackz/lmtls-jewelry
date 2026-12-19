import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
const exec = promisify(execFile);
const rhubarb = () => process.env.RHUBARB_PATH || join(homedir(), '.local/share/lmtls-tools/Rhubarb-Lip-Sync-1.14.0-macOS/rhubarb');
let voicesPromise;
async function voices() {
  voicesPromise ||= exec('/usr/bin/say', ['-v', '?'], { timeout: 5000 }).then(({ stdout }) => stdout.split('\n').map(line => {
    const match = line.match(/^(.+?)\s+([a-z]{2}_[A-Z]{2})\s+#/);
    return match && { name: match[1].trim(), lang: match[2].slice(0, 2) };
  }).filter(Boolean));
  return voicesPromise;
}
export async function speechCapability() {
  if (process.platform !== 'darwin') return { aligned: false };
  try { await access(rhubarb()); return { aligned: true, voices: await voices(), alignment: 'Rhubarb audio-derived mouth cues' }; }
  catch { return { aligned: false }; }
}
export async function synthesizeAligned({ text, voice, language, rate = 0.92 }, signal) {
  if (!(await voices()).some(v => v.name === voice && v.lang === language)) throw new Error('Selected voice is not available for local aligned speech.');
  const directory = await mkdtemp(join(tmpdir(), 'lmtls-speech-'));
  const options = { timeout: 45000, signal, maxBuffer: 2 * 1024 * 1024 };
  try {
    const source = join(directory, 'text.txt'), aiff = join(directory, 'speech.aiff'), wav = join(directory, 'speech.wav');
    await writeFile(source, text);
    await exec('/usr/bin/say', ['-v', voice, '-r', String(Math.round(180 * rate)), '-f', source, '-o', aiff], options);
    await exec('/usr/bin/afconvert', [aiff, wav, '-f', 'WAVE', '-d', 'LEI16@22050', '-c', '1'], options);
    const { stdout } = await exec(rhubarb(), ['-f', 'json', '-r', language === 'en' ? 'pocketSphinx' : 'phonetic', '--dialogFile', source, wav], options);
    const alignment = JSON.parse(stdout);
    return { audio: (await readFile(wav)).toString('base64'), mime: 'audio/wav', cues: alignment.mouthCues, duration: alignment.metadata.duration, voice, language };
  } finally { await rm(directory, { recursive: true, force: true }); }
}
