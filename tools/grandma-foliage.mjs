// Regenerate both Grandma's House views with Vite running. BASE overrides localhost:5188.
// Each camera sees the branches through the same opening behind the house as the original trees.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

async function render(T, tall) {
  const [w, h] = tall ? [675, 1200] : [1600, 900];
  const picture = new Image(); picture.src = '/map/grandma' + (tall ? '_tall' : '') + '.webp'; await picture.decode();
  const scene = new T.Scene(), camera = new T.OrthographicCamera(0, w, h, 0, 1, 1600);
  camera.position.z = 800;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(w * 3, h * 3);
  const positions = [], colors = [], faces = [];
  const V = (x,y,z) => new T.Vector3(x,y,z);
  const C = hex => new T.Color(hex);
  const sun = V(-.68,-.62,.37).normalize(), tau = Math.PI * 2;
  let seed = 1264;
  const rand = (lo = 0, hi = 1) => lo + T.MathUtils.seededRandom(seed++) * (hi - lo);
  const vertex = (p,c) => {positions.push(p.x,h-p.y,p.z); colors.push(c.r,c.g,c.b);};
  // Gently twisting tapered wood, with long ridges and scattered sun flecks.
  function limb(a,b,ra,rb) {
    if(ra>4)return trunk(a,b,ra,rb);
    // Bury the cut ends within the next limb at a joint.
    const extension=b.clone().sub(a).normalize();
    a=a.clone().addScaledVector(extension,-.38*ra);
    b=b.clone().addScaledVector(extension,.36*rb);
    const steps=Math.max(3,Math.ceil(a.distanceTo(b)/6)), sides=6;
    const axis=b.clone().sub(a).normalize(), side=V(-axis.y,axis.x,0).normalize(), front=axis.clone().cross(side);
    const start=positions.length/3, ridges=Array.from({length:sides},()=>rand(.62,1.23));
    for(let j=0;j<=steps;j++){
      const t=j/steps, r=ra+(rb-ra)*t, base=a.clone().lerp(b,t);
      for(let k=0;k<sides;k++){
        const angle=k*tau/sides+.09*Math.sin(j*.8);
        const normal=side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(front,Math.sin(angle));
        const pt=base.clone().addScaledVector(normal,r*(1+.085*Math.sin(5*angle+j*.3)));
        const fleck=Math.sin(pt.y*.18+pt.x*.11)+Math.sin(pt.y*.31-pt.x*.13);
        const light=Math.max(0,normal.dot(sun))*(fleck>1?.95:.4)*Math.min(1,ra/6);
        vertex(pt,C(0x361d15).lerp(C(0xbc7741),light).multiplyScalar(ridges[k]*rand(.55,1.22)));
        if(j){
          const v=start+(j-1)*sides, u=v+k, next=v+(k+1)%sides;
          faces.push(u,next,u+sides,u+sides,next,next+sides);
        }
      }
    }
  }
  // Close wood: furrows run along it and wander a little, broken into plates.
  function trunk(a,b,ra,rb){
    const axis=b.clone().sub(a).normalize(), side=V(-axis.y,axis.x,0).normalize(), front=axis.clone().cross(side);
    a=a.clone().addScaledVector(axis,-.38*ra);b=b.clone().addScaledVector(axis,.36*rb);
    const steps=Math.ceil(a.distanceTo(b)/1.5), sides=72, start=positions.length/3;
    for(let j=0;j<=steps;j++){
      const t=j/steps, r=ra+(rb-ra)*t, base=a.clone().lerp(b,t);
      for(let k=0;k<sides;k++){
        const angle=k*tau/sides, normal=side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(front,Math.sin(angle));
        const at=base.clone().addScaledVector(normal,r), wander=1.3*Math.sin(at.y*.05+at.x*.03)+.5*Math.sin(at.y*.17+angle*2);
        const ridge=Math.sin(angle*13+wander*2.2)*.6+Math.sin(angle*23-wander*3+at.y*.06)*.4;
        const plate=Math.sin(at.y*.42+3*Math.sin(angle*5)+at.x*.1);
        const light=Math.max(0,normal.dot(sun))*(.62+.3*ridge)*Math.min(1,ra/6);
        vertex(at.addScaledVector(normal,r*.045*ridge),C(0x2f1a13).lerp(C(0xb0744a),light).multiplyScalar(.86+.24*ridge+.07*plate));
        if(j){const v=start+(j-1)*sides,u=v+k,next=v+(k+1)%sides;faces.push(u,next,u+sides,u+sides,next,next+sides);}
      }
    }
    // The leaves keep the places they had before the bark was refined.
    seed+=24*(Math.max(3,Math.ceil(a.distanceTo(b)/6))+2);
  }
  // One leaf folded about its midrib.
  function blade(base,aim,span,len,wide,tint,gold){
    const center=base.clone().addScaledVector(aim,len*.48), tip=base.clone().addScaledVector(aim,len);
    tip.y+=len*.16;
    const n=positions.length/3;
    vertex(base,tint.clone().multiplyScalar(.48));
    vertex(center.clone().addScaledVector(span,wide),tint.clone().multiplyScalar(.68));
    center.z+=len*.15;
    vertex(center,tint.clone().multiplyScalar(1.24));
    center.z-=len*.15;
    vertex(center.clone().addScaledVector(span,-wide),tint.clone().multiplyScalar(.9));
    vertex(tip,tint.clone().lerp(C(0xffd171),gold));
    faces.push(n,n+1,n+2,n+2,n+1,n+4,n,n+2,n+3,n+3,n+2,n+4);
  }
  // A sloping twig with alternating blades folded about their midrib.
  function spray(pt,dir,size,light,tone){
    const end=pt.clone().addScaledVector(dir,size*2.35);
    for(let i=0;i<9;i++){
      const base=pt.clone().lerp(end,i/9);
      const angle=Math.atan2(dir.y,dir.x)+(i%2?1:-1)*rand(.48,1.44);
      const aim=V(Math.cos(angle),Math.sin(angle)+.47,rand(-.7,.7)).normalize();
      const span=V(-aim.y,aim.x,rand(-.9,.9)).normalize();
      const len=size*rand(.65,1.3), wide=len*rand(.18,.35);
      blade(base,aim,span,len,wide,tone.clone().multiplyScalar(light*rand(.42,1.38)),light*.1);
    }
  }
  function tuft(at,r,exposure,size){
    const tone=C(0x78a335).lerp(C(0xb7b939),rand(.02,.7));
    const shade=C(0x0e2a20).lerp(C(0x1d2d15),rand());
    const count=Math.ceil(1.45*r*r/(size*size));
    for(let i=0;i<count;i++){
      const a=rand(0,tau), t=Math.sqrt(rand());
      const axis=V(t*Math.cos(a),t*Math.sin(a),Math.sqrt(1-t*t));
      const pos=at.clone().addScaledVector(axis,r*rand(.68,1.15));
      pos.y=at.y+(pos.y-at.y)*.64;
      const f=Math.max(0,axis.dot(sun)+rand(-.18,.22));
      const k=exposure*(.1+.9*f*f);
      const col=shade.clone().lerp(tone,Math.min(1,k));
      spray(pos,V(axis.x,axis.y+.5,axis.z).normalize(),size,rand(.59,1.18),col);
    }
  }
  // Every clump has a stem. Leaning sprays near the tips form the broken outer contour.
  function fan(start,to,r,light,size) {
    const dir=to.clone().sub(start).normalize();
    const fork=start.clone().lerp(to,.55).add(V(rand(-6,6),-4,0));
    limb(start,fork,r*.07,r*.038);
    for(let i=0;i<10;i++){
      const a=i*2.4, k=Math.sqrt((i+.4)/10);
      const d=V(Math.cos(a)*k,Math.sin(a)*k,Math.sqrt(1-k*k));
      const p=to.clone().addScaledVector(d,r*rand(.69,1.18));
      p.y=to.y+(p.y-to.y)*.8;
      p.addScaledVector(dir,r*rand(-.22,.22));
      limb(fork,p,r*.027,.14);
      const l=light*(.34+.85*Math.max(0,d.dot(sun)));
      tuft(p,r*rand(.37,.66),l,size);
    }
  }
  // Hand-placed leaders: x,y,z and radius. The fork angles open towards the sunlight.
  function leader(path,clusters,light=1,size=4.5){
    const nodes=path.map(([x,y,z])=>V(x,y,z));
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i-1],b=nodes[i],ra=path[i-1][3],rb=path[i][3];
      const m=a.clone().lerp(b,.52).add(V(rand(-2,2),rand(-2,2),1));
      limb(a,m,ra,(ra+rb)*.53); limb(m,b,(ra+rb)*.54,rb);
    }
    for(const [i,x,y,r,bright=1] of clusters) fan(nodes[i],V(x,y,nodes[i].z+rand(-24,18)),r,light*bright,size);
  }
  if(!tall){
    // Old tree to the left of the tower, and a cooler distant canopy seen between its branches.
    leader([[124,507,-75,6],[68,360,-82,4],[32,256,-95,2]],[[1,-12,381,64],[1,164,402,44],[2,28,308,60],[2,159,255,46],[2,63,208,55]],.43,3.9);
    leader([[130,626,0,15.5],[129,534,0,16],[124,479,0,14],[132,419,2,11],[104,370,4,9],[95,303,3,7],[58,245,4,4],[62,202,3,2]],
      [[4,29,402,39,.56],[5,142,329,24,.68],[6,-9,276,56],[7,71,135,46],[7,21,168,47]],1.12);
    leader([[126,462,6,10],[105,413,6,8],[77,382,10,6],[56,337,12,5],[5,306,15,2]],
      [[1,68,445,31,.76],[2,24,374,35],[3,68,305,39],[4,-12,242,43],[4,-20,321,37]],.95);
    leader([[129,422,8,9],[151,381,12,7],[156,346,14,6],[193,296,19,4],[203,253,23,2]],
      [[1,192,391,37,.4],[2,219,339,40],[3,163,265,36],[4,206,217,42],[4,243,253,31]],1.1);
    leader([[97,304,9,7],[102,248,12,6],[89,207,20,4],[103,167,24,2]],
      [[1,61,249,39],[1,158,202,38],[2,110,181,30],[3,135,121,31],[3,87,102,29]],1.44);
    leader([[51,251,7,4],[6,202,19,3],[-7,155,20,1]],[[1,19,217,37],[2,-20,110,51]],1.3);
    // Orchard tree beyond the conservatory.
    leader([[1303,486,-10,8],[1302,441,-10,7],[1318,398,-8,6],[1316,346,-3,4],[1295,314,1,2]],
      [[1,1362,414,28,.65],[2,1368,363,43],[3,1319,304,32],[4,1269,274,46],[4,1284,237,21]],1.3,3.8);
    leader([[1309,425,-8,5],[1278,387,-6,4],[1239,369,-2,2],[1216,322,1,1]],
      [[1,1259,387,36],[1,1285,345,21],[2,1209,398,44],[2,1171,353,28],[3,1209,301,32]],1.36,3.9);
    leader([[1318,370,2,4],[1350,338,5,3],[1359,292,7,1]],[[1,1417,314,36],[2,1363,257,36],[2,1334,282,20]],1.1,3.8);
    // Right border. Backlit with a few warm branches trailing into the open sky.
    leader([[1492,526,-40,8],[1467,402,-40,7],[1433,328,-35,5],[1450,279,-34,2]],
      [[1,1425,432,43],[2,1427,358,43],[2,1484,285,46],[3,1429,251,37],[3,1448,209,26]],.83,4.2);
    leader([[1624,583,2,18],[1603,491,1,14],[1558,403,6,11],[1563,332,8,9],[1538,267,9,7],[1547,215,11,3]],
      [[1,1590,455,53,.5],[2,1497,409,39],[3,1520,332,30],[3,1615,306,53],[4,1490,247,35],[5,1497,169,47],[5,1586,172,46]],1.2);
    leader([[1557,405,10,8],[1503,380,12,6],[1467,334,14,4],[1442,314,17,2]],
      [[1,1466,381,33],[2,1512,294,39],[3,1416,302,38],[3,1426,264,26]],1.18);
    leader([[1566,345,16,6],[1600,263,22,4],[1588,181,25,2]],
      [[1,1561,232,56],[1,1614,221,43],[2,1543,123,46],[2,1616,116,53]],1.5);
    leader([[497,379,1,6],[495,330,4,2]],[[1,517,307,37],[1,476,344,41]],.77,3.8);
  } else {
    leader([[676,559,4,11],[655,510,7,8],[662,438,10,6],[634,386,14,3],[647,333,18,2]],
      [[1,691,459,42,.6],[2,620,456,39],[2,690,388,39],[3,603,381,40],[4,635,307,33],[4,675,289,30]],1.14,3.8);
    leader([[0,560,0,10],[14,502,0,7],[0,446,4,3]],[[1,-11,483,43],[2,37,434,35],[2,7,381,35]],1.21,3.5);
    leader([[371,561,0,10],[354,446,0,4]],[[1,369,453,42],[1,359,387,29]],.75,3.5);
  }
  // A clipped hedge that has grown out a little: overlapping bosses of leaves around dark recesses.
  function hedge(x0,x1,top,bottom,z,light){
    const crown=x=>top+4.5*Math.sin(.047*x+1)+3*Math.sin(.113*x)+1.5*Math.sin(.31*x);
    const inside=C(0x0a1812), bosses=[];
    // The unlit inside, seen wherever the leaves part.
    for(let x=x0;x<x1;x+=6){
      const n=positions.length/3;
      for(const px of [x,x+6]) for(const py of [crown(px)+21,bottom]) vertex(V(px,py,z-14),inside);
      faces.push(n,n+1,n+2,n+2,n+1,n+3);
    }
    const boss=(x,y,r)=>bosses.push({x,y:y+crown(x)-top,r,lift:rand(-9,9),size:rand(4.8,8.2),
      tone:C(0x5f9132).lerp(C(0xb3b83c),rand(0,.8)),bright:rand(.7,1.25)});
    for(let x=x0;x<x1+12;x+=15) boss(x+rand(-6,6),top+rand(6,16),rand(12,20));
    for(let x=x0;x<x1+12;x+=22) boss(x+rand(-8,8),top+rand(18,26),rand(14,21));
    for(let y=top+26;y<bottom+14;y+=22) for(let x=x0;x<x1+16;x+=30) boss(x+rand(-13,13),y+rand(-8,8),rand(17,29));
    const height=(b,x,y)=>{const d=((x-b.x)**2+(y-b.y)**2)/(b.r*b.r);return d<1?b.lift+b.r*.85*Math.sqrt(1-d):-20;};
    for(const b of bosses){
      const count=Math.ceil(12*b.r*b.r/(b.size*b.size));
      for(let i=0;i<count;i++){
        const a=rand(0,tau), t=Math.sqrt(rand()), axis=V(t*Math.cos(a),t*Math.sin(a),Math.sqrt(1-t*t));
        const x=b.x+axis.x*b.r*1.08, y=b.y+axis.y*b.r*1.08, own=b.lift+b.r*.85*axis.z;
        const buried=Math.max(0,...bosses.map(o=>o===b?0:height(o,x,y)-own));
        if(buried>9) continue;
        const depth=Math.max(0,y-crown(x)), open=(1-buried/11)*(.3+.75*axis.z**.7);
        const sunlit=Math.max(0,axis.dot(sun)+rand(-.12,.2));
        const k=light*b.bright*open*(.1+1.5*sunlit*sunlit)*(.24+.76*Math.exp(-depth/50))*Math.min(1,.2+Math.max(0,bottom-y)/38);
        const angle=Math.atan2(axis.y+.35,axis.x)+rand(-1.1,1.1);
        const aim=V(Math.cos(angle),Math.sin(angle)+.3,rand(-.3,.7)).normalize();
        const span=V(-aim.y,aim.x,rand(-.8,.8)).normalize(), len=b.size*rand(.75,1.35);
        blade(V(x,y,z+own+rand(-1,2)),aim,span,len,len*rand(.24,.38),
          C(0x10271b).lerp(b.tone,Math.min(1,k)).multiplyScalar(rand(.7,1.25)*Math.min(1,.45+Math.max(0,bottom-y)/45)),k*.12);
      }
    }
    // This summer's shoots, not yet clipped.
    for(let x=x0;x<x1;x+=rand(5,19)){
      const size=rand(2.6,4.6);
      const foot=V(x,crown(x)+rand(8,13),z+rand(-6,12)), up=V(rand(-.55,.4),-1,.1).normalize();
      limb(foot.clone().addScaledVector(up,-9),foot.clone().addScaledVector(up,size*2.3),.55,.25);
      spray(foot,up,size,rand(.8,1.1)*Math.min(1,light*1.15),
        C(0x6f9a35).lerp(C(0xb9bb45),rand()));
    }
  }
  if(tall) {
    hedge(-18,49,547,650,72,.83); hedge(592,695,537,650,72,.91); hedge(336,376,543,590,40,.8);
    leader([[672,429,-16,4],[702,333,-20,2]],[[1,675,365,29],[1,640,340,22]],.64,3.7);
  } else {
    hedge(-16,216,489,622,-49,.9);
    hedge(1361,1628,489,622,70,.72);
    leader([[1426,432,-58,4],[1391,387,-56,2]],[[0,1412,450,31],[1,1389,413,26]],.53,3.8);
    // The lower boughs between the tower and the roof, and the shrub at the other eave.
    leader([[488,446,-30,5],[484,402,-28,4],[474,362,-26,2]],[[0,470,412,15,.8],[1,461,388,15],[1,492,372,15],[2,480,358,15]],.95,4.3);
    leader([[1112,500,-30,4],[1115,455,-28,3],[1124,418,-26,1.5]],[[0,1101,468,15],[1,1106,450,14],[1,1133,440,14],[2,1118,411,13],[2,1131,417,11]],1.05,4.2);
  }
  const g=new T.BufferGeometry();
  g.setIndex(faces); g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  scene.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  renderer.render(scene,camera);
  const canvas=document.createElement('canvas');
  canvas.width=w*1.6; canvas.height=h*1.6;
  const ctx=canvas.getContext('2d');ctx.scale(1.6,1.6);
  ctx.imageSmoothingQuality='high';
  function mask(points){
    ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.closePath();ctx.clip();
  }
  // Everything in front of the garden: walls, roofs, iron finials and the lantern.
  const lamp=[[1508.7,617],[1508.7,519.5],[1530,519.5],[1530,516.5],[1508.7,516.5],[1508.7,497],[1513,491],[1516.5,461.5],[1524,461.5],[1506,434],[1504,434],[1486,461.5],[1493,461.5],[1495.5,491],[1500.3,497],[1500.3,516.5],[1479,516.5],[1479,519.5],[1500.3,519.5],[1500.3,617]];
  const garden=tall
    ? [[0,0],[675,0],[675,646],[610,646],[610,576],[596.8,564],[596.8,493],[606,491],[606,487],[590,484],[590,278],[610,262],[483,108],[353,260],[374,277],[374,485],[357,487],[357,492],[369,492],[369,545],[339.8,567],[339.8,380],[359.5,401],[362.5,389],[369,390],[372,377],[191,155],[16,378],[48.7,394],[48.7,627],[42,627],[38.5,638],[41,646],[0,646]]
    : [[0,0],[1600,0],[1600,617],...lamp,[1386.5,617],[1386.5,513],[1376,512],[1350,493],[1306,463.5],[1282,447.5],[1280,443],[1150,442.5],[1143,446],[1091,482],[1091,441],[1098,444],[1112,442],[1117,447],[1127,448],[1129,436],[1122,431],[1121,423],[1110,411],[1092,393],[1078,380],[786,97],[571,302],[552,321],[537,337],[520,352],[500,369.5],[480,392],[460,411],[450.5,422],[450.5,364],[452.5,359],[452.5,351],[463,351],[463,339],[473,336],[475,328],[329,141],[183,328],[181,343],[206.8,351],[206.8,598],[186,602],[176,607],[175,612],[180,617],[0,617]];
  // The evening sky behind the old trees: what is seen of it in the picture, spread smoothly into the rest.
  function sky(){
    const W=w/4,H=tall?152:136,c=document.createElement('canvas');c.width=Math.ceil(W);c.height=H;
    const x=c.getContext('2d'),row=c.width;
    x.save();x.scale(.25,.25);x.beginPath();for(const p of garden)x.lineTo(...p);x.clip();x.imageSmoothingQuality='high';x.drawImage(picture,0,0,w,h);x.restore();
    const d=x.getImageData(0,0,row,H),p=d.data,old=p.slice(),clear=new Uint8Array(row*H);
    for(let i=0;i<row*H;i++){const [r,g,b,a]=old.subarray(4*i,4*i+4);clear[i]=a>250&&r>120&&r>=g-6&&b>90&&r-b<115;}
    // The corners of the picture are darker.
    const edge=u=>1-.24*Math.abs(2*u/row-1)**4;
    let last;
    for(let v=0;v<H;v++){
      const seen=[];
      for(let u=0;u<row;u++){
        let ok=1;for(let j=-1;j<2;j++)for(let k=-1;k<2;k++)if(u+k>=0&&u+k<row)ok&=clear[(v+j)*row+u+k]??1;
        if(ok)seen.push([u,...[0,1,2].map(q=>old[4*(v*row+u)+q]/edge(u))]);
      }
      if(seen.length>3)last=seen;
      if(!last)continue;
      for(let u=0;u<row;u++){
        const sum=[0,0,0];let all=0;
        for(const [k,...rgb] of last){const f=1/((k-u)**2+3);all+=f;rgb.forEach((value,q)=>sum[q]+=f*value);}
        for(let q=0;q<3;q++)p[4*(v*row+u)+q]=sum[q]/all*edge(u);
        p[4*(v*row+u)+3]=255;
      }
    }
    x.putImageData(d,0,0);
    // Rows without any clear sky borrow from others: soften the steps between them.
    const soft=document.createElement('canvas');soft.width=w;soft.height=h;
    const g=soft.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,row*4,H*4);g.filter='blur(5px)';g.drawImage(c,0,0,row*4,H*4);
    return soft;
  }
  const evening=sky();
  for(const patch of tall
    ? [[[0,400],[50,400],[50,570],[0,570]],[[588,376],[675,368],[675,566],[588,566]],[[338,376],[374,376],[374,567],[338,567]]]
    : [[[0,116],[79,133],[112,180],[196,172],[253,231],[182,328],[182,342],[206,354],[206,501],[0,501]],
       [[449,309],[555,309],[555,425],[449,425]],[[1066,366],[1150,366],[1150,484],[1090,484]],
       [[1144,336],[1214,322],[1274,279],[1356,304],[1417,230],[1495,227],[1522,170],[1600,161],[1600,505],[1386,520],[1300,520],[1144,452]]]){
    ctx.save();mask(garden);mask(patch);ctx.drawImage(evening,0,0,w,h);ctx.restore();
  }
  ctx.save();mask(garden);
  ctx.drawImage(renderer.domElement,0,0,w,h);
  ctx.restore();renderer.dispose();
  if(!tall){
    // The cresting of the greenhouse is too fine to trace: its pale iron is cut out by colour.
    const [x,y,cw,ch]=[1136,404,150,42].map(v=>v*1.6), c=document.createElement('canvas');c.width=cw;c.height=ch;
    const g=c.getContext('2d');g.drawImage(picture,x,y,cw,ch,0,0,cw,ch);
    const d=g.getImageData(0,0,cw,ch),p=d.data,step=T.MathUtils.smoothstep;
    for(let i=0;i<p.length;i+=4)p[i+3]=255*step(Math.min(p[i],p[i+1],p[i+2]),55,105)*(1-step(p[i]-p[i+2],50,72));
    g.putImageData(d,0,0);
    ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='destination-out';ctx.drawImage(c,x,y);
  }
  return canvas.toDataURL('image/webp',.86).split(',')[1];
}

const work=mkdtempSync(join(tmpdir(),'grandma-trees-'));
try {
  for(const tall of [false,true]){
    const js=`import('/node_modules/three/build/three.module.js').then(T => (${render})(T, ${tall}))`;
    const out=execFileSync('node',['tools/screen.mjs',join(work,'view.jpg'),'screen=street',1280,720,'js:'+js],{encoding:'utf8',maxBuffer:5000000});
    const file='public/map/grandma_leaves'+(tall?'_tall':'')+'.webp';
    writeFileSync(file,Buffer.from(JSON.parse(out.split('\n')[0]),'base64'));
    console.log(file);
  }
} finally {rmSync(work,{recursive:true,force:true});}
