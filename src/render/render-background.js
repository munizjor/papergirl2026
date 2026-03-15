import {
  CROSS_STREET_HEIGHT,
  CROSS_STREET_PERIOD,
  H,
  W,
  homeGeometry,
  laneAt,
  wrapMod,
} from '../core/entities.js';

const HOUSE_VISUAL_SCALE = 2.0;
// Negative tilts homes so the base rises toward the top-right, matching sidewalk perspective.
const HOUSE_SPRITE_ROTATION_RAD = 0.10;
const HOUSE_ROT_COS = Math.cos(HOUSE_SPRITE_ROTATION_RAD);
const HOUSE_ROT_SIN = Math.sin(HOUSE_SPRITE_ROTATION_RAD);

// Offscreen canvas cache for the background road/sidewalk/grass.
// Only redraws when scroll changes by >= 1 pixel.
let _bgCache = null;
let _bgCacheCtx = null;
let _bgCacheScroll = NaN;

// Pre-parsed color constants for ImageData pixel writes (RGBA).
const C_GRASS     = [0x2b, 0x81, 0x2e, 255];
const C_DIRT      = [0x62, 0x4f, 0x3f, 255];
const C_DIRT_ALT  = [0x8e, 0x75, 0x5f, 255];
const C_SIDEWALK  = [0xbe, 0xbe, 0xbe, 255];
const C_SIDE_LINE = [0x99, 0x99, 0x99, 255];
const C_CURB_DARK = [0x44, 0x44, 0x44, 255];
const C_CURB_MID  = [0x88, 0x88, 0x88, 255];
const C_ROAD      = [0x1a, 0x1a, 0x1a, 255];
const C_STRIPE    = [0xd6, 0xcf, 0x62, 255];
const C_CROSS_EDGE = [0x8e, 0x8e, 0x8e, 255];
const C_CROSS_ROAD = [0x2e, 0x2e, 0x2e, 255];
const C_CROSS_DASH = [0xd8, 0xd8, 0xd8, 255];
const C_CROSS_DARK = [0x17, 0x17, 0x17, 255];

let _imgData = null;

function setPixel(data, offset, c) {
  data[offset]     = c[0];
  data[offset + 1] = c[1];
  data[offset + 2] = c[2];
  data[offset + 3] = c[3];
}

function fillRow(data, y, x0, x1, c) {
  const end = Math.min(x1, W);
  for (let x = Math.max(0, x0); x < end; x++) {
    const off = (y * W + x) << 2;
    data[off]     = c[0];
    data[off + 1] = c[1];
    data[off + 2] = c[2];
    data[off + 3] = c[3];
  }
}

function _renderBase(ctx, scroll) {
  if (!_imgData) {
    _imgData = ctx.createImageData(W, H);
  }
  // Clear to opaque black — needed because cross-streets leave gaps.
  const buf = new Uint32Array(_imgData.data.buffer);
  buf.fill(0xFF000000);  // ABGR opaque black
  const d = _imgData.data;
  const scrollPx = scroll;

  for (let y = 0; y < H; y++) {
    const lane = laneAt(y);
    const si = Math.max(0, lane.siL);
    const houseL = Math.max(0, si - 40);
    const crossPhase = wrapMod(y + scrollPx, CROSS_STREET_PERIOD);
    const inCrossStreet = crossPhase < CROSS_STREET_HEIGHT;

    if (inCrossStreet) {
      const crossEdge = crossPhase < 2 || crossPhase >= CROSS_STREET_HEIGHT - 2;
      const crossRight = Math.min(W, Math.round(lane.rL + lane.rw * 0.2));
      fillRow(d, y, 0, crossRight, crossEdge ? C_CROSS_EDGE : C_CROSS_ROAD);

      if (!crossEdge && crossPhase > 5 && crossPhase < CROSS_STREET_HEIGHT - 5) {
        if (wrapMod(crossPhase - 6, 12) < 6) {
          fillRow(d, y, Math.max(0, lane.siL + 3), Math.max(0, lane.siL + 3) + Math.max(0, lane.sw - 6), C_CROSS_DASH);
        }
      }

      if (lane.rL < W) {
        fillRow(d, y, Math.max(0, lane.rL), W, C_CROSS_DARK);
        if (crossPhase > 4 && crossPhase < CROSS_STREET_HEIGHT - 4) {
          const stopX = lane.rL + Math.floor(lane.rw * 0.18);
          fillRow(d, y, stopX, stopX + 2, C_STRIPE);
        }
      }
      continue;
    }

    // Grass
    if (si > 0) {
      fillRow(d, y, 0, si, C_GRASS);
    }

    // Dirt/house ground
    const dirtColor = wrapMod(y + scroll * 0.5, 30) < 2 ? C_DIRT_ALT : C_DIRT;
    fillRow(d, y, houseL, si, dirtColor);

    // Sidewalk
    const sideColor = wrapMod(y + scroll, 48) < 1 ? C_SIDE_LINE : C_SIDEWALK;
    fillRow(d, y, si, si + lane.sw, sideColor);

    // Curb
    const cL = lane.cL;
    if (cL >= 0 && cL < W) {
      setPixel(d, (y * W + cL) << 2, C_CURB_DARK);
    }
    if (cL + 1 >= 0 && cL + 1 < W) {
      setPixel(d, (y * W + cL + 1) << 2, C_CURB_MID);
    }
    if (cL + 2 >= 0 && cL + 2 < W) {
      setPixel(d, (y * W + cL + 2) << 2, C_CURB_MID);
    }
    if (cL + 3 >= 0 && cL + 3 < W) {
      setPixel(d, (y * W + cL + 3) << 2, C_CURB_DARK);
    }

    // Road
    if (lane.rL < W) {
      fillRow(d, y, Math.max(0, lane.rL), W, C_ROAD);
      if (wrapMod(y + scroll * 1.5, 52) < 18) {
        const stripeX = Math.round(lane.rL + lane.rw * 0.52);
        fillRow(d, y, stripeX, stripeX + 2, C_STRIPE);
      }
    }
  }

  ctx.putImageData(_imgData, 0, 0);
}

export function drawBase(ctx, scroll) {
  const roundedScroll = Math.floor(scroll);
  if (_bgCache && _bgCacheScroll === roundedScroll) {
    ctx.drawImage(_bgCache, 0, 0);
    return;
  }
  if (!_bgCache) {
    _bgCache = document.createElement('canvas');
    _bgCache.width = W;
    _bgCache.height = H;
    _bgCacheCtx = _bgCache.getContext('2d');
    _bgCacheCtx.imageSmoothingEnabled = false;
  }
  _renderBase(_bgCacheCtx, scroll);
  _bgCacheScroll = roundedScroll;
  ctx.drawImage(_bgCache, 0, 0);
}

function pickSprite(pool, seed, fallbackIndex = 0) {
  if (!pool || pool.length === 0) {
    return null;
  }
  let idx = fallbackIndex;
  if (Number.isFinite(seed)) {
    idx = Math.floor(seed * pool.length);
  }
  idx = ((idx % pool.length) + pool.length) % pool.length;
  return pool[idx];
}

// Reusable buffer for draw-order sorting (avoids allocating a new array each frame).
const _homeSortBuf = [];

const palettes = [
  {
    front: '#d72626',
    side: '#b51e1e',
    brick: '#8f1a1a',
    roof: '#0b0b0d',
    shingle: '#ececec',
    trim: '#f1f1f1',
    glass: '#0f1015',
    bed: '#0b0b0b',
    flower: '#ef4a2f',
    shrub: '#2aba45',
    fence: '#1f6b29',
  },
  {
    front: '#cc2d1f',
    side: '#ad2317',
    brick: '#841c14',
    roof: '#111112',
    shingle: '#dbdbdb',
    trim: '#efefef',
    glass: '#121317',
    bed: '#0d0d0d',
    flower: '#f0553b',
    shrub: '#29ba43',
    fence: '#1f6b29',
  },
  {
    front: '#d2322a',
    side: '#b72822',
    brick: '#861f19',
    roof: '#101011',
    shingle: '#e6e6e6',
    trim: '#f4f4f4',
    glass: '#101117',
    bed: '#0c0c0c',
    flower: '#eb4835',
    shrub: '#2fbf47',
    fence: '#1f6b29',
  },
];

export function drawHomes(ctx, homes, assets) {
  // Copy into a reusable array for draw-order sorting, so we don't
  // mutate the game-state array (spawn logic relies on insertion order).
  _homeSortBuf.length = homes.length;
  for (let i = 0; i < homes.length; i++) _homeSortBuf[i] = homes[i];
  _homeSortBuf.sort((a, b) => a.y - b.y);
  const housePack = assets && assets.houseSprites;
  const hasSpriteHomes = Boolean(housePack && housePack.ready && housePack.regular.length > 0);

  const drawWindow = (x, y, w, h, unit, palette) => {
    const px = Math.round(x);
    const py = Math.round(y);
    const ww = Math.max(4, Math.round(w));
    const hh = Math.max(5, Math.round(h));
    const b = Math.max(1, Math.round(unit));

    ctx.fillStyle = palette.trim;
    ctx.fillRect(px, py, ww, hh);
    ctx.fillStyle = palette.glass;
    ctx.fillRect(px + b, py + b, ww - b * 2, hh - b * 2);

    const midX = px + Math.floor(ww / 2) - Math.floor(b / 2);
    const midY = py + Math.floor(hh / 2) - Math.floor(b / 2);
    ctx.fillStyle = palette.trim;
    ctx.fillRect(midX, py + b, b, hh - b * 2);
    ctx.fillRect(px + b, midY, ww - b * 2, b);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px + b + 1, py + b + 1, b, b);
    ctx.fillRect(px + Math.floor(ww * 0.62), py + Math.floor(hh * 0.18), b, b);
  };

  const drawWalkway = (home, g, doorCenterX) => {
    const anchorX = Number.isFinite(doorCenterX) ? doorCenterX : g.doorX;
    const walkTopX = anchorX - 2 * g.s;
    const walkTopY = g.baseY + 1 * g.s;
    const walkBotX = home.x - 8 * g.s;
    const walkBotY = home.y + 4.5 * g.s;
    ctx.fillStyle = '#d8d8d8';
    ctx.beginPath();
    ctx.moveTo(walkTopX - 2 * g.s, walkTopY);
    ctx.lineTo(walkTopX + 4 * g.s, walkTopY);
    ctx.lineTo(walkBotX + 12 * g.s, walkBotY);
    ctx.lineTo(walkBotX - 8 * g.s, walkBotY);
    ctx.closePath();
    ctx.fill();
  };

  const drawFence = (home, g, palette) => {
    if (!home.fence) {
      return;
    }
    ctx.fillStyle = palette.fence;
    const fx = g.frontX + 7 * g.s;
    const fy = home.y + 5.5 * g.s;
    ctx.fillRect(fx, fy, 34 * g.s, 2 * g.s);
    for (let k = 0; k < 8; k += 1) {
      ctx.fillRect(fx + k * (4.5 * g.s), fy - 5 * g.s, 1.5 * g.s, 7 * g.s);
    }
  };

  for (const home of _homeSortBuf) {
    const palette = palettes[home.style % palettes.length];
    const g = homeGeometry(home);

    if (hasSpriteHomes) {
      const regularPool = housePack.regular;
      const cornerPool = housePack.cornerPool && housePack.cornerPool.length > 0
        ? housePack.cornerPool
        : regularPool;
      const sprite = home.corner
        ? pickSprite(cornerPool, home.spriteSeed, home.style)
        : pickSprite(regularPool, home.spriteSeed, home.style);
      if (sprite) {
        const targetW = g.houseW + g.sideWidth + 14 * g.s;
        const targetH = g.houseH + g.roofH + 12 * g.s;
        const scale = Math.max(targetW / sprite.width, targetH / sprite.height) * HOUSE_VISUAL_SCALE;
        const drawW = Math.max(12, Math.round(sprite.width * scale));
        const drawH = Math.max(12, Math.round(sprite.height * scale));
        const lane = laneAt(home.y);
        const sidewalkGap = Math.max(0, Math.round(1 * g.s));
        const houseNudge = Math.round(60 * g.s); // increase to move closer
        const anchorX = Math.round(lane.siL - sidewalkGap + houseNudge);
        const anchorY = Math.round(g.baseY + 1 * g.s);
        ctx.setTransform(HOUSE_ROT_COS, HOUSE_ROT_SIN, -HOUSE_ROT_SIN, HOUSE_ROT_COS, anchorX, anchorY);
        ctx.drawImage(sprite, -drawW, -drawH, drawW, drawH);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        drawWalkway(home, g, g.doorX);
        drawFence(home, g, palette);
        continue;
      }
    }

    const unit = Math.max(1, Math.round(2 * g.s));
    const frontH = g.houseH * 0.9;
    const frontTop = g.baseY - frontH;
    const wingW = 28 * g.s;
    const wingH = frontH * 0.56;
    const wingX = g.frontX - wingW * 0.4;
    const wingTop = g.baseY - wingH;

    const bedY = g.baseY - 8 * g.s;
    const bedH = 8 * g.s;
    ctx.fillStyle = palette.bed;
    ctx.fillRect(g.frontX - 8 * g.s, bedY, g.houseW + g.sideWidth + 16 * g.s, bedH);

    ctx.fillStyle = palette.front;
    ctx.fillRect(g.frontX, frontTop, g.houseW, frontH);
    ctx.fillStyle = palette.side;
    ctx.fillRect(g.frontX + g.houseW * 0.74, frontTop + unit, g.sideWidth, frontH - unit);

    ctx.fillStyle = palette.brick;
    ctx.beginPath();
    for (let yy = frontTop + unit; yy < g.baseY - unit; yy += unit * 2) {
      const rowOffset = Math.floor((yy - frontTop) / (unit * 2)) % 2 === 0 ? 0 : unit;
      for (let xx = g.frontX + unit + rowOffset; xx < g.frontX + g.houseW - unit; xx += unit * 3) {
        ctx.rect(Math.round(xx), Math.round(yy), unit, unit);
      }
    }
    ctx.fill();

    ctx.fillStyle = palette.front;
    ctx.fillRect(wingX, wingTop, wingW, wingH);
    ctx.fillStyle = palette.brick;
    ctx.beginPath();
    for (let yy = wingTop + unit; yy < g.baseY - unit; yy += unit * 2) {
      const rowOffset = Math.floor((yy - wingTop) / (unit * 2)) % 2 === 0 ? 0 : unit;
      for (let xx = wingX + unit + rowOffset; xx < wingX + wingW - unit; xx += unit * 3) {
        ctx.rect(Math.round(xx), Math.round(yy), unit, unit);
      }
    }
    ctx.fill();

    const roofMain = [
      [g.frontX - 6 * g.s, frontTop + unit],
      [g.frontX + g.houseW * 0.82, frontTop + unit],
      [g.frontX + g.houseW + g.sideWidth + 6 * g.s, frontTop - g.roofH],
      [g.frontX + g.houseW * 0.16, frontTop - g.roofH],
    ];
    ctx.fillStyle = palette.roof;
    ctx.beginPath();
    ctx.moveTo(roofMain[0][0], roofMain[0][1]);
    for (let i = 1; i < roofMain.length; i += 1) {
      ctx.lineTo(roofMain[i][0], roofMain[i][1]);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = palette.shingle;
    const roofMinX = g.frontX - 4 * g.s;
    const roofMaxX = g.frontX + g.houseW + g.sideWidth;
    const roofMinY = frontTop - g.roofH + unit;
    const roofMaxY = frontTop + unit;
    ctx.beginPath();
    for (let yy = roofMinY; yy < roofMaxY; yy += unit * 2) {
      const row = Math.floor((yy - roofMinY) / (unit * 2));
      const offset = (row % 2) * unit;
      for (let xx = roofMinX + offset; xx < roofMaxX; xx += unit * 3) {
        ctx.rect(Math.round(xx), Math.round(yy), unit * 1.3, unit * 0.7);
      }
    }
    ctx.fill();

    const roofWing = [
      [wingX - 4 * g.s, wingTop + unit],
      [wingX + wingW * 0.68, wingTop + unit],
      [wingX + wingW + 5 * g.s, wingTop - g.roofH * 0.7],
      [wingX + wingW * 0.22, wingTop - g.roofH * 0.7],
    ];
    ctx.fillStyle = palette.roof;
    ctx.beginPath();
    ctx.moveTo(roofWing[0][0], roofWing[0][1]);
    for (let i = 1; i < roofWing.length; i += 1) {
      ctx.lineTo(roofWing[i][0], roofWing[i][1]);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d4d4d4';
    const porchX = g.frontX + g.houseW * 0.42;
    const porchY = g.baseY - 22 * g.s;
    ctx.beginPath();
    ctx.moveTo(porchX - 2 * g.s, porchY + 8 * g.s);
    ctx.lineTo(porchX + 16 * g.s, porchY + 8 * g.s);
    ctx.lineTo(porchX + 22 * g.s, porchY);
    ctx.lineTo(porchX + 4 * g.s, porchY);
    ctx.closePath();
    ctx.fill();

    const doorW = 6.5 * g.s;
    const doorH = 16 * g.s;
    const doorX = g.frontX + g.houseW * 0.48;
    const doorY = g.baseY - doorH;
    ctx.fillStyle = '#080808';
    ctx.fillRect(doorX, doorY, doorW, doorH);
    ctx.fillStyle = palette.trim;
    ctx.fillRect(doorX - unit, doorY, unit, doorH);
    ctx.fillRect(doorX + doorW, doorY, unit, doorH);

    const canopyTopY = doorY - 4 * g.s;
    ctx.fillStyle = palette.trim;
    ctx.beginPath();
    ctx.moveTo(doorX - 1 * g.s, doorY - unit);
    ctx.lineTo(doorX + doorW + 1.5 * g.s, doorY - unit);
    ctx.lineTo(doorX + doorW + 8 * g.s, canopyTopY);
    ctx.lineTo(doorX + 5 * g.s, canopyTopY);
    ctx.closePath();
    ctx.fill();

    const winW = 8 * g.s;
    const winH = 9 * g.s;
    drawWindow(g.frontX + 10 * g.s, frontTop + 7 * g.s, winW, winH, unit, palette);
    drawWindow(g.frontX + 28 * g.s, frontTop + 7 * g.s, winW, winH, unit, palette);
    drawWindow(g.frontX + g.houseW * 0.78, frontTop + 8 * g.s, winW, winH, unit, palette);
    drawWindow(wingX + 7 * g.s, wingTop + 6 * g.s, winW * 0.86, winH * 0.95, unit, palette);
    drawWindow(wingX + 7 * g.s, wingTop + 18 * g.s, winW * 0.86, winH * 0.95, unit, palette);

    drawWalkway(home, g, doorX + doorW * 0.45);

    ctx.fillStyle = palette.flower;
    ctx.beginPath();
    for (let k = 0; k < 9; k += 1) {
      const fx = g.frontX + 4 * g.s + k * (5 * g.s);
      ctx.rect(fx, bedY + 2 * g.s, 2 * g.s, 2 * g.s);
      if (k % 2 === 0) {
        ctx.rect(fx + 2 * g.s, bedY + 4 * g.s, 2 * g.s, 2 * g.s);
      }
    }
    ctx.fill();
    ctx.fillStyle = palette.shrub;
    ctx.fillRect(g.frontX + g.houseW * 0.58, bedY + 2 * g.s, 4 * g.s, 3 * g.s);
    ctx.fillRect(g.frontX + g.houseW * 0.68, bedY + 2 * g.s, 4 * g.s, 3 * g.s);

    drawFence(home, g, palette);
  }
}
