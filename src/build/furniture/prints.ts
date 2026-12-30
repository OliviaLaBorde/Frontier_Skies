// Eight original 512 × 256 illustrations on the right of the shared site atlas.
export function prints(ctx: CanvasRenderingContext2D) {
  for (let id = 0; id < 8; id++) {
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 1024 + (id % 2) * 512, Math.floor(id / 2) * 256)
    ctx.beginPath()
    ctx.rect(0, 0, 512, 256)
    ctx.clip()
    const rect = (x: number, y: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c
      ctx.fillRect(x, y, w, h)
    }
    const text = (s: string, x: number, y: number, size = 14, c = '#c2edf2') => {
      ctx.fillStyle = c
      ctx.font = 'bold ' + size + 'px Consolas, monospace'
      ctx.fillText(s, x, y)
    }
    function disc(x: number, y: number, r: number, c: string) {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    const ocean = '#123543',
      aqua = '#58ced0',
      gold = '#ffa95a',
      cream = '#fff1cc'
    if (id === 0 || id === 1 || id === 2) {
      rect(0, 0, 512, 256, '#081d29')
      for (let i = 16; i < 512; i += 24) rect(i, 47, 1, 186, ocean)
      for (let i = 52; i < 235; i += 20) rect(12, i, 480, 1, ocean)
      text(
        ['FS    /    TELEMETRY      09.14', 'KS    /    WEATHER          04', 'ORBITAL   /   RECEIVER'][id],
        16,
        28,
        17,
      )
      text('●   LINK', 408, 28, 15, aqua)
      rect(15, 38, 480, 2, '#257384')
      if (id === 0) {
        for (let j = 0; j < 3; j++)
          for (let i = 0; i < 290; i++) {
            const y = 87 + 55 * j + Math.sin(i * 0.06 + j) * Math.sin(i * 0.026) * 18 + Math.cos(i * 0.29) * 3
            rect(18 + i, y, 2, 3, j === 1 ? gold : aqua)
          }
      } else {
        for (let j = 1; j < 6; j++) {
          ctx.beginPath()
          ctx.arc(167, 143, j * 18, 0, Math.PI * 2)
          ctx.lineWidth = 1
          ctx.strokeStyle = '#5292a0'
          ctx.stroke()
        }
        for (let i = 0; i < 80; i++) {
          const r = Math.sqrt((i * 137) % 71) * 9
          disc(167 + Math.cos(i) * r, 143 + Math.sin(i) * r, 1 + (i % 3), i % 8 === 0 ? gold : aqua)
        }
        ctx.fillStyle = '#5cf6ce55'
        ctx.beginPath()
        ctx.moveTo(167, 143)
        ctx.arc(167, 143, 90, -1, -0.54)
        ctx.fill()
        rect(78, 143, 178, 1, aqua)
        rect(167, 53, 1, 180, aqua)
      }
      for (let j = 0; j < 4; j++) {
        const y = 74 + j * 45
        text(['AZ / EL', 'ENERGY', 'SIGNAL', 'THERMAL'][j], 340, y)
        text(['277°', '81%', '7.2', '21°'][j], 450, y, 15, gold)
        for (let n = 0; n < 19; n++) rect(340 + n * 8, y + 8, 6, 7, n < 14 - j ? aqua : '#275464')
      }
    } else if (id === 3) {
      rect(0, 0, 512, 256, '#dacda3')
      for (let j = 0; j < 35; j++) {
        ctx.beginPath()
        for (let i = 0; i <= 180; i++) {
          const a = (i * Math.PI) / 90
          const r = (5 + j * 4.4) * (1 + 0.13 * Math.sin(5 * a + j * 0.12) + 0.12 * Math.sin(3 * a))
          ctx.lineTo(256 + 2 * r * Math.cos(a), 120 + r * Math.sin(a))
        }
        ctx.strokeStyle = j % 5 === 0 ? '#615036' : '#99885c'
        ctx.lineWidth = j % 5 === 0 ? 2 : 1
        ctx.stroke()
      }
      for (let i = 0; i < 460; i++)
        disc(30 + i, 144 + Math.sin(i * 0.02) * 32 + Math.cos(i * 0.049) * 9, 4, '#558e99')
      rect(8, 10, 202, 32, cream)
      text('KESTREL  /  BASIN', 18, 32, 17, ocean)
      text('N', 461, 56, 19, ocean)
      rect(465, 62, 3, 28, ocean)
    } else if (id <= 6) {
      const night = id === 5,
        blue = id === 6
      const sky = ctx.createLinearGradient(0, 0, 0, 192)
      sky.addColorStop(0, night ? '#06142b' : blue ? '#2c6485' : '#c15735')
      sky.addColorStop(1, night ? '#528a88' : blue ? '#f2dada' : '#ffe1a0')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, 512, 256)
      if (night) for (let i = 1; i < 120; i++) disc((i * 577) % 512, (i * 73) % 146, (i % 2) + 0.6, cream)
      disc(blue ? 108 : 356, night ? 85 : 94, night ? 47 : 54, cream)
      if (night) disc(327, 70, 51, '#132e47')
      for (let j = 0; j < 4; j++) {
        for (let x = 0; x < 512; x++) {
          const y =
            107 +
            30 * j +
            Math.sin(x * 0.012 + j * 2) * 18 +
            Math.abs(Math.sin(0.027 * x + 2 * j + id)) * 33 +
            Math.sin(x * 0.28) * 2
          rect(
            x,
            y,
            1,
            256,
            night || blue
              ? ['#8a9597', '#436779', '#204151', '#091d31'][j]
              : ['#cd7450', '#984433', '#552f37', '#1e2832'][j],
          )
        }
      }
      for (let i = 0; i < 90; i++) {
        const x = (i * 137) % 512,
          H = 15 + (i % 15) + Math.abs(x - 256) * 0.21
        for (let j = 0; j < H; j++) rect(x - j * 0.14, 256 - H + j, j * 0.28 + 1, 1.5, '#091824')
      }
    } else {
      rect(0, 0, 512, 256, '#222c35')
      for (let i = 0; i < 22; i++) {
        ctx.fillStyle = gold
        ctx.beginPath()
        ctx.moveTo(i * 27 - 22, 0)
        ctx.lineTo(i * 27 - 9, 0)
        ctx.lineTo(i * 27 + 14, 30)
        ctx.lineTo(i * 27 + 1, 30)
        ctx.fill()
      }
      text('F S   /   0 7', 30, 97, 34, gold)
      text('FIELD SYSTEMS', 28, 158, 56, cream)
      rect(28, 188, 446, 4, gold)
      text('KESTREL   •   TECHNICAL DIVISION', 28, 226, 20)
    }
    ctx.restore()
  }
}
