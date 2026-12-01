import * as THREE from 'three';

// Shared visual grammar from the supplied circular seals and object cards:
// broken concentric tracks, stepped marks, clipped corners and small nodes.
// New marks are authored designs, not recovered illegible anime lettering.
const TAU=Math.PI*2;
function arc(x,r,a,b,width=2,alpha=.7){
  x.globalAlpha=alpha;x.lineWidth=width;x.beginPath();x.arc(0,0,r,a,b);x.stroke();
}
function path(x,points,width=3,alpha=.8,close=false){
  x.globalAlpha=alpha;x.lineWidth=width;x.beginPath();
  points.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));
  if(close)x.closePath();x.stroke();
}
function node(x,a,b,size=7){x.globalAlpha=.85;x.fillRect(a-size/2,b-size/2,size,size);}
function ticks(x,r,count,start=0,end=TAU){
  for(let i=0;i<count;i++){
    const a=start+(end-start)*i/count,major=i%4===0;
    path(x,[[Math.cos(a)*r,Math.sin(a)*r],[Math.cos(a)*(r+(major?12:5)),Math.sin(a)*(r+(major?12:5))]],major?2:1,.45);
  }
}
export function drawNewInstrument(x,kind){
  x.strokeStyle='#75c7e7';x.fillStyle='#b4f4f2';
  if(kind===6){ // Register / code cells inside opposing square brackets.
    arc(x,221,.18,5.85,1,.55);arc(x,204,3.45,5.2,4,.7);arc(x,184,.4,2.2,2,.6);ticks(x,212,36,.45,2.8);
    path(x,[[-77,-62],[-111,-62],[-111,62],[-77,62]],7,.95);
    path(x,[[77,-62],[111,-62],[111,62],[77,62]],7,.95);
    path(x,[[-75,-83],[17,-83],[28,-94],[74,-94]],2,.65);
    path(x,[[-75,85],[41,85]],2,.6);node(x,60,85,6);node(x,74,85,6);
    // The shader writes and clocks the seven-column register in this opening.
    for(let row=0;row<3;row++)for(let col=0;col<7;col++){
      x.globalAlpha=.22;x.lineWidth=1;x.strokeRect(-70+col*21,-41+row*27,14,16);
    }
    x.globalAlpha=.6;x.font='13px Consolas';x.fillText('0xA7 : EXEC',-69,116);
  }else if(kind===7){ // Gate / clipped seal; negative space instead of a badge copy.
    path(x,[[-127,-137],[94,-137],[127,-104],[127,104],[94,137],[-127,137]],2,.65,true);
    path(x,[[-113,-123],[-84,-123]],5,.85);path(x,[[84,123],[113,123]],5,.85);
    path(x,[[-65,58],[-65,-58],[-15,-58],[-15,-17],[34,-17],[34,58]],9,.95);
    path(x,[[62,-58],[62,25],[85,25]],6,.85);path(x,[[-35,78],[78,78]],2,.65);
    arc(x,211,3.5,4.9,1,.45);arc(x,211,.35,1.4,2,.65);
    for(let j=0;j<5;j++)node(x,-100,65+j*10,3);
  }else if(kind===8){ // Relay / three-node constellation inside an open orbit.
    arc(x,205,.2,5.75,1.5,.6);arc(x,177,1.1,3.7,2,.55);
    path(x,[[0,-90],[-81,51],[81,51],[0,-90]],2,.75);
    for(const [a,b] of [[0,-90],[-81,51],[81,51]]){
      x.save();x.translate(a,b);arc(x,23,0,TAU,3,.9);node(x,0,0,8);x.restore();
    }
    path(x,[[0,-60],[0,-4],[-52,33]],2,.65);path(x,[[0,-4],[52,33]],2,.65);
    arc(x,36,0,TAU,1,.4);node(x,0,-4,9);
  }else if(kind===9){ // Trace / clipped circuit card, no arbitrary pseudo-text.
    path(x,[[-194,-93],[158,-93],[188,-63],[188,91],[-164,91],[-194,61]],2,.65,true);
    path(x,[[-184,-105],[105,-105]],2,.45);path(x,[[-151,104],[178,104]],1,.4);
    path(x,[[-151,35],[-99,35],[-99,-31],[-34,-31],[-34,5],[37,5],[37,-51],[130,-51]],4,.9);
    path(x,[[-151,58],[-70,58],[-70,30],[71,30],[71,59],[151,59]],2,.5);
    for(const [a,b] of [[-151,35],[-34,-31],[37,5],[130,-51]])node(x,a,b,8);
    for(let i=0;i<7;i++){x.globalAlpha=.35+i*.04;x.fillRect(76+i*10,-22,4,16+i%3*7);}
  }else if(kind===10){ // Iris / a quiet radial seal with six separated vanes.
    arc(x,214,0,TAU,1,.5);arc(x,193,.3,3.6,2,.55);ticks(x,200,48);
    for(let i=0;i<6;i++){
      x.save();x.rotate(i*TAU/6);
      path(x,[[51,-18],[97,-18],[124,4],[151,4]],3,.8);
      node(x,151,4,5);x.restore();
    }
    path(x,Array.from({length:6},(_,i)=>[Math.cos(i*TAU/6)*35,Math.sin(i*TAU/6)*35]),3,.85,true);
  }
  x.globalAlpha=1;
}

export function instrumentMotionTexture(kind){
  const c=document.createElement('canvas');c.width=c.height=512;
  const x=c.getContext('2d');x.translate(256,256);x.strokeStyle='#ffffff';x.fillStyle='#ffffff';
  if(kind===4||kind===9){
    // Small moving data packets, clipped to their card by the fragment shader.
    for(const [a,b,w] of [[-145,-51,18],[-51,5,12],[53,35,22],[126,59,8]]){
      x.globalAlpha=.9;x.fillRect(a,b-2,w,4);
      x.globalAlpha=.3;x.fillRect(a-20,b-1,20,2);
    }
  }else if(kind===2){
    x.translate(0,-70);arc(x,166,.4,.8,4,.9);arc(x,166,2.8,3.0,2,.55);
  }else{
    const start=kind*.47;
    arc(x,201,start,start+.38,4,.95);
    arc(x,201,start+2.2,start+2.38,2,.6);
    for(let i=0;i<3;i++)node(x,Math.cos(start-i*.075)*201,Math.sin(start-i*.075)*201,i?3:6);
    if(kind===10||kind===5){
      arc(x,kind===5?147:112,1.2,2.0,3,.75);
      arc(x,kind===5?147:112,3.7,4.1,2,.45);
    }
    if(kind===8){node(x,0,-90,11);arc(x,68,.1,.5,2,.65);}
  }
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.NoColorSpace;
  return texture;
}
