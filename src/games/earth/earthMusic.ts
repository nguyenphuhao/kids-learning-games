// Nhạc nền của trò "Trái Đất ra đời", tổng hợp bằng Web Audio (không có file). Mỗi thời kỳ một kiểu nhạc
// riêng theo không khí chương trình khoa học cho thiếu nhi: tò mò, khám phá, vui tươi; nhạc tự viết, không
// dùng giai điệu của chương trình nào. Gồm: nền hoà âm (pad), bè trầm, rải hợp âm (marimba / pizzicato /
// chuông), giai điệu ngắn dễ nhớ, trống nhẹ, và tiếng nền (mưa, sóng, gió, ầm ầm núi lửa, bong bóng, chim).
// Chuyển thời kỳ thì nhạc cũ nhỏ dần, nhạc mới to dần.
//
// Bật / tắt theo nút nhạc của màn chơi: audio.ts gọi start/stop qua setMusicProvider.

import type { MusicProvider } from '../../audio/audio'

type Inst = 'marimba' | 'pizz' | 'bell' | 'pluck' | 'brass'
type Amb = 'space' | 'rumble' | 'rain' | 'waves' | 'bubbles' | 'wind' | 'birds' | 'jungle'

type Mood = {
  /** Cân âm lượng giữa các thời kỳ (đo theo nhạc nền chung của web). */
  gain: number
  bpm: number
  /** Nốt gốc (MIDI). */
  root: number
  scale: number[]
  /** Mỗi ô nhịp một hợp âm (bậc trong thang âm, tính từ 0). */
  chords: number[]
  /** Độ sáng của nền hoà âm (Hz). */
  padCut: number
  padVol: number
  /** Rải hợp âm 16 nốt móc kép một ô nhịp: số = nốt trong hợp âm (0 gốc, 1 ba, 2 năm, 3 quãng tám…), '.' nghỉ. */
  arp?: string
  arpInst?: Inst
  arpVol?: number
  /** Giai điệu 2 ô nhịp (32 nốt móc kép), cùng cách viết, cao hơn một quãng tám. */
  melody?: string
  melInst?: Inst
  melVol?: number
  /** Bè trầm 16 nốt: 'x' gốc, 'o' quãng năm, '.' nghỉ. */
  bass?: string
  bassVol?: number
  kick?: string
  hat?: string
  tom?: string
  snap?: string
  /** Chuông lấp lánh ngẫu nhiên (xác suất mỗi phách). */
  sparkle?: number
  amb?: Amb[]
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const MINOR = [0, 2, 3, 5, 7, 8, 10]
const LYDIAN = [0, 2, 4, 6, 7, 9, 11]
const DORIAN = [0, 2, 3, 5, 7, 9, 10]
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10]

const MOODS: Record<string, Mood> = {
  // Vũ trụ bao la, bí ẩn: nền rộng, chuông lấp lánh.
  nebula: {
    gain: 1.35,
    bpm: 66,
    root: 50,
    scale: LYDIAN,
    chords: [0, 0, 1, 4],
    padCut: 1400,
    padVol: 0.5,
    arp: '0...2...4...2...',
    arpInst: 'bell',
    arpVol: 0.18,
    sparkle: 0.35,
    amb: ['space'],
  },
  // Quả cầu lửa: trầm, căng, trống thấp.
  fire: {
    gain: 0.54,
    bpm: 92,
    root: 40,
    scale: PHRYGIAN,
    chords: [0, 0, 1, 0],
    padCut: 700,
    padVol: 0.45,
    arp: '0..0..2.0..3..2.',
    arpInst: 'pluck',
    arpVol: 0.22,
    bass: 'x..x..x.x..x..o.',
    bassVol: 0.5,
    tom: 'x.....x...x.....',
    amb: ['rumble'],
  },
  // Mặt Trăng ra đời: kịch tính rồi kỳ diệu.
  moon: {
    gain: 0.84,
    bpm: 80,
    root: 45,
    scale: MINOR,
    chords: [0, 5, 2, 6],
    padCut: 1600,
    padVol: 0.45,
    arp: '0.2.4.2.3.2.4.2.',
    arpInst: 'bell',
    arpVol: 0.16,
    melody: '4.......3...2...1.......2...0...',
    melInst: 'bell',
    melVol: 0.14,
    bass: 'x.......x...o...',
    bassVol: 0.35,
    sparkle: 0.15,
    amb: ['space'],
  },
  // Trái Đất chia lớp: "phòng thí nghiệm" tò mò, pizzicato nhảy, tích tắc.
  layers: {
    gain: 0.71,
    bpm: 108,
    root: 48,
    scale: LYDIAN,
    chords: [0, 1, 0, 4],
    padCut: 1800,
    padVol: 0.3,
    arp: '0.2.0.3.1.2.0.4.',
    arpInst: 'pizz',
    arpVol: 0.28,
    melody: '3.4.5...4.3.....2.3.4...3.1.....',
    melInst: 'marimba',
    melVol: 0.2,
    bass: 'x...o...x...o...',
    bassVol: 0.38,
    hat: '..x...x...x...x.',
    snap: '....x.......x...',
    amb: ['rumble'],
  },
  // Biển ra đời: mưa, sóng, rải hợp âm êm.
  ocean: {
    gain: 1.19,
    bpm: 82,
    root: 43,
    scale: MAJOR,
    chords: [0, 3, 5, 4],
    padCut: 1500,
    padVol: 0.45,
    arp: '0.1.2.3.4.3.2.1.',
    arpInst: 'marimba',
    arpVol: 0.2,
    bass: 'x.......o.......',
    bassVol: 0.32,
    amb: ['rain', 'waves'],
  },
  // Sự sống đầu tiên: vui, nhảy nhót, bong bóng.
  life: {
    gain: 0.71,
    bpm: 112,
    root: 50,
    scale: MAJOR,
    chords: [0, 4, 5, 3],
    padCut: 2200,
    padVol: 0.28,
    arp: '0..2..4.3..2..1.',
    arpInst: 'marimba',
    arpVol: 0.24,
    melody: '3.3.4.5...4.3...2.2.3.4...3.2...',
    melInst: 'bell',
    melVol: 0.14,
    bass: 'x..x....x..x....',
    bassVol: 0.36,
    hat: 'x.x.x.x.x.x.x.x.',
    amb: ['bubbles', 'waves'],
  },
  // Trái Đất băng giá: lạnh, thưa, gió.
  snowball: {
    gain: 1.6,
    bpm: 64,
    root: 52,
    scale: MINOR,
    chords: [0, 5, 3, 4],
    padCut: 2400,
    padVol: 0.4,
    arp: '4.......3.......',
    arpInst: 'bell',
    arpVol: 0.18,
    sparkle: 0.3,
    amb: ['wind'],
  },
  // Sinh vật biển và lên cạn: mơ màng dưới nước, rồi tươi vui.
  sealife: {
    gain: 0.9,
    bpm: 92,
    root: 41,
    scale: MAJOR,
    chords: [0, 2, 3, 4],
    padCut: 1300,
    padVol: 0.4,
    arp: '0.2.4.5.4.2.3.1.',
    arpInst: 'marimba',
    arpVol: 0.22,
    melody: '5...4...3.4.5...3.......2...1...',
    melInst: 'bell',
    melVol: 0.13,
    bass: 'x.....x.....x...',
    bassVol: 0.34,
    hat: '....x.......x...',
    amb: ['bubbles', 'waves'],
  },
  // Pangaea: hùng tráng, các mảng đất chuyển động.
  pangaea: {
    gain: 0.57,
    bpm: 98,
    root: 46,
    scale: MAJOR,
    chords: [0, 4, 5, 3],
    padCut: 1700,
    padVol: 0.45,
    arp: '0.0.2.0.3.0.2.0.',
    arpInst: 'pizz',
    arpVol: 0.24,
    melody: '3.......4...5...6.......5...4...',
    melInst: 'brass',
    melVol: 0.16,
    bass: 'x.x.....x.x.....',
    bassVol: 0.42,
    kick: 'x.......x.......',
    tom: '......x.......xx',
    amb: ['rumble'],
  },
  // Khủng long: phiêu lưu, trống bộ lạc, kèn.
  dinos: {
    gain: 0.42,
    bpm: 118,
    root: 38,
    scale: DORIAN,
    chords: [0, 0, 6, 3],
    padCut: 1500,
    padVol: 0.35,
    arp: '0..0..2.3..2..0.',
    arpInst: 'pizz',
    arpVol: 0.26,
    melody: '3...3.4.5.......4...3.2.3.......',
    melInst: 'brass',
    melVol: 0.18,
    bass: 'x..x..x...x..x..',
    bassVol: 0.5,
    kick: 'x.....x...x.....',
    tom: '..x.x.......x.xx',
    hat: '..x...x...x...x.',
    amb: ['jungle'],
  },
  // Kỷ băng hà: gió lạnh, giai điệu chậm như dân ca.
  iceage: {
    gain: 1.24,
    bpm: 76,
    root: 45,
    scale: DORIAN,
    chords: [0, 3, 0, 6],
    padCut: 1700,
    padVol: 0.42,
    arp: '0...2...3...2...',
    arpInst: 'pluck',
    arpVol: 0.2,
    melody: '4...3...2.......3...1...0.......',
    melInst: 'bell',
    melVol: 0.14,
    bass: 'x.......x.......',
    bassVol: 0.32,
    amb: ['wind'],
  },
  // Ngày nay: tươi sáng, rộn ràng, kết thúc vui.
  today: {
    gain: 0.52,
    bpm: 120,
    root: 48,
    scale: MAJOR,
    chords: [0, 4, 5, 3],
    padCut: 2600,
    padVol: 0.32,
    arp: '0.2.4.2.3.2.4.2.',
    arpInst: 'marimba',
    arpVol: 0.22,
    melody: '4.4.5.4.3...2...3.3.4.3.2...0...',
    melInst: 'bell',
    melVol: 0.16,
    bass: 'x...x.o.x...x.o.',
    bassVol: 0.4,
    kick: 'x.......x.......',
    snap: '....x.......x...',
    hat: '..x...x...x...x.',
    amb: ['birds'],
  },
  // Trái Đất trong Hệ Mặt Trời: bay giữa các hành tinh, nhẹ nhàng, lấp lánh, tò mò.
  cosmos: {
    gain: 1.2,
    bpm: 84,
    root: 50,
    scale: LYDIAN,
    chords: [0, 1, 5, 4],
    padCut: 1800,
    padVol: 0.36,
    arp: '0.1.2.3.2.1.2.3.',
    arpInst: 'bell',
    arpVol: 0.16,
    melody: '4.......5...4.2.3.......2...0...',
    melInst: 'bell',
    melVol: 0.12,
    bass: 'x.......o.......',
    bassVol: 0.34,
    sparkle: 0.2,
    amb: ['space'],
  },
}

const LOOKAHEAD = 0.25
const TICK_MS = 50
const FADE = 2.2
const MASTER = 0.42

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

export type EarthMusic = MusicProvider & { setMood: (id: string) => void }

export function createEarthMusic(): EarthMusic {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let reverb: ConvolverNode | null = null
  let noise: AudioBuffer | null = null
  let timer = 0
  let moodId = 'nebula'

  type Bus = { gain: GainNode; send: GainNode; mood: Mood; next: number; step: number; stops: (() => void)[] }
  let bus: Bus | null = null

  const makeNoise = (c: AudioContext) => {
    const len = c.sampleRate * 2
    const buf = c.createBuffer(1, len, c.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    return buf
  }

  const makeReverb = (c: AudioContext) => {
    const len = Math.floor(c.sampleRate * 2.8)
    const buf = c.createBuffer(2, len, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
    }
    const conv = c.createConvolver()
    conv.buffer = buf
    return conv
  }

  // ---------- Nhạc cụ ----------
  const env = (g: GainNode, t: number, peak: number, attack: number, decay: number) => {
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  }
  const osc = (c: AudioContext, type: OscillatorType, f: number, t: number, dur: number, out: AudioNode) => {
    const o = c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    o.connect(out)
    o.start(t)
    o.stop(t + dur + 0.05)
    return o
  }

  const note = (b: Bus, inst: Inst, f: number, t: number, vol: number) => {
    const c = ctx!
    const g = c.createGain()
    g.connect(b.gain)
    const s = c.createGain()
    s.gain.value = inst === 'bell' ? 0.6 : 0.3
    g.connect(s).connect(b.send)
    switch (inst) {
      case 'marimba': {
        env(g, t, vol, 0.004, 0.45)
        osc(c, 'sine', f, t, 0.5, g)
        const h = c.createGain()
        env(h, t, vol * 0.25, 0.002, 0.08)
        h.connect(b.gain)
        osc(c, 'sine', f * 4, t, 0.1, h)
        break
      }
      case 'pizz': {
        const lp = c.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.setValueAtTime(f * 6, t)
        lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.2)
        lp.connect(g)
        env(g, t, vol, 0.004, 0.22)
        osc(c, 'triangle', f, t, 0.3, lp)
        osc(c, 'sawtooth', f * 1.003, t, 0.3, lp).detune.value = 4
        break
      }
      case 'bell': {
        env(g, t, vol, 0.004, 1.6)
        osc(c, 'sine', f, t, 1.7, g)
        const h = c.createGain()
        env(h, t, vol * 0.35, 0.002, 0.6)
        h.connect(b.gain)
        osc(c, 'sine', f * 2.76, t, 0.7, h)
        const h2 = c.createGain()
        env(h2, t, vol * 0.18, 0.002, 0.3)
        h2.connect(b.gain)
        osc(c, 'sine', f * 5.4, t, 0.35, h2)
        break
      }
      case 'pluck': {
        const lp = c.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.setValueAtTime(f * 8, t)
        lp.frequency.exponentialRampToValueAtTime(f * 2, t + 0.4)
        lp.connect(g)
        env(g, t, vol, 0.005, 0.6)
        osc(c, 'sawtooth', f, t, 0.7, lp)
        break
      }
      case 'brass': {
        const lp = c.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.setValueAtTime(f * 1.5, t)
        lp.frequency.linearRampToValueAtTime(f * 5, t + 0.08)
        lp.frequency.exponentialRampToValueAtTime(f * 2.5, t + 0.5)
        lp.connect(g)
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(vol, t + 0.05)
        g.gain.setValueAtTime(vol, t + 0.35)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8)
        osc(c, 'sawtooth', f, t, 0.85, lp)
        osc(c, 'sawtooth', f, t, 0.85, lp).detune.value = 9
        break
      }
    }
  }

  const bassNote = (b: Bus, f: number, t: number, dur: number, vol: number) => {
    const c = ctx!
    const g = c.createGain()
    g.connect(b.gain)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
    g.gain.exponentialRampToValueAtTime(vol * 0.5, t + 0.15)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc(c, 'sine', f, t, dur, g)
    const h = c.createGain()
    h.gain.value = 0.25
    h.connect(g)
    osc(c, 'triangle', f * 2, t, dur, h)
  }

  const pad = (b: Bus, freqs: number[], t: number, dur: number) => {
    const c = ctx!
    const m = b.mood
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = m.padCut
    lp.Q.value = 0.4
    const g = c.createGain()
    const vol = m.padVol * 0.06
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(1.2, dur * 0.4))
    g.gain.setValueAtTime(vol, t + dur * 0.85)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.8)
    lp.connect(g)
    g.connect(b.gain)
    const s = c.createGain()
    s.gain.value = 0.8
    g.connect(s).connect(b.send)
    for (const f of freqs) {
      osc(c, 'sawtooth', f, t, dur + 0.9, lp).detune.value = -7
      osc(c, 'sawtooth', f, t, dur + 0.9, lp).detune.value = 7
      osc(c, 'triangle', f / 2, t, dur + 0.9, lp)
    }
  }

  const noiseHit = (b: Bus, t: number, type: BiquadFilterType, freq: number, dur: number, vol: number) => {
    const c = ctx!
    const src = c.createBufferSource()
    src.buffer = noise
    src.playbackRate.value = 1 + Math.random() * 0.2
    const f = c.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = c.createGain()
    env(g, t, vol, 0.002, dur)
    src.connect(f).connect(g).connect(b.gain)
    src.start(t, Math.random())
    src.stop(t + dur + 0.05)
  }

  const drum = (b: Bus, kind: 'kick' | 'tom' | 'hat' | 'snap', t: number) => {
    const c = ctx!
    if (kind === 'kick' || kind === 'tom') {
      const g = c.createGain()
      const peak = kind === 'kick' ? 0.55 : 0.4
      env(g, t, peak, 0.003, kind === 'kick' ? 0.32 : 0.4)
      g.connect(b.gain)
      const o = c.createOscillator()
      o.type = 'sine'
      const f0 = kind === 'kick' ? 130 : 170 + Math.random() * 30
      const f1 = kind === 'kick' ? 45 : 85
      o.frequency.setValueAtTime(f0, t)
      o.frequency.exponentialRampToValueAtTime(f1, t + 0.18)
      o.connect(g)
      o.start(t)
      o.stop(t + 0.5)
      if (kind === 'tom') {
        const s = c.createGain()
        s.gain.value = 0.25
        g.connect(s).connect(b.send)
      }
    } else if (kind === 'hat') noiseHit(b, t, 'highpass', 7000, 0.05, 0.08)
    else noiseHit(b, t, 'bandpass', 1800, 0.12, 0.22)
  }

  // ---------- Tiếng nền ----------
  const ambience = (b: Bus, kind: Amb) => {
    const c = ctx!
    const loop = (filterType: BiquadFilterType, freq: number, vol: number, lfoRate: number, lfoDepth: number, lfoOnFreq = false) => {
      const src = c.createBufferSource()
      src.buffer = noise
      src.loop = true
      const f = c.createBiquadFilter()
      f.type = filterType
      f.frequency.value = freq
      f.Q.value = filterType === 'bandpass' ? 0.8 : 0.5
      const g = c.createGain()
      g.gain.value = vol
      const lfo = c.createOscillator()
      lfo.frequency.value = lfoRate
      const depth = c.createGain()
      depth.gain.value = lfoDepth
      lfo.connect(depth).connect(lfoOnFreq ? f.frequency : g.gain)
      src.connect(f).connect(g).connect(b.gain)
      src.start()
      lfo.start()
      b.stops.push(() => {
        src.stop()
        lfo.stop()
      })
    }
    switch (kind) {
      case 'rumble':
        loop('lowpass', 110, 0.35, 0.15, 0.15)
        break
      case 'rain':
        loop('bandpass', 2600, 0.05, 0.3, 0.01)
        loop('highpass', 5000, 0.025, 0.5, 0.008)
        break
      case 'waves':
        loop('lowpass', 520, 0.09, 0.11, 0.08)
        break
      case 'wind':
        loop('bandpass', 650, 0.07, 0.09, 350, true)
        break
      case 'jungle':
        loop('bandpass', 3800, 0.012, 0.4, 0.006)
        break
      default:
        break
    }
  }

  // Âm thanh ngẫu nhiên theo phách: bong bóng, chim hót, côn trùng rừng.
  const critter = (b: Bus, kind: Amb, t: number) => {
    const c = ctx!
    const sweep = (f0: number, f1: number, start: number, dur: number, vol: number, type: OscillatorType = 'sine') => {
      const g = c.createGain()
      env(g, start, vol, 0.005, dur)
      g.connect(b.gain)
      const s = c.createGain()
      s.gain.value = 0.5
      g.connect(s).connect(b.send)
      const o = c.createOscillator()
      o.type = type
      o.frequency.setValueAtTime(f0, start)
      o.frequency.exponentialRampToValueAtTime(f1, start + dur)
      o.connect(g)
      o.start(start)
      o.stop(start + dur + 0.05)
    }
    if (kind === 'bubbles' && Math.random() < 0.45) {
      const n = 1 + Math.floor(Math.random() * 3)
      for (let i = 0; i < n; i++) {
        const f = 350 + Math.random() * 500
        sweep(f, f * 2.4, t + i * 0.07, 0.07, 0.05)
      }
    }
    if (kind === 'birds' && Math.random() < 0.18) {
      const base = 2400 + Math.random() * 1200
      for (let i = 0; i < 3; i++) sweep(base, base * 1.35, t + i * 0.11, 0.07, 0.025)
    }
    if (kind === 'jungle' && Math.random() < 0.12) {
      const base = 900 + Math.random() * 500
      sweep(base, base * 0.6, t, 0.25, 0.03, 'triangle')
      sweep(base * 0.8, base * 1.2, t + 0.3, 0.2, 0.025, 'triangle')
    }
  }

  // ---------- Bộ điều phối ----------
  const chordTone = (m: Mood, chordDeg: number, idx: number, octave: number) => {
    const n = m.scale.length
    // idx: 0 gốc, 1 ba, 2 năm, 3 gốc +8, 4 ba +8, 5 năm +8, 6 gốc +16.
    const deg = chordDeg + (idx % 3) * 2 + Math.floor(idx / 3) * n
    const semis = m.scale[((deg % n) + n) % n] + Math.floor(deg / n) * 12
    return m.root + semis + octave * 12
  }

  const schedule = () => {
    if (!ctx || !bus) return
    const b = bus
    const m = b.mood
    const stepDur = 60 / m.bpm / 4
    while (b.next < ctx.currentTime + LOOKAHEAD) {
      const t = b.next
      const s16 = b.step % 16
      const bar = Math.floor(b.step / 16)
      const chord = m.chords[bar % m.chords.length]
      const at = (pat: string | undefined, len = 16) => (pat ? pat[b.step % len] : '.')

      if (s16 === 0) {
        pad(b, [0, 1, 2].map((i) => midiHz(chordTone(m, chord, i, 0))), t, stepDur * 16)
      }
      const a = at(m.arp)
      if (a >= '0' && a <= '9') note(b, m.arpInst ?? 'marimba', midiHz(chordTone(m, chord, +a, 1)), t, m.arpVol ?? 0.2)
      const mel = at(m.melody, 32)
      if (mel >= '0' && mel <= '9') note(b, m.melInst ?? 'bell', midiHz(chordTone(m, chord, +mel, 2)), t, m.melVol ?? 0.15)
      const bs = at(m.bass)
      if (bs === 'x' || bs === 'o') bassNote(b, midiHz(chordTone(m, chord, bs === 'x' ? 0 : 2, -1)), t, stepDur * 3.5, m.bassVol ?? 0.35)
      if (at(m.kick) === 'x') drum(b, 'kick', t)
      if (at(m.tom) === 'x') drum(b, 'tom', t)
      if (at(m.hat) === 'x') drum(b, 'hat', t)
      if (at(m.snap) === 'x') drum(b, 'snap', t)
      if (s16 % 4 === 0) {
        if (m.sparkle && Math.random() < m.sparkle) {
          const idx = 3 + Math.floor(Math.random() * 4)
          note(b, 'bell', midiHz(chordTone(m, chord, idx, 2)), t + Math.random() * stepDur * 2, 0.07)
        }
        for (const kind of m.amb ?? []) critter(b, kind, t + Math.random() * stepDur * 3)
      }
      b.step++
      b.next += stepDur
    }
  }

  const openBus = (id: string) => {
    if (!ctx || !master || !reverb) return
    const mood = MOODS[id] ?? MOODS.nebula
    const gain = ctx.createGain()
    const t = ctx.currentTime
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(mood.gain, t + FADE)
    gain.connect(master)
    const send = ctx.createGain()
    send.gain.value = 0.35
    send.connect(reverb)
    bus = { gain, send, mood, next: t + 0.1, step: 0, stops: [] }
    for (const kind of mood.amb ?? []) ambience(bus, kind)
  }

  const closeBus = (b: Bus, fade: number) => {
    if (!ctx) return
    const t = ctx.currentTime
    b.gain.gain.cancelScheduledValues(t)
    b.gain.gain.setValueAtTime(Math.max(0.0001, b.gain.gain.value), t)
    b.gain.gain.exponentialRampToValueAtTime(0.0001, t + fade)
    window.setTimeout(() => {
      b.stops.forEach((s) => {
        try {
          s()
        } catch {
          /* đã dừng */
        }
      })
      b.gain.disconnect()
      b.send.disconnect()
    }, fade * 1000 + 200)
  }

  return {
    start(c: AudioContext, out: AudioNode) {
      if (ctx) return
      ctx = c
      noise ??= makeNoise(c)
      reverb = makeReverb(c)
      master = c.createGain()
      master.gain.value = MASTER
      master.connect(out)
      reverb.connect(master)
      openBus(moodId)
      timer = window.setInterval(schedule, TICK_MS)
      schedule()
    },
    stop() {
      if (!ctx) return
      window.clearInterval(timer)
      if (bus) closeBus(bus, 0.4)
      bus = null
      const m = master
      const r = reverb
      window.setTimeout(() => {
        m?.disconnect()
        r?.disconnect()
      }, 800)
      ctx = null
      master = null
      reverb = null
    },
    setMood(id: string) {
      if (id === moodId) return
      moodId = id
      if (!ctx) return
      if (bus) closeBus(bus, FADE)
      openBus(id)
    },
  }
}
