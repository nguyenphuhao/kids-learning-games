// Nhạc nền của trò "Trái Đất ra đời": 5 bài không lời (ElevenLabs eleven_music_v2_5, 60 giây, lặp lại),
// mỗi bài cho một nhóm thời kỳ. Chuyển sang nhóm khác thì bài cũ nhỏ dần, bài mới to dần.
// File ở public/audio/music/earth/, đã giảm âm lượng ngang nhạc nền chung và có fade hai đầu.
//
// Bật / tắt theo nút nhạc của màn chơi: audio.ts gọi start/stop qua setMusicProvider.

import type { MusicProvider } from '../../audio/audio'

type Track = 'space' | 'fire' | 'ocean' | 'dinos' | 'today'

/** Thời kỳ (id chương trong story.ts) → bài nhạc. */
const TRACK_OF: Record<string, Track> = {
  nebula: 'space',
  cosmos: 'space',
  fire: 'fire',
  moon: 'fire',
  layers: 'fire',
  ocean: 'ocean',
  life: 'ocean',
  snowball: 'ocean',
  sealife: 'ocean',
  pangaea: 'dinos',
  dinos: 'dinos',
  iceage: 'today',
  today: 'today',
}

const FADE = 2
const url = (t: Track) => `/audio/music/earth/${t}.mp3`

export type EarthMusic = MusicProvider & { setMood: (id: string) => void }

export function createEarthMusic(): EarthMusic {
  let ctx: AudioContext | null = null
  let out: AudioNode | null = null
  let track: Track = 'space'
  let playing: { track: Track; src: AudioBufferSourceNode; gain: GainNode } | null = null
  const buffers = new Map<Track, Promise<AudioBuffer | null>>()

  const load = (c: AudioContext, t: Track) => {
    let p = buffers.get(t)
    if (!p) {
      p = fetch(url(t))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((data) => c.decodeAudioData(data))
        .catch(() => {
          buffers.delete(t)
          return null
        })
      buffers.set(t, p)
    }
    return p
  }

  const fadeOut = (p: NonNullable<typeof playing>, c: AudioContext, fade: number) => {
    const now = c.currentTime
    p.gain.gain.cancelScheduledValues(now)
    p.gain.gain.setValueAtTime(p.gain.gain.value, now)
    p.gain.gain.linearRampToValueAtTime(0, now + fade)
    p.src.stop(now + fade + 0.05)
  }

  // Phát bài của thời kỳ hiện tại (sau khi tải xong), làm bài đang phát nhỏ dần.
  const play = () => {
    const c = ctx
    const o = out
    if (!c || !o || playing?.track === track) return
    const want = track
    load(c, want).then((buffer) => {
      if (!buffer || ctx !== c || track !== want || playing?.track === want) return
      if (playing) fadeOut(playing, c, FADE)
      const gain = c.createGain()
      gain.gain.setValueAtTime(0, c.currentTime)
      gain.gain.linearRampToValueAtTime(1, c.currentTime + FADE)
      gain.connect(o)
      const src = c.createBufferSource()
      src.buffer = buffer
      src.loop = true
      src.connect(gain)
      src.start()
      src.onended = () => gain.disconnect()
      playing = { track: want, src, gain }
    })
  }

  return {
    start(c: AudioContext, o: AudioNode) {
      if (ctx) return
      ctx = c
      out = o
      play()
    },
    stop() {
      if (ctx && playing) fadeOut(playing, ctx, 0.4)
      playing = null
      ctx = null
      out = null
    },
    setMood(id: string) {
      track = TRACK_OF[id] ?? 'space'
      play()
    },
  }
}
