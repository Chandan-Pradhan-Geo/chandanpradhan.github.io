const menuBtn=document.getElementById('menuBtn'), nav=document.getElementById('navlinks');
  menuBtn.addEventListener('click',()=>nav.classList.toggle('open'));
  nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>nav.classList.remove('open')));
  document.getElementById('year').textContent=new Date().getFullYear();
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');observer.unobserve(entry.target)}}),{threshold:.12});
  document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));

const $ = id => document.getElementById(id);
const canvas = $('blocks'), ctx = canvas.getContext('2d');
const N = 10, NZ = 6, PITCH = 0.55;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let yaw = 0.7, spinning = !still, dragX = null, start = null;

// Synthetic dipping ore lens
const blocks = [];
for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) for (let z = 0; z < NZ; z++) {
  const d = Math.hypot((x - 4.5) / 5, (y - 4.5) / 3.2, (z - 1 - x * 0.35) / 2);
  const noise = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 3;
  blocks.push({x, y, z, fe: Math.max(25, Math.min(68, 68 - d * 24 + noise))});
}
const holes = [[1,4],[3,2],[4,6],[6,4],[8,3],[7,7]];
const colour = fe => fe >= 62 ? [91,31,77] : fe >= 55 ? [178,58,46] : fe >= 45 ? [217,154,43] : [138,143,140];

function project(x, y, z, s) {
  const c = Math.cos(yaw), n = Math.sin(yaw);
  const px = (x - N / 2) * c - (y - N / 2) * n;
  const py = (x - N / 2) * n + (y - N / 2) * c;
  return [canvas.clientWidth / 2 + px * s,
          canvas.clientHeight / 2 + (py * Math.sin(PITCH) + (z - NZ / 2) * Math.cos(PITCH)) * s,
          py * Math.cos(PITCH) - z * Math.sin(PITCH)];
}

function face(points, rgb, shade) {
  ctx.beginPath();
  points.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
  ctx.closePath();
  ctx.fillStyle = `rgb(${rgb.map(v => v * shade | 0)})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  ctx.stroke();
}

function draw(time = 0) {
  if (start === null) start = time;
  const grow = still ? 1 : Math.min(1, (time - start) / 1800);
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = devicePixelRatio || 1;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const s = Math.min(w / 16, h / 14), top = NZ - +$('bench').value, cut = +$('cut').value;

  blocks.filter(b => b.z >= top && b.fe >= cut)
    .map(b => ({b, depth: project(b.x + .5, b.y + .5, b.z + .5, s)[2]}))
    .sort((a, b) => a.depth - b.depth)
    .forEach(({b}) => {
      const fall = (1 - grow) * (NZ - b.z + b.x) * -1.5;
      const P = (i, j, k) => project(b.x + i, b.y + j, b.z + k + fall, s);
      const rgb = colour(b.fe), c = Math.cos(yaw), n = Math.sin(yaw);
      [[n, [[1,0,0],[1,1,0],[1,1,1],[1,0,1]]], [-n, [[0,0,0],[0,1,0],[0,1,1],[0,0,1]]],
       [c, [[0,1,0],[1,1,0],[1,1,1],[0,1,1]]], [-c, [[0,0,0],[1,0,0],[1,0,1],[0,0,1]]]]
        .forEach(([facing, v]) => { if (facing > 0) face(v.map(q => P(...q)), rgb, .55 + .25 * facing); });
      face([P(0,0,0), P(1,0,0), P(1,1,0), P(0,1,0)], rgb, 1.1);
    });

  // Drillholes, drawn down as the model builds
  ctx.fillStyle = ctx.strokeStyle = getComputedStyle(document.body).color;
  ctx.setLineDash([4, 4]);
  holes.forEach(([x, y], i) => {
    const a = project(x + .5, y + .5, -3, s), b = project(x + .5, y + .5, -3 + (top + 3) * grow, s);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.fillText('DH-' + (i + 1), a[0] - 12, a[1] - 6);
  });
  ctx.setLineDash([]);
}

function update() {
  const top = NZ - +$('bench').value, cut = +$('cut').value;
  const ore = blocks.filter(b => b.z >= top && b.fe >= cut);
  const avg = ore.length ? ore.reduce((t, b) => t + b.fe, 0) / ore.length : 0;
  $('cutOut').textContent = cut + '%';
  $('benchOut').textContent = $('bench').value;
  // 25 x 25 x 10 m block at 3.2 t per cubic metre = 0.02 Mt
  $('stats').textContent = `${ore.length} blocks, ${(ore.length * 0.02).toFixed(2)} Mt, average ${avg.toFixed(1)}% Fe`;
}
$('cut').oninput = $('bench').oninput = update;
$('spin').textContent = spinning ? 'Pause rotation' : 'Start rotation';
$('spin').onclick = () => { spinning = !spinning; $('spin').textContent = spinning ? 'Pause rotation' : 'Start rotation'; };
canvas.onpointerdown = e => { dragX = e.clientX; canvas.setPointerCapture(e.pointerId); };
canvas.onpointermove = e => { if (dragX !== null) { yaw += (e.clientX - dragX) * .01; dragX = e.clientX; } };
canvas.onpointerup = canvas.onpointercancel = () => dragX = null;
canvas.onkeydown = e => { if (e.key === 'ArrowLeft') yaw -= .15; if (e.key === 'ArrowRight') yaw += .15; };
update();

// Start building when the model scrolls into view
new IntersectionObserver(([entry], obs) => {
  if (!entry.isIntersecting) return;
  obs.disconnect();
  requestAnimationFrame(function loop(t) {
    if (spinning && dragX === null) yaw += .003;
    draw(t);
    requestAnimationFrame(loop);
  });
}).observe(canvas);

const ticker = document.querySelector('.ticker p');
ticker.textContent += ticker.textContent;

const EMAIL = 'chandanpradhan.work@gmail.com';
$('form').onsubmit = e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const subject = encodeURIComponent('Hiring enquiry from ' + f.get('name'));
  const body = encodeURIComponent(`${f.get('msg')}\n\n${f.get('name')}\n${f.get('company')}`);
  location.href = `mailto:${EMAIL}?subject=${subject}&body=${body}`;
};
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(EMAIL); $('copy').textContent = 'Copied'; }
  catch { $('copy').textContent = 'Select the address to copy'; }
};
