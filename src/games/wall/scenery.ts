import type { Ride } from './ride.ts'

type Pen = CanvasRenderingContext2D
type Paint = string | CanvasGradient
const { sin, cos, min, max, floor } = Math

// Sample world metres, keeping the turn tangent straight under the front wheel.
export function projection(w: number, h: number, ride: Pick<Ride, 'x' | 'distance' | 'height' | 'tuck'>) {
  const focal = min(w * .84, h * .95)
  const eye = 1.84 + ride.height - .34 * ride.tuck
  const phase = ride.distance / 19
  return (d: number) => {
    const scale = focal / max(.1, d)
    const turn = .115 * (cos(phase) - cos(phase + d / 25))
    return { scale, x: w / 2 + turn * focal - ride.x * scale, y: h * .444 + eye * scale }
  }
}

function poly(c: Pen, color: Paint, ...coords: number[]) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(coords[0], coords[1])
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i+1])
  c.closePath()
  c.fill()
}

function fade(c: Pen, y: number, end: number, ...colors: string[]) {
  const gradient = c.createLinearGradient(0, y, 0, end)
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  return gradient
}

function noise(i: number) {
  const n = 43758 * sin(i * 127.1)
  return n - floor(n)
}

function cache(w: number, h: number, paint: (c: Pen) => void) {
  if (typeof document === 'undefined') return
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(w)
  canvas.height = Math.ceil(h)
  const c = canvas.getContext('2d')
  if (!c) return
  paint(c)
  return canvas
}

// A sunlit face, a broken ridge and a darker leeward face. Draw in unit coordinates.
function summit(c: Pen, snow: boolean, far: boolean) {
  const light = snow ? '#ffd5b2' : '#fffbe5'
  const dark = snow ? '#68679a' : '#376483'
  const ice = snow ? '#b3b9e2' : '#b8def1'
  const rock = snow ? '#ba91a0' : '#7aa2ad'
  c.globalAlpha = far ? .53 : 1
  poly(c, rock, -1,1, -.58,.54, -.44,.48, -.22,.18, -.17,.19, 0,0, .16,.22, .24,.25, .51,.62, 1,1)
  poly(c, dark, 0,0, .16,.21, .24,.25, .51,.59, 1,1, -.24,1, .02,.53, -.09,.54, .06,.27)
  poly(c, light, -.67,.66, -.44,.48, -.22,.18, -.17,.19, 0,0, .06,.27, -.09,.54, -.02,.31,
    -.22,.52, -.15,.31, -.39,.6, -.32,.4)
  poly(c, ice, 0,0, .16,.21, .24,.25, .51,.59, .24,.38, .32,.58, .14,.29, .15,.39, .06,.27)
  poly(c, dark, -.19,.25, -.38,.48, -.27,.31)
  poly(c, light, -.13,.21, -.43,.56, -.35,.51, -.56,.77)
  poly(c, ice, .02,.53, .1,.42, -.03,.76, .01,.59, -.21,.91)
  poly(c, ice, .35,.51, .69,.82, .49,.69)
  c.globalAlpha = 1
}

function panorama(c: Pen, w: number, h: number, snow: boolean) {
  c.fillStyle = snow ? fade(c, 0, h*.4, '#616fb3','#f69993','#ffe5ac') :
    fade(c, 0, h*.42, '#136aa7','#62c6ee','#fff7ce')
  c.fillRect(0, 0, w, h)
  const x = w * .34, y = h * .18
  const glow = c.createRadialGradient(x,y,0,x,y,h*.29)
  glow.addColorStop(0,'#fff4ac')
  glow.addColorStop(1,'#ffefad00')
  c.fillStyle = glow
  c.fillRect(0,0,w,h)
  c.fillStyle = '#fffce6'
  c.beginPath()
  c.arc(x,y,h*.052,0,Math.PI*2)
  c.fill()
  for (let i = 0; i < 17; i++) {
    c.save()
    c.translate(w*noise(i+3), h*(.045+.22*noise(i+35)))
    c.scale(h*(.11+.22*noise(i+80)),h*(.01+.038*noise(i+57)))
    poly(c,'#fffde582', -1,0, -.51,-.16, -.3,-.59, -.04,-.53, .16,-1, .37,-.87, .55,-.28, 1,-.17, .41,0)
    c.restore()
  }
  for (const [u,top,size,far] of [[.12,.14,.33,1],[.44,.22,.26,1],[.69,.16,.38,1],[.89,.13,.29,1],
    [.19,.102,.34],[.38,.27,.2],[.79,.21,.29],[.59,.111,.32]]) {
    c.save()
    c.translate(w*u,h*top)
    c.scale(w*size*.65,h*(.47-top))
    summit(c,snow,!!far)
    c.restore()
  }
  c.fillStyle = fade(c, h*.19,h*.43,'#fffbd500',snow?'#ffd9bcda':'#d1f2edfa')
  c.fillRect(0,0,w,h*.45)
  for(let j=0;j<3;j++) {
    const edge: number[] = []
    for(let i=0;i<=360;i++) {
      const u=i/360
      const v=.375+.043*j-.22*Math.abs(u-.51)+.024*sin(14*u+j*2)
      edge.push(u*w,h*v,(u+.0014)*w,h*(v-(.005+.012*j)*noise(i)))
    }
    poly(c,(snow?['#9384a1','#616e91','#365578']:['#5b9699','#367875','#205851'])[j],...edge,w,h,0,h)
  }
}

function pine(c: Pen, snow: boolean, seed: number) {
  const shade = snow?'#1c3455':'#0a3731'
  const green = snow?'#365579':'#17614a'
  poly(c,'#452f2a',-.039,1,0,.05,.04,1)
  poly(c,'#ad7250',-.039,1,0,.21,-.017,.99)
  for(let i=9;i>=0;i--) {
    const y=i*.078
    for(const side of [-1,1]) {
      c.save()
      c.translate(0,y)
      c.scale(side*(.052+i*.018)*(.8+.23*noise(seed+i*side)),.13+.01*i)
      poly(c,shade,-.09,0,.45,.49,.4,.38,.68,.69,.71,.62,1,1,.6,.89,.68,1,.24,.83,.34,.96,-.12,.83)
      poly(c,side<0?green:shade,0,0,.52,.49,.44,.46,.84,.84,.43,.69,.54,.84,0,.54)
      poly(c,snow?(side<0?'#fff3e1':'#b5d8fa'):(side<0?'#70a347':'#297255'),
        0,0,.32,.35,.39,.32,.84,.79,.53,.68,.62,.8,.29,.59,.27,.68,0,.45)
      c.restore()
    }
  }
}

function stone(c: Pen, snow: boolean) {
  poly(c,'#1c203951',-1,0,.2,.14,2,-.1,.36,-.25)
  poly(c,'#393b46',-1,0,-.78,-.67,-.44,-.97,.26,-1.09,.92,-.58,1,0)
  poly(c,'#756467',-1,0,-.78,-.67,-.44,-.97,.2,-.72,-.1,-.12)
  poly(c,snow?'#fff6ec':'#cf9e72',-.78,-.67,-.44,-.97,.26,-1.09,.79,-.67,.27,-.52,-.14,-.66)
  poly(c,'#555465',.27,-.52,.79,-.67,.55,-.13,.1,0)
}

function checks(c: Pen, x: number, y: number, cols: number, rows: number, size: number) {
  c.fillStyle = '#161c28'
  for(let i=0;i<rows;i++) for(let j=i%2;j<cols;j+=2)
    c.fillRect(x+j*size,y+i*size,size+.001,size+.001)
}

function gate(c: Pen, half: number, finish: boolean, distance: number) {
  const height = finish ? 3.9 : 2.35
  for(const side of [-1,1]) {
    c.save()
    c.scale(side,1)
    c.translate(half,0)
    poly(c,'#18243f4a',-.08,0,.15,0,1.3*side,.29,1.3*side,.2)
    // Keep distant banners legible without moving the scoring posts.
    if(!finish) {
      const size = 1 + min(.85,max(0,(distance-15)/43))
      c.scale(size,size)
    }
    c.fillStyle = '#142337'
    c.fillRect(-.058,-height,.116,height)
    c.fillStyle = '#ffde25'
    c.fillRect(-.045,-height,.056,height)
    c.fillRect(-.09,-.4,.18,.4)
    c.translate(0,-height)
    if(!finish) {
      poly(c,'#131f2c',-.07,0,.83,.08,.59,1.58,-.07,1.83)
      poly(c,'#ffcc00',-.035,.035,.79,.11,.55,1.53,-.035,1.78)
      poly(c,'#fff265',-.035,.035,.79,.11,.52,.18,.26,1.58,-.035,1.78)
      checks(c,0,.17,5,2,.135)
      poly(c,'#141c2f',.48,.56,.48,.84,.28,1.03,.48,1.16,.48,1.4,.055,1.08)
    }
    c.restore()
  }
  if(finish) {
    c.fillStyle = '#ffcd09'
    c.fillRect(-half,-height,2*half,1)
    checks(c,-half,-height+.04,36,2,half/18)
    c.fillStyle = '#13223b'
    c.scale(.01,.01)
    c.font = '900 43px sans-serif'
    c.textAlign = 'center'
    c.fillText('FINISH',0,(-height+.94)*100)
  }
}

function kicker(c: Pen, view: ReturnType<typeof projection>, d: number, lane: number, half: number) {
  const ramp = (x:number, t:number) => {
    const p = view(d+2*t)
    return [p.x+(lane+half*x)*p.scale,p.y-.7*t*p.scale]
  }
  poly(c,'#085964',...ramp(-1,0),...ramp(-1,1),...ramp(1,1),...ramp(1,0))
  poly(c,'#04c8bc',...ramp(-.92,0),...ramp(-.92,1),...ramp(.92,1),...ramp(.92,0))
  for(const t of [.08,.37,.66])
    poly(c,'white',...ramp(-.66,t),...ramp(0,t+.13),...ramp(.66,t),...ramp(.66,t+.12),
      ...ramp(0,t+.26),...ramp(-.66,t+.12))
}

export function createScenery() {
  let backdrop: HTMLCanvasElement | undefined
  let trees: (HTMLCanvasElement | undefined)[] = []
  let key = ''
  return (c: Pen, w: number, h: number, ride: Ride, reducedMotion: boolean) => {
    if(w <= 0 || h <= 0) return
    const snow = ride.sport === 'snow'
    const view = projection(w,h,ride)
    const { distance, halfWidth: half } = ride
    const next = [w,h,snow].join('/')
    if(key !== next) {
      key = next
      backdrop = cache(w*1.2,h*.48,p => panorama(p,w*1.2,h,snow))
      trees = [1,7,19].map(seed => cache(256,512,p => {
        p.translate(128,0)
        p.scale(512,512)
        pine(p,snow,seed)
      }))
    }
    c.save()
    const shift = reducedMotion ? 0 : .042*w*sin(distance/19)
    if(backdrop) c.drawImage(backdrop,shift-w*.1,0)
    else panorama(c,w,h,snow)
    const horizon = h*.444
    const field = snow ? fade(c,horizon,h,'#f8e1d6','#9cc2ed','#6692c8') :
      fade(c,horizon,h,'#a2b951','#87a339','#45652f')
    c.fillStyle = field
    c.fillRect(0,horizon,w,h)
    const dirt = snow ? fade(c,horizon,h,'#ffede1','#f3faff','#bfdef8') :
      fade(c,horizon,h,'#ffca78','#e69c51','#b86535')
    const rut = snow ? '#6b9dc644' : '#a751274a'
    let far = view(130)
    for(let z=floor(distance)+129; z>=floor(distance); z--) {
      const near = view(z-distance)
      function strip(a:number,b:number,color: Paint,offset=0) {
        poly(c,color,far.x+a*far.scale,far.y-.6,far.x+b*far.scale,far.y-.6,
          near.x+(b+offset)*near.scale,near.y,near.x+(a+offset)*near.scale,near.y)
      }
      if (z-distance > 55) {
        strip(-half,half,dirt)
        far = near
        continue
      }
      strip(-half-.36,half+.36,snow?'#cfe6ff':'#96643e')
      strip(-half,half,dirt)
      const sway = .16*sin(z*.19)
      for(const x of [-half+.12,-1.5,-.93,1.1,1.68,half-.34]) {
        const start = x+sway
        strip(start,start+.04+noise(z+x)*.14,rut)
        strip(start-.052,start,'#fff6bc56')
      }
      for(const side of [-1,1]) {
        const verge = near.x+side*near.scale*(half+.22)
        const a = near.scale * (.15+.4*noise(z*side+5))
        poly(c,snow?'#ffffff9a':'#e0b166',verge-a,near.y,verge+a,near.y,
          verge,near.y-a*.16)
        for(let i=0;i<8;i++){
          const x = verge+side*near.scale*(.25+noise(z*side+i*37)*3)
          const y = near.y-a*noise(z*side+i*49)
          if(snow) poly(c,'#ffffff80',x-a,y,x,y-a*.15,x+a,y,x-a*.5,y+a*.05)
          else poly(c,i%2?'#abc545':'#526c28',x,y,x-a*.45,y-a*.53,x,y-a*.27,
            x+a*.1,y-a*.75,x+a*.16,y-a*.25,x+a*.46,y-a*.49,x+a*.18,y)
        }
      }
      for(let i=0;i<(z-distance>24?2:12);i++) {
        const n = 13*z+i
        const x = half*(2*noise(n)-1)
        const s = near.scale*(.01+.08*noise(n+500))
        const sample = view(z-distance + noise(n+700))
        const px = sample.x+x*sample.scale, py = sample.y
        poly(c,i%2?rut:'#fff7c064',px-s,py,px+s,py-s*.4,px+s*.54,py+s*.4,px,py+s*.6)
      }
      far = near
      if(near.y>h*1.3) break
    }

    // Merge stationary roadside objects and sorted course markers back to front.
    let index = ride.markers.length - 1
    const finish = ride.length-distance
    if(finish>.1 && finish<130) {
      const p = view(finish)
      c.save()
      c.translate(p.x,p.y)
      c.scale(p.scale,p.scale)
      gate(c,half,true,finish)
      c.restore()
    }
    for(let z=floor(distance)+110; z>=floor(distance); z--) {
      const d = z-distance
      if(z===floor(distance)+38) {
        c.fillStyle = fade(c,h*.27,h*.61,'#fff2cf00',snow?'#ffe4cd61':'#d6f2ec58','#fff2cf00')
        c.fillRect(0,h*.27,w,h*.34)
      }
      if(d>.1) {
        const p = view(d)
        for(const side of [-1,1]) {
          const seed = side*z
          const offset = half + 1.2 + 7*noise(seed+.12)
          const x = p.x+side*offset*p.scale
          const size = p.scale*(3+6*noise(seed+.44))
          if(x+size*.25<0 || x-size*.25>w) continue
          c.save()
          c.translate(x,p.y)
          if(noise(seed+.31)>.31) {
            poly(c,'#10284838',0,0,size*.64,size*.08,size*.35,size*.01,size*.42,-size*.012)
            const tree = trees[z%3]
            c.rotate(.085*(noise(seed+.67)-.5))
            if(tree) c.drawImage(tree,-size*.25,-size,size*.5,size)
            else {
              c.translate(0,-size)
              c.scale(size,size)
              pine(c,snow,z)
            }
          } else {
            c.scale(size*.12,size*.12)
            stone(c,snow)
          }
          c.restore()
        }
      }
      while(index>=0 && ride.markers[index].z>=z) {
        const m = ride.markers[index--]
        const gap = m.z-distance
        if(gap<=.1 || gap>110) continue
        const p = view(gap)
        c.save()
        if(m.kind==='ramp') kicker(c,view,gap,m.x,m.halfWidth)
        else {
          c.translate(p.x+m.x*p.scale,p.y)
          c.scale(p.scale,p.scale)
          if(m.kind==='rock') {
            c.scale(m.halfWidth,m.halfWidth)
            stone(c,snow)
          } else gate(c,m.halfWidth,false,gap)
        }
        c.restore()
      }
    }
    c.restore()
  }
}
