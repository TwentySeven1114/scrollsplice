// Pure pixel matching. Each row keeps native vertical resolution and 72 luminance samples.
const SpliceMatch = (() => {
  const N = 72;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function describe(pixels, height) {
    const rows = new Uint8Array(height * N),
      detail = new Float32Array(height);
    for (let y = 0; y < height; y++) {
      const start = y * N;
      let edges = 0,
        delta = 0;
      for (let x = 0; x < N; x++) {
        const j = start + x,
          p = 4 * j;
        rows[j] = (pixels[p] * 3 + pixels[p + 1] * 6 + pixels[p + 2]) / 10;
        if (x > 2 && x < N - 2) {
          edges += Math.abs(rows[j] - rows[j - 1]);
          if (y) delta += Math.abs(rows[j] - rows[j - N]);
        }
      }
      detail[y] = (edges + delta * 0.7) / (N - 5);
    }
    return { rows, height, detail };
  }

  // Select distinct lines in short bands. This avoids giving a blank margin a vote.
  function anchors(a, b) {
    const candidates = [];
    const stride = Math.max(3, Math.ceil(a.height / 160));
    for (let y = a.height - 1; y >= 1; y -= stride) {
      let k = y;
      for (let i = y - 1; i >= Math.max(1, y - stride + 1); i--) if (a.detail[i] > a.detail[k]) k = i;
      if (a.detail[k] >= 1.35) candidates.push(k);
    }
    const votes = new Float32Array(a.height);
    for (const k of candidates) {
      const ka = k * N;
      const cutoff = clamp(a.detail[k] * 0.72, 2.6, 13);
      const hits = [];
      for (let y = 0; y < Math.min(b.height, k - 3); y++) {
        if (b.detail[y] < 0.6 || Math.abs(a.detail[k] - b.detail[y]) > cutoff * 2.4) continue;
        let err = 0;
        for (let x = 3; x < N - 2 && err <= cutoff * 17; x += 4)
          err += Math.abs(a.rows[ka + x] - b.rows[y * N + x]);
        if (err <= cutoff * 17) hits.push([k - y, err / 17]);
        if (hits.length > 34) break;
      }
      if (hits.length > 34) continue;
      for (const [d, err] of hits) votes[d] += (1 - err / (cutoff + 1)) / Math.sqrt(hits.length);
    }
    const peaks = [];
    for (let i = 4; i < votes.length; i++)
      if (votes[i] > 0 && votes[i] >= votes[i - 1] && votes[i] >= (votes[i + 1] || 0)) peaks.push(i);
    return peaks.sort((x, y) => votes[y] - votes[x]).slice(0, 15);
  }

  function evaluate(a, b, d) {
    const h = Math.min(a.height - d, b.height);
    if (h < 20) return null;
    // Find a contiguous band of matching scrollable content. Fixed bars at either
    // end can mismatch, so a single full-overlap average would discard good pairs.
    const err = new Float32Array(h);
    let best = 0,
      start = 0,
      end = 0,
      local = 0,
      left = 0;
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = 2; x < N - 2; x++)
        sum += Math.min(70, Math.abs(a.rows[(y + d) * N + x] - b.rows[y * N + x]));
      err[y] = sum / (N - 4);
      const rich = Math.min(a.detail[y + d], b.detail[y]);
      const tol = 2.4 + Math.min(8, rich * 0.34);
      local += err[y] < tol ? (0.16 + Math.min(1, rich / 5)) * (1 - err[y] / (tol * 1.3)) : -2.6;
      if (local <= 0) {
        local = 0;
        left = y + 1;
      }
      if (local > best) {
        best = local;
        start = left;
        end = y + 1;
      }
    }
    if (end - start < 20) return null;
    // A repeated bubble can match exactly deep inside unrelated screenshots.
    // Reject isolated islands unless the proposed overlap also agrees outside
    // the best band, leaving room for navigation bars on both screenshots.
    const edge = Math.floor(Math.min(a.height, b.height) * 0.14);
    if (start > edge + 8 || h - end > edge + 8 || end - start < 0.32 * h) return null;
    let support = 0,
      mismatch = 0;
    for (let y = Math.min(edge, start); y < Math.max(end, h - edge); y++) {
      const dmax = Math.max(a.detail[y + d], b.detail[y]);
      if (dmax < 1.5 && err[y] < 2.5) continue;
      support++;
      if (err[y] > Math.min(7, 1.9 + 0.22 * dmax)) mismatch++;
    }
    if (mismatch > Math.max(4, support * 0.08)) return null;
    let useful = 0,
      changes = 0,
      loss = 0,
      center = (start + end) / 2;
    let join = Math.round(center),
      cost = Infinity;
    for (let y = start; y < end; y++) {
      if (a.detail[y + d] > 1.5 && b.detail[y] > 1.5) useful++;
      if (y > start && Math.abs(b.detail[y] - b.detail[y - 1]) > 0.6) changes++;
      loss += err[y];
      if (Math.abs(y - center) > (end - start) * 0.3) continue;
      const c = err[y] * 5 + b.detail[y] + a.detail[y + d] + (Math.abs(y - center) / (end - start)) * 4;
      if (c < cost) {
        cost = c;
        join = y;
      }
    }
    const quality = best * (Math.min(1, changes / 8) * 0.65 + 0.35);
    return {
      shift: d,
      bottom: a.height - (join + d),
      top: join,
      band: end - start,
      useful,
      changes,
      error: loss / (end - start),
      quality,
    };
  }

  function match(a, b) {
    const stack = { bottom: 0, top: 0, band: 0, shift: a.height };
    if (a.height === b.height) {
      let different = 0;
      for (let i = 0; i < a.rows.length && different < 8; i++)
        if (Math.abs(a.rows[i] - b.rows[i]) > 3) different++;
      if (different < 8) return { ...stack, state: 'duplicate' };
    }
    const trial = new Set();
    for (const d of anchors(a, b)) for (let j = -1; j <= 1; j++) trial.add(d + j);
    const ranked = [...trial]
      .map((d) => evaluate(a, b, d))
      .filter(Boolean)
      .sort((a, b) => b.quality - a.quality);
    const pick = ranked[0];
    if (!pick || pick.useful < 9 || pick.changes < 4 || pick.quality < 10 || pick.error > 7)
      return { ...stack, state: 'unmatched' };
    const next = ranked.find((r) => Math.abs(r.shift - pick.shift) > 3);
    if (next && next.quality > pick.quality * 0.85) return { ...stack, state: 'ambiguous' };
    const strong =
      pick.band >= 48 && pick.changes >= 8 && pick.error < 4 && (!next || next.quality < pick.quality * 0.6);
    return { ...pick, state: strong ? 'matched' : 'review' };
  }

  // Prefer an empty line near each planned page boundary.
  function breaks(detail, target) {
    const out = [0],
      n = detail.length;
    while (n - out.at(-1) > target) {
      const at = out.at(-1),
        remaining = n - at;
      const goal = remaining < target * 1.42 ? at + Math.ceil(remaining / 2) : at + target;
      const span = Math.max(1, Math.round(target * 0.2));
      let best = Infinity,
        where = goal;
      for (let y = Math.max(at + 1, goal - span); y <= goal; y++) {
        let cost = ((goal - y) / span) * 2;
        for (let i = -4; i < 5; i++) cost += ((detail[y + i] || 0) * (5 - Math.abs(i))) / 10;
        if (cost < best) {
          best = cost;
          where = y;
        }
      }
      out.push(where);
    }
    out.push(n);
    return out;
  }
  return { N, describe, match, breaks };
})();
