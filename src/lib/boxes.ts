export interface LabelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PixelImage {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
}

function idx(width: number, x: number, y: number): number {
  return y * width + x;
}

function edgeDarkRatio(dark: Uint8Array, width: number, height: number, box: LabelBox, edge: "top" | "bottom" | "left" | "right"): number {
  let darkCount = 0;
  let total = 0;
  if (edge === "top" || edge === "bottom") {
    const y = edge === "top" ? Math.max(0, box.y - 1) : Math.min(height - 1, box.y + box.h);
    for (let x = box.x; x < box.x + box.w; x++) {
      total += 1;
      if (dark[idx(width, x, y)] || dark[idx(width, x, Math.max(0, y - 1))] || dark[idx(width, x, Math.min(height - 1, y + 1))]) {
        darkCount += 1;
      }
    }
  } else {
    const x = edge === "left" ? Math.max(0, box.x - 1) : Math.min(width - 1, box.x + box.w);
    for (let y = box.y; y < box.y + box.h; y++) {
      total += 1;
      if (dark[idx(width, x, y)] || dark[idx(width, Math.max(0, x - 1), y)] || dark[idx(width, Math.min(width - 1, x + 1), y)]) {
        darkCount += 1;
      }
    }
  }
  return total ? darkCount / total : 0;
}

export function detectLabelBoxes(image: PixelImage, maxXRatio = 0.8): LabelBox[] {
  const { width, height, data } = image;
  const dark = new Uint8Array(width * height);
  const light = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < dark.length; i++, p += 4) {
    const y = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    dark[i] = y < 160 ? 1 : 0;
    light[i] = y >= 160 ? 1 : 0;
  }

  const parent = new Int32Array(width * height);
  parent.fill(-1);
  const find = (a: number): number => {
    let x = a;
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a: number, b: number) => {
    const pa = find(a);
    const pb = find(b);
    if (pa !== pb) parent[pb] = pa;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = idx(width, x, y);
      if (!light[i]) continue;
      parent[i] = i;
      if (x > 0 && light[i - 1]) union(i, i - 1);
      if (y > 0 && light[i - width]) union(i, i - width);
    }
  }

  const groups = new Map<number, { minX: number; minY: number; maxX: number; maxY: number; count: number }>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = idx(width, x, y);
      if (!light[i] || parent[i] < 0) continue;
      const root = find(i);
      const box = groups.get(root);
      if (!box) groups.set(root, { minX: x, minY: y, maxX: x, maxY: y, count: 1 });
      else {
        box.minX = Math.min(box.minX, x);
        box.minY = Math.min(box.minY, y);
        box.maxX = Math.max(box.maxX, x);
        box.maxY = Math.max(box.maxY, y);
        box.count += 1;
      }
    }
  }

  const maxX = width * maxXRatio;
  const found: LabelBox[] = [];
  for (const group of groups.values()) {
    const box = {
      x: group.minX,
      y: group.minY,
      w: group.maxX - group.minX + 1,
      h: group.maxY - group.minY + 1,
    };
    if (box.w < 24 || box.h < 12 || box.w > 320 || box.h > 110) continue;
    if (box.x > maxX) continue;
    if (box.y > height * 0.92) continue;
    if (box.x <= 1 || box.y <= 1 || box.x + box.w >= width - 1 || box.y + box.h >= height - 1) continue;
    if (box.w / box.h > 8 || box.h / box.w > 3.2) continue;
    const fill = group.count / (box.w * box.h);
    if (fill < 0.45) continue;
    const edges = (["top", "bottom", "left", "right"] as const).map((edge) => edgeDarkRatio(dark, width, height, box, edge));
    if (edges.some((ratio) => ratio < 0.5)) continue;
    found.push(box);
  }

  found.sort((a, b) => b.w * b.h - a.w * a.h);
  const kept: LabelBox[] = [];
  for (const box of found) {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    if (kept.some((other) => Math.abs(cx - (other.x + other.w / 2)) < 12 && Math.abs(cy - (other.y + other.h / 2)) < 12)) {
      continue;
    }
    kept.push(box);
  }
  return kept;
}
