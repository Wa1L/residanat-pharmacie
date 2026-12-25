/* FSRS-7 (double stabilité, 34 paramètres).
   Port JavaScript de l'implémentation de référence du projet open-spaced-repetition
   (srs-benchmark/models/fsrs_v7.py). Le temps est exprimé en jours fractionnaires. */
export const W = [0.1104,2.2395,3.9221,11.7841,6.1686,0.6457,3.6807,1.9795,0.0,1.3826,0.7024,0.5999,0.8146,0.6398,1.0,1.3207,0.6707,3.8668,0.4416,0.0934,1.8631,0.6162,1.0869,0.1567,0.0801,0.2421,0.9464,0.1433,0.7145,0.0,0.5667,0.3734,0.5333,0.3048];
const w = W, S_MIN = 1e-4, S_MAX = 36500;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const { exp, log, pow, min, max } = Math;

export function recallShort(t, ss) {
  const d = -clamp(w[23] * pow(ss, w[33] - 0.3), 0.01, 0.95);
  const f = exp(min(log(w[25]) / d, 60)) - 1;
  return pow(1 + f * max(t, 0) / ss, d);
}

/** Probabilité de rappel après t jours. Etat m = { s, ss, d }. */
export function recall(t, m) {
  t = max(t, 0);
  const d2 = -clamp(w[24], 0.01, 0.95);
  const f2 = pow(w[26], 1 / d2) - 1;
  const r1 = recallShort(t, m.ss);
  const r2 = pow(1 + t / m.s * f2 * exp((m.d - 5) * (w[32] - 0.3)), d2);
  const w1 = w[27] * pow(m.ss, -w[29]);
  const w2 = w[28] * pow(m.s, w[30]) * exp((m.d - 5) * (w[31] - 0.5));
  return (w1 * r1 + w2 * r2) / (w1 + w2) * (1 - 2e-5) + 1e-5;
}

const initD = g => w[4] - exp(w[5] * (g - 1)) + 1;

function nextS(s, d, r, g, a) {
  const pls = min(s, w[a + 3] * (pow(s + 1, w[a + 4]) - 1) * exp((1 - r) * w[a + 5]));
  if (g === 1) return pls;
  const inc = 1 + exp(w[a] - 1.5) * (11 - d) * pow(s, -w[a + 1]) * (exp((1 - r) * w[a + 2]) - 1)
    * (g === 2 ? w[a + 6] : 1) * (g === 4 ? w[a + 7] : 1);
  return max(pls, s * inc);
}

/** Nouvel état après une réponse g (1 À revoir, 2 Difficile, 3 Correct, 4 Facile), t jours après la précédente. */
export function step(m, t, g) {
  if (!m) {
    const s = w[g - 1];
    return { s: clamp(s, S_MIN, S_MAX), ss: clamp(0.8 * s, S_MIN, S_MAX), d: clamp(initD(g), 1, 10) };
  }
  const r = recall(t, m);
  const s = nextS(m.s, m.d, r, g, 7);
  let ss = nextS(m.ss, m.d, recallShort(t, m.ss), g, 15);
  if (g === 1) ss = min(ss, 0.8 * s);
  let dd = -w[6] * (g - 3);
  if (g === 1) dd *= r + 0.1;
  const d = 0.01 * initD(4) + 0.99 * (m.d + dd * (10 - m.d) / 9);
  return { s: clamp(s, S_MIN, S_MAX), ss: clamp(ss, S_MIN, S_MAX), d: clamp(d, 1, 10) };
}

/** Intervalle (jours) au bout duquel la probabilité de rappel tombe à `retention`. */
export function interval(m, retention) {
  let lo = 0, hi = 1;
  while (recall(hi, m) > retention && hi < S_MAX) hi *= 2;
  for (let i = 0; i < 60; i++) { const x = (lo + hi) / 2; recall(x, m) > retention ? lo = x : hi = x; }
  return min(hi, S_MAX);
}

export const MIN = 1 / 1440, DAY = 864e5;

/** Les 4 issues possibles d'une révision : { état, intervalle en jours } */
export function preview(card, now, retention) {
  const t = card ? max(0, now - card.last) / DAY : 0;
  const out = [];
  for (let g = 1; g <= 4; g++) {
    const m = step(card, t, g);
    let i = interval(m, retention);
    if (g === 1) i = min(i, 10 * MIN);          // une carte ratée revient dans la séance
    i = i < 0.9 ? max(i, g === 1 ? MIN : 5 * MIN) : max(1, Math.round(i));
    if (g > 1) {                                  // Difficile <= Correct < Facile
      const p = out[g - 2].i;
      if (i < p) i = p;
      if (i === p && p >= 1 && g === 4) i = p + 1;
    }
    out.push({ m, i });
  }
  return out;
}

/** Date d'échéance : à la minute sous 1 jour, sinon au début (4 h) du jour visé. */
export function dueAt(now, i) {
  if (i < 0.9) return now + i * DAY;
  const d = new Date(now - 4 * 36e5);
  d.setHours(4, 0, 0, 0); d.setDate(d.getDate() + Math.round(i));
  return d.getTime();
}
