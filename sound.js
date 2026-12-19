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
  master.connect(c.destination);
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
  return {
    mute(v) {
      silent = v;
      master.gain.value = v ? 0 : 0.49;
      if (v) window.speechSynthesis?.cancel();
    },
    race() {
      c.resume();
      last = 0;
      won = false;
      song([523, 659, 784, 1046, 784]);
      note(370, 1, 0.17, 0.85);
      note(494, 1, 0.13, 0.85);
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
          v = car.vv;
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
    say(text) {
      if (
        silent ||
        !window.speechSynthesis ||
        speechSynthesis.speaking ||
        speechSynthesis.pending
      )
        return;
      let a = new SpeechSynthesisUtterance(text);
      a.lang = "ja-JP";
      a.pitch = 0.81;
      a.rate = 1.1;
      a.voice =
        speechSynthesis
          .getVoices()
          .find(
            (v) =>
              v.lang.startsWith("ja") && /Keita|Ichiro|Otoya|男性/.test(v.name),
          ) || null;
      speechSynthesis.speak(a);
    },
    end(alerts = 0) {
      stands(alerts);
      window.speechSynthesis?.cancel();
      voices.forEach(({ o, n }) => {
        o.stop();
        n.stop();
      });
      voices = [];
      song([392, 523, 659, 784, 659, 784, 1046]);
    },
  };
}
