/* The Soft Abyss — the sound of the house, made in the browser as it plays.
   Everything is tuned around one low E (41.2 Hz), the note E. hears, and every
   musical layer follows the same slow chords, so any mix of layers agrees.
   Nothing here starts by itself: a page calls start() from a visitor's click. */
(function () {
  "use strict";

  var SESSION_KEY = "soft-abyss-sound";
  var LOW_E = 41.203;
  var BEAT = 0.85;           /* seconds; about 70 beats a minute */
  var CHORD = 8 * BEAT;
  var AHEAD = 2.2;           /* seconds scheduled in advance, so a busy tab never stutters */

  function hz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function between(a, b) { return a + Math.random() * (b - a); }

  /* ---------- The music ----------
     bass and tones are MIDI notes; tune is [beat, note] for the felt piano.
     The falling pair 71-68 (71-67 in the darker set) is the chickadee's call. */
  var CHORDS = {
    night: [
      { bass: 40, tones: [55, 59, 62, 66], tune: [[2, 71], [3.5, 67], [5.5, 66]] },
      { bass: 36, tones: [55, 59, 60, 64], tune: [[2, 71], [3.5, 67], [5, 64]] },
      { bass: 43, tones: [55, 59, 62, 69], tune: [[2, 74], [3, 71], [5, 69]] },
      { bass: 45, tones: [55, 60, 64, 71], tune: [[2, 72], [3.5, 71], [5.5, 64]] }
    ],
    home: [
      { bass: 40, tones: [56, 59, 63, 66], tune: [[2, 71], [3, 68]] },
      { bass: 45, tones: [56, 59, 61, 64], tune: [[2, 71], [3, 68], [5, 66]] },
      { bass: 49, tones: [56, 59, 64, 68], tune: [[1.5, 64], [2, 71], [3, 68], [5.5, 73]] },
      { bass: 47, tones: [57, 61, 64, 66], tune: [[2, 69], [3, 66], [5, 64]] }
    ]
  };

  function Engine(ctx) {
    var E = this;
    E.ctx = ctx;
    E.mood = "night";
    E.layers = {};
    E.until = ctx.currentTime;
    E.origin = ctx.currentTime + 0.4;

    E.master = ctx.createGain();
    E.master.gain.value = 0;
    E.soften = ctx.createBiquadFilter();      /* closes a little for "Lower stimulation" */
    E.soften.type = "lowpass"; E.soften.frequency.value = 12000; E.soften.Q.value = 0.3;
    var limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -14; limit.knee.value = 12; limit.ratio.value = 8;
    limit.attack.value = 0.005; limit.release.value = 0.3;
    var floor = ctx.createBiquadFilter();
    floor.type = "highpass"; floor.frequency.value = 30;
    E.bus = ctx.createGain();
    E.bus.connect(floor); floor.connect(E.soften); E.soften.connect(limit);
    limit.connect(E.master); E.master.connect(ctx.destination);
    [E.bus, floor, E.soften, limit, E.master].forEach(wide);

    /* One shared room: every sound is placed in the same quiet house. */
    E.room = wide(ctx.createGain());
    var verb = ctx.createConvolver(), wet = ctx.createGain();
    verb.buffer = roomEcho(ctx, 3.4);
    wet.gain.value = 0.9;
    E.room.connect(verb); verb.connect(wet); wet.connect(E.bus);

    E.white = noise(ctx, 7, "white");
    E.pink = noise(ctx, 9, "pink");
    E.brown = noise(ctx, 11, "brown");
    /* One-channel copies for short sounds, which are placed in the room afterwards */
    E.grain = {};
    ["white", "pink", "brown"].forEach(function (color) {
      E.grain[color] = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate);
      E.grain[color].getChannelData(0).set(E[color].getChannelData(0).subarray(0, ctx.sampleRate * 6));
    });
  }

  function roomEcho(ctx, seconds) {
    var n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c), low = 0;
      for (var i = 0; i < n; i++) {
        var t = i / n;
        /* Highs die first, as they do in a room with curtains */
        low += ((Math.random() * 2 - 1) - low) * (0.5 * Math.pow(1 - t, 2) + 0.03);
        d[i] = low * Math.pow(1 - t, 3.2) * Math.min(1, i / (ctx.sampleRate * 0.012));
      }
    }
    return buf;
  }

  /* Long stereo noise whose end is folded into its beginning, so the loop has no seam. */
  function noise(ctx, seconds, color) {
    var rate = ctx.sampleRate, n = Math.floor(rate * seconds), fold = Math.floor(rate * 0.5);
    var buf = ctx.createBuffer(2, n, rate);
    for (var c = 0; c < 2; c++) {
      var raw = new Float32Array(n + fold), b0 = 0, b1 = 0, b2 = 0, last = 0, i;
      for (i = 0; i < raw.length; i++) {
        var w = Math.random() * 2 - 1;
        if (color === "pink") {
          b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
          raw[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
        } else if (color === "brown") {
          last = (last + 0.02 * w) / 1.02; raw[i] = last * 3.5;
        } else raw[i] = w * 0.5;
      }
      var d = buf.getChannelData(c);
      for (i = 0; i < n; i++) {
        d[i] = i < fold
          ? raw[i] * Math.sqrt(i / fold) + raw[n + i] * Math.sqrt(1 - i / fold)
          : raw[i];
      }
    }
    return buf;
  }

  var P = Engine.prototype;

  /* Shared nodes stay stereo throughout: one that switches channel count mid-note clicks. */
  function wide(node) { node.channelCount = 2; node.channelCountMode = "explicit"; return node; }

  /* ---------- Small parts ---------- */
  P.gain = function (value, to) {
    var g = this.ctx.createGain(); g.gain.value = value; g.connect(to); return g;
  };
  P.filter = function (type, freq, q, to) {
    var f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q; f.connect(to); return f;
  };
  P.pan = function (where, to) {
    if (!this.ctx.createStereoPanner) return to;
    var p = this.ctx.createStereoPanner(); p.pan.value = where; p.connect(to); return p;
  };
  P.bed = function (color, to) {
    var s = this.ctx.createBufferSource();
    s.buffer = this[color]; s.loop = true; s.connect(to);
    s.start(this.ctx.currentTime, Math.random() * s.buffer.duration);
    return s;
  };
  P.osc = function (type, freq, to, at, stop) {
    var o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = freq; o.connect(to);
    o.start(at === undefined ? this.ctx.currentTime : at);
    if (stop) o.stop(stop);
    return o;
  };
  /* Two slow, unrelated cycles added together never quite repeat. */
  P.drift = function (param, depth, seconds) {
    var E = this;
    [[1, 0.62], [2.618, 0.38]].forEach(function (d) {
      E.osc("sine", d[0] / seconds * between(0.9, 1.1), E.gain(depth * d[1], param));
    });
  };
  /* Silent until told otherwise; a new gain is fully open, which would let through a click. */
  P.shut = function (to) { return this.gain(0, to); };
  /* A gain that swells and goes: the shape of every single sound. */
  P.shape = function (at, attack, peak, decay, to) {
    var g = this.shut(to), p = g.gain;
    p.setValueAtTime(0, at);
    p.linearRampToValueAtTime(peak, at + attack);
    p.setTargetAtTime(0, at + attack, decay / 4);
    return g;
  };
  P.puff = function (color, at, length, to) {
    var s = this.ctx.createBufferSource(), b = this.grain[color];
    s.buffer = b; s.connect(to);
    s.start(at, Math.random() * (b.duration - length - 0.1), length);
    return s;
  };

  /* ---------- Instruments ---------- */
  /* A felt-damped upright: few overtones, a soft thump, high notes that fade sooner. */
  P.piano = function (at, midi, force, to) {
    var E = this, f = hz(midi), hold = 5.5 * Math.pow(2, -(midi - 52) / 22);
    var body = E.filter("lowpass", Math.min(3200, 700 + f * 2.2 + force * 900), 0.4, E.pan((midi - 60) / 48, to));
    [[1, 1], [2, 0.36], [3, 0.13], [4, 0.06], [5, 0.025]].forEach(function (h) {
      var stretch = h[0] * Math.sqrt(1 + 0.0004 * h[0] * h[0]);
      var g = E.shape(at, 0.007 + 0.004 / h[0], 0.2 * force * h[1], hold / Math.sqrt(h[0]), body);
      var o = E.osc("sine", f * stretch, g, at, at + hold * 2.2);
      if (h[0] === 1) {
        o.detune.value = -1.5;
        E.osc("sine", f, E.gain(0.6, g), at, at + hold * 2.2).detune.value = 2;
      }
    });
    E.puff("brown", at, 0.09, E.shape(at, 0.003, 0.09 * force, 0.07, body));
  };
  P.rhodes = function (at, midi, force, length, to) {
    var E = this, f = hz(midi), out = E.shape(at, 0.012, 0.13 * force, length * 1.6, E.pan(between(-0.35, 0.35), to));
    var end = at + length * 2.4, carrier = E.osc("sine", f, out, at, end);
    E.osc("sine", f, E.shape(at, 0.004, f * 0.9 * force, 0.9, carrier.frequency), at, end);
    E.osc("sine", f * 7, E.shape(at, 0.002, 0.05, 0.16, out), at, at + 0.5);
  };
  P.bell = function (at, freq, force, length, to) {
    var E = this, side = E.pan(between(-0.7, 0.7), to);
    [[1, 1, 1], [2.756, 0.28, 0.5], [5.404, 0.09, 0.25]].forEach(function (p) {
      E.osc("sine", freq * p[0], E.shape(at, 0.008, force * p[1], length * p[2], side), at, at + length * p[2] * 2);
    });
  };
  /* Slow strings: two slightly different saws, well muffled. */
  P.strings = function (at, midi, length, force, to) {
    var E = this, g = E.shut(E.pan(between(-0.6, 0.6), to)), p = g.gain;
    p.setValueAtTime(0, at);
    p.linearRampToValueAtTime(force, at + length * 0.45);
    p.linearRampToValueAtTime(force * 0.8, at + length * 0.8);
    p.linearRampToValueAtTime(0, at + length * 1.35);
    [-7, 6].forEach(function (cents) {
      E.osc("sawtooth", hz(midi), g, at, at + length * 1.35).detune.value = cents;
    });
  };
  /* The low thing singing: harmonics let small speakers carry a note they cannot play. */
  P.deep = function (at, freq, length, force, to, from) {
    var E = this, g = E.shut(to), p = g.gain;
    p.setValueAtTime(0, at);
    p.linearRampToValueAtTime(force, at + length * 0.4);
    p.linearRampToValueAtTime(force * 0.7, at + length * 0.7);
    p.linearRampToValueAtTime(0, at + length);
    [[1, 0.6], [2, 0.5], [3, 0.22], [4, 0.14], [6, 0.04]].forEach(function (h) {
      var o = E.osc("sine", freq * h[0], E.gain(h[1], g), at, at + length);
      if (from) {
        o.frequency.setValueAtTime(from * h[0], at);
        o.frequency.exponentialRampToValueAtTime(freq * h[0], at + length * 0.55);
      }
    });
  };

  /* The chord sounding at a given time is worked out, not stored, so all layers agree. */
  P.eachChord = function (from, to, fn) {
    var first = Math.max(0, Math.ceil((from - this.origin) / CHORD - 1e-6));
    for (var i = first; this.origin + i * CHORD < to; i++) {
      var set = CHORDS[this.mood];
      fn(this.origin + i * CHORD, set[i % set.length], i);
    }
  };
  /* Unevenly spaced small events, like rain or sparks. */
  P.scatter = function (from, to, perSecond, fn) {
    var t = from;
    while (true) {
      t += -Math.log(1 - Math.random()) / perSecond;
      if (t >= to) return;
      fn(t);
    }
  };

  /* ---------- Layers: each returns what to do for every stretch of time ---------- */
  var LAYERS = {
    /* The note itself */
    hum: { trim: 0.35, room: 0.1, build: function (E, out) {
      var breath = E.gain(0.8, out);
      E.drift(breath.gain, 0.2, 13);
      [[1, 0.42], [2, 0.3], [3, 0.09], [4, 0.075], [6, 0.02]].forEach(function (h, i) {
        var g = E.gain(h[1] * 0.75, breath);
        E.drift(g.gain, h[1] * 0.25, 9 + i * 3.7);
        E.osc("sine", LOW_E * h[0], g);
        E.osc("sine", LOW_E * h[0] + 0.11 + i * 0.05, E.gain(0.45, g));
      });
    } },
    wind: { trim: 0.47, room: 0.25, build: function (E, out) {
      [[-0.5, 380, 17], [0.5, 520, 23]].forEach(function (w) {
        var gust = E.gain(0.5, E.pan(w[0], out)), f = E.filter("bandpass", w[1], 1.1, gust);
        E.drift(gust.gain, 0.42, w[2]);
        E.drift(f.frequency, w[1] * 0.45, w[2] * 0.7);
        E.bed("pink", f);
      });
      var eaves = E.gain(0.035, out), whistle = E.filter("bandpass", 940, 14, eaves);
      E.drift(eaves.gain, 0.035, 19);
      E.drift(whistle.frequency, 130, 11);
      E.bed("pink", whistle);
    } },
    rain: { trim: 0.8, room: 0.12, build: function (E, out) {
      E.bed("brown", E.filter("lowpass", 520, 0.3, E.gain(0.17, out)));
      var fall = E.gain(0.2, out);
      E.drift(fall.gain, 0.06, 21);
      E.bed("white", E.filter("highpass", 900, 0.2, E.filter("lowpass", 5200, 0.2, fall)));
      return function (from, to) {
        E.scatter(from, to, 11, function (t) {
          var f = between(900, 3400), g = E.shape(t, 0.002, 0.05 * Math.pow(Math.random(), 2.5), 0.05, E.pan(between(-0.9, 0.9), out));
          var o = E.osc("sine", f, g, t, t + 0.12);
          o.frequency.exponentialRampToValueAtTime(f * between(1.1, 1.7), t + 0.05);
        });
        /* A gutter somewhere, letting go of a heavier drop */
        E.scatter(from, to, 0.35, function (t) {
          var f = between(320, 560), o = E.osc("sine", f, E.shape(t, 0.003, between(0.02, 0.06), 0.16, E.pan(0.55, out)), t, t + 0.4);
          o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.09);
        });
      };
    } },
    fire: { trim: 1, room: 0.08, build: function (E, out) {
      var roar = E.gain(0.24, out);
      E.drift(roar.gain, 0.1, 5);
      E.bed("brown", E.filter("lowpass", 190, 0.5, roar));
      E.bed("pink", E.filter("bandpass", 620, 0.6, E.gain(0.035, out)));
      function spark(t, size) {
        var f = E.filter("bandpass", between(900, 4200), 1.4, E.shape(t, 0.0015, size, between(0.012, 0.05), E.pan(between(-0.35, 0.35), out)));
        E.puff("white", t, 0.09, f);
      }
      return function (from, to) {
        E.scatter(from, to, 5, function (t) { spark(t, 0.32 * Math.pow(Math.random(), 3) + 0.015); });
        E.scatter(from, to, 0.28, function (t) {
          for (var i = 0, n = 3 + Math.random() * 6; i < n; i++) spark(t + Math.random() * 0.35, between(0.05, 0.3));
        });
      };
    } },
    sea: { trim: 0.6, room: 0.15, build: function (E, out) {
      E.bed("brown", E.filter("lowpass", 260, 0.3, E.gain(0.35, out)));
      var next = 0;
      return function (from, to) {
        if (next < from) next = from + 0.3;
        while (next < to) {
          var t = next, g = E.shut(E.pan(between(-0.4, 0.4), out)), f = E.filter("lowpass", 300, 0.3, g), size = between(0.32, 0.6), up = between(2.6, 4), down = between(5, 8);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(size, t + up);
          g.gain.setTargetAtTime(0, t + up, down / 4);
          f.frequency.setValueAtTime(260, t);
          f.frequency.exponentialRampToValueAtTime(3200, t + up + 0.4);
          f.frequency.exponentialRampToValueAtTime(420, t + up + down);
          var s = E.ctx.createBufferSource();
          s.buffer = E.pink; s.loop = true; s.connect(f);
          s.start(t, Math.random() * 8); s.stop(t + up + down * 1.6);
          next += between(6.5, 10);
        }
      };
    } },
    tape: { trim: 1.4, room: 0, build: function (E, out) {
      var hiss = E.gain(0.07, out);
      E.drift(hiss.gain, 0.012, 7);
      E.bed("white", E.filter("highpass", 2200, 0.2, E.filter("lowpass", 8000, 0.2, hiss)));
      E.bed("brown", E.filter("bandpass", 110, 1, E.gain(0.12, out)));
      return function (from, to) {
        E.scatter(from, to, 1.1, function (t) {
          E.puff("white", t, 0.02, E.filter("bandpass", between(1200, 3000), 1, E.shape(t, 0.001, between(0.01, 0.06), 0.012, out)));
        });
      };
    } },
    radiator: { trim: 1, room: 0.3, build: function (E, out) {
      var i = 0, next = 0;
      return function (from, to) {
        if (next < from) next = from + 0.5;
        while (next < to) {
          /* tick, tick, a pause, tick */
          E.tick(next, i % 3 === 0 ? 0.16 : 0.11, out);
          next += [1.1, 2.7, 1.5][i % 3] * between(0.97, 1.05);
          i++;
        }
      };
    } },
    piano: { trim: 0.64, room: 0.55, build: function (E, out) {
      return function (from, to) {
        E.eachChord(from, to, function (at, chord, i) {
          if (i % 6 === 5) return;             /* leave room to listen */
          var soft = between(0.6, 0.8);
          [[0, chord.bass], [0.5, chord.bass + 7], [1, chord.tones[1]]].forEach(function (n) {
            E.piano(at + n[0] * BEAT + between(0, 0.03), n[1], soft * 0.75, out);
          });
          if (i % 6 === 3) return;             /* and some chords go unsung */
          chord.tune.forEach(function (n) {
            E.piano(at + n[0] * BEAT + between(0, 0.05), n[1], soft * between(0.85, 1.1), out);
          });
        });
      };
    } },
    pad: { trim: 1, room: 0.5, build: function (E, out) {
      var f = wide(E.filter("lowpass", 620, 0.4, out));
      E.drift(f.frequency, 240, 31);
      return function (from, to) {
        E.eachChord(from, to, function (at, chord) {
          chord.tones.forEach(function (m) { E.strings(at, m, CHORD, 0.05, f); });
          E.strings(at, chord.bass + 12, CHORD, 0.045, f);
        });
      };
    } },
    lofi: { trim: 0.8, room: 0.12, build: function (E, out) {
      /* Everything runs through a slightly uneven tape */
      var wow = wide(E.ctx.createDelay(0.1)); wow.delayTime.value = 0.02;
      E.drift(wow.delayTime, 0.0022, 2.3);
      var warm = wide(E.filter("lowpass", 2600, 0.5, out));
      wow.connect(warm);
      E.bed("pink", E.filter("bandpass", 1500, 0.4, E.gain(0.03, warm)));
      function kick(t, v) {
        var o = E.osc("sine", 105, E.shape(t, 0.004, 0.34 * v, 0.3, wow), t, t + 0.6);
        o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
      }
      function brush(t, v) {
        E.puff("white", t, 0.3, E.filter("bandpass", 1700, 0.6, E.shape(t, 0.006, 0.2 * v, 0.17, wow)));
        E.osc("sine", 185, E.shape(t, 0.003, 0.07 * v, 0.1, wow), t, t + 0.25);
      }
      function hat(t, v) { E.puff("white", t, 0.08, E.filter("highpass", 5200, 0.4, E.shape(t, 0.002, 0.075 * v, 0.045, out))); }
      return function (from, to) {
        E.eachChord(from, to, function (at, chord, i) {
          function beat(b) { return at + b * BEAT + between(0, 0.014); }
          [[0, 1, 2.4], [2.6, 0.6, 1], [4, 0.85, 2.2], [6.6, 0.5, 0.9]].forEach(function (hit) {
            chord.tones.forEach(function (m, k) { E.rhodes(beat(hit[0]) + k * 0.012, m, hit[1], hit[2] * BEAT, wow); });
          });
          [[0, 1], [3.6, 0.6], [4, 0.9], [7, 0.5]].forEach(function (n) {
            var t = beat(n[0]), low = chord.bass < 40 ? chord.bass + 12 : chord.bass;
            E.osc("triangle", hz(low), E.filter("lowpass", 340, 0.4, E.shape(t, 0.015, 0.2 * n[1], 1, wow)), t, t + 1.6);
          });
          if (i % 8 === 7) return;             /* the drummer puts the brushes down now and then */
          [[0, 1], [2.6, 0.6], [4, 0.9], [6.6, 0.55]].forEach(function (n) { kick(beat(n[0]), n[1]); });
          [1, 3, 5, 7].forEach(function (b) { brush(beat(b), b % 4 === 3 ? 1 : 0.8); });
          for (var h = 0; h < 8; h++) { hat(beat(h), 0.55); hat(beat(h + 0.6), between(0.3, 0.9)); }
        });
      };
    } },
    synth: { trim: 1.3, room: 0.4, build: function (E, out) {
      var glow = E.filter("lowpass", 1000, 1.6, out), echo = E.ctx.createDelay(2), again = E.gain(0.38, echo);
      E.drift(glow.frequency, 480, 27);
      echo.delayTime.value = BEAT * 0.75;
      glow.connect(echo); echo.connect(again); echo.connect(E.pan(0.4, E.gain(0.4, out)));
      var low = E.filter("lowpass", 260, 0.8, out);
      var steps = [0, 2, 1, 3, 2, 1, 3, 1];
      return function (from, to) {
        E.eachChord(from, to, function (at, chord, i) {
          for (var s = 0; s < 16; s++) {
            var t = at + s * BEAT / 2, note = chord.tones[steps[s % 8]] + (s % 8 === 6 ? 12 : 0);
            var g = E.shape(t, 0.012, 0.075 * (s % 4 === 0 ? 1 : 0.7), 0.5, glow);
            E.osc("sawtooth", hz(note), g, t, t + 0.9).detune.value = -5;
            E.osc("sawtooth", hz(note), g, t, t + 0.9).detune.value = 6;
            if (i % 4 !== 3 || s < 12) E.osc("sawtooth", hz(chord.bass < 40 ? chord.bass + 12 : chord.bass), E.shape(t, 0.02, 0.1 * (s % 2 ? 0.75 : 1), 0.38, low), t, t + 0.8);
          }
          chord.tones.forEach(function (m) { E.strings(at, m, CHORD, 0.022, glow); });
        });
      };
    } },
    cosmic: { trim: 0.6, room: 1, build: function (E, out) {
      var air = E.gain(0.05, out);
      E.drift(air.gain, 0.045, 29);
      E.bed("pink", E.filter("bandpass", 2600, 0.8, air));
      var next = 0;
      return function (from, to) {
        E.eachChord(from, to, function (at, chord) {
          for (var i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) {
            E.bell(at + Math.random() * CHORD, hz(chord.tones[Math.floor(Math.random() * 4)] + 12 * (1 + Math.floor(Math.random() * 2))), between(0.02, 0.06), between(3, 6), out);
          }
        });
        /* Far off, something turns over */
        if (next < from) next = from + between(4, 9);
        while (next < to) { E.deep(next, 61.74, between(6, 9), 0.2, out, 73.42); next += between(22, 40); }
      };
    } }
  };

  P.tick = function (t, force, to) {
    var E = this;
    [[1870, 1], [3140, 0.5], [4730, 0.2]].forEach(function (p) {
      E.osc("sine", p[0] * between(0.99, 1.01), E.shape(t, 0.001, force * p[1], 0.06, to), t, t + 0.2);
    });
    E.puff("white", t, 0.02, E.filter("bandpass", 2400, 1, E.shape(t, 0.001, force, 0.012, to)));
  };
  P.chickadee = function (t, force, to) {
    /* A real black-capped chickadee sings close to this: high, then a small third lower */
    var E = this;
    [[0, 107, 0.42], [0.52, 104, 0.5]].forEach(function (n) {
      var at = t + n[0], len = n[2], g = E.shut(to), p = g.gain;
      p.setValueAtTime(0, at);
      p.linearRampToValueAtTime(force, at + 0.05);
      if (n[0]) { p.setValueAtTime(force, at + 0.2); p.linearRampToValueAtTime(force * 0.45, at + 0.24); p.linearRampToValueAtTime(force, at + 0.29); }
      p.setValueAtTime(force, at + len - 0.09);
      p.linearRampToValueAtTime(0, at + len);
      E.osc("sine", hz(n[1]), g, at, at + len).frequency.linearRampToValueAtTime(hz(n[1]) * 0.985, at + len);
    });
  };
  P.birdBelow = function (t, force, to) {
    /* The same two notes, five octaves down and in no hurry */
    this.deep(t, hz(47), 3.4, force, to);
    this.deep(t + 2.9, hz(44), 4.6, force, to, hz(44) * 1.03);
  };

  /* ---------- Single sounds, for things a visitor touches ---------- */
  var SOUNDS = {
    clunk: function (E, t, out) {
      E.puff("brown", t, 0.2, E.filter("lowpass", 420, 0.6, E.shape(t, 0.002, 0.7, 0.13, out)));
      E.puff("white", t + 0.07, 0.03, E.filter("bandpass", 1900, 1.2, E.shape(t + 0.07, 0.001, 0.22, 0.03, out)));
    },
    paper: function (E, t, out) {
      for (var i = 0; i < 9; i++) {
        var at = t + i * 0.055 + Math.random() * 0.05, v = 0.13 * Math.sin((i + 1) / 10 * Math.PI) * between(0.5, 1);
        E.puff("white", at, 0.1, E.filter("bandpass", between(1800, 4600), 0.8, E.shape(at, 0.012, v, 0.07, out)));
      }
    },
    cloth: function (E, t, out) {
      E.puff("pink", t, 1.1, E.filter("bandpass", 900, 0.5, E.shape(t, 0.22, 0.26, 0.7, out)));
    },
    hooks: function (E, t, out) {
      [[0, 1318.5], [0.17, 987.8], [0.41, 1661.2]].forEach(function (n) { E.bell(t + n[0], n[1], 0.05, 1.6, out); });
    },
    door: function (E, t, out) {
      var f = E.filter("bandpass", 260, 1.6, E.shape(t, 1.5, 0.75, 3, out));
      f.frequency.setValueAtTime(240, t);
      f.frequency.linearRampToValueAtTime(620, t + 1.7);
      f.frequency.linearRampToValueAtTime(280, t + 4.4);
      E.puff("pink", t, 5.4, f);
    },
    board: function (E, t, out) {
      function sigh(at, from, to, size) {
        var g = E.shape(at, 0.35, size, 1.5, out), v = E.filter("bandpass", 420, 1.2, g);
        var o = E.osc("sawtooth", from, v, at, at + 2.6);
        o.frequency.exponentialRampToValueAtTime(to, at + 1.7);
        E.drift(o.frequency, 2.5, 0.21);
        E.puff("pink", at, 2, E.filter("bandpass", 500, 0.8, E.gain(0.5, g)));
      }
      sigh(t, 104, 78, 0.3);
      sigh(t + 2.3, 69, 52, 0.24);
      E.deep(t + 2.4, LOW_E, 4, 0.22, out);
    },
    lamp: function (E, t, out) {
      E.tick(t, 0.14, out);
      E.osc("triangle", 123.6, E.shape(t + 0.05, 0.4, 0.05, 3.4, out), t + 0.05, t + 5);
      E.bell(t + 0.1, 659.3, 0.03, 2.4, out);
    },
    match: function (E, t, out) {
      var f = E.filter("bandpass", 2600, 0.7, E.shape(t, 0.12, 0.26, 0.6, out));
      f.frequency.exponentialRampToValueAtTime(900, t + 0.9);
      E.puff("white", t, 1.4, f);
      E.scatter(t + 0.3, t + 2, 7, function (at) {
        E.puff("white", at, 0.05, E.filter("bandpass", between(1200, 3600), 1.4, E.shape(at, 0.0015, between(0.03, 0.16), 0.03, out)));
      });
    },
    chickadee: function (E, t, out) {
      SOUNDS.paper(E, t, out);
      E.chickadee(t + 0.9, 0.05, out);
      E.birdBelow(t + 3, 0.34, out);
    },
    glass: function (E, t, out) {
      [[0, 1976], [0.05, 2637], [0.9, 1661]].forEach(function (n) { E.bell(t + n[0], n[1], 0.02, 3, out); });
      SOUNDS.cloth(E, t + 0.1, out);
    },
    cassettes: function (E, t, out) {
      for (var i = 0; i < 6; i++) {
        var at = t + i * 0.11 + Math.random() * 0.04;
        E.puff("white", at, 0.05, E.filter("bandpass", between(1100, 2300), 2.2, E.shape(at, 0.001, between(0.14, 0.3), 0.04, out)));
      }
    },
    arch: function (E, t, out) {
      E.deep(t, LOW_E, 8, 0.42, out);
      E.deep(t + 1.4, LOW_E * 1.5, 7, 0.14, out);
    },
    settle: function (E, t, out) {
      /* Something very large sits down, carefully */
      var f = E.filter("lowpass", 90, 0.6, E.shape(t, 1.1, 1, 2.6, out));
      E.puff("brown", t, 5, f);
      E.deep(t + 0.5, LOW_E, 7, 0.4, out, LOW_E * 1.26);
      E.puff("pink", t + 1.3, 3, E.filter("bandpass", 700, 0.5, E.shape(t + 1.3, 0.8, 0.12, 2, out)));
    },
    /* A person humming the E two octaves above it, then its first try, then its second */
    hum: function (E, t, out) {
      var g = E.shut(out), p = g.gain, len = 3.6;
      p.setValueAtTime(0, t);
      p.linearRampToValueAtTime(0.3, t + 0.5);
      p.linearRampToValueAtTime(0.24, t + len - 0.7);
      p.linearRampToValueAtTime(0, t + len);
      var nose = E.filter("lowpass", 900, 0.5, g);
      var o = E.ctx.createOscillator(), depth = E.ctx.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(LOW_E * 3.9, t);
      o.frequency.exponentialRampToValueAtTime(LOW_E * 4, t + 0.35);
      depth.gain.setValueAtTime(0, t + 1);
      depth.gain.linearRampToValueAtTime(1.7, t + 2.2);
      depth.connect(o.frequency);
      E.osc("sine", 5.1, depth, t, t + len);
      o.connect(E.filter("lowpass", 330, 1.2, nose));
      o.connect(E.filter("bandpass", 1050, 5, E.gain(0.12, nose)));
      o.start(t); o.stop(t + len);
      E.puff("pink", t, len, E.filter("bandpass", 1300, 0.7, E.gain(0.05, g)));
      SOUNDS.answer(E, t + len + 1.1, out);
    },
    answer: function (E, t, out) {
      E.deep(t, LOW_E * 1.94, 3, 0.36, out, LOW_E * 1.82);       /* a little flat */
      E.deep(t + 3.4, LOW_E * 2, 6.5, 0.42, out, LOW_E * 1.94);  /* and then not */
      E.deep(t + 4.6, LOW_E, 6, 0.3, out);
    },
    answerBird: function (E, t, out) { E.birdBelow(t + 6, 0.36, out); },
    /* Closing cadence: the bird, the piano, and the note, home at last */
    home: function (E, t, out) {
      [[0, 40], [0.4, 47], [0.8, 56], [1.6, 71], [2.6, 68], [4.4, 71], [5.4, 68], [6.2, 64]].forEach(function (n) {
        E.piano(t + n[0], n[1], 0.7, out);
      });
      E.birdBelow(t + 7.6, 0.34, out);
    }
  };

  /* Touched things should be about as loud as each other, and never louder than the room. */
  var SOUND_LEVELS = {
    paper: 5, cassettes: 5, match: 2.6, clunk: 0.8, cloth: 1.1, glass: 1.4, hooks: 1.3, lamp: 0.9,
    door: 0.8, board: 0.6, chickadee: 0.55, settle: 0.4, arch: 0.36, answer: 0.4, hum: 0.45, answerBird: 0.45, home: 0.7
  };

  /* ---------- Playing ---------- */
  P.layer = function (name) {
    if (this.layers[name]) return this.layers[name];
    var def = LAYERS[name], g = wide(this.gain(0, this.bus));
    if (def.room) g.connect(this.gain(def.room, this.room));
    this.layers[name] = { gain: g, level: 0, run: def.build(this, wide(this.gain(def.trim, g))) };
    return this.layers[name];
  };
  function glide(param, value, seconds, ctx) {
    var now = ctx.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else { var v = param.value; param.cancelScheduledValues(now); param.setValueAtTime(v, now); }
    param.linearRampToValueAtTime(value, now + seconds);
  }
  /* Cross-fades to a set of layers, e.g. { rain: 0.5, hum: 0.3 } */
  P.scene = function (levels, seconds) {
    var E = this;
    Object.keys(LAYERS).forEach(function (name) {
      var level = levels[name] || 0;
      if (!level && !E.layers[name]) return;
      var layer = E.layer(name);
      if (layer.level === level) return;
      layer.level = level;
      glide(layer.gain.gain, level, seconds, E.ctx);
    });
  };
  P.play = function (name, at) {
    var out = wide(this.gain(SOUND_LEVELS[name] || 1, this.bus));
    out.connect(this.gain(0.4, this.room));
    SOUNDS[name](this, at === undefined ? this.ctx.currentTime + 0.05 : at, out);
  };
  P.schedule = function (to) {
    var E = this, from = Math.max(E.until, E.ctx.currentTime);
    if (to <= from) return;
    Object.keys(E.layers).forEach(function (name) {
      var layer = E.layers[name];
      if (layer.run && layer.level > 0) layer.run(from, to);
    });
    E.until = to;
  };

  /* ---------- One per page: what is wanted, whether it is on, and the way in and out ---------- */
  function remembered(value) {
    try {
      if (value === undefined) return sessionStorage.getItem(SESSION_KEY) === "on";
      sessionStorage.setItem(SESSION_KEY, value ? "on" : "off");
    } catch (e) { /* storage closed */ }
    return false;
  }

  function open(options) {
    var engine = null, timer = null, rest = null, scene = {}, mood = "night", onChange = options.onChange || function () {};
    var room = {
      on: false,
      supported: !!(window.AudioContext || window.webkitAudioContext),
      level: options.level === undefined ? 1 : options.level,
      /* True when sound was already invited in another room during this visit */
      invited: function () { return remembered(); },
      scene: function (levels, seconds, newMood) {
        scene = levels;
        mood = newMood || "night";
        if (!engine) return;
        engine.mood = mood;
        engine.scene(scene, seconds === undefined ? 4 : seconds);
      },
      play: function (name) { if (room.on && engine) engine.play(name); },
      setLevel: function (level, seconds) {
        room.level = level;
        if (engine) glide(engine.master.gain, target(), seconds || 0.4, engine.ctx);
      },
      start: function () {
        if (!room.supported) { onChange(); return false; }
        clearTimeout(rest);
        if (!engine) {
          engine = new Engine(new (window.AudioContext || window.webkitAudioContext)());
          engine.mood = mood;
          engine.scene(scene, 0.05);
        }
        engine.ctx.resume();
        room.on = true;
        remembered(true);
        comfort();
        glide(engine.master.gain, target(), 2.4, engine.ctx);
        clearInterval(timer);
        timer = setInterval(run, 250);
        run();
        onChange();
        return true;
      },
      stop: function (seconds) {
        room.on = false;
        remembered(false);
        if (engine) {
          glide(engine.master.gain, 0, seconds || 0.9, engine.ctx);
          clearTimeout(rest);
          rest = setTimeout(sleep, ((seconds || 0.9) + 0.3) * 1000);
        }
        onChange();
      },
      toggle: function () { if (room.on) room.stop(); else room.start(); }
    };
    function run() { engine.schedule(engine.ctx.currentTime + AHEAD); }
    /* A silent page should not keep a phone awake */
    function sleep() { clearInterval(timer); if (!room.on) engine.ctx.suspend(); }
    function target() { return !room.on ? 0 : room.level * (options.ownVolume ? 1 : window.Sanctuary.volume()); }
    function comfort() {
      if (engine) glide(engine.soften.frequency, window.Sanctuary.dim() ? 2400 : 12000, 0.8, engine.ctx);
    }
    window.Sanctuary.onDim(comfort);
    /* The mixer has its own volume; everywhere else follows the one in the comfort panel */
    if (!options.ownVolume) window.Sanctuary.onVolume(function () {
      if (engine && room.on) glide(engine.master.gain, target(), 0.3, engine.ctx);
    });
    window.addEventListener("pagehide", function () { if (engine) glide(engine.master.gain, 0, 0.1, engine.ctx); });
    /* The Back button can restore this page after it faded out */
    window.addEventListener("pageshow", function (e) {
      if (e.persisted && engine && room.on) { engine.ctx.resume(); glide(engine.master.gain, target(), 1.5, engine.ctx); }
    });
    return room;
  }

  /* What a scene sounds like, in words, for anyone reading rather than listening */
  var NAMES = {
    hum: "a low E", wind: "wind", rain: "rain", fire: "a fire", sea: "the sea", tape: "tape hiss",
    radiator: "a radiator ticking", piano: "a piano", pad: "slow strings", lofi: "a quiet beat",
    synth: "distant synths", cosmic: "far bells"
  };
  function describe(levels) {
    var heard = Object.keys(levels).filter(function (n) { return levels[n] > 0; })
      .sort(function (a, b) { return levels[b] - levels[a]; })
      .map(function (n) { return NAMES[n]; });
    if (!heard.length) return "nothing yet";
    return heard.length > 1 ? heard.slice(0, -1).join(", ") + " and " + heard[heard.length - 1] : heard[0];
  }

  window.SanctuarySound = { open: open, describe: describe, Engine: Engine, layers: Object.keys(LAYERS), sounds: Object.keys(SOUNDS) };
})();
