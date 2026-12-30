import airWarning from "./bay-rivals.mp3";
import airBlock from "./bay-detective.mp3";
import { createBroadcast } from "./broadcast.js";
import { createMenuPlayer } from "./menu-music.js";
import titleMusic from "./menu-title.mp3";
import paddockMusic from "./menu-paddock.mp3";
import lastTitleMusic from "./menu-title-last.mp3";
import lastPaddockMusic from "./menu-paddock-last.mp3";
import {
  chaosVoiceCues,
  firstTransient,
  voiceLengths,
} from "./chaos-voices.js";
import maleBank from "./chaos-male.mp3";
import femaleBank from "./chaos-female.mp3";
import payoutMusic from "./jackpot.mp3";
import rageClip from "./collapse-rage.mp3";
import collapseCry from "./collapse-cry.mp3";
import g1Music from "./g1.mp3";
import regularMusic from "./race.mp3";
import requiemMusic from "./requiem.mp3";
import scream from "./ending-scream.mp3";
import shout from "./ending-vengeance.mp3";
import line1 from "./ending-line-1.mp3";
import line2 from "./ending-line-2.mp3";
import line3 from "./ending-line-3.mp3";
import line4 from "./ending-line-4.mp3";
import line5 from "./ending-line-5.mp3";
import line6 from "./ending-line-6.mp3";
import line7 from "./ending-line-7.mp3";
import line8 from "./ending-line-8.mp3";
import line9 from "./ending-line-9.mp3";
import line10 from "./ending-line-10.mp3";
import line11 from "./ending-line-11.mp3";
import line12 from "./ending-line-12.mp3";
import line13 from "./ending-line-13.mp3";
import line14 from "./ending-line-14.mp3";
import line15 from "./ending-line-15.mp3";
import line16 from "./ending-line-16.mp3";
import line17 from "./ending-line-17.mp3";
import line18 from "./ending-line-18.mp3";
import line19 from "./ending-line-19.mp3";
import line20 from "./ending-line-20.mp3";
const lines = [
  line1,
  line2,
  line3,
  line4,
  line5,
  line6,
  line7,
  line8,
  line9,
  line10,
  line11,
  line12,
  line13,
  line14,
  line15,
  line16,
  line17,
  line18,
  line19,
  line20,
];
export function sound() {
  let c = new (window.AudioContext || window.webkitAudioContext)(),
    master = c.createGain(),
    delay = c.createDelay(),
    echo = c.createGain(),
    silent = false,
    voices = [],
    last = 0,
    won = false;
  master.gain.value = 0.49;
  const effects = c.createGain();
  master.connect(effects);
  effects.connect(c.destination);
  const broadcast = createBroadcast(c, effects);
  const menu = createMenuPlayer(c, master, {
    title: [titleMusic, lastTitleMusic],
    paddock: [paddockMusic, lastPaddockMusic],
  });
  delay.delayTime.value = 0.19;
  delay.connect(echo);
  echo.connect(master);
  echo.gain.value = 0;
  let buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
    data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  function note(f, d, g, t = 0, to = f, out = master) {
    let o = f ? c.createOscillator() : c.createBufferSource(),
      a = c.createGain(),
      now = c.currentTime + t;
    if (f) {
      o.frequency.setValueAtTime(f, now);
      o.frequency.linearRampToValueAtTime(to, now + d);
    } else {
      o.buffer = buf;
      o.loop = true;
    }
    o.connect(a);
    a.connect(out);
    a.gain.setValueAtTime(0, now);
    a.gain.linearRampToValueAtTime(g, now + 0.02);
    a.gain.exponentialRampToValueAtTime(0.0001, now + d);
    o.start(now);
    o.stop(now + d);
  }
  function song(a) {
    a.forEach((f, i) => {
      note(f, 0.6, 0.18, i * 0.17);
      note(f * 1.5, 0.45, 0.07, i * 0.17);
    });
  }
  // Each wave uses different pitches, vowel resonances and stereo positions.
  function stands(count) {
    if (!count || silent) return;
    const waves = Math.min(4, count + 1);
    for (let i = 0; i < waves * 18; i++) {
      const at =
          c.currentTime +
          0.08 +
          Math.floor(i / 18) * 0.64 +
          Math.random() * 0.44,
        dur = 0.82 + Math.random() * 1.25,
        base = 260 + Math.random() * 405,
        voice = c.createOscillator(),
        gain = c.createGain(),
        vowel = c.createBiquadFilter(),
        pan = c.createStereoPanner();
      voice.type = "sawtooth";
      voice.frequency.setValueAtTime(base * 0.83, at);
      voice.frequency.exponentialRampToValueAtTime(base * 1.63, at + 0.19);
      voice.frequency.exponentialRampToValueAtTime(base * 0.78, at + dur);
      vowel.type = "bandpass";
      vowel.frequency.value = 820 + Math.random() * 730;
      vowel.Q.value = 2;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(
        0.055 + Math.random() * 0.034,
        at + 0.13,
      );
      gain.gain.linearRampToValueAtTime(0.036, at + dur * 0.63);
      gain.gain.linearRampToValueAtTime(0, at + dur);
      pan.pan.value = Math.random() * 1.9 - 0.95;
      voice.connect(vowel);
      vowel.connect(gain);
      gain.connect(pan);
      pan.connect(master);
      voice.start(at);
      voice.stop(at + dur);
    }
    note(0, 3, 0.073);
  }
  const music = new Map();
  // Some decoders retain the MP3 encoder delay. Locate the same transient
  // used when we measured the cue sheet and trim the leading padding once,
  // before the buffer is shared by the commentary and the red stamps.
  function alignBank(buffer, bank) {
    const extra = buffer.duration - voiceLengths[bank];
    if (extra < 0.002) return buffer;
    const rate = buffer.sampleRate;
    const data = buffer.getChannelData(0);
    const ref = firstTransient[bank] / 24000;
    const max = Math.min(0.08, extra + 0.002);
    const stop = Math.ceil((ref + max) * rate);
    let n = 0;
    while (n < stop && Math.abs(data[n]) <= 0.1) n++;
    if (n >= stop) return buffer;
    const samples = n - Math.round(ref * rate);
    if (samples < 0.002 * rate || samples > max * rate) return buffer;
    for (let i = 0; i < buffer.numberOfChannels; i++) {
      const channel = buffer.getChannelData(i);
      channel.copyWithin(0, samples);
      channel.fill(0, channel.length - samples);
    }
    return buffer;
  }
  function loadTrack(url, bank = -1) {
    if (!music.has(url)) {
      music.set(
        url,
        fetch(url)
          .then((r) => {
            if (!r.ok) throw Error("Audio unavailable");
            return r.arrayBuffer();
          })
          .then(async (data) => {
            // Keep the long mono voice banks at their native sample rate.
            const Offline =
              window.OfflineAudioContext || window.webkitOfflineAudioContext;
            if (bank >= 0 && Offline) {
              try {
                const buffer = await new Offline(1, 1, 24000).decodeAudioData(
                  data.slice(0),
                );
                return alignBank(buffer, bank);
              } catch {}
            }
            const buffer = await c.decodeAudioData(data);
            return bank >= 0 ? alignBank(buffer, bank) : buffer;
          })
          .catch(() => {
            music.delete(url);
            return null;
          }),
      );
    }
    return music.get(url);
  }
  let current = null,
    chaosSource = null;
  let chaosBuffers = [],
    shoutBuffer = null;
  const stormVoices = [];
  let unlocked = false;
  function resume() {
    if (c.state !== "running") c.resume().catch(() => {});
    if (unlocked) return;
    // Prime Web Audio in the original tap before any asynchronous decoding.
    const ping = c.createBufferSource();
    ping.buffer = c.createBuffer(1, 1, c.sampleRate);
    ping.connect(master);
    ping.onended = () => ping.disconnect();
    ping.start();
    unlocked = true;
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && unlocked && !silent) resume();
  });
  let calls=[],stopCall,rotors=[];
  function stopAir(){
    stopCall?.();stopCall=null;
    for(const o of rotors){o.stop();o.disconnect()}
    rotors=[];
  }
  function stopChaos() {
    if (chaosSource) {
      chaosSource.stop();
      chaosSource = null;
    }
  }
  function stopStorm() {
    for (const voice of stormVoices.splice(0)) voice.stop();
  }
  // Decode the two whole recordings once and use verified line boundaries.
  // BufferSource offset/duration plays just one sentence without new synthesis.
  function sliceVoice(
    index,
    variant,
    rate,
    crowd = false,
    pan = 0,
    effect = "pitch",
  ) {
    const bank = variant % chaosBuffers.length;
    const buffer = chaosBuffers[bank],
      cue = chaosVoiceCues[bank]?.[index];
    if (!buffer || !cue) return null;
    const [offset, end] = cue,
      duration = Math.min(buffer.duration, end) - offset;
    if (duration <= 0) return null;
    rate = Math.max(0.35, Math.min(2.3, rate));
    if (silent) return { duration: duration / rate, stop() {} };
    const voice = c.createBufferSource(),
      gain = c.createGain(),
      filter = c.createBiquadFilter(),
      stereo = c.createStereoPanner();
    voice.buffer = buffer;
    voice.playbackRate.value = rate;
    filter.type = "bandpass";
    filter.frequency.value = rate < 0.8 ? 600 : rate > 1.5 ? 2500 : 1450;
    filter.Q.value = 0.65;
    gain.gain.value = crowd ? 0.12 : 0.85;
    stereo.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    let carrier, depth, ring;
    if (effect === "clean") voice.connect(gain);
    else if (effect === "alien") {
      carrier = c.createOscillator();
      depth = c.createGain();
      ring = c.createGain();
      carrier.frequency.value = 44 + Math.random() * 32;
      depth.gain.value = 0.71;
      ring.gain.value = 0.29;
      carrier.connect(depth).connect(ring.gain);
      voice.connect(filter).connect(ring).connect(gain);
      carrier.start();
    } else voice.connect(filter).connect(gain);
    gain.connect(stereo).connect(master);
    let stopped = false;
    const playback = {
      duration: duration / rate,
      stop() {
        if (stopped) return;
        stopped = true;
        try {
          gain.gain.cancelScheduledValues(c.currentTime);
          gain.gain.setTargetAtTime(0, c.currentTime, 0.012);
          voice.stop(c.currentTime + 0.045);
        } catch {}
      },
    };
    voice.onended = () => {
      stopped = true;
      if (carrier) {
        carrier.stop();
        carrier.disconnect();
        depth.disconnect();
        ring.disconnect();
      }
      voice.disconnect();
      filter.disconnect();
      gain.disconnect();
      stereo.disconnect();
      const i = stormVoices.indexOf(playback);
      if (i >= 0) stormVoices.splice(i, 1);
      if (chaosSource === playback) chaosSource = null;
    };
    voice.start(c.currentTime, offset, duration);
    return playback;
  }
  function stopMusic() {
    current?.stop();
    current = null;
  }
  return {
    resume,
    menu,
    async prepareAir(){
      calls=await Promise.all([loadTrack(airWarning),loadTrack(airBlock)]);
    },
    airCall(i){
      stopChaos();stopCall?.();
      stopCall=this.playClip(calls[i],0,calls[i]?.duration);
    },
    rotor(){
      const rumble=c.createGain(), pulse=c.createGain(),chop=c.createOscillator(), blade=c.createBufferSource(), low=c.createBiquadFilter();
      blade.buffer=buf;blade.loop=true;
      low.frequency.value=173;low.Q.value=2;
      chop.frequency.value=16.4;pulse.gain.value=.25;rumble.gain.value=.28;
      chop.connect(pulse).connect(rumble.gain);
      blade.connect(low).connect(rumble).connect(master);
      blade.start();chop.start();rotors=[blade,chop];
    },
    paperHit() {
      note(0,.085,.31);
      note(192,.19,.25,0,58);
      note(0,.064,.14,.038);
      note(0,.077,.07,.081);
    },
    impactAir(){note(124,.15,.16,0,43);note(0,.14,.099)},
    swoop(){note(320,.3,.054,0,87);note(0,.35,.053)},
    preparePayout() {
      return loadTrack(payoutMusic);
    },
    prepareCry() {
      return loadTrack(collapseCry);
    },
    stopChaos,
    async prepare(g1, trains, special = false) {
      resume();
      if (!special) this.preparePayout();
      const [track] = await Promise.all([
        loadTrack(g1 ? g1Music : regularMusic),
        // Ordinary races are unchanged; last chance requires only its own clips.
        special ? this.prepareChaos() : broadcast.prepare(trains),
      ]);
      return track;
    },
    async prepareChaos() {
      const [male, female, rage] = await Promise.all([
        loadTrack(maleBank, 0),
        loadTrack(femaleBank, 1),
        loadTrack(rageClip),
        this.prepareCry(),
      ]);
      chaosBuffers = [male, female];
      shoutBuffer = rage;
      return !!(male && female && rage);
    },
    chaosLine(index, rate, variant = 0, effect = "pitch") {
      stopChaos();
      chaosSource = sliceVoice(index, variant, rate, false, 0, effect);
      return chaosSource?.duration;
    },
    // Start the same indexed line on the exact animation frame as its red stamp.
    // Bound polyphony to keep the increasingly chaotic wall of voices listenable.
    stormLine(index, variant, rate, pan) {
      if (silent) return;
      while (stormVoices.length >= 14) stormVoices.shift().stop();
      const voice = sliceVoice(
        index,
        variant,
        rate,
        true,
        pan,
        Math.random() < 0.32 ? "alien" : "pitch",
      );
      if (voice) stormVoices.push(voice);
    },
    stopStorm,
    collapseShout(offset = 0) {
      if (shoutBuffer)
        return this.playClip(
          shoutBuffer,
          offset,
          shoutBuffer.duration - offset,
        );
    },
    prepareSong() {
      // A long stereo recording is only requested on the completion route.
      return loadTrack("./last-train.mp3");
    },
    prepareEnding(index) {
      return {
        scream: index === null ? Promise.resolve(null) : loadTrack(scream),
        shout: index === null ? null : loadTrack(shout),
        line: index === null ? null : loadTrack(lines[index]),
        score: loadTrack(requiemMusic),
      };
    },
    playClip(buffer, offset, duration, delay = 0) {
      if (!buffer || silent || offset >= buffer.duration) return;
      c.resume();
      const source = c.createBufferSource();
      source.buffer = buffer;
      source.connect(master);
      source.start(delay ? c.currentTime + delay : 0, offset, duration);
      return () => {
        source.stop();
        source.disconnect();
      };
    },
    fanfare(buffer, distorted = false) {
      stopMusic();
      broadcast.stop();
      if (!buffer) {
        song([392, 523, 659, 784, 659, 784, 1046]);
        return;
      }
      current = c.createBufferSource();
      current.buffer = buffer;
      if (distorted) {
        // Keep the playhead at the normal rate so the cut to the countdown is exact.
        const shaper = c.createWaveShaper(),
          tone = c.createBiquadFilter(),
          mix = c.createGain();
        shaper.curve = Float32Array.from(
          { length: 1024 },
          (_, i) =>
            0.62 * Math.tanh((i / 512 - 1) * 4) + 0.16 * Math.sin(i * 0.042),
        );
        tone.type = "bandpass";
        tone.Q.value = 0.9;
        mix.gain.value = 0.82;
        for (let i = 0; i < buffer.duration * 8; i++)
          tone.frequency.setValueAtTime(
            [435, 2700, 942, 3900, 647, 1640, 302, 4880][
              (i * 7 + Math.floor(i / 4)) % 8
            ],
            c.currentTime + i / 8,
          );
        current.connect(shaper).connect(tone).connect(mix).connect(master);
        const ring = c.createOscillator(),
          crush = c.createGain();
        crush.gain.value = 0.19;
        ring.type = "triangle";
        ring.frequency.value = 121;
        current.connect(crush).connect(master);
        ring.connect(crush.gain);
        ring.start();
        ring.stop(c.currentTime + buffer.duration);
      } else current.connect(master);
      current.start();
    },
    spectacle(t, collapse) {
      if (silent) return;
      if (collapse) {
        if ([2, 6, 7, 8].includes(t)) this.boom(0.9);
        if (t === 0 || t === 3 || t === 6) {
          note(41, 3, 0.35, 0, 19);
          note(0, 3, 0.11);
        }
        return;
      }
      if (t < 10) {
        note(62 + t * 3, 1.2, 0.15, 0, 31);
        note(0, 0.35, 0.045);
        note(310 + t * t * 3, 1.4, 0.028, 0, 450 + t * t * 6);
        return;
      }
      if ([10, 20, 24, 29].includes(t)) {
        this.boom();
        note(100, 1.9, 0.39, 0, 24);
      }
      if (t < 30) {
        for (let i = 0; i < 8; i++) {
          const q = [392, 494, 587, 784, 988, 1175, 1568, 1976][(i + t) % 8];
          note(q, 0.23, 0.065, i * 0.125, q * 1.015);
          note(q * 0.5, 0.41, 0.071, i * 0.125);
        }
        note(147, 1, 0.12, 0, 294);
      } else if (t % 2 === 0) {
        const f = [196, 164.81, 130.81, 146.83, 196][(t - 30) / 2];
        for (const k of [1, 1.5, 2, 2.5, 3, 4])
          note(f * k, 3, 0.093, 0, f * k * 1.004);
      }
    },
    coin() {
      c.resume();
      note(1318, 0.38, 0.27);
      note(2636, 0.16, 0.089);
      note(1976, 0.57, 0.24, 0.085);
      note(3951, 0.28, 0.062, 0.085);
      note(0, 0.045, 0.05);
    },
    count(i) {
      note(i ? 690 : 1380, i ? 0.18 : 0.44, 0.17);
    },
    boom(level = 1) {
      note(0, 1.3, 0.56 * level);
      note(157, 1.2, 0.54 * level, 0, 25);
      note(0, 0.57, 0.28 * level, 0.12);
      note(84, 1.9, 0.3 * level, 0.08, 26);
    },
    bounce(index) {
      const level = 0.59 ** index;
      note(0, 0.15, 0.14 * level);
      note(137, 0.32, 0.39 * level, 0, 36);
      note(75, 0.43, 0.21 * level, 0.041, 42);
    },
    dispatch() {
      c.resume();
      note(0, 0.24, 0.14);
      note(133, 0.96, 0.45, 0, 31);
      note(51, 2.6, 0.33, 0.04, 43);
      note(1730, 0.15, 0.047, 0.31);
      note(1730, 0.16, 0.046, 0.55);
      note(638, 0.21, 0.07, 0.84, 208);
    },
    pulse() {
      note(81, 0.27, 0.14, 0, 35);
      note(71, 0.22, 0.093, 0.18, 33);
    },
    strike(i) {
      note(0, 0.24, 0.28);
      note(0, 0.075, 0.4, 0.007);
      note(179 - i * 11, 0.54, 0.57, 0.01, 36);
      note(69, 0.51, 0.27, 0.07, 27);
    },
    fear() {
      stands(3);
      note(47, 4, 0.48, 0, 21);
      note(156, 3.5, 0.15, 0.1, 33);
    },
    stop() {
      stopAir();
      stopMusic();
      stopChaos();
      stopStorm();
      broadcast.stop();
      for (const v of voices) {
        v.o.stop();
        v.n.stop();
      }
      voices = [];
      echo.gain.value = 0;
    },
    mute(v) {
      silent = v;
      menu.mute(v);
      master.gain.value = v ? 0 : 0.49;
      if (v) {
        stopCall?.();stopCall=null;
        broadcast.stop();
        stopChaos();
        stopStorm();
      } else c.resume();
    },
    race() {
      c.resume();
      last = 0;
      won = false;
      stopMusic();
      this.count(0);
      voices = Array.from({ length: 10 }, () => {
        let o = c.createOscillator(),
          a = c.createGain(),
          p = c.createStereoPanner(),
          n = c.createBufferSource(),
          filter = c.createBiquadFilter();
        n.buffer = buf;
        n.loop = true;
        n.connect(filter);
        filter.connect(a);
        n.start();
        filter.frequency.value = 470;
        o.type = "triangle";
        o.connect(a);
        a.gain.value = 0;
        a.connect(p);
        p.connect(master);
        p.connect(delay);
        o.start();
        return { o, a, p, n, filter };
      });
    },
    update(S, loc, x, tunnel, rem) {
      echo.gain.value = tunnel ? 0.58 : 0;
      voices.forEach(({ o, a, p, filter }, i) => {
        let pos = loc[i],
          car = S.cars[i],
          v = car.out ? 0 : car.vv;
        a.gain.setTargetAtTime(
          ((x === car ? 0.055 : 0.021) * Math.min(1, v / 6)) /
            (1 + pos.length() / 45),
          c.currentTime,
          0.06,
        );
        o.frequency.setTargetAtTime(
          car.state === "制動" ? 995 + v * 6 : 51 + v * 2.7 + (v % 12) * 10,
          c.currentTime,
          0.09,
        );
        p.pan.value = Math.max(-1, Math.min(1, pos.x / 30));
        filter.frequency.value = 280 + v * 13;
      });
      if (S.time - last > 14 / Math.max(1, x.vv)) {
        last = S.time;
        note(85, 0.09, 0.14, 0, 37);
        note(0, 0.06, 0.07, 0.07);
      }
      if (rem < 200 && !won) {
        won = true;
        note(0, 6, 0.13);
        for (let i = 0; i < 34; i++)
          note(
            315 + Math.random() * 390,
            2,
            0.022,
            Math.random() * 1.6,
            560 + Math.random() * 260,
          );
      }
    },
    scream() {
      for (let i = 0; i < 15; i++)
        note(590 + Math.random() * 300, 1.55, 0.04, Math.random() * 0.38, 1070);
    },
    speaking: broadcast.busy,
    say(lines, arrival = 0) {
      if (!silent) return broadcast.say(lines, arrival);
    },
    preview(id, race) {
      if (silent) return false;
      c.resume();
      return broadcast.preview(id, race);
    },
    stopCommentary: broadcast.stop,
    end(alerts = 0, preserve = false, jackpot = false) {
      stopMusic();
      stands(alerts);
      if (!preserve || jackpot) broadcast.stop();
      voices.forEach(({ o, n }) => {
        o.stop();
        n.stop();
      });
      voices = [];
      if (!jackpot) song([392, 523, 659, 784, 659, 784, 1046]);
    },
  };
}
