/* TranslaterArtSup extension — lập kế hoạch cắt lát ảnh dài + gộp khối OCR (thuần tính toán, không đụng API trình duyệt).
 * Nạp ở background (importScripts / background.scripts) và ở test node (require).
 */
(function (root) {
  'use strict';

  const MIN_GAP = 40;     // khoảng chưa dịch hẹp hơn thế này thì bỏ (lề chồng lát đã phủ)

  /** Cắt đoạn dài len thành các lát cao tối đa sliceH, chồng nhau overlap. Trả [{y, h}] (y tính từ đầu đoạn). */
  function planSlices(len, sliceH, overlap) {
    const out = [];
    let y = 0;
    for (;;) {
      const h = Math.min(sliceH, len - y);
      out.push({ y, h });
      if (y + h >= len) break;
      let ny = y + sliceH - overlap;
      if (len - ny < 400) ny = Math.max(0, len - sliceH);   // lát cuối quá thấp: lùi lên cho đủ ngữ cảnh
      y = ny;
    }
    return out;
  }

  /** Hợp các đoạn [a,b] đã phủ thành danh sách rời nhau, sắp tăng dần. */
  function mergeRanges(ranges) {
    const r = ranges.map((x) => [x[0], x[1]]).sort((p, q) => p[0] - q[0]);
    const out = [];
    for (const x of r) {
      const last = out[out.length - 1];
      if (last && x[0] <= last[1]) last[1] = Math.max(last[1], x[1]);
      else out.push(x);
    }
    return out;
  }

  /** Phần chưa phủ của [0, H]. */
  function gaps(H, done) {
    const out = [];
    let y = 0;
    for (const [a, b] of mergeRanges(done)) {
      if (a - y >= MIN_GAP) out.push([y, a]);
      y = Math.max(y, b);
    }
    if (H - y >= MIN_GAP) out.push([y, H]);
    return out;
  }

  /**
   * Danh sách lát CẦN dịch (theo thứ tự nên chạy) cho ảnh cao H px nguồn.
   *  done: các đoạn đã dịch xong (khi tiếp tục ảnh dịch dở chỉ làm phần thiếu).
   *  view: [y0, y1] vùng đang hiện (px nguồn) hoặc null -> lát phủ vùng đang hiện chạy TRƯỚC (đặt giữa vùng),
   *        rồi các lát còn lại từ gần tới xa.
   */
  function planWork(H, sliceH, overlap, done, view) {
    const slices = [];
    const mid = view ? (view[0] + view[1]) / 2 : -1;
    for (const [a, b] of gaps(H, done || [])) {
      const a2 = a > 0 ? Math.max(0, a - overlap) : 0;       // lề chồng với phần đã dịch bên cạnh
      const b2 = b < H ? Math.min(H, b + overlap) : H;
      const len = b2 - a2;
      if (view && mid >= a2 && mid <= b2 && len > sliceH) {
        const vh = Math.min(sliceH, len);
        const vy = Math.max(a2, Math.min(b2 - vh, Math.round(mid - vh / 2)));
        slices.push({ y: vy, h: vh });
        if (vy - a2 > overlap + MIN_GAP) for (const s of planSlices(vy + overlap - a2, sliceH, overlap)) slices.push({ y: a2 + s.y, h: s.h });
        const rs = vy + vh - overlap;
        if (b2 - rs > overlap + MIN_GAP) for (const s of planSlices(b2 - rs, sliceH, overlap)) slices.push({ y: rs + s.y, h: s.h });
      } else {
        for (const s of planSlices(len, sliceH, overlap)) slices.push({ y: a2 + s.y, h: s.h });
      }
    }
    if (!view) return slices;
    const dist = (s) => {
      if (s.y <= mid && mid <= s.y + s.h) return -1;           // phủ vùng đang hiện: làm trước
      return mid < s.y ? s.y - mid : mid - (s.y + s.h);
    };
    const first = slices.findIndex((s) => s.y <= mid && mid <= s.y + s.h);
    return slices.map((s, i) => ({ s, i, k: i === first ? -2 : dist(s) }))
      .sort((p, q) => p.k - q.k || p.i - q.i).map((x) => x.s);
  }

  const areaOf = (b) => b.bbox[2] * b.bbox[3];

  /** Gộp khối của một lát vào `all` (chồng > 40% hoặc cùng chữ -> giữ bản lớn hơn). Trả `all`. */
  function mergeBlocks(all, blocks) {
    for (const nb of blocks) {
      const [x, y, w, h] = nb.bbox;
      let dup = -1;
      for (let i = 0; i < all.length; i++) {
        const [ox, oy, ow, oh] = all[i].bbox;
        const ix = Math.max(0, Math.min(ox + ow, x + w) - Math.max(ox, x));
        const iy = Math.max(0, Math.min(oy + oh, y + h) - Math.max(oy, y));
        if ((ix * iy) / Math.max(1, Math.min(ow * oh, w * h)) > 0.4 ||
            (all[i].text && all[i].text === nb.text && iy > 0)) { dup = i; break; }
      }
      if (dup < 0) all.push(nb);
      else if (areaOf(nb) > areaOf(all[dup]) * 1.05) all[dup] = nb;   // khối bị cắt ở mép lát nhỏ hơn bản đủ
    }
    return all;
  }

  root.TASSlices = { planSlices, mergeRanges, gaps, planWork, mergeBlocks };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.TASSlices;
})(typeof globalThis !== 'undefined' ? globalThis : self);
