(() => {
  "use strict";
  const host = document.getElementById('earth-globe');
  const canvas = document.getElementById('earth-canvas');
  const geo = window.d3, land = window.EARTH_LAND;
  const config = Object.assign({show:true,rotate:true,rotationSeconds:240,opacity:.72,longitude:105,latitude:20,maxFps:10}, (window.WALLPAPER_CONFIG || {}).globe, {rotate:false});
  const clamp = (v,a,b,f) => Number.isFinite(Number(v)) ? Math.max(a,Math.min(b,Number(v))) : f;
  if (!geo || !land || !canvas.getContext('2d')) { host.hidden=true; return; }
  host.hidden = !config.show;
  host.style.opacity = clamp(config.opacity,0,1,.72);
  const context=canvas.getContext('2d'), sphere={type:'Sphere'};
    const projection=geo.geoOrthographic().clipAngle(90).precision(.35);
  const path=geo.geoPath(projection,context);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let width=0, radius=0, timer, last=performance.now(), elapsed=0, enginePaused=false;
  let fps=clamp(config.maxFps,1,12,10);
  const active=()=>!document.hidden&&!enginePaused&&config.show;
  const startupReady=()=>!document.querySelector('.engineering.routes')||document.body.classList.contains('rails-ready');
  const moving=()=>active()&&config.rotate&&!reduced.matches&&startupReady();
  function draw() {
    if (!width) return;
    context.clearRect(0,0,width,width);
    projection.rotate([-clamp(config.longitude,-180,180,105)+elapsed*360/(clamp(config.rotationSeconds,180,300,240)*1000),-clamp(config.latitude,-80,80,20),0]);
    const paint=(object,fill,stroke,lineWidth)=>{
      context.beginPath(); path(object);
      if(fill){context.fillStyle=fill;context.fill();}
      if(stroke){context.strokeStyle=stroke;context.lineWidth=lineWidth;context.stroke();}
    };
    // V3: theme palette (graphite / ceramic) from theme.js; a simple radial shade gives the static
    // fallback some of the WebGL globe's matte volume.
    const t=(window.APOGEE_THEME||{}).palette||{};
    const r=width/2-2, g=context.createRadialGradient(width*.36,width*.32,r*.1,width/2,width/2,r);
    g.addColorStop(0,t.ocean||'#2B4356');g.addColorStop(1,t.oceanDeep||'#13202B');
    paint(sphere,g,null);
    paint(land,t.land||'#DDD7CA',t.coast||'#0E1820',.6);
    paint(sphere,null,t.rim||'#0B1218',1);
  }
  function frame() {
    clearTimeout(timer);
    const now=performance.now();
    if(moving())elapsed+=now-last;
    last=now;
    draw();
    if(moving())timer=setTimeout(frame,Math.max(15,1000/fps-(performance.now()-now)));
  }
  function sync() {clearTimeout(timer);last=performance.now();if(active())frame();}
  function resize() {
    width=host.getBoundingClientRect().width;
    if(!width)return;
    const ratio=Math.min(window.devicePixelRatio||1,1.5);
    canvas.width=Math.round(width*ratio);canvas.height=canvas.width;
    context.setTransform(ratio,0,0,ratio,0,0);
    radius=width/2-2;
    projection.translate([width/2,width/2]).scale(radius);
    sync();
  }
  const previous=window.wallpaperPropertyListener||{};
  window.wallpaperPropertyListener=Object.assign({},previous,{
    setPaused(value){if(previous.setPaused)previous.setPaused.call(previous,value);enginePaused=Boolean(value);sync();},
    applyUserProperties(properties){
      if(previous.applyUserProperties)previous.applyUserProperties.call(previous,properties);
      if(properties.showglobe)config.show=Boolean(properties.showglobe.value);
      if(properties.rotateglobe)config.rotate=Boolean(properties.rotateglobe.value);
      host.hidden=!config.show;const sh=document.getElementById('globe-shadow');if(sh)sh.hidden=!config.show;resize();
    },
    applyGeneralProperties(properties){
      if(previous.applyGeneralProperties)previous.applyGeneralProperties.call(previous,properties);
      if(properties.fps){fps=Math.min(clamp(config.maxFps,1,12,10),clamp(properties.fps,1,240,10));sync();}
    }
  });
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('apogee:theme',sync);
  document.addEventListener('quiet-orbit:rails-ready',sync);
  reduced.addEventListener('change',sync);
  new ResizeObserver(resize).observe(host);
  resize();
})();

