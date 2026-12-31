// With the game on localhost:5188 (or BASE) run node tools/hills.mjs, then foliage.mjs.
// Distant woods for the two street cameras. The picture has them as clipped hedges:
// every hedge becomes a stand of separate trees, sorted by depth and sunk in haze.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

async function woodland(tall) {
  const canvas = document.createElement('canvas');
  canvas.width = tall ? 864 : 1792; canvas.height = tall ? 1536 : 1008;
  const ctx = canvas.getContext('2d'), scale = canvas.width / 1280;
  ctx.scale(scale, scale); ctx.lineCap = 'round';
  const picture = new Image(); picture.src = '/map/street' + (tall ? '_tall' : '') + '.webp'; await picture.decode();
  const zoom = picture.naturalWidth / 1280;
  let seed = 1807;
  const rand = (a=0,b=1) => a + (b-a)*((seed = seed*16807 % 2147483647)/2147483647);
  const bell = () => (rand()+rand()+rand())*2/3 - 1;
  // Distance: y stands for it, the ground rises towards the horizon.
  const near = y => Math.min(1, Math.max(0, tall ? (y-60)/260 : (y-52)/110));
  function ink(light, haze, warm) {
    const l = Math.min(1, Math.max(0, light));
    const leaf = [[34,43,33],[188+warm,170,74-warm*.4]], air = [212,182,148];
    return 'rgb('+[0,1,2].map(i => Math.round((leaf[0][i]+(leaf[1][i]-leaf[0][i])*l)*(1-haze)+air[i]*haze)).join()+')';
  }
  function speck(x, y, r, color) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, r*rand(.8,1.5), r*rand(.6,1), rand(-.7,.7), 0, Math.PI*2); ctx.fill();
  }
  function limb(x, y, u, v, width, color) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x+(u-x)*.25, y+(v-y)*.6, u, v); ctx.stroke();
  }
  // Tiers of drooping boughs round a straight stem, ragged where one is missing.
  function fir(x, y, h, haze) {
    const wide = h*rand(.15,.24), tiers = Math.round(rand(11,16)), warm = rand(-16,6);
    limb(x, y, x, y-h, h*.022, ink(.05, haze, 0));
    for (let i=0; i<tiers; i++) {
      const u = i/tiers, reach = wide*(1-u)**.85+h*.008, cy = y-h*(.1+.88*u);
      for (const side of [1,-1]) {
        const far = reach*rand(.55,1.15); if (rand()<.07) continue;
        for (let k=0; k<9; k++) {
          const t = rand();
          speck(x+side*far*t, cy+far*t*.34+rand(-.012,.02)*h, h*.017*(1.35-t*.6), ink((side<0 ? .36 : .06)+u*.14+rand(-.1,.16), haze, warm));
        }
      }
    }
  }
  // Boughs of unequal reach, each with its own sunlit upper left and shaded underside.
  // Between them the wood behind, or the sky, stays open.
  function broadleaf(x, y, h, haze) {
    const kind = rand(), slim = kind > .74, wide = h*(slim ? rand(.13,.19) : rand(.27,.42)), foot = slim ? .16 : rand(.2,.34);
    const lean = rand(-.09,.09)*h, warm = rand(-26,24), tone = rand(-.09,.09), n = Math.round(slim ? 9 : rand(13,19)), boughs = [];
    for (let i=0; i<n; i++) {
      const v = (i+rand(0,.9))/n, side = i%2 ? 1 : -1;
      const reach = wide*Math.sqrt(Math.max(.06, 1-(v*1.65-.62)**2))*rand(.25,1.08);
      boughs.push({ x: x+lean*v+side*reach, y: y-h*(foot+(.93-foot)*v), r: h*(slim ? rand(.05,.085) : rand(.08,.145))*(1.1-v*.35), v });
    }
    const wood = ink(.04, haze, 0);
    limb(x, y, x+lean*.8, y-h*.72, h*.034, wood);
    for (const b of boughs) {
      limb(x+lean*b.v*.4, y-h*(foot*.75+b.v*.3), b.x, b.y, h*.012, wood);
      for (let k=0; k<15; k++) speck(b.x+bell()*b.r*1.35+b.r*.2, b.y+bell()*b.r+b.r*.35, h*rand(.016,.034), ink(.06+rand(0,.1), haze, warm));
    }
    for (const b of boughs) for (let k=0; k<42; k++) {
      const dx = bell()*1.45, dy = bell()*1.15;
      const light = .4+tone - dx*.24 - dy*.38 - (b.x-x)/wide*.17 + (b.v-.5)*.2 + rand(-.14,.16);
      if (light < .1) continue;
      speck(b.x+dx*b.r, b.y+dy*b.r*.85, h*rand(.01,.026), ink(light, haze, warm));
    }
  }
  const outline = p => { ctx.beginPath(); for (let i=0; i<p.length; i+=2) ctx.lineTo(p[i], p[i+1]); ctx.closePath(); };
  // Fills an outline with trees, given by where they stand. Dim undergrowth joins their feet.
  function wood(p, evergreen=.25, size=1, clear=0) {
    const xs = p.filter((_,i) => !(i%2)), ys = p.filter((_,i) => i%2), all = [], bushes = [];
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const tallness = y => size*(tall ? 42+40*near(y) : 20+22*near(y)), haze = y => .69-.31*near(y)+clear;
    const middle = (y0+y1)/2;
    ctx.save(); outline(p); ctx.fillStyle = ink(.17, haze(middle)-.05, 0); ctx.filter = 'blur('+tallness(middle)*.05*scale+'px)'; ctx.fill(); ctx.restore();
    outline(p);
    for (let i=(x1-x0)*(y1-y0)/tallness(middle)**2*70; i>0; i--) {
      const x = rand(x0,x1), y = rand(y0,y1);
      if (ctx.isPointInPath(x*scale, y*scale)) bushes.push([x, y]);
    }
    for (const [x, y] of bushes) speck(x, y, tallness(y)*rand(.02,.05), ink(rand(.04,.4), haze(y), rand(-20,20)));
    outline(p);
    for (let y=y0; y<=y1; y+=tallness(y)*.3) for (let x=x0+rand(0,6); x<x1; x+=tallness(y)*rand(.24,.62)) {
      const u = x, v = Math.min(y1, y+rand(-.09,.09)*tallness(y));
      if (ctx.isPointInPath(u*scale, v*scale)) all.push([u, v]);
    }
    // Firs keep together in groups.
    const at = rand(0,9);
    for (const [x,y] of all.sort((a,b) => a[1]-b[1])) {
      const h = tallness(y)*rand(.6,1.25), fog = haze(y)+rand(-.03,.03);
      const group = .5+.3*Math.sin(x*(tall?.031:.062)+at)+.2*Math.sin(x*(tall?.09:.18)+y*.1);
      for (let k=0; k<7; k++) speck(x+rand(-.16,.2)*h, y+rand(-.06,.015)*h, h*rand(.02,.05), ink(rand(.02,.2), fog, 0));
      group < evergreen*1.25 ? fir(x, y, h*1.12, fog) : broadleaf(x, y, h, fog);
    }
  }
  // Single trees on open ground, each given as foot and height.
  function lone(haze, ...trees) {
    for (const [x, y, h] of trees.sort((a,b) => a[1]-b[1])) {
      for (let k=0; k<26; k++) speck(x+h*rand(-.2,.55), y+rand(-.035,.03)*h, h*.05, ink(rand(.1,.22), haze, 14));
      broadleaf(x, y, h, haze);
    }
  }
  // Takes out a bush standing free, joining the ground on its left and right.
  function mend(x, y, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    for (let i=0; i<w; i++) { g.globalAlpha = 1; g.drawImage(picture, (x-1)*zoom, y*zoom, zoom, h*zoom, i, 0, 1, h); g.globalAlpha = i/w; g.drawImage(picture, (x+w)*zoom, y*zoom, zoom, h*zoom, i, 0, 1, h); }
    ctx.save(); ctx.filter = 'blur('+1.2*scale+'px)'; ctx.drawImage(c, x, y); ctx.restore();
  }
  const copy = (x, y, w, h, to, wide=w) => ctx.drawImage(picture, x*zoom, y*zoom, w*zoom, h*zoom, to, y, wide, h);
  // What stands in front of the woods.
  let solid;
  if (!tall) {
    solid = 'M0 137 L62 137 122 135 123 127 160 127 160 116 169 116 173 121 173 127 187 127 187 134.5 234 135 234 120 245 120 246 130 257 130 257 139 262 147 271 147 293 183 293 230 0 230Z M100 118 H113 V136 H100Z M583.3 107 H586 V121.6 H592 V123.6 H586 V128 H588 V139 L607 192 559 192 581 139 581 128 583.3 128 583.3 123.6 577 123.6 577 121.6 583.3 121.6Z M869 55 L875 49 881 55 881 65 886 66 883 69 888 130 860 130 861 118 866 69 864 66 869 65Z';
    mend(896, 133, 31, 19); mend(941, 127, 34, 23); mend(893, 115, 53, 22);
    wood([674,72,690,63,735,57,770,57,778,71,812,74,818,88,790,90,760,78,700,76], .4, .95);
    wood([809,63,845,67,868,80,870,101,838,102,812,92], .3, 1);
    wood([884,92,910,93,913,105,886,106], .3, .8);
    wood([905,102,944,103,947,116,912,116], .2, .75, -.04);
    wood([-10,46,190,47,210,53,335,48,330,83,232,84,215,68,160,66,115,74,-10,80], .42, 1.05);
    wood([325,48,400,50,480,53,560,59,620,66,680,72,740,92,800,106,850,115,862,126,822,129,802,140,780,146,740,141,702,123,670,120,640,108,600,108,565,120,460,122,455,100,365,98,340,82], .34, 1);
    wood([-10,92,60,89,122,92,129,110,128,136,-10,138], .3);
    wood([160,94,205,89,228,95,212,122,165,128], .15);
    wood([120,106,163,105,170,128,122,128], .3);
    wood([217,103,270,94,335,90,345,102,335,119,230,119], .3);
    wood([366,113,440,110,470,120,465,137,400,135,368,127], .2, 1.05);
    wood([462,133,540,131,592,140,588,161,520,156,462,142], .3, 1.05);
    wood([325,133,365,132,374,148,342,160,325,157], .1);
    wood([258,120,330,117,338,150,322,166,288,170,262,150], .25, 1.1);
    wood([190,131,233,131,233,136,190,136], 0, .4);
    lone(.41, [589,154,32], [578,157,36]);
    lone(.42, [951,145,17], [958,146,23], [967,147,19]);
    lone(.45, [893,133,18], [902,132,24], [912,133,19], [921,131,22], [931,132,17], [939,133,20]);
  } else {
    solid = 'M185 362 L345 264 420 281 420 263 441 263 441 286 604 378 604 430 185 430Z M709 271 H718 L766 425 658 425Z M1006 316 H1014 L1048 440 958 440Z M1056 84 L1071 60 1087 84 1087 113 1099 117 1090 122 1103 247 1085 278 1070 278 1050 262 1042 247 1050 122 1044 117 1056 113Z';
    wood([780,48,900,52,1010,44,1052,86,1048,125,940,130,880,120,866,90], .4, .7, .06);
    wood([1092,97,1150,107,1188,130,1180,152,1092,152], .3, .7, .06);
    wood([-10,22,320,22,335,46,320,75,250,102,100,90,-10,84], .4, 1);
    wood([330,22,400,22,410,60,370,68,330,52], .3, 1);
    wood([408,42,560,22,577,50,560,64,480,90,440,88], .35, 1);
    wood([590,34,690,48,790,78,868,102,870,132,800,136,700,110,590,74], .35, .95);
    wood([835,142,930,142,938,161,880,171,835,166], .3, .75);
    wood([478,103,590,106,592,124,540,137,480,121], .2, .8);
    wood([458,141,525,141,522,163,480,167], .2, .8);
    wood([667,120,730,120,730,139,682,142], .2, .7);
    wood([752,163,832,163,835,191,780,194], .25, .85);
    wood([850,186,915,186,918,204,880,209], .2, .7);
    wood([963,167,1018,167,1016,191,980,195], .2, .7);
    wood([-10,112,60,108,130,128,240,133,340,167,450,187,560,197,640,215,647,262,618,280,540,285,440,287,360,264,250,257,190,218,110,188,70,168,-10,170], .36, 1.05);
    wood([560,190,650,188,662,216,610,222], .3, .8);
    wood([-10,218,90,218,103,242,62,264,-10,296], .25, 1.1);
    mend(938, 283, 92, 50); mend(1082, 252, 82, 46); mend(1186, 285, 74, 32);
    lone(.42, [868,294,26], [880,288,40], [897,284,46], [916,282,42], [935,281,38], [952,282,34], [970,285,50], [990,286,56], [1010,286,52], [1030,284,48], [1044,281,40]);
    lone(.4, [958,316,38], [976,324,48], [998,322,44], [1014,320,36]);
    lone(.42, [1092,291,40], [1108,295,48], [1126,293,38], [1142,294,30]);
    lone(.44, [1172,279,28], [1186,281,34], [1204,282,40], [1224,281,42], [1238,280,32], [1206,308,34], [1224,311,44], [1242,308,30], [1258,299,40], [1276,304,52]);
  }
  // The ivy on the left roofs gives way to a tree in front of them, its foot behind nearer crowns.
  ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fill(new Path2D(solid)); ctx.restore();
  if (!tall) {
    copy(2, 138, 26, 42, 28, 34); mend(86, 137, 23, 12);
    broadleaf(46, 184, 66, .04); broadleaf(30, 186, 44, .04);
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fill(new Path2D('M63.5 153.5 H180 V230 H50Z')); ctx.restore();
    lone(.4, [871,136,17], [878,138,20], [886,137,18], [891,137,15]);
  }
  const result = document.createElement('canvas');
  result.width = canvas.width; result.height = canvas.height;
  const c = result.getContext('2d'); c.filter = 'blur('+(tall ? .8 : .5)+'px)';
  c.drawImage(canvas, 0, 0);
  return result.toDataURL('image/webp', .8).split(',')[1];
}

const dir = mkdtempSync(join(tmpdir(),'woods-'));
try {
  for (const tall of [false,true]) {
    const out = execFileSync('node',['tools/screen.mjs',join(dir,'render.jpg'),'screen=title',960,600,'js:('+woodland+')('+tall+')'],{encoding:'utf8',maxBuffer:3000000});
    writeFileSync('public/map/street_hills'+(tall?'_tall':'')+'.webp',Buffer.from(JSON.parse(out.split('\n')[0]),'base64'));
  }
} finally { rmSync(dir,{recursive:true,force:true}); }
