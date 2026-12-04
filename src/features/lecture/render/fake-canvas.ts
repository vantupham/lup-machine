/** Chỉ dùng trong kiểm thử: canvas 2D giả không cần trình duyệt. */

/** Canvas giả: ghi lại chữ đã vẽ và kiểm tra mọi toạ độ là số hữu hạn. */
export function fakeContext() {
  const texts: { text: string; x: number; y: number }[] = [];
  const badCoords: string[] = [];
  const check = (name: string, ...nums: number[]) => {
    if (nums.some((n) => !Number.isFinite(n))) badCoords.push(`${name}(${nums.join(', ')})`);
  };
  const state = { font: '10px sans-serif' };
  const ctx = {
    canvas: { width: 1280, height: 720 },
    get font() {
      return state.font;
    },
    set font(v: string) {
      state.font = v;
    },
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() {},
    restore() {},
    translate: (x: number, y: number) => check('translate', x, y),
    rect: (x: number, y: number, w: number, h: number) => check('rect', x, y, w, h),
    clip() {},
    scale: (x: number, y: number) => check('scale', x, y),
    rotate: (a: number) => check('rotate', a),
    lineJoin: 'miter',
    strokeText: (_text: string, x: number, y: number) => check('strokeText', x, y),
    createLinearGradient: (x0: number, y0: number, x1: number, y1: number) => {
      check('createLinearGradient', x0, y0, x1, y1);
      return { addColorStop() {} };
    },
    beginPath() {},
    closePath() {},
    fill() {},
    stroke() {},
    setLineDash() {},
    fillRect: (x: number, y: number, w: number, h: number) => check('fillRect', x, y, w, h),
    strokeRect: (x: number, y: number, w: number, h: number) => check('strokeRect', x, y, w, h),
    roundRect: (x: number, y: number, w: number, h: number) => check('roundRect', x, y, w, h),
    arc: (x: number, y: number, r: number) => check('arc', x, y, r),
    moveTo: (x: number, y: number) => check('moveTo', x, y),
    lineTo: (x: number, y: number) => check('lineTo', x, y),
    drawImage: (_img: unknown, x: number, y: number, w: number, h: number) => check('drawImage', x, y, w, h),
    fillText: (text: string, x: number, y: number) => {
      check('fillText', x, y);
      texts.push({ text, x, y });
    },
    measureText: (text: string) => ({ width: text.length * (Number(/(\d+)px/.exec(state.font)?.[1]) || 10) * 0.55 }),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, badCoords };
}
