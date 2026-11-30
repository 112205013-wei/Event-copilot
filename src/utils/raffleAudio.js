// 純 Web Audio API 現場抽獎音效合成引擎（免外部音檔、零延遲、支援 4 種舞台音效主題）

export const RAFFLE_SOUND_THEMES = [
  { id: "drumroll", label: "🥁 現場小鼓滾奏（典禮推薦）" },
  { id: "slot", label: "🎰 拉霸機音階爬升（最刺激）" },
  { id: "gameshow", label: "🎹 綜藝節目低音懸疑（心跳感）" },
];

let cachedNoiseBuffer = null;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!window.__eventCopilotSharedAudioCtx) {
    window.__eventCopilotSharedAudioCtx = new AudioCtx();
  }
  const ctx = window.__eventCopilotSharedAudioCtx;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function getNoiseBuffer(ctx) {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const bufferSize = Math.floor(ctx.sampleRate * 1.5);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

/**
 * 播放抽獎過程或揭曉音效
 * @param {"tick" | "win"} type 音效類型
 * @param {object} options { enabled, theme, step, totalSteps }
 */
export function playRaffleSound(type = "tick", options = {}) {
  const {
    enabled = true,
    theme = "drumroll",
    step = 0,
    totalSteps = 34
  } = options;

  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const progress = Math.min(1, Math.max(0, totalSteps > 0 ? step / totalSteps : 0));

  try {
    // 1. 現場小鼓滾奏＋銅鈸齊鳴
    if (theme === "drumroll") {
      if (type === "tick") {
        // 小鼓響線沙沙聲（帶通濾波白噪音）
        const noise = ctx.createBufferSource();
        noise.buffer = getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(1050 + progress * 450, now);
        filter.Q.setValueAtTime(1.5, now);

        const nGain = ctx.createGain();
        const peak = 0.11 + progress * 0.06;
        nGain.gain.setValueAtTime(peak, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.07);

        // 鼓皮低頻共鳴
        const osc = ctx.createOscillator();
        const oGain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(175, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.05);
        oGain.gain.setValueAtTime(0.12, now);
        oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.connect(oGain);
        oGain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.06);
      } else {
        // 銅鈸高頻齊鳴
        const cymbal = ctx.createBufferSource();
        cymbal.buffer = getNoiseBuffer(ctx);
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.setValueAtTime(3200, now);
        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.16, now);
        cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
        cymbal.connect(hp);
        hp.connect(cGain);
        cGain.connect(ctx.destination);
        cymbal.start(now);
        cymbal.stop(now + 1.0);

        // 銅管凱旋和弦（C4 - E4 - G4 - C5）
        const brassNotes = [261.63, 329.63, 392.0, 523.25];
        brassNotes.forEach((freq) => {
          const osc = ctx.createOscillator();
          const lp = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(freq, now);
          lp.type = "lowpass";
          lp.frequency.setValueAtTime(650, now);
          lp.frequency.exponentialRampToValueAtTime(2400, now + 0.25);

          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.055, now + 0.06);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

          osc.connect(lp);
          lp.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.9);
        });
      }
      return;
    }

    // 2. 拉霸機音階爬升＋大獎鈴聲
    if (theme === "slot") {
      if (type === "tick") {
        const baseFreq = 300 + progress * 680;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = "sine";
        osc1.frequency.setValueAtTime(baseFreq, now);
        osc2.type = "triangle";
        osc2.frequency.setValueAtTime(baseFreq * 1.5, now);

        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.06);
        osc2.stop(now + 0.06);
      } else {
        const jackpotNotes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
        jackpotNotes.forEach((freq, idx) => {
          const t = now + idx * 0.065;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.12, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.48);
        });
      }
      return;
    }

    // 3. 電視綜藝節目低音懸疑
    if (theme === "gameshow") {
      if (type === "tick") {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = "triangle";
        const startPitch = step > totalSteps - 6 ? 110 : 145;
        osc.frequency.setValueAtTime(startPitch, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.095);

        lp.type = "lowpass";
        lp.frequency.setValueAtTime(420, now);

        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

        osc.connect(lp);
        lp.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
      } else {
        const fanfare = [
          { freq: 392.0, delay: 0 },
          { freq: 523.25, delay: 0.09 },
          { freq: 659.25, delay: 0.18 },
          { freq: 783.99, delay: 0.3 },
          { freq: 1046.5, delay: 0.42 }
        ];
        fanfare.forEach(({ freq, delay }) => {
          const t = now + delay;
          const osc = ctx.createOscillator();
          const oscOct = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, t);
          oscOct.type = "sine";
          oscOct.frequency.setValueAtTime(freq * 2, t);

          gain.gain.setValueAtTime(0.11, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);

          osc.connect(gain);
          oscOct.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          oscOct.start(t);
          osc.stop(t + 0.58);
          oscOct.stop(t + 0.58);
        });
      }
      return;
    }
      }
    }
  } catch {
    // 忽略瀏覽器音訊限制錯誤
  }
}

/**
 * 在後台試聽所選音效主題（模擬 4 下加速滾動＋揭曉音效）
 */
export function previewRaffleTheme(theme = "drumroll") {
  const sampleSteps = [
    { step: 3, delay: 0 },
    { step: 14, delay: 95 },
    { step: 25, delay: 195 },
    { step: 32, delay: 320 }
  ];
  sampleSteps.forEach(({ step, delay }) => {
    setTimeout(() => {
      playRaffleSound("tick", { enabled: true, theme, step, totalSteps: 34 });
    }, delay);
  });
  setTimeout(() => {
    playRaffleSound("win", { enabled: true, theme });
  }, 500);
}