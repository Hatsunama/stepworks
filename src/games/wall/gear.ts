import type { Ride } from './ride.ts'

type Context = CanvasRenderingContext2D
type Paint = string | CanvasGradient
const ink = '#091426'
const steel = '#42536a'
const lime = '#ddfc36'
const aqua = '#25d4ba'

function shade(c: Context, top: number, bottom: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, top, 0, bottom)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

function panel(c: Context, paint: Paint, ...points: number[]) {
  c.fillStyle = paint
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.fill()
}

function bolt(c: Context, x: number, y: number, r: number) {
  for (const [scale, color] of [[1, ink], [.76, '#cedee4'], [.53, steel], [.32, ink]] as const) {
    c.beginPath()
    c.ellipse(x, y, r * scale, r * scale * .84, 0, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
}

// One half of the cockpit. The brake hoses cross behind the fork crown.
function bar(c: Context) {
  for (const [width, color] of [[6, ink], [1.4, steel]] as const) {
    c.beginPath()
    c.moveTo(237, -37)
    c.bezierCurveTo(140, -115, -27, -60, -42, 87)
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }

  // Lever blade, reservoir and pivot
  panel(c, ink, 226,-34, 255,-54, 300,-58, 367,-44, 369,-33, 295,-42, 248,-21)
  panel(c, '#91a3af', 253,-52, 299,-56, 351,-45, 295,-50, 248,-37)
  panel(c, ink, 219,-30, 226,-45, 244,-41, 265,-46, 281,-22, 267,-7, 245,-8)
  panel(c, steel, 225,-33, 229,-41, 247,-36, 261,-40, 245,-27)
  bolt(c, 258,-29, 9)

  c.save()
  c.translate(0, 3)
  c.rotate(-.085)
  const alloy = shade(c,-15,15, '#152439','#8297a6','#35475d','#142133',ink,ink)
  panel(c, ink, -2,-18, 125,-14, 320,-13, 320,13, 125,14, -2,18)
  panel(c, alloy, -2,-15, 125,-12, 313,-11, 313,11, 125,12, -2,15)
  panel(c, '#b6ccd7', 34,-12, 217,-9, 94,-8)
  for (const x of [96,105,114]) panel(c, aqua, x,-11, x+5,-11, x-6,12, x-11,12)
  for (let i = 0; i < 7; i++) {
    c.fillStyle = '#afbbc7'
    c.fillRect(39+i*5, -3, 1, i%3 ? 5 : 9)
  }
  c.fillStyle = ink
  c.fillRect(289,-17,184,34)
  for (let x = 297; x < 470; x += 5) {
    c.fillStyle = steel
    c.fillRect(x,-14,2,22)
  }
  for (const x of [239,277,454]) {
    c.fillStyle = ink
    c.fillRect(x,-20,19,40)
    c.fillStyle = shade(c,-18,18, '#a5fff1', aqua, '#077773', '#123441')
    c.fillRect(x+3,-18,11,36)
    bolt(c,x+8,1,5)
  }
  c.restore()
}

function stem(c: Context) {
  panel(c, ink, -73,120,-68,40,-48,29,48,29,68,40,73,120)
  panel(c, steel, -66,46,-46,31,46,31,66,46,53,62,-53,62)
  for (const x of [-51,51]) {
    bolt(c,x,48,15)
    c.fillStyle = x < 0 ? '#28cbe2' : '#ff7542'
    c.fillRect(x-7,46,14,4)
  }
  panel(c, aqua,-43,120,-28,56,28,56,43,120)
  panel(c,'#096e76',-28,58,-16,77,0,120,-43,120)
  panel(c,ink,-36,-24,36,-24,38,18,26,61,0,73,-26,61,-38,18)
  panel(c,steel,-33,-21,33,-21,33,14,19,49,-19,49,-33,14)
  panel(c,'#92adba',-33,-21,33,-21,26,-15,-26,-15)
  panel(c,ink,-15,-15,15,-15,12,9,0,21,-12,9)
  panel(c,lime,-9,-7,8,-7,-2,0,5,0,-6,10,-2,3,-9,3)
  for (const x of [-23,23]) for (const y of [-10,11]) bolt(c,x,y,7)
  bolt(c,0,46,22)
  bolt(c,0,46,10)
}

// Right glove, with the thumb on the inside. Open the fingers for balance.
function glove(c: Context, open: boolean) {
  panel(c, ink, -37,33,47,14,224,140,60,209)
  panel(c,'#164453',-29,38,42,16,214,145,76,183)
  panel(c,'#118787',24,42,55,34,212,142,125,117)
  panel(c,aqua,45,31,55,26,147,90,96,69)
  panel(c,ink,4,65,69,57,28,73,79,118)
  panel(c,lime,52,93,108,68,124,79,68,107)

  if (open) {
    for (let i = 3; i >= 0; i--) {
      c.save()
      c.translate(-43 + 26*i, -27)
      c.rotate(-.32 + i*.23)
      const tip = [-78,-86,-76,-62][i]
      panel(c,ink,-16,9,-13,tip+9,-6,tip,7,tip,13,tip+8,16,10)
      panel(c,steel,-10,-17,-10,tip+10,-4,tip+4,6,tip+5,9,-25)
      panel(c,'#21334a',-10,-30,9,tip+16,10,-17,-9,-11)
      panel(c,aqua,-11,tip+18,10,tip+12,10,tip+19,-11,tip+26)
      c.restore()
    }
  }
  panel(c,ink,-55,-20,-75,open?-55:-4,-89,open?-53:9,-84,14,-50,41,-22,53)
  panel(c,steel,-58,-11,-75,open?-48:2,-82,open?-45:8,-70,11,-53,20)

  panel(c,ink,-65,-13,-60,-45,-46,-62,-23,-63,-14,-68,9,-66,16,-61,36,-59,48,-48,64,-44,73,-19,61,16,68,30,65,42,6,72,-15,69,-40,39,-57,23)
  panel(c,'#21374a',-58,-18,-54,-44,-38,-56,5,-60,49,-44,64,-18,52,21,-9,56,-49,15)
  panel(c,'#0c2434',-48,-12,3,-45,59,-25,53,13,-5,46,-33,33)
  panel(c,'#116669',-51,0,-42,-24,11,-52,54,-32,34,-15,-35,26)
  panel(c,aqua,-57,-18,-51,-43,-22,-53,4,-46,-40,-24,-47,7)
  // Articulated knuckle armor with beveled top edges
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(-46+29*i, [-53,-58,-51,-39][i])
    c.rotate(.21*i-.08)
    panel(c,ink,-14,6,-7,-6,8,-6,15,4,12,21,-8,25)
    panel(c,steel,-10,7,-5,-3,7,-3,12,4,9,16,-6,20)
    panel(c,'#acc1cb',-10,6,-5,-3,7,-3,10,1,-4,1)
    panel(c,lime,-8,12,11,6,10,12,-7,18)
    c.restore()
  }
  panel(c,lime,-40,-11,11,-33,-5,-10,41,-29,-11,20,0,-1,-43,12)
  panel(c,'#f6ffae',-40,-11,11,-33,-7,-20)
  for (let i=0; i<3; i++) {
    const x = i*9
    panel(c,aqua,19+x,6-x/2,24+x,-1-x/2,28+x,6-x/2,21+x,13-x/2)
  }
  panel(c,ink,-29,34,55,4,65,36,0,68)
  panel(c,steel,-22,39,52,10,57,22,-14,50)
  panel(c,aqua,-14,53,56,26,58,33,-7,61)
  panel(c,lime,10,26,41,14,48,34,16,46)
  panel(c,ink,20,30,36,24,38,29,22,35)
}

function board(c: Context) {
  c.beginPath()
  // Extend both rails past the screen even at full lean during a jump.
  c.moveTo(-135,145)
  c.lineTo(-93,-102)
  c.bezierCurveTo(-81,-183,81,-183,93,-102)
  c.lineTo(135,145)
  c.closePath()
  c.lineWidth = 12
  c.strokeStyle = ink
  c.stroke()
  c.fillStyle = shade(c,-165,75,'#acffeb',aqua,'#078285',ink)
  c.fill()
  c.save()
  c.clip()
  panel(c,ink,-140,-34,-2,-122,105,-69,107,-23,-12,-74,-99,35)
  panel(c,'#fbfff1',-100,-43,-2,-122,32,-104,3,-107,-22,-80,-17,-96)
  panel(c,lime,-128,-1,4,-87,-23,-40,105,-114,112,-89,35,-24,118,-57,109,5,-98,28)
  panel(c,ink,-134,40,50,-70,6,-20,123,-62,139,148,-139,148)
  panel(c,aqua,-97,51,79,-35,34,6,134,-31,134,12,-103,96)
  panel(c,'#ffffff66',-92,-129,-72,-137,-98,23,-121,18)
  for (let i=0; i<5; i++) {
    c.fillStyle=ink
    c.fillRect(-25+i*10,-144+i%2*9,10,9)
  }
  c.restore()
}

export function drawGear(c: Context, w: number, h: number, ride: Ride, reducedMotion: boolean): void {
  const bike = ride.sport === 'bike'
  const turn = ride.steer * (reducedMotion ? .35 : 1)
  const air = Math.min(ride.height, 1.5)
  const bob = reducedMotion || air ? 0 : Math.sin(ride.distance * 1.65) * Math.min(2, ride.speed / 8)
  const scale = Math.min(w / 1000, h / 540)
  const lift = 72 + ride.tuck * 11 + air * 13
  c.save()
  c.translate(w / 2, h + bob * scale)
  if (bike) {
    c.scale(w / 1000, Math.min(h / 540, w / 720))
    c.translate(turn * 12, -lift)
    c.rotate(turn * .073)
    for (const side of [-1,1]) {
      c.save()
      c.scale(side, 1)
      bar(c)
      c.translate(374, -22)
      glove(c, false)
      c.restore()
    }
    stem(c)
  } else {
    c.save()
    const size = Math.min(w / 540, h / 590)
    c.scale(size, size)
    c.rotate(turn * .38 - .085)
    c.translate(0, 9 - air * 22 - ride.tuck * 9)
    board(c)
    c.restore()
    for (const side of [-1,1]) {
      c.save()
      c.scale(side, 1)
      c.translate(w * .416, (-lift + turn * side * 43) * scale)
      const hand = Math.min(w / 800, h / 530)
      c.scale(hand, hand)
      c.rotate(-.58 + side * turn * .24)
      glove(c, true)
      c.restore()
    }
  }
  c.restore()
}
