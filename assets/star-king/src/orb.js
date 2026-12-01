import * as THREE from 'three';
import {drawNewInstrument,instrumentMotionTexture} from './instrument-art.js';

// Reconstructed from the source: a moving particulate interior, a stable dotted
// outer envelope, curved instruments, and a small luminous core. No video texture.
const TAU = Math.PI * 2;
function seeded(seed=220200){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const rand=seeded();
const noiseGLSL=`
float hash3(vec3 p){p=fract(p*.3183099+vec3(.17,.31,.73));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return noise3(p)*.62+noise3(p*2.13+7.2)*.26+noise3(p*4.23-1.3)*.12;}
`;
export class Fluctlight {
  constructor(canvas){
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.renderer.setClearColor(0x000000,0);
    this.scene=new THREE.Scene();
    this.camera=new THREE.OrthographicCamera(-3.1,3.1,1.75,-1.75,.1,40);
    this.camera.position.set(0,0,8);
    this.root=new THREE.Group();this.scene.add(this.root);
    this.rotationAxis=new THREE.Vector3(0,1,0);
    // The inner diagonal is a visual tuning choice following the user's
    // observation; transparent overlapping source tracks do not uniquely fix it.
    this.innerAxis=new THREE.Vector3(-.65,.76,.08).normalize();
    this.instrumentWorld=new THREE.Vector3();
    this.outerResponse=new THREE.Group();this.root.add(this.outerResponse);
    this.field=new THREE.Group();this.scene.add(this.field);
    this.uniforms={uTime:{value:0},uEnergy:{value:0},uAppear:{value:0},uPixel:{value:1},uGlow:{value:1},uReduced:{value:0}};
    this.makeParticles();this.makeShell();this.makeRim();this.makeCore();this.makeInstruments();
    this.resize();
  }
  makeParticles(){
    const positions=[],seeds=[],colors=[];
    const push=(x,y,z,size,brightness)=>{
      positions.push(x,y,z);seeds.push(rand(),size,brightness,rand());
      const tint=rand();colors.push(.18+tint*.22,.64+tint*.34,.86+tint*.14);
    };
    // Individual dots on a thin, uneven spherical skin.
    for(let i=0;i<15500;i++){
      const y=rand()*2-1,a=rand()*TAU,r=.88+rand()*.15,rr=Math.sqrt(1-y*y);
      push(Math.cos(a)*rr*r,y*r,Math.sin(a)*rr*r,.65+rand()*1.5,.26+rand()*.59);
    }
    // Correlated short trajectories create the flecks and woven filaments visible
    // in close-up, instead of an evenly filled solid ball.
    for(let k=0;k<380;k++){
      const a=rand()*TAU,b=Math.acos(rand()*2-1),phase=rand()*TAU,rad=.63+rand()*.36;
      const length=.07+rand()*.24;
      for(let j=0;j<64;j++){
        const s=j/63,az=a+s*length,pol=b+Math.sin(s*5+phase)*.075;
        const r=rad+Math.sin(s*8+phase)*.025+(rand()-.5)*.012;
        push(Math.sin(pol)*Math.cos(az)*r,Math.cos(pol)*r,Math.sin(pol)*Math.sin(az)*r,.6+rand()*.7,.19+rand()*.38);
      }
    }
    // The new macro shot (line-17, about 36–39 s) resolves angular branching
    // threads rather than uniformly smooth radial spokes.
    for(let k=0;k<170;k++){
      let p=new THREE.Vector3(rand()*2-1,rand()*2-1,rand()*2-1).normalize().multiplyScalar(.25+rand()*.72);
      let direction=new THREE.Vector3(rand()-.5,rand()-.5,rand()-.5).normalize();
      for(let segment=0;segment<5;segment++){
        direction.add(new THREE.Vector3(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(.9)).normalize();
        const next=p.clone().addScaledVector(direction,.025+rand()*.095);
        if(next.length()>1)next.setLength(.99);
        for(let j=0;j<9;j++){const q=p.clone().lerp(next,j/9);push(q.x,q.y,q.z,.55+rand()*.35,.18+rand()*.2);}
        p=next;
      }
    }
    // Volumetric tendrils converge on the central light; they are not a surface mesh.
    for(let k=0;k<85;k++){
      const a=rand()*TAU,b=Math.acos(rand()*2-1),phase=rand()*TAU;
      for(let j=0;j<72;j++){
        const s=j/72,r=.18+s*.72,az=a+Math.sin(s*8+phase)*.26,pol=b+Math.sin(s*11+phase)*.12;
        push(Math.sin(pol)*Math.cos(az)*r,Math.cos(pol)*r,Math.sin(pol)*Math.sin(az)*r,.8+rand()*1.0,.14+rand()*.35);
      }
    }
    // Sparse warm points are visible in the macro reference. At the full-screen
    // scale they remain a secondary accent, not large orange lens flares.
    for(let i=0;i<62;i++){
      const y=rand()*2-1,a=rand()*TAU,r=.5+rand()*.48,rr=Math.sqrt(1-y*y);
      push(Math.cos(a)*rr*r,y*r,Math.sin(a)*rr*r,1.0+rand()*.8,.23+rand()*.2);
      const at=colors.length-3;colors[at]=1;colors[at+1]=.39+rand()*.23;colors[at+2]=.12+rand()*.2;
    }
    this.particleCount=positions.length/3;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('aSeed',new THREE.Float32BufferAttribute(seeds,4));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const material=new THREE.ShaderMaterial({uniforms:this.uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexColors:true,
      vertexShader:`${noiseGLSL}
      attribute vec4 aSeed;
      uniform float uTime,uEnergy,uAppear,uPixel,uReduced;
      varying vec3 vColor;varying float vAlpha;
      void main(){
        vec3 n=normalize(position);float r=length(position),t=uTime;
        float rough=fbm(n*4.1+vec3(t*.6,-t*.37,t*.23));
        float lobes=sin(n.x*7.+t*3.1)*cos(n.y*6.2-t*2.3)*sin(n.z*5.3+t*1.7);
        float warp=(rough-.5)*(.045+uEnergy*.63)+lobes*uEnergy*.09;
        vec3 p=n*(r+warp*(.3+r*.7));
        p+=vec3(sin(p.y*11.+t*.8),sin(p.z*10.-t*.7),cos(p.x*9.+t*.6))*.014*(1.-uReduced*.8);
        p*=1.+pow(1.-uAppear,2.)*(.55+aSeed.w*.8);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=max(.7,aSeed.y*uPixel*(1.+uEnergy*.12));
        float emergence=smoothstep(aSeed.x*.8,aSeed.x*.8+.2,uAppear);
        float depth=.22+.78*smoothstep(-1.1,1.1,mv.z+8.);
        float coreTransmission=.18+.82*smoothstep(.15,.55,length(mv.xy));
        // Coherent translucent regions keep threads readable without making
        // every fleck equally bright. The pattern travels with the inner field.
        float transmission=.38+.85*smoothstep(.32,.68,fbm(position*5.3));
        vAlpha=transmission*coreTransmission*(.12+.88*smoothstep(.12,.42,r))*emergence*aSeed.z*depth*(.82+.18*sin(t*1.4+aSeed.w*45.));
        vColor=color;
      }`,
      fragmentShader:`uniform float uGlow,uEnergy;varying vec3 vColor;varying float vAlpha;
      void main(){vec2 q=gl_PointCoord-.5;float d=length(q);if(d>.5)discard;
      float light=exp(-d*d*12.)*(1.-smoothstep(.32,.5,d));gl_FragColor=vec4(vColor*(1.12+uEnergy*.15),vAlpha*light*uGlow*2.4);}`});
    this.points=new THREE.Points(geometry,material);this.field.add(this.points);
    // A low-energy soft footprint around the same live particles supplies optical
    // scatter without turning the sphere into a uniform opaque disk.
    const glowMaterial=material.clone();glowMaterial.uniforms=this.uniforms;
    glowMaterial.vertexShader=material.vertexShader.replace('gl_PointSize=max(.7,aSeed.y*uPixel*(1.+uEnergy*.12));','gl_PointSize=max(2.,aSeed.y*uPixel*3.5);');
    glowMaterial.fragmentShader=material.fragmentShader.replace('exp(-d*d*12.)','exp(-d*d*20.)').replace('uGlow*2.4','uGlow*.32');
    this.field.add(new THREE.Points(geometry,glowMaterial));
  }
  makeShell(){
    const positions=[],colors=[];
    for(let j=1;j<65;j++){
      const b=j/65*Math.PI,ct=Math.round(Math.sin(b)*114);
      for(let i=0;i<ct;i++){
        const a=i/ct*TAU;positions.push(Math.sin(b)*Math.cos(a)*1.26,Math.cos(b)*1.26,Math.sin(b)*Math.sin(a)*1.26);
        const bright=.25+rand()*.4;colors.push(.19*bright,.45*bright,.8*bright);
      }
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    this.shellMaterial=new THREE.PointsMaterial({size:.009,vertexColors:true,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true});
    // Attenuate the far hemisphere in camera space so the transparent dotted
    // shell remains a volume as the entire assembly turns.
    this.shellMaterial.onBeforeCompile=shader=>{
      shader.vertexShader='varying float vShellDepth;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvShellDepth=.18+.82*smoothstep(-1.3,1.3,mvPosition.z+8.);');
      shader.fragmentShader='varying float vShellDepth;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vShellDepth;');
    };
    this.shell=new THREE.Points(g,this.shellMaterial);this.outerResponse.add(this.shell);
    this.shell.rotation.set(.15,0,.25);
  }
  makeRim(){
    // Reconstruct the sphere's visible contour, sampled at equal angles.
    // F0410/F0411 give roughly 7.5px spacing at a normalized 500px diameter.
    // A whole-sphere point distribution projected uneven gaps onto the rim.
    const positions=[],tips=[],sides=[],seeds=[],random=seeded(413016);
    this.rimCount=208;
    for(let i=0;i<this.rimCount;i++){
      const a=i/this.rimCount*TAU,direction=[Math.cos(a),Math.sin(a),0];
      const phase=random()*TAU,strength=.55+random()*.45;
      // Narrow screen-facing ribbons give a consistent soft width. WebGL line
      // width is commonly fixed at one pixel and made the previous rim too fine.
      for(const [tip,side] of [[0,-1],[1,-1],[0,1],[0,1],[1,-1],[1,1]]){
        positions.push(...direction);tips.push(tip);sides.push(side);seeds.push(phase,strength);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('aTip',new THREE.Float32BufferAttribute(tips,1));
    geometry.setAttribute('aSide',new THREE.Float32BufferAttribute(sides,1));
    geometry.setAttribute('aRimSeed',new THREE.Float32BufferAttribute(seeds,2));
    // Bounds include the shader's maximum radial extension.
    geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1.5);
    this.rimMaterial=new THREE.ShaderMaterial({uniforms:this.uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:`
      attribute float aTip,aSide;attribute vec2 aRimSeed;
      uniform float uTime,uEnergy,uAppear,uReduced;
      varying float vRimAlpha;varying float vTip,vSide;
      void main(){
        float angle=atan(position.y,position.x)+uTime*.025;
        vec2 radial=vec2(cos(angle),sin(angle));
        float energy=clamp(uEnergy,0.,1.2)*(1.-uReduced*.75);
        float group=.5+.5*sin(angle*3.+uTime*2.7+sin(angle*5.-uTime*1.8));
        float flicker=.55+.45*sin(uTime*10.+aRimSeed.x);
        float extent=.003+energy*(.035+.125*group)*aRimSeed.y*(.7+.3*flicker);
        // Camera-space contour follows the carrier's centre and uniform scale.
        // Sphere rotation changes the instruments, not the silhouette's radius.
        float carrierScale=length(modelViewMatrix[0].xyz);
        vec4 viewPosition=modelViewMatrix*vec4(0.,0.,0.,1.);
        vec2 tangent=vec2(-radial.y,radial.x);
        viewPosition.xy+=(radial*(1.265+aTip*extent)+tangent*aSide*.0275)*carrierScale;
        gl_Position=projectionMatrix*viewPosition;
        vRimAlpha=pow(uAppear,2.)*(.012+energy*.48)*(.4+.6*group)*aRimSeed.y;
        vTip=aTip;vSide=aSide;
      }`,
      fragmentShader:`
      uniform float uGlow;varying float vRimAlpha;varying float vTip,vSide;
      void main(){
        float taper=(.45+.55*sin(vTip*3.14159265))*(1.-vTip*.65);
        float feather=exp(-3.5*vSide*vSide)*(1.-smoothstep(.8,1.,abs(vSide)));
        gl_FragColor=vec4(.27,.38,.95,vRimAlpha*taper*feather*uGlow);
      }`});
    this.rim=new THREE.Mesh(geometry,this.rimMaterial);this.outerResponse.add(this.rim);
  }
  makeCore(){
    const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');
    const gradient=ctx.createRadialGradient(128,128,0,128,128,128);
    gradient.addColorStop(0,'rgba(192,255,227,1)');gradient.addColorStop(.14,'rgba(143,255,221,.98)');gradient.addColorStop(.3,'rgba(78,241,224,.86)');gradient.addColorStop(.48,'rgba(45,193,239,.48)');gradient.addColorStop(.72,'rgba(36,113,217,.1)');gradient.addColorStop(1,'rgba(5,35,120,0)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256);
    const texture=new THREE.CanvasTexture(c);
    this.coreMaterial=new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0});
    // Keep the luminous centre at the sphere's origin. An off-axis light in
    // the rotating group would orbit sideways while the shell turns.
    this.core=new THREE.Sprite(this.coreMaterial);this.core.scale.set(1.28,1.5,1);this.scene.add(this.core);
    this.halo=new THREE.Sprite(this.coreMaterial.clone());this.halo.scale.set(3.1,3.1,1);this.halo.position.z=-1.4;this.scene.add(this.halo);
  }
  instrumentTexture(kind){
    const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.translate(256,256);
    if(kind>=6){
      drawNewInstrument(x,kind);
      const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return texture;
    }
    x.strokeStyle='#66bde6';x.fillStyle='#79e1ef';
    // Each source instrument has its own silhouette. Reusing one busy dial
    // made the quieter upper and central instruments look alike.
    const arcs=kind===3?[[221,0,TAU,1,.6],[208,.3,5.8,2,.65],[193,.7,2.1,3,.65]]:
      kind===1?[[221,0,TAU,1,.45],[209,.2,1.35,4,.85]]:
      kind===5?[[221,0,TAU,1,.5],[208,.3,5.8,2,.6]]:[];
    for(const [radius,start,end,width,alpha] of arcs){
      x.globalAlpha=alpha;x.lineWidth=width;x.beginPath();x.arc(0,0,radius,start,end);x.stroke();
    }
    x.globalAlpha=.7;x.lineWidth=1;
    for(let i=0;i<(kind===3||kind===5?80:0);i++){const a=i/80*TAU;if(a>1.1&&a<2.8)continue;x.beginPath();x.moveTo(Math.cos(a)*201,Math.sin(a)*201);x.lineTo(Math.cos(a)*(i%5?205:212),Math.sin(a)*(i%5?205:212));x.stroke();}
    if(kind===0||kind===3){
      if(kind===3){x.globalAlpha=1;x.strokeStyle='#bdffff';x.lineWidth=9;x.beginPath();x.arc(0,0,185,-1.6,.35);x.stroke();x.lineWidth=3;x.beginPath();x.arc(0,0,174,-1.6,.35);x.stroke();}
      // F0370 resolves a bracket and stepped block mark, not an oscilloscope.
      x.globalAlpha=1;x.strokeStyle='#b4ffff';x.fillStyle='#b4ffff';x.lineWidth=9;
      x.beginPath();x.moveTo(-110,18);x.lineTo(-110,75);x.lineTo(-87,75);x.stroke();
      x.beginPath();x.moveTo(-69,17);x.lineTo(-16,17);x.lineTo(-16,43);x.lineTo(14,43);x.lineTo(14,32);x.lineTo(47,32);x.lineTo(47,61);x.lineTo(72,61);x.lineTo(72,42);x.lineTo(88,42);x.lineTo(88,81);x.lineTo(30,81);x.lineTo(30,66);x.lineTo(-37,66);x.lineTo(-37,41);x.lineTo(-51,41);x.lineTo(-51,62);x.lineTo(-69,62);x.closePath();x.fill();
    } else if(kind===1){
      // Small pale badge on the upper part of an otherwise sparse ring.
      x.globalAlpha=.85;x.fillRect(-82,-145,100,100);
      x.globalCompositeOperation='destination-out';x.globalAlpha=1;
      x.fillRect(-60,-122,52,12);x.fillRect(-60,-110,12,37);x.fillRect(-60,-85,52,12);x.fillRect(-20,-101,12,16);
      x.globalCompositeOperation='source-over';x.globalAlpha=.6;x.lineWidth=2;x.strokeRect(-89,-152,114,114);
    } else if(kind===2){
      // The upper-left feature is a pair of overlapping loops, without a label.
      x.globalAlpha=.7;x.lineWidth=2;
      x.beginPath();x.arc(0,-70,166,0,TAU);x.stroke();
      x.globalAlpha=.5;x.lineWidth=1.5;
      x.beginPath();x.arc(0,111,105,0,TAU);x.stroke();
    } else if(kind===5){
      x.globalAlpha=.75;x.lineWidth=2;
      for(const r of [147,154,168]){x.beginPath();x.arc(0,0,r,.1,5.4);x.stroke();}
      for(let i=0;i<12;i++){const a=i*TAU/12;x.save();x.rotate(a);x.fillRect(156,-2,8,4);x.restore();}
    } else {
      if(kind===4){
        x.globalAlpha=.9;x.lineWidth=2;
        for(let j=0;j<3;j++){x.beginPath();x.moveTo(-181,-91-j*13);x.lineTo(173,-91-j*13);x.stroke();}
        x.beginPath();x.moveTo(-176,-64);x.lineTo(161,-64);x.lineTo(143,107);x.lineTo(-183,107);x.closePath();x.stroke();
        for(let j=0;j<4;j++){x.beginPath();x.moveTo(-161,125+j*10);x.lineTo(110-j*19,125+j*10);x.stroke();}
      }
      x.font='italic 34px Consolas';x.fillText('F173',-75,9);
      for(let j=0;j<8;j++){x.globalAlpha=.3+rand()*.6;x.fillRect(-92,29+j*8,50+rand()*130,2);}
      x.globalAlpha=1;x.beginPath();x.moveTo(104,-20);x.lineTo(144,-20);x.lineTo(104,32);x.fill();
    }
    const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return texture;
  }
  makeInstruments(){
    this.instruments=new THREE.Group();this.outerResponse.add(this.instruments);this.instrumentMaterials=[];this.instrumentKinds=[];
    this.panelTime={value:0};
    const frontSpecs=[[-.83,-.62,.87,1.1,3],[.74,.93,.65,.87,1],[-.69,1.01,.35,.68,2],[.82,-.83,.65,.86,4],[.01,-.56,1.14,.76,5]];
    // Preserve balanced half-turn anchor positions, but give the rear hemisphere
    // five distinct authored seals instead of copies of the front artwork.
    const specs=[...frontSpecs,...frontSpecs.map(([x,y,z,s],i)=>[x,y,z,s,6+i,Math.PI])];
    for(const [x,y,z,s,kind,turn=0] of specs){
      const mat=new THREE.MeshBasicMaterial({map:this.instrumentTexture(kind),transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
      // Wrap the complete texture onto the same spherical shell, not a tangent
      // billboard. The exponential map preserves distances near each panel's
      // centre and bends both axes; every vertex lies on radius 1.275.
      const radius=1.275,geometry=new THREE.PlaneGeometry(s,s,40,40);
      const vertices=geometry.attributes.position;
      for(let j=0;j<vertices.count;j++){
        const px=vertices.getX(j),py=vertices.getY(j),distance=Math.hypot(px,py);
        const angle=distance/radius,factor=distance>0?Math.sin(angle)*radius/distance:1;
        vertices.setXYZ(j,px*factor,py*factor,radius*(Math.cos(angle)-1));
      }
      vertices.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
      const patch=new THREE.Mesh(geometry,mat);
      const normal=new THREE.Vector3(x,y,z).normalize();patch.position.copy(normal).multiplyScalar(radius);
      patch.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);patch.rotateZ(x<-.8?0:kind===0?-.25:.3);
      if(turn){
        const rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),turn);
        patch.position.applyQuaternion(rotation);patch.quaternion.premultiply(rotation);
      }
      const motion=instrumentMotionTexture(kind);
      // Fade each part of a curved panel independently as it crosses the rim.
      mat.onBeforeCompile=shader=>{
        shader.uniforms.uPanelTime=this.panelTime;
        shader.uniforms.uPanelEnergy=this.uniforms.uEnergy;
        shader.uniforms.uPanelMotion={value:motion};
        shader.uniforms.uPanelKind={value:kind};
        shader.vertexShader='varying float vPanelDepth;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvPanelDepth=.13+.87*smoothstep(-.9,.65,mvPosition.z+8.);');
        shader.fragmentShader=`varying float vPanelDepth;
          uniform float uPanelTime,uPanelEnergy,uPanelKind;
          uniform sampler2D uPanelMotion;
        `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
          vec2 p=vMapUv-.5;
          // Two working data modules; eight quiet identity/orbit markers.
          // Motion follows function, instead of adding a code strip everywhere.
          float motionAlpha=0.;
          if(uPanelKind==4.){
            vec2 movingUV=vec2(fract(vMapUv.x-floor(uPanelTime*8.)/8.*.09),vMapUv.y);
            float windowMask=smoothstep(.12,.22,vMapUv.x)*(1.-smoothstep(.78,.88,vMapUv.x));
            motionAlpha=texture2D(uPanelMotion,movingUV).a*windowMask*opacity*(.36+uPanelEnergy*.16);
          }
          if(uPanelKind==6.){
            // A short write burst followed by a readable hold, not a flicker loop.
            float phase=mod(uPanelTime,8.);
            float cycle=floor(uPanelTime/8.)*5.+floor(min(phase,2.5)*2.);
            vec2 counts=vec2(7.,3.);
            vec2 grid=(p-vec2(-.145,-.072))/vec2(.287,.158)*counts;
            vec2 cell=floor(grid),fraction=fract(grid);
            float inside=step(0.,grid.x)*step(0.,grid.y)*(1.-step(counts.x,grid.x))*(1.-step(counts.y,grid.y));
            float cellMask=smoothstep(.08,.18,fraction.x)*(1.-smoothstep(.72,.84,fraction.x))*smoothstep(.12,.22,fraction.y)*(1.-smoothstep(.68,.82,fraction.y));
            float bit=step(5.,mod(cell.x*5.+cell.y*3.+cycle*(cell.y+1.),11.));
            float cursor=1.-step(.5,abs(cell.x-mod(cycle,7.)));
            motionAlpha=opacity*inside*cellMask*(.06+.34*bit+.16*cursor);
            float scanY=mix(-.12,.16,min(phase/2.5,1.));
            float scan=(1.-smoothstep(.008,.04,abs(p.y-scanY)))*(1.-smoothstep(.15,.23,abs(p.x)));
            scan*=smoothstep(0.,.2,phase)*(1.-smoothstep(2.1,2.5,phase));
            diffuseColor.rgb*=1.+scan*.32;
          }
          float baseAlpha=diffuseColor.a;
          diffuseColor.rgb=(diffuseColor.rgb*baseAlpha+diffuse*vec3(.36,.78,.9)*motionAlpha)/max(baseAlpha+motionAlpha,.00001);
          diffuseColor.a=min(1.,baseAlpha+motionAlpha);
        `).replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vPanelDepth;');
      };
      this.instruments.add(patch);this.instrumentMaterials.push(mat);this.instrumentKinds.push(kind);
    }
  }
  resize(){
    const rect=this.renderer.domElement.parentElement.getBoundingClientRect();
    const w=rect.width,h=rect.height,portrait=w<760&&h>w*1.05,scale=portrait?w*.36/208:Math.min(w/1280,h/720),units=208*scale;
    this.renderer.setSize(w,h,false);this.camera.left=-w/(2*units);this.camera.right=w/(2*units);this.camera.top=h/(2*units);this.camera.bottom=-h/(2*units);this.camera.updateProjectionMatrix();
    this.uniforms.uPixel.value=scale*this.renderer.getPixelRatio()*1.75;
    this.designScale=scale;
  }
  render(time,energy,appearance,options){
    const u=this.uniforms;u.uTime.value=time;u.uEnergy.value=energy*options.response;u.uAppear.value=appearance;u.uGlow.value=options.glow;u.uReduced.value=options.reduced?1:0;
    this.panelTime.value=options.reduced?0:time;
    // Two independent motions: slow horizontal shell rotation and an oblique
    // inner circulation. The centred light does not inherit either transform.
    this.root.quaternion.setFromAxisAngle(this.rotationAxis,-time*.075);
    this.field.quaternion.setFromAxisAngle(this.innerAxis,time*.19);
    const response=energy*options.response*(options.reduced?.25:1);
    // Source F0409–0427 and F0450–0469 show additional outer activity during
    // speech. Keep it smaller than the interior deformation and preserve wraps.
    this.outerResponse.rotation.set(Math.sin(time*7.2)*response*.035,0,Math.sin(time*5.6+.4)*response*.024);
    this.outerResponse.scale.setScalar(1+response*.018*(.6+.4*Math.sin(time*8.3)));
    this.shellMaterial.opacity=appearance*.82;
    this.root.updateMatrixWorld(true);
    for(let i=0;i<this.instrumentMaterials.length;i++){
      this.instruments.children[i].getWorldPosition(this.instrumentWorld);
      const anchor=i%5;
      this.instrumentMaterials[i].opacity=Math.pow(appearance,1.7)*(anchor===0||anchor===4?1:.8);
      this.instrumentMaterials[i].color.setScalar((anchor===0?2.4:anchor>=3?2.65:1.85)*(i>=5?.9:1));
    }
    this.coreMaterial.opacity=Math.pow(appearance,2.8)*options.glow*.82*(1.+energy*.18);
    this.halo.material.opacity=Math.pow(appearance,3)*options.glow*(options.enhanced?.16:.07);
    this.core.scale.set(1.56+energy*.08,1.72+energy*.1,1);
    this.root.scale.setScalar(options.enhanced?1.035:1);
    this.field.scale.copy(this.root.scale);
    this.renderer.render(this.scene,this.camera);
  }
  getInfo(){return {particles:this.particleCount,drawCalls:this.renderer.info.render.calls,rotation:this.root.quaternion.toArray(),innerRotation:this.field.quaternion.toArray(),outerResponse:this.outerResponse.rotation.toArray().slice(0,3),outerScale:this.outerResponse.scale.x,corePosition:this.core.getWorldPosition(new THREE.Vector3()).toArray(),instrumentDepths:this.instruments.children.map(p=>p.getWorldPosition(new THREE.Vector3()).z),renderer:this.renderer.getContext().getParameter(this.renderer.getContext().VERSION)};}
}
