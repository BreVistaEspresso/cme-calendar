/* CME Calendar search. Shared by the app (browser) and the pre-publish search test (Node). No dependencies.
   Tiers: "exact" = every word matches; "closest" = no conference matches every word, so the best partial matches are returned. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.CMESearch = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var FULL = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  var MONTH = { sept: 9 };
  FULL.forEach(function (m, i) { MONTH[m] = i + 1; MONTH[m.slice(0, 3)] = i + 1; });
  var STOP = { a: 1, an: 1, and: 1, at: 1, 'for': 1, 'in': 1, of: 1, on: 1, the: 1, to: 1, 'with': 1 };

  function words(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[\u2018\u2019']/g, '')
      .replace(/\b(?:[a-z]\.){2,}/g, function (m) { return m.replace(/\./g, ''); }) // D.C. -> dc
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
  }
  // searchable words for one conference: names, society, aliases, place, specialty, months, year and every day it runs
  function index(e) {
    var w = words([e.name, e.society, e.aliases, e.city, e.location, e.specialty].join(' ')), set = {}, months = {};
    if (e.start && (e.precision === 'exact' || e.precision === 'month')) {
      var a = new Date(e.start + 'T00:00:00Z'), b = new Date((e.end || e.start) + 'T00:00:00Z'), n = 0;
      for (; a <= b && n < 62; a.setUTCDate(a.getUTCDate() + 1), n++) {
        months[a.getUTCMonth() + 1] = 1; set[a.getUTCFullYear()] = 1;
        if (e.precision === 'exact') set[a.getUTCDate()] = 1;
      }
    }
    if (e.year) set[e.year] = 1;
    w.forEach(function (x) { set[x] = 1; });
    return { set: set, list: Object.keys(set), months: months };
  }
  function hit(ix, t, loose) {
    if (MONTH[t]) return !!ix.months[MONTH[t]];               // "may" is the month, not "Mayo"
    if (/^\d+$/.test(t)) return !!ix.set[t];                  // numbers match whole
    if (ix.set[t]) return true;
    for (var i = 0; i < ix.list.length; i++) {
      var p = ix.list[i].indexOf(t);
      if (p === 0 || (loose && p > 0 && t.length > 2)) return true;
    }
    return false;
  }
  function tokens(q) {
    var all = words(q), t = all.filter(function (x) { return !STOP[x]; });
    return t.length ? t : all;
  }
  // list: entries carrying ._ix (from index). Order of the list is preserved.
  function run(list, q) {
    var t = tokens(q);
    if (!t.length) return { list: list, tier: 'exact' };
    for (var loose = 0; loose < 2; loose++) {
      var r = list.filter(function (e) { return t.every(function (x) { return hit(e._ix, x, !!loose); }); });
      if (r.length) return { list: r, tier: 'exact' };
    }
    if (t.length < 2) return { list: [], tier: 'none' };
    var best = 0, sc = list.map(function (e) {
      var n = 0, text = 0;
      t.forEach(function (x) { if (hit(e._ix, x, false)) { n++; if (!/^\d+$/.test(x) && !MONTH[x]) text++; } });
      if (!text || n * 2 < t.length) n = 0;                   // at least half the words, and not dates alone
      if (n > best) best = n;
      return n;
    });
    if (!best) return { list: [], tier: 'none' };
    return { list: list.filter(function (e, i) { return sc[i] === best; }), tier: 'closest' };
  }
  // filter-list lookup (City, Specialty): ignores stray spaces, commas, missing spaces; "text" may carry extra words such as the state
  function pick(opts, q) {
    var t = words(q); if (!t.length) return opts;
    var r = opts.filter(function (o) { var w = words(o.text); return t.every(function (x) { return w.some(function (y) { return y.indexOf(x) === 0; }); }); });
    if (!r.length) { var j = t.join(''); r = opts.filter(function (o) { return words(o.text).join('').indexOf(j) >= 0; }); }
    return r;
  }
  return { words: words, index: index, run: run, pick: pick };
});
