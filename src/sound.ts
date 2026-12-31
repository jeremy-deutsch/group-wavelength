import { z } from 'zod'
let context: AudioContext | undefined
export const soundOn = () =>
  z.enum(['on', 'off']).catch('on').parse(localStorage.getItem('sound')) ===
  'on'
export function tone(notes: number[] = [420, 640]) {
  if (!soundOn() || !window.AudioContext) return
  context ??= new AudioContext()
  const audio = context
  if (audio.state === 'suspended') void audio.resume()
  notes.forEach((freq, i) => {
    const osc = audio.createOscillator(),
      gain = audio.createGain()
    const t = audio.currentTime + i * 0.095
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(freq * 1.04, t + 0.09)
    gain.gain.setValueAtTime(0.001, t)
    gain.gain.exponentialRampToValueAtTime(0.11, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25)
    osc.connect(gain).connect(audio.destination)
    osc.start(t)
    osc.stop(t + 0.26)
  })
}
