export const AZURE_STATES = Object.freeze([
  'INITIALIZING', 'WAITING_FOR_CUSTOMER', 'GREETING', 'QUIET_IDLE', 'ATTENTIVE_IDLE',
  'LISTENING', 'THINKING', 'SPEAKING', 'WALKING', 'GUIDING_TOUR', 'PRESENTING_PRODUCT',
  'ASSISTING_TRY_ON', 'HUMAN_HANDOFF', 'RETURNING_TO_POSITION',
]);

// One coordinator owns priorities; animation and navigation consume its snapshot.
export function createAzureBehavior(service = 'attentive') {
  let state = 'INITIALIZING', mode = service, activity = null, audio = false, entered = false;
  let generation = 0;
  const idle = () => !entered ? 'WAITING_FOR_CUSTOMER' : mode === 'quiet' ? 'QUIET_IDLE' : 'ATTENTIVE_IDLE';
  const settle = () => { state = activity || idle(); };
  return {
    snapshot() { return { state, service: mode, audio, activity, generation,
      canMove: !audio && ['WALKING', 'GUIDING_TOUR', 'RETURNING_TO_POSITION'].includes(state),
      canInitiate: entered && mode === 'attentive' && state === 'ATTENTIVE_IDLE' }; },
    dispatch(event, payload = {}) {
      if (payload.generation !== undefined && payload.generation !== generation) return this.snapshot();
      switch (event) {
        case 'READY': if (state === 'INITIALIZING') settle(); break;
        case 'ENTER': entered = true; state = payload.greet ? 'GREETING' : idle(); break;
        case 'EXIT': entered = false; activity = null; audio = false; generation++; settle(); break;
        case 'SERVICE': mode = payload.service === 'quiet' ? 'quiet' : 'attentive'; activity = mode === 'quiet' ? 'RETURNING_TO_POSITION' : null; audio = false; generation++; settle(); break;
        case 'INTERRUPT': audio = false; activity = null; generation++; state = entered ? 'LISTENING' : idle(); break;
        case 'LISTEN': audio = false; activity = null; state = 'LISTENING'; break;
        case 'THINK': audio = false; state = 'THINKING'; break;
        case 'SPEECH_START': audio = true; if (state !== 'GREETING') state = 'SPEAKING'; break;
        case 'SPEECH_END': audio = false; settle(); break;
        case 'GUIDE': if (mode === 'quiet') break; activity = 'GUIDING_TOUR'; if (!audio) settle(); break;
        case 'WALK': activity = 'WALKING'; if (!audio) settle(); break;
        case 'RETURN': activity = 'RETURNING_TO_POSITION'; if (!audio) settle(); break;
        case 'ARRIVE': activity = null; if (!audio) settle(); break;
        case 'PRESENT': activity = 'PRESENTING_PRODUCT'; if (!audio) settle(); break;
        case 'TRY_ON': activity = 'ASSISTING_TRY_ON'; if (!audio) settle(); break;
        case 'HANDOFF': audio = false; activity = 'HUMAN_HANDOFF'; settle(); break;
        case 'IDLE': activity = null; audio = false; settle(); break;
        default: throw new Error(`Unknown Azure event: ${event}`);
      }
      return this.snapshot();
    },
  };
}
