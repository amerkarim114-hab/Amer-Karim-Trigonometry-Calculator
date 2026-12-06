(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.TrigLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var PI = Math.PI, T = 2 * PI;
  function rad(d) { return d * PI / 180; }
  function deg(r) { return r * 180 / PI; }

  var REF = {
    30: { sin: '1/2', cos: '√3/2', tan: '√3/3' },
    45: { sin: '√2/2', cos: '√2/2', tan: '1' },
    60: { sin: '√3/2', cos: '1/2', tan: '√3' }
  };

  function normalize(d) { return ((d % 360) + 360) % 360; }

  function quadrantOf(thetaDeg) {
    var r = normalize(thetaDeg);
    if (r === 0 || r === 90 || r === 180 || r === 270) return 0;
    return Math.floor(r / 90) + 1;
  }

  function referenceAngle(thetaDeg) {
    var r = normalize(thetaDeg);
    var ref = r <= 90 ? r : (r < 180 ? 180 - r : (r < 270 ? r - 180 : 360 - r));
    return { quadrant: quadrantOf(thetaDeg), reference: ref };
  }

  function exactTrig(thetaDeg) {
    var r = normalize(thetaDeg);
    var q = Math.floor(r / 90) + 1;
    var signs = q === 1 ? [1, 1, 1] : q === 2 ? [1, -1, -1] : q === 3 ? [-1, -1, 1] : [-1, 1, -1];
    var ref = r <= 90 ? r : (r < 180 ? 180 - r : (r < 270 ? r - 180 : 360 - r));
    var sin, cos, tan;
    if (ref === 0) { sin = '0'; cos = '1'; tan = '0'; }
    else if (ref === 90) { sin = '1'; cos = '0'; tan = 'undefined'; }
    else if (REF[ref]) { sin = REF[ref].sin; cos = REF[ref].cos; tan = REF[ref].tan; }
    else return null;
    function sgn(v, k) {
      if (v === '0' || v === 'undefined') return v;
      return signs[k] < 0 ? '−' + v : v;
    }
    return {
      quadrant: quadrantOf(thetaDeg),
      reference: ref,
      sin: sgn(sin, 0), cos: sgn(cos, 1), tan: sgn(tan, 2),
      sinNum: Math.sin(rad(thetaDeg)),
      cosNum: Math.cos(rad(thetaDeg)),
      tanNum: Math.abs(Math.cos(rad(thetaDeg))) < 1e-12 ? null : Math.tan(rad(thetaDeg))
    };
  }

  // a*fn(bx + c) = d
  function solveEquation(o) {
    var fn = o.fn, a = o.a, b = o.b, c = o.c || 0, d = o.d || 0;
    if (!b) return { ok: false, reason: 'b must not be zero' };
    if (!a && fn !== 'tan') return { ok: false, reason: 'a must not be zero' };
    var k = d / a, bases = [], period;
    if (fn === 'sin' || fn === 'cos') {
      if (k < -1 || k > 1) return { ok: false, reason: 'no real solution: |d/a| > 1' };
      var t0 = fn === 'sin' ? Math.asin(k) : Math.acos(k);
      var t1 = fn === 'sin' ? PI - t0 : T - t0;
      bases = [(t0 - c) / b, (t1 - c) / b];
      period = T / Math.abs(b);
    } else {
      var tt = Math.atan(k);
      bases = [(tt - c) / b];
      period = PI / Math.abs(b);
    }
    return {
      ok: true,
      basesRad: bases,
      basesDeg: bases.map(deg),
      periodRad: period,
      periodDeg: deg(period)
    };
  }

  function solutionsInRange(o, loDeg, hiDeg) {
    var s = solveEquation(o);
    if (!s.ok) return s;
    var out = [];
    for (var i = 0; i < s.basesDeg.length; i++) {
      var base = s.basesDeg[i];
      var nMin = Math.floor((loDeg - base) / s.periodDeg) - 1;
      var nMax = Math.ceil((hiDeg - base) / s.periodDeg) + 1;
      for (var n = nMin; n <= nMax; n++) {
        var x = base + n * s.periodDeg;
        if (x >= loDeg - 1e-9 && x <= hiDeg + 1e-9) out.push(x);
      }
    }
    out.sort(function (p, q) { return p - q; });
    var clean = [];
    for (var j = 0; j < out.length; j++) {
      if (j === 0 || Math.abs(out[j] - out[j - 1]) > 1e-7) clean.push(out[j]);
    }
    return { ok: true, solutionsDeg: clean, periodDeg: s.periodDeg, count: clean.length };
  }

  function waveParams(A, B, C, D) {
    if (!B) return { ok: false, reason: 'B must not be zero' };
    D = D || 0;
    var amp = Math.abs(A), per = T / Math.abs(B), freq = Math.abs(B) / T, shift = -C / B;
    return {
      ok: true,
      amplitude: amp,
      periodRad: per,
      periodDeg: deg(per),
      frequency: freq,
      phaseShiftRad: shift,
      phaseShiftDeg: deg(shift),
      verticalShift: D,
      max: D + amp,
      min: D - amp
    };
  }

  function inverseTrig(fn, x) {
    if ((fn === 'sin' || fn === 'cos') && (x < -1 || x > 1)) {
      return { ok: false, reason: 'x must be between -1 and 1 for ' + fn };
    }
    var r = fn === 'sin' ? Math.asin(x) : fn === 'cos' ? Math.acos(x) : Math.atan(x);
    return { ok: true, rad: r, deg: deg(r) };
  }

  function doubleAngle(sinT, cosT) {
    var den = cosT * cosT - sinT * sinT;
    return {
      sin2: 2 * sinT * cosT,
      cos2: den,
      tan2: Math.abs(den) < 1e-12 ? null : (2 * sinT * cosT) / den,
      norm: sinT * sinT + cosT * cosT
    };
  }

  return {
    rad: rad, deg: deg,
    referenceAngle: referenceAngle,
    exactTrig: exactTrig,
    solveEquation: solveEquation,
    solutionsInRange: solutionsInRange,
    waveParams: waveParams,
    inverseTrig: inverseTrig,
    doubleAngle: doubleAngle
  };
});
