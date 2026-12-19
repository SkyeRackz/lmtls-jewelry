import * as THREE from 'three';
import { loadHumanConsultant } from './humanConsultant';

const scene = new THREE.Scene(); scene.background = new THREE.Color('#292b2e');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(renderer.domElement);
scene.add(new THREE.HemisphereLight('#ffffff', '#77716b', 2));
const light = new THREE.DirectionalLight('#fff3e6', 3); light.position.set(2, 4, 4); scene.add(light);
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, .01, 20);
const root = new THREE.Group(); scene.add(root);
let model, paused = false, close = false, time = 0;
function view() { camera.position.set(0, close ? 1.6 : 1.35, close ? .65 : 3); camera.lookAt(0, close ? 1.59 : 1.08, 0); }
view();
const human = loadHumanConsultant(root, value => { model = value; window.review.ready = true; }, 'azure', console.error, '/api/local-azure-model?quality=mobile');
window.review = { ready: false, human, camera, root, THREE, bones() { const result = {}; model?.traverse(o => { if (o.isBone) result[o.name] = o; }); return result; }, model: () => model };
document.querySelector('#rest').onclick = () => { speechSynthesis.cancel(); human.speech('stop'); };
document.querySelector('#talk').onclick = () => {
  speechSynthesis.cancel(); const speech = new SpeechSynthesisUtterance('Welcome to Limitless. Take your time. Is there a particular piece you would like me to show you?');
  speech.onstart = () => human.speech('start'); speech.onboundary = () => human.speech('boundary'); speech.onend = speech.onerror = () => human.speech('stop'); speechSynthesis.speak(speech);
};
document.querySelector('#face').onclick = () => { close = !close; view(); };
document.querySelector('#pause').onclick = () => { paused = !paused; };
let previous = performance.now();
renderer.setAnimationLoop(now => { const dt = Math.min((now - previous) / 1000, .1); previous = now; if (!paused) { time += dt * 1000; human.update(time, dt, false, false, true, camera.position, 0); } renderer.render(scene, camera); });
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
