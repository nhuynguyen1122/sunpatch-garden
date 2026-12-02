// Tiny sounds, made with the Web Audio API — no sound files to load.
// A short blip for planting, a splash for watering, a chime for harvest.
export function createSound() {
  const sound = { muted: false, context: null };

  function ensureContext() {
    if (sound.context) return sound.context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      sound.context = AudioContext ? new AudioContext() : null;
    } catch {
      sound.context = null;
    }
    return sound.context;
  }

  function tone(frequency, duration, type, volume) {
    if (sound.muted) return;
    const context = ensureContext();
    if (!context) return;
    try {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + duration);
    } catch {
      // Sound is garnish: a browser that refuses it still plays the game.
    }
  }

  return {
    get muted() { return sound.muted; },
    toggleMute() { sound.muted = !sound.muted; return sound.muted; },
    plant() { tone(320, 0.12, 'triangle', 0.12); },
    water() { tone(520, 0.18, 'sine', 0.1); tone(660, 0.18, 'sine', 0.07); },
    harvest() { tone(660, 0.1, 'triangle', 0.12); tone(880, 0.16, 'triangle', 0.12); },
    weed() { tone(180, 0.12, 'sawtooth', 0.06); },
    day() { tone(440, 0.12, 'triangle', 0.08); tone(554, 0.2, 'triangle', 0.08); },
  };
}
