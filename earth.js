(() => {
  'use strict';
  /* APOGEE · V3 globe: same Natural Earth texture + orthographic WebGL shader + shared frame loop as
   * before, but the texture is now used as a land/coast/graticule mask and recoloured from the theme
   * palette (window.APOGEE_THEME), with a stronger matte 3D light (upper-left key, lower-right falloff,
   * limb darkening) and faint land relief. Theme changes update the uniforms and redraw at once. */
  const host=document.getElementById('earth-globe');
  const shadow=document.getElementById('globe-shadow');
  const markRotor=document.getElementById('mark-rotor');
  let canvas=document.getElementById('earth-canvas');
  const config=Object.assign({show:true,rotate:true,rotationSeconds:240,opacity:1,centerX:.42,centerY:.53,size:.54,longitude:105,latitude:20,maxFps:30},(window.WALLPAPER_CONFIG||{}).globe);
  const clamp=(v,a,b,f)=>Number.isFinite(Number(v))?Math.max(a,Math.min(b,Number(v))):f;
  const rs=document.documentElement.style;
  rs.setProperty('--globe-cy',`${clamp(config.centerY,.3,.7,.53)*100}vh`);
  rs.setProperty('--globe-h',`${clamp(config.size,.3,.7,.54)*100}vh`);
  const showHost=v=>{host.hidden=!v;if(shadow)shadow.hidden=!v;};
  showHost(config.show);host.style.opacity=clamp(config.opacity,0,1,1);
  function fallback(){
    host.dataset.renderer='2d-static';
    const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
    const files=['assets/vendor/internmap.min.js','assets/vendor/d3-array.min.js','assets/vendor/d3-geo.min.js','assets/earth-land.js','earth-fallback.js'];
    let next=0;
    const load=()=>{if(next===files.length)return;const script=document.createElement('script');script.src=files[next++];script.onload=load;script.onerror=()=>{showHost(false);};document.head.appendChild(script);};load();
  }
  let gl;
  try {gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'low-power'});}catch(_){ }
  if(!gl){fallback();return;}
  const vertex='attribute vec2 position; varying vec2 point; void main(){point=position;gl_Position=vec4(position,0.,1.);}';
  const fragment=`precision highp float;
    varying vec2 point; uniform sampler2D atlas; uniform float longitude; uniform float latitude; uniform float size;
    uniform vec3 uOcean; uniform vec3 uOceanDeep; uniform vec3 uLand; uniform vec3 uLandShade; uniform vec3 uCoast;
    uniform vec3 uGrat; uniform vec3 uRim; uniform float uGratA; uniform float uAmbient;
    float hash(vec3 q){q=fract(q*.3183099+.1);q*=17.;return fract(q.x*q.y*q.z*(q.x+q.y+q.z));}
    float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1.,0.,0.)),f.x),mix(hash(i+vec3(0.,1.,0.)),hash(i+vec3(1.,1.,0.)),f.x),f.y),
                 mix(mix(hash(i+vec3(0.,0.,1.)),hash(i+vec3(1.,0.,1.)),f.x),mix(hash(i+vec3(0.,1.,1.)),hash(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
    void main(){
      vec2 p=point/0.994; float radius=length(p);
      if(radius>=1.0){gl_FragColor=vec4(0.);return;}
      float z=sqrt(max(0.,1.-dot(p,p)));
      float sl=sin(longitude),cl=cos(longitude),sa=sin(latitude),ca=cos(latitude);
      vec3 east=vec3(cl,0.,-sl);vec3 north=vec3(-sa*sl,ca,-sa*cl);vec3 center=vec3(ca*sl,sa,ca*cl);
      vec3 world=east*p.x+north*p.y+center*z;
      vec2 uv=vec2(atan(world.x,world.z)/6.28318530718+.5,.5-asin(clamp(world.y,-1.,1.))/3.14159265359);
      vec3 t=texture2D(atlas,uv).rgb;
      // Texture is used as a mask: ocean (189,207,212) / land (232,229,217) / coast (129,153,156) / graticule.
      float land=smoothstep(-.06,-.025,t.r-t.b);
      float lum=dot(t,vec3(.3,.59,.11));
      float dark=clamp((.793-lum)/.22,0.,1.);
      float coast=smoothstep(.42,.95,dark);
      float grat=smoothstep(.08,.2,dark)*(1.-smoothstep(.3,.45,dark))*(1.-land)+land*(1.-smoothstep(.83,.87,lum));
      vec3 normal=vec3(p,z);
      vec3 lightDir=normalize(vec3(-.48,.52,.70));
      float d=dot(normal,lightDir);
      float lit=smoothstep(-.42,.82,d);
      float relief=noise(world*9.)*.55+noise(world*23.)*.45;
      vec3 sea=mix(uOceanDeep,uOcean,lit);
      sea*=.97+.06*noise(world*3.);
      float landLit=smoothstep(-.5,.9,d);
      vec3 ground=mix(uLandShade,uLand*(.955+.065*relief),landLit*(1.-uAmbient)+uAmbient);
      vec3 color=mix(sea,ground,land);
      color=mix(color,uGrat,grat*uGratA*lit);
      color=mix(color,uCoast,coast*(.6+.25*lit));
      color+=vec3(.045)*pow(max(d,0.),8.);
      color*=1.-.22*pow(radius,5.);
      float rim=smoothstep(1.-2.6/size,1.-.9/size,radius);
      color=mix(color,uRim,rim*.85);
      float alpha=1.-smoothstep(1.-1.6/size,1.,radius);
      gl_FragColor=vec4(color*alpha,alpha);
    }`;
  let program,texture,lonLoc,latLoc,sizeLoc,U={};
  const hex=h=>{const m=/^#?([0-9a-f]{6})$/i.exec(String(h||'').trim());if(!m)return[0,0,0];const n=parseInt(m[1],16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
  function applyPalette(){
    if(!program)return;
    const p=(window.APOGEE_THEME||{}).palette||{};
    gl.useProgram(program);
    for(const [u,k] of [['uOcean','ocean'],['uOceanDeep','oceanDeep'],['uLand','land'],['uLandShade','landShade'],['uCoast','coast'],['uGrat','graticule'],['uRim','rim']])gl.uniform3fv(U[u],hex(p[k]));
    gl.uniform1f(U.uGratA,clamp(p.graticuleAlpha,0,1,.05));gl.uniform1f(U.uAmbient,clamp(p.ambient,0,1,.3));
  }
  function initialize(){
    const shader=(kind,source)=>{const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
    program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Globe shader unavailable');
    gl.useProgram(program);
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    const location=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
    texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
    gl.uniform1i(gl.getUniformLocation(program,'atlas'),0);
    lonLoc=gl.getUniformLocation(program,'longitude');latLoc=gl.getUniformLocation(program,'latitude');sizeLoc=gl.getUniformLocation(program,'size');
    for(const u of ['uOcean','uOceanDeep','uLand','uLandShade','uCoast','uGrat','uRim','uGratA','uAmbient'])U[u]=gl.getUniformLocation(program,u);
    applyPalette();
    gl.clearColor(0,0,0,0);
  }
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let elapsed=0,lastTick=performance.now(),lastDraw=-Infinity,handle=0,ready=false,enginePaused=false,contextLost=false;
  let fps=clamp(config.maxFps,1,60,30),count=0,statsAt=performance.now();
  const active=()=>ready&&!contextLost&&!document.hidden&&!enginePaused&&config.show;
  const moving=()=>active()&&config.rotate&&!reduced.matches&&(!document.querySelector('.engineering.routes')||document.body.classList.contains('rails-ready'));
  const rotationPeriod=clamp(config.rotationSeconds,180,300,240)*1000;
  let lastMarkTurn=0;
  function draw(now){
    gl.useProgram(program);
    const turn=elapsed%rotationPeriod*360/rotationPeriod;
    const rotation=clamp(config.longitude,-180,180,105)-turn;
    gl.uniform1f(lonLoc,rotation*Math.PI/180);gl.uniform1f(latLoc,clamp(config.latitude,-80,80,20)*Math.PI/180);gl.uniform1f(sizeLoc,canvas.width);
    gl.clear(gl.COLOR_BUFFER_BIT);if(config.show)gl.drawArrays(gl.TRIANGLES,0,6);lastDraw=now;
    if(markRotor&&turn!==lastMarkTurn){
      markRotor.setAttribute('transform',`rotate(${turn.toFixed(2)} 219 40)`);
      lastMarkTurn=turn;
    }
    count++;if(now-statsAt>=1000){host.dataset.renderFps=(count*1000/(now-statsAt)).toFixed(1);count=0;statsAt=now;}
  }
  function frame(now){
    handle=0;if(!active())return;
    if(moving())elapsed+=Math.max(0,now-lastTick);lastTick=now;
    const interval=1000/fps,delta=now-lastDraw;
    if(delta>=interval-.2){const carry=Number.isFinite(delta)?delta%interval:0;draw(now);lastDraw=now-carry;}
    if(moving())handle=requestAnimationFrame(frame);
  }
  function sync(){
    cancelAnimationFrame(handle);handle=0;lastTick=performance.now();lastDraw=-Infinity;
    if(active()){draw(lastTick);if(moving())handle=requestAnimationFrame(frame);}
  }
  function resize(){
    const width=host.getBoundingClientRect().width;if(!width)return;
    const pixels=Math.round(width*Math.min(window.devicePixelRatio||1,1.5));
    if(canvas.width!==pixels||canvas.height!==pixels){canvas.width=pixels;canvas.height=pixels;}
    gl.viewport(0,0,pixels,pixels);sync();
  }
  document.addEventListener('apogee:theme',()=>{if(ready&&!contextLost){applyPalette();sync();}});
  const image=new Image();
  image.onload=()=>{try{initialize();ready=true;host.dataset.renderer='webgl';resize();}catch(_){fallback();}};
  image.onerror=()=>fallback();image.src=window.EARTH_TEXTURE;
  const previous=window.wallpaperPropertyListener||{};
  window.wallpaperPropertyListener=Object.assign({},previous,{
    setPaused(value){if(previous.setPaused)previous.setPaused.call(previous,value);enginePaused=Boolean(value);sync();},
    applyUserProperties(properties){
      if(previous.applyUserProperties)previous.applyUserProperties.call(previous,properties);
      if(properties.showglobe)config.show=Boolean(properties.showglobe.value);
      if(properties.rotateglobe)config.rotate=Boolean(properties.rotateglobe.value);
      showHost(config.show);resize();sync();
    },
    applyGeneralProperties(properties){
      if(previous.applyGeneralProperties)previous.applyGeneralProperties.call(previous,properties);
      if(properties.fps){fps=Math.min(clamp(config.maxFps,1,60,30),clamp(properties.fps,1,240,60));sync();}
    }
  });
  document.addEventListener('visibilitychange',sync);document.addEventListener('quiet-orbit:rails-ready',sync);reduced.addEventListener('change',sync);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();contextLost=true;sync();});
  canvas.addEventListener('webglcontextrestored',()=>{try{initialize();contextLost=false;resize();}catch(_){fallback();}});
  new ResizeObserver(resize).observe(host);
})();
