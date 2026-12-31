// Below the field terminal (ends at y=800), above the airfield signs (y=1024).
// UVs in the outpost shader use 1024 pixels per unit on both axes.
export const plateUV = [882, 816, 132, 48]
export const ruleUV = [882, 976, 132, 32]
export const spanners = Array.from({ length: 8 }, (_, i) => ({
  x: -0.767 + i * 0.128,
  r: 0.048 - i * 0.0026,
  end: 0.596 + i * 0.02,
}))

export function workshopPrints(c: CanvasRenderingContext2D) {
  c.save()
  c.setTransform(1, 0, 0, 1, 0, 0)
  // Cold-stamped size markings on the recessed spanner webs.
  const sizes = [24, 22, 19, 17, 15, 13, 12, 10]
  c.fillStyle = '#424f58'
  c.fillRect(0, 808, 328, 212)
  c.textAlign = 'center'
  for (const [i, size] of sizes.entries()) {
    c.save()
    c.translate(24 + i * 40, 914)
    c.rotate(-Math.PI / 2)
    for (const offset of [1, 0]) {
      c.fillStyle = offset ? '#93a3aa' : '#17262d'
      c.font = 'bold 20px monospace'
      c.fillText(String(size), 68, 7 + offset)
      c.font = 'bold 13px monospace'
      c.fillText('Cr-V', -54, 5 + offset)
      c.fillRect(-26, offset, 64, 1)
    }
    c.restore()
  }
  c.fillStyle = '#111e29'
  c.fillRect(874, 808, 148, 211)
  c.fillStyle = '#feb056'
  c.fillRect(884, 821, 5, 38)
  c.font = 'bold 21px Consolas, monospace'
  c.textAlign = 'left'
  c.fillText('FS   125', 897, 837)
  c.fillStyle = '#d2dad9'
  c.font = 'bold 12px Consolas, monospace'
  c.fillText('PRECISION  /  04', 897, 855)
  for (let i = 0; i < 3; i++) {
    const y = 874 + i * 32
    c.fillStyle = '#ffaf57'
    c.fillRect(884, y + 3, 4, 19)
    c.font = 'bold 19px Consolas, monospace'
    c.fillStyle = '#e1dfd1'
    c.fillText(['01  METRIC', '02  DRIVE', '03  GAUGES'][i], 895, y + 19)
  }
  for (let j = 0; j <= 20; j++) {
    c.fillStyle = j % 10 ? '#b1b8b9' : '#f2944b'
    c.fillRect(887 + j * 6, 980, 2, j % 5 ? 9 : j % 10 ? 15 : 21)
  }
  c.restore()
}
