// Satış bağlantınız hazır olduğunda aşağıdaki boş değeri HTTPS adresiyle değiştirin.
const PURCHASE_URL = '';
const DISCORD_URL = 'https://discord.gg/8czMRFbEye';

const toggle = document.querySelector('.menu-toggle');
const menu = document.getElementById('nav-links');
function closeMenu(){ if(!menu || !toggle) return; menu.classList.remove('is-open'); toggle.setAttribute('aria-expanded','false'); toggle.setAttribute('aria-label','Menüyü aç'); }
if(toggle && menu){
  toggle.addEventListener('click',()=>{ const open = menu.classList.toggle('is-open'); toggle.setAttribute('aria-expanded', String(open)); toggle.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç'); });
  menu.querySelectorAll('a').forEach(a=>a.addEventListener('click', closeMenu));
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeMenu(); });
}

const buyButtons = document.querySelectorAll('[data-buy]');
const purchaseDialog = document.getElementById('purchase-dialog');
buyButtons.forEach(button=>button.addEventListener('click',()=>{
  if(PURCHASE_URL){ window.location.href = PURCHASE_URL; return; }
  if(DISCORD_URL){ window.open(DISCORD_URL, '_blank', 'noopener,noreferrer'); return; }
  if(purchaseDialog) purchaseDialog.showModal();
}));

document.getElementById('year').textContent = new Date().getFullYear();

const viewNotes = {
  full:'Editörün genel görünümü • Sekmelerle ayrıntıları incele.',
  model:'Model görünümü • Bloklara dönüştürülmüş yapı sahnede merkezde yer alır.',
  palette:'Palet görünümü • Blok boyama, damlalık ve akıllı seçim araçları bu alanda yönetilir.',
  parts:'Parçalar görünümü • Model grupları ve yüzey boyama seçenekleri sağ panelden kontrol edilir.'
};
const appWindow = document.querySelector('.app-window');
document.querySelectorAll('.editor-tabs [data-view]').forEach(el=>{
  el.addEventListener('click',()=>{
    if(appWindow) appWindow.dataset.view = el.dataset.view;
    const note = document.getElementById('view-note');
    if(note) note.textContent = viewNotes[el.dataset.view] || '';
    document.querySelectorAll('.editor-tabs [data-view]').forEach(b=>{
      b.classList.toggle('active', b===el);
      b.setAttribute('aria-pressed', String(b===el));
    });
  });
});
const expandButton = document.getElementById('expand');
const imageDialog = document.getElementById('image-dialog');
if(expandButton && imageDialog) expandButton.addEventListener('click',()=>imageDialog.showModal());

const motion = matchMedia('(prefers-reduced-motion: reduce)');
function progress(){
  const max = document.documentElement.scrollHeight - innerHeight;
  const bar = document.querySelector('.scroll-progress');
  if(bar) bar.style.width = (max > 0 ? scrollY / max * 100 : 0) + '%';
}
addEventListener('scroll', progress, {passive:true});
addEventListener('resize', progress); progress();

if('IntersectionObserver' in window && !motion.matches){
  const observer = new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){ entry.target.classList.add('visible'); observer.unobserve(entry.target); }
  }), {threshold:.08});
  document.querySelectorAll('.section-intro,.feature,.workflow article,.pricing-card,.demo-shell,.faq-list,.closing,.hero-content,.app-stage').forEach(el=>{ el.classList.add('reveal'); observer.observe(el); });
  document.documentElement.classList.add('js');
}

document.querySelectorAll('.feature').forEach(el=>el.addEventListener('pointermove',e=>{
  const r = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${e.clientX-r.left}px`);
  el.style.setProperty('--my', `${e.clientY-r.top}px`);
}));

// Local voxel preview
const canvas = document.getElementById('voxel-demo');
const ctx = canvas ? canvas.getContext('2d') : null;
const slice = document.getElementById('slice');
const spin = document.getElementById('spin');
const palettes = {
  violet:[[77,64,129],[117,99,214],[163,143,255],[224,215,255]],
  cyan:[[32,96,122],[45,154,182],[99,220,238],[208,252,255]],
  amber:[[117,70,42],[191,125,60],[244,183,104],[255,233,188]],
  mono:[[70,75,92],[118,128,151],[187,193,208],[239,242,248]]
};
let palette='violet', angle=.62, auto=!motion.matches, layer=12, drag=null, w=0, h=0, visible=true, dirty=true, raf=0, last=0;
const blocks=[];
function addCuboid(x1,x2,y1,y2,z1,z2, shade=1){
  for(let x=x1;x<=x2;x++) for(let y=y1;y<=y2;y++) for(let z=z1;z<=z2;z++) blocks.push({x,y,z,shade});
}
// A cleaner block sculpture instead of the previous oval/egg-like form.
addCuboid(-4,4,0,1,-4,4,0);     // base
addCuboid(-3,3,2,3,-3,3,1);     // platform
addCuboid(-2,2,4,6,-2,2,2);     // torso
addCuboid(-4,-3,4,5,-1,1,1);    // left arm
addCuboid(3,4,4,5,-1,1,1);      // right arm
addCuboid(-2,2,7,9,-2,2,3);     // head
addCuboid(-1,1,10,10,-1,1,2);   // crown
addCuboid(0,0,11,11,0,0,1);     // top pixel
// carve simple face openings by removing a few blocks
const remove = new Set(['-1,8,2','1,8,2','0,7,2','0,6,2','0,5,2','0,4,2']);
const filtered = blocks.filter(b=>!remove.has(`${b.x},${b.y},${b.z}`));
blocks.length = 0; blocks.push(...filtered);

const faces=[
  {d:[1,0,0],v:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]],light:.74},
  {d:[-1,0,0],v:[[0,0,1],[0,1,1],[0,1,0],[0,0,0]],light:.87},
  {d:[0,1,0],v:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]],light:1.1},
  {d:[0,0,1],v:[[1,0,1],[1,1,1],[0,1,1],[0,0,1]],light:.94},
  {d:[0,0,-1],v:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]],light:.66}
];
function schedule(){ dirty=true; if(!raf && visible) raf=requestAnimationFrame(frame); }
function resize(){
  if(!canvas || !ctx) return;
  const r = canvas.getBoundingClientRect();
  w = r.width; h = r.height;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(w*dpr));
  canvas.height = Math.max(1, Math.round(h*dpr));
  ctx.setTransform(dpr,0,0,dpr,0,0);
  schedule();
}
function draw(){
  if(!ctx || !w || !h) return;
  ctx.clearRect(0,0,w,h);
  const size = Math.min(w/18, h/18), cs=Math.cos(angle), sn=Math.sin(angle), tilt=.45;
  function project(x,y,z){ const X=x*cs-z*sn, Z=x*sn+z*cs; return [w/2+X*size, h*.84-y*size*.92+Z*size*tilt, Z+y*.45]; }
  ctx.strokeStyle='#8b8ec02b'; ctx.lineWidth=.65;
  for(let k=-8;k<=8;k++){
    for(const a of [[k,-8,k,8],[-8,k,8,k]]){
      const A=project(a[0],-.25,a[1]), B=project(a[2],-.25,a[3]);
      ctx.beginPath(); ctx.moveTo(A[0],A[1]); ctx.lineTo(B[0],B[1]); ctx.stroke();
    }
  }
  const show = blocks.filter(b=>b.y<layer);
  const occupied = new Set(show.map(b=>`${b.x},${b.y},${b.z}`));
  const polys=[];
  for(const b of show){
    for(const f of faces){
      const [dx,dy,dz]=f.d;
      if(occupied.has(`${b.x+dx},${b.y+dy},${b.z+dz}`)) continue;
      if(dx*sn + dz*cs + dy*.48 <= 0) continue;
      const pts = f.v.map(v=>project(b.x+v[0]-.5,b.y+v[1],b.z+v[2]-.5));
      const rgb = palettes[palette][Math.max(0,Math.min(3,b.shade))].map(n=>Math.min(255, Math.round(n*f.light)));
      polys.push({pts,depth:pts.reduce((s,p)=>s+p[2],0)/4,color:`rgb(${rgb.join(',')})`});
    }
  }
  polys.sort((a,b)=>a.depth-b.depth);
  ctx.lineWidth=.65;
  for(const poly of polys){
    ctx.beginPath(); poly.pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath();
    ctx.fillStyle=poly.color; ctx.fill(); ctx.strokeStyle='#090b1955'; ctx.stroke();
  }
  const count = document.getElementById('block-count');
  if(count) count.textContent = show.length;
}
function frame(t){
  raf=0; if(!visible) return;
  if(auto && !drag){ angle += Math.min((t-(last||t))/1000, .05) * .4; dirty=true; }
  last=t; if(dirty){ draw(); dirty=false; }
  if(auto && !drag) raf=requestAnimationFrame(frame);
}
function spinLabel(){ if(!spin) return; spin.textContent = auto ? '⏸ Dönüşü durdur' : '▶ Döndür'; spin.setAttribute('aria-pressed', String(auto)); }
spinLabel();
if(spin) spin.addEventListener('click',()=>{ auto=!auto; spinLabel(); schedule(); });
if(slice) slice.addEventListener('input',()=>{ layer=Number(slice.value); const out=document.getElementById('slice-value'); if(out) out.textContent='%'+Math.round(layer/12*100); schedule(); });
function setPalette(name){ palette=name; document.querySelectorAll('[data-color]').forEach(b=>{ const active=b.dataset.color===name; b.classList.toggle('chosen',active); b.setAttribute('aria-pressed', String(active)); }); schedule(); }
document.querySelectorAll('[data-color]').forEach(b=>b.addEventListener('click',()=>setPalette(b.dataset.color)));
const resetBtn = document.getElementById('reset-demo');
if(resetBtn) resetBtn.addEventListener('click',()=>{ angle=.62; layer=12; if(slice) slice.value=12; const out=document.getElementById('slice-value'); if(out) out.textContent='%100'; auto=!motion.matches; spinLabel(); setPalette('violet'); });
if(canvas){
  canvas.addEventListener('pointerdown',e=>{ drag={x:e.clientX,angle}; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove',e=>{ if(drag){ angle = drag.angle + (e.clientX-drag.x)*.012; schedule(); } });
  const release = ()=>{ drag=null; schedule(); };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release); canvas.addEventListener('lostpointercapture', release);
  if('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas); else addEventListener('resize', resize);
  if('IntersectionObserver' in window) new IntersectionObserver(([entry])=>{ visible=entry.isIntersecting; if(visible){ last=0; schedule(); } else if(raf){ cancelAnimationFrame(raf); raf=0; } },{threshold:0}).observe(canvas);
  resize();
}
