// 立体示意：仅在打开 3D 后加载。图形和标记都以 SVG viewBox 为平面坐标。
globalThis.raidRelief=(()=>{
 'use strict';
 const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
 const colors={
  building:[.64,.65,.60],floor:[.77,.73,.60],locked:[.70,.54,.74],tower:[.79,.56,.34],
  crate:[.56,.61,.61],wall:[.83,.81,.71],slab:[.59,.62,.59],structure:[.56,.60,.63],
  rock:[.52,.55,.51],trees:[.28,.46,.34],stairs:[1,.75,.27],fence:[.66,.66,.58]
 };

 // 楼板间距、建筑体量与地貌起伏仅用于读图，不参与游戏坐标或楼层判定。
 function geometry(map,data,index){
  const {width:W,height:H}=map,span=Math.max(W,H);
  const step=Math.max(span*.011,Math.hypot(...map.transform.slice(0,2))*W*.032);
  const vertices=[],surfaces=[],heights=new WeakMap();
  const ground=[1,1,1];
  function vertex(x,y,z,color,kind,u=0,v=0){
   vertices.push(x,y,z,color[0],color[1],color[2],kind,u,v)
  }
  for(const [x,y] of [[0,0],[W,0],[W,H],[0,0],[W,H],[0,H]])vertex(x,y,0,ground,0);
  function solid(points,rings,triangles,base,top,color,style,walls,rough=0){
   const coords=[],zs=[];
   let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
   for(let i=0;i<points.length;i+=2){
    const x=points[i]/100,y=points[i+1]/100;
    coords.push([x,y]);
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    zs.push(top*(1+rough*Math.sin(x*.7+y*1.3)))
   }
   if(!triangles.length)return;
   for(const i of triangles)vertex(...coords[i],zs[i],color,style);
   for(const ring of rings){
    let a=ring[ring.length-1];
    for(const b of ring){
     const [x,y]=coords[a],[xx,yy]=coords[b],vx=xx-x,vy=yy-y;
     const length=Math.hypot(vx,vy);
     if(length){
      // 朝向决定侧墙亮度，转动镜头时光源固定在地图上。
      const light=.55+(.23*vx-.25*vy)/length;
      const tint=color.map(c=>c*light),u=length/step;
      const va=(zs[a]-base)/step,vb=(zs[b]-base)/step;
      vertex(x,y,base,tint,walls,0,0);
      vertex(xx,yy,base,tint,walls,u,0);
      vertex(xx,yy,zs[b],tint,walls,u,vb);
      vertex(x,y,base,tint,walls,0,0);
      vertex(xx,yy,zs[b],tint,walls,u,vb);
      vertex(x,y,zs[a],tint,walls,0,va)
     }
     a=b
    }
   }
   surfaces.push({x0,x1,y0,y1,coords,triangles,zs,top:Math.max(...zs)})
  }
  function feature(kind,part,level){
   const [points,rings,triangles]=part;
   let area=0;
   for(let i=0;i<triangles.length;i+=3){
    const a=2*triangles[i],b=2*triangles[i+1],c=2*triangles[i+2];
    area+=Math.abs((points[b]-points[a])*(points[c+1]-points[a+1])-(points[c]-points[a])*(points[b+1]-points[a+1]))/20000
   }
   const size=Math.sqrt(area)/step;
   let height=1,style=1,walls=2,rough=0;
   switch(kind){
    case 'building':
     height=clamp(.46+size*.42,.55,2.6);
     if(['ground-zero','streets-of-tarkov'].includes(data.id))height*=1.15;
     height=Math.round(height*4)/4;walls=3;break;
    case 'tower':height=1.65;break;
    case 'floor':height=index ? .32 : 1;style=level ? 1 : 4;walls=3;break;
    case 'locked':height=index ? .36 : 1.025;style=level ? 1 : 4;break;
    case 'stairs':height=data.id==='factory' ? .19 : index ? .37 : 1.04;break;
    case 'fence':height=.19;break;
    case 'crate':height=clamp(.28+size*.32,.31,.97);break;
    case 'wall':height=.84;break;
    case 'structure':height=.35;break;
    case 'slab':height=.075;style=level ? 1 : 4;break;
    case 'rock':height=clamp(.15+size*.26,.22,2.4);rough=.29;style=5;break;
    case 'trees':height=clamp(.45+size*.2,.55,1.26);rough=.3;style=5;break
   }
   solid(points,rings,triangles,level*step,(level+height)*step,colors[kind],style,walls,rough)
  }
  const layer=data.layers[index];
  if(layer.cells){
   for(const [x,y,n] of layer.cells){
    const d=layer.cellSize*100,x0=100*x,y0=100*y;
    const x1=Math.min(W*100,x0+d),y1=Math.min(H*100,y0+d);
    const strength=n/100;
    solid([x0,y0,x1,y0,x1,y1,x0,y1],[[0,1,2,3]],[0,1,2,0,2,3],0,span*.048*strength,[.16,.37+strength*.5,.38+strength*.44],4,2)
   }
  }else{
   const draw=(l,level)=>Object.entries(l.parts).forEach(([name,parts])=>{
    for(const part of parts)feature(name,part,level)
   });
   draw(layer,0);
   // 总览只叠加实际存在的地上楼板。实验室和地下图按独立剖面显示。
   if(!index&&data.id!=='the-lab')for(let i=1;i<data.layers.length;i++){
    if(!/地下|技术层/.test(map.floors[i].name))draw(data.layers[i],i)
   }
  }

  // 让标记贴在当前可见表面。只沿竖直方向抬升，不修改原始平面坐标。
  function elevation(marker){
   if(heights.has(marker))return heights.get(marker);
   const x=marker.x*W/100,y=marker.y*H/100;
   let z=0;
   for(const {x0,x1,y0,y1,coords,triangles,zs,top} of surfaces){
    if(z>=top||x<x0||x>x1||y<y0||y>y1)continue;
    for(let i=0;i<triangles.length;i+=3){
     const a=triangles[i],b=triangles[i+1],c=triangles[i+2];
     const [ax,ay]=coords[a],[bx,by]=coords[b],[cx,cy]=coords[c];
     const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
     if(!det)continue;
     const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/det;
     const v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/det;
     if(u>=0&&v>=0&&u+v<=1){z=Math.max(z,zs[a]*u+zs[b]*v+zs[c]*(1-u-v));break}
    }
   }
   heights.set(marker,z);return z
  }
  return {vertices:new Float32Array(vertices),elevation,step}
 }

 const vertexSource=`#version 300 es
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 color;
 layout(location=2) in float surface;
 layout(location=3) in vec2 local;
 uniform vec2 atlas,viewport,center;
 uniform vec4 camera;
 uniform float scale,stepSize;
 uniform bool shadow,grid;
 out vec3 tint,world,sun;
 out vec2 uv,detail;
 flat out int material;
 void main(){
  vec3 p=position;
  if(grid){
   vec2 coord=p.xy/atlas;
   gl_Position=vec4((2.*coord-1.)*vec2(1.,-1.),.999,1.);
   vec2 r=(coord*viewport-center)/scale;
   r.y/=camera.z;
   vec2 flatPos=vec2(dot(r,camera.xy),dot(r,vec2(-camera.y,camera.x)));
   world=vec3(flatPos*36./max(atlas.x,atlas.y),0.);
   material=-1;return;
  }
  sun=vec3((p.xy+vec2(.52,.72)*p.z)/atlas,1.-p.z/(stepSize*10.));
  if(shadow){gl_Position=vec4(2.*sun-1.,1.);return;}
  vec2 d=p.xy-atlas*.5;
  vec2 q=vec2(d.x*camera.x-d.y*camera.y,d.x*camera.y+d.y*camera.x);
  vec2 pixel=center+scale*vec2(q.x,q.y*camera.z-p.z*camera.w);
  float depth=-(q.y*camera.w+p.z*camera.z)/max(atlas.x,atlas.y);
  gl_Position=vec4((2.*pixel/viewport-1.)*vec2(1.,-1.),depth,1.);
  uv=position.xy/atlas;world=position/stepSize;detail=local;
  tint=color;material=int(surface);
 }`;
 const fragmentSource=`#version 300 es
 precision highp float;
 uniform sampler2D baseMap;
 uniform highp sampler2DShadow lightMap;
 uniform bool shadow;
 in vec3 tint,world,sun;
 in vec2 uv,detail;
 flat in int material;
 out vec4 pixel;
 float grain(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
 }
 float light(){
  if(any(lessThan(sun.xy,vec2(0)))||any(greaterThan(sun.xy,vec2(1))))return 1.;
  vec2 off=vec2(.58)/vec2(textureSize(lightMap,0));
  vec3 uvz=sun-vec3(0,0,.005);
  float lit=texture(lightMap,uvz+vec3(off,0))+texture(lightMap,uvz-vec3(off,0))
           +texture(lightMap,uvz+vec3(off.x,-off.y,0))+texture(lightMap,uvz+vec3(-off.x,off.y,0));
  return .61+.0975*lit;
 }
 void main(){
  if(shadow)return;
  if(material==-1){
   vec2 d=abs(fract(world.xy+.5)-.5)/fwidth(world.xy);
   float line=1.-smoothstep(.0,.88,min(d.x,d.y));
   pixel=vec4(.41,.58,.63,.143*line);
   return;
  }
  vec3 c=tint;
  float alpha=1.;
  if(material==0||material==4){
   vec4 source=texture(baseMap,uv);
   if(material==0){
    if(source.a<.01)discard;
    c=source.rgb;
    if(c.b>c.r*1.28)c*=vec3(.80,1.22,1.28);
    else c*=vec3(1.04,1.1,1.09);
    alpha=source.a;
   }else c=mix(c,source.rgb,.45*source.a);
  }else if(material==1){
   float seam=abs(fract(world.x*3.)-.5);
   c*=1.-.16*(1.-smoothstep(.012,.05,seam))*(1.-smoothstep(.04,.16,fwidth(world.x)));
   c*=.97+.05*grain(floor(world.xy*vec2(3.,1.)));
  }else if(material==2||material==3){
   c*=.69+.31*smoothstep(0.,.33,detail.y);
   if(material==3){
    vec2 strip=abs(fract(detail*vec2(1.8,1.))-.5);
    float windows=(1.-smoothstep(.28,.36,strip.x))*(1.-smoothstep(.17,.23,strip.y));
    c=mix(c,c*.47+vec3(.02,.05,.07),windows*(1.-smoothstep(.12,.4,fwidth(detail.x))));
   }
  }else if(material==5){
   vec3 n=normalize(cross(dFdx(world),dFdy(world)));
   c*=.64+.48*abs(dot(n,normalize(vec3(-.51,-.33,.8))));
  }
  c*=.962+.076*grain(floor(world.xy*90.));
  pixel=vec4(c*light(),alpha);
 }`;

 function compile(gl,type,src){
  const shader=gl.createShader(type);
  gl.shaderSource(shader,src);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  return shader
 }

 function create(canvas,onLost){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'low-power'});
  if(!gl)throw Error('WebGL 2 不可用');
  canvas.addEventListener('webglcontextlost',onLost);
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
   const shader=compile(gl,type,src);
   gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform=name=>gl.getUniformLocation(program,name);
  const viewport=uniform('viewport'),center=uniform('center'),camera=uniform('camera'),scale=uniform('scale');
  const shadow=uniform('shadow'),grid=uniform('grid');
  const buffer=gl.createBuffer(),texture=gl.createTexture();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [index,count,offset] of [[0,3,0],[1,3,3],[2,1,6],[3,2,7]]){
   gl.enableVertexAttribArray(index);
   gl.vertexAttribPointer(index,count,gl.FLOAT,false,36,offset*4)
  }
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const maxTexture=Math.min(3072,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  // 光源固定。切换楼层时只生成一次阴影贴图，转动相机无需重算。
  const light=gl.createTexture(),target=gl.createFramebuffer(),resolution=2048;
  gl.uniform1i(uniform('lightMap'),1);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,light);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,resolution,resolution);
  for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR);
  for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,light,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.activeTexture(gl.TEXTURE0);
  let count=0,previous;
  function load(map,data,index,img){
   const {vertices,elevation,step}=geometry(map,data,index);
   const bitmap=document.createElement('canvas'),ratio=maxTexture/Math.max(map.width,map.height);
   bitmap.width=Math.round(map.width*ratio);bitmap.height=Math.round(map.height*ratio);
   bitmap.getContext('2d').drawImage(img,0,0,bitmap.width,bitmap.height);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
   gl.generateMipmap(gl.TEXTURE_2D);
   bitmap.width=bitmap.height=1;
   gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
   gl.uniform2f(uniform('atlas'),map.width,map.height);
   gl.uniform1f(uniform('stepSize'),step);
   count=vertices.length/9;previous=null;
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,target);
   gl.viewport(0,0,resolution,resolution);gl.clear(gl.DEPTH_BUFFER_BIT);
   gl.enable(gl.DEPTH_TEST);
   gl.uniform1i(shadow,1);gl.drawArrays(gl.TRIANGLES,6,count-6);
   gl.uniform1i(shadow,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.bindTexture(gl.TEXTURE_2D,light);gl.activeTexture(gl.TEXTURE0);
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('立体地图初始化失败');
   return elevation
  }
  function draw(w,h,x,y,k,axes){
   if(!w||!h||!count)return;
   const ratio=Math.min(devicePixelRatio,2,3840/Math.max(w,h));
   const params=[w,h,x,y,k,...axes,ratio];
   if(previous&&previous.every((v,i)=>v===params[i]))return;
   previous=params;
   const width=Math.round(w*ratio),height=Math.round(h*ratio);
   if(canvas.width!==width||canvas.height!==height){
    canvas.width=width;canvas.height=height
   }
   gl.viewport(0,0,width,height);
   gl.uniform2f(viewport,w,h);gl.uniform2f(center,x,y);gl.uniform1f(scale,k);
   gl.uniform4fv(camera,axes);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.enable(gl.BLEND);gl.enable(gl.DEPTH_TEST);
   gl.uniform1i(grid,1);gl.drawArrays(gl.TRIANGLES,0,6);
   gl.uniform1i(grid,0);
   gl.drawArrays(gl.TRIANGLES,0,6);
   gl.disable(gl.BLEND);gl.drawArrays(gl.TRIANGLES,6,count-6)
  }
  function dispose(){
   canvas.removeEventListener('webglcontextlost',onLost);
   gl.deleteFramebuffer(target);gl.deleteTexture(light);
   gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program);
   gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return {load,draw,dispose}
 }
 return {create}
})();
