import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { boardStylesFor } from '../src/board/geometry';
import { CLUSTER, controlSize } from '../src/ui/layout';
import { DEVICES, isTurned, usable } from './devices';

/**
 * Writes screenshots/gallery.html after each run: every reference image in a grid, with a
 * verdict and a note on each, to copy out as text. Phone images are turned so player 1 is at the bottom.
 */
export default function writeGallery() {
  const dir = `reference-${process.platform}`;
  const devices = DEVICES.map((d) => {
    const { W, H } = usable(d);
    const { size, seatRows } = controlSize(W, H);
    return {
      name: d.name,
      width: d.width,
      height: d.height,
      turned: isTurned(d),
      button: Math.round(CLUSTER.button * size),
      seatRows,
      shots: [2, 3].flatMap((n) =>
        boardStylesFor(n).map((b) => ({ id: `${d.id}-${b.value}-${n}p`, board: b.label, players: n })),
      ).filter((s) => existsSync(join(__dirname, dir, `${s.id}.png`))),
    };
  });
  writeFileSync(join(__dirname, 'gallery.html'), page(dir, JSON.stringify(devices)));
}

const page = (dir: string, data: string) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cribbage layout review</title>
<meta name="claude:search" content="A grid of screenshots of a cribbage scoreboard app on phones, a foldable and tablets, for each board layout with 2 and 3 players. Reviewers mark each shot as good or needing work, write a note, and copy all the feedback as text. A screenshot gallery or contact sheet for design review.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600&family=Figtree:wght@400;600&display=swap">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fcf5e8,#1c1510);--bar:light-dark(#4a301a,#30261e);--ink:light-dark(#3b2a19,#f0e5d6);--soft:light-dark(#6d533a,#c3ae97);--line:light-dark(#cdaa78,#5a4836);--field:light-dark(#fff,#2a2019);--good:light-dark(#1f7a43,#5fca8b);--bad:light-dark(#b23232,#f08a8a)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Figtree,system-ui,sans-serif;overflow-x:clip}
header,main{padding-inline:max(16px,calc((100vw - 1500px)/2))}
h1,h2{font-family:Fredoka,system-ui,sans-serif;font-weight:600;line-height:1.1;margin:0}
h1{font-size:clamp(30px,4vw,42px)}h2{font-size:25px}
header{padding-top:28px;padding-bottom:20px}header p{max-width:66ch;margin:10px 0 0}
.bar{position:sticky;top:0;z-index:2;background:var(--bar);color:#fcf5e8;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:8px max(16px,calc((100vw - 1500px)/2))}
.bar label{display:flex;align-items:center;gap:6px;font-size:14px}
.bar output{margin-left:auto;font-size:14px}
select,button,textarea{font:inherit;color:var(--ink);background:var(--field);border:1px solid var(--line);border-radius:8px}
select,button{min-height:44px;padding:0 12px;cursor:pointer}
:focus-visible{outline:3px solid #3a7bd5;outline-offset:2px}
section{padding:28px 0 12px}section p{margin:4px 0 14px;color:var(--soft)}
.grid{display:grid;gap:22px 16px;grid-template-columns:repeat(3,minmax(0,1fr))}
figure{margin:0}figcaption{font-weight:600;margin-bottom:6px}
.shot{display:block;position:relative;container-type:size;width:100%;min-height:0;padding:0;border:0;border-radius:8px;overflow:hidden;background:none;cursor:zoom-in}
img{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}.shot img{width:100cqw;height:100cqh}
img.turned{transform:translate(-50%,-50%) rotate(-90deg)}.shot img.turned{width:100cqh;height:100cqw}
.verdict{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.verdict button{flex:1;white-space:nowrap}
.good[aria-pressed=true]{background:var(--good);color:var(--bg);border-color:var(--good)}
.bad[aria-pressed=true]{background:var(--bad);color:var(--bg);border-color:var(--bad)}
textarea{display:block;width:100%;min-height:48px;padding:10px;resize:vertical}
dialog{max-width:none;max-height:none;width:100vw;height:100dvh;border:0;padding:16px;background:#120d09}
dialog[open]{display:grid;place-items:center}dialog img{max-width:calc(100vw - 32px);max-height:calc(100dvh - 32px)}dialog img.turned{max-width:calc(100dvh - 32px);max-height:calc(100vw - 32px)}
dialog button{position:fixed;top:12px;right:12px}
#text:not([hidden]){margin:16px 0;min-height:200px}
@media(max-width:900px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){.grid{grid-template-columns:minmax(0,1fr)}.bar output{margin-left:0}}
</style></head><body>
<header><h1>Cribbage layout review</h1>
<p>Each screen has one control size, shared by every player, board and player count. Mark any layout and add a note, then copy the feedback. Select a screenshot to see it larger.</p></header>
<div class="bar">
<label for="board">Board <select id="board"><option value="">All</option></select></label>
<label for="players">Players <select id="players"><option value="">All</option><option>2</option><option>3</option></select></label>
<label for="device">Screen <select id="device"><option value="">All</option></select></label>
<output id="count"></output><button id="copy">Copy feedback</button></div>
<main><textarea id="text" aria-label="Feedback as text" readonly hidden></textarea><div id="list"></div></main>
<dialog id="zoom"><button>Close</button><img alt=""></dialog>
<script>{
const devices=${data},dir=${JSON.stringify(dir)},KEY='cribbage-layout-review';
const $=(id)=>document.getElementById(id);
let notes={};try{notes=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
const boards=[...new Set(devices.flatMap(d=>d.shots.map(s=>s.board)))];
for(const b of boards)$('board').add(new Option(b));
for(const d of devices)$('device').add(new Option(d.name));
$('list').innerHTML=devices.map(d=>\`<section data-device="\${d.name}"><h2>\${d.name}</h2>
<p>\${d.width} × \${d.height} points. Score buttons are \${d.button} points wide; side seats have \${d.seatRows===1?'one row':'two rows'}.</p>
<div class="grid">\${d.shots.map(s=>\`<figure id="\${s.id}" data-board="\${s.board}" data-players="\${s.players}"><figcaption>\${s.board}, \${s.players} players</figcaption>
<button class="shot" style="aspect-ratio:\${d.turned?d.height/d.width:d.width/d.height}" aria-label="Enlarge \${d.name}, \${s.board}, \${s.players} players"><img class="\${d.turned?'turned':''}" loading="lazy" src="\${dir}/\${s.id}.png" width="\${d.width}" height="\${d.height}" alt="\${s.board} board with \${s.players} players on \${d.name}"></button>
<div class="verdict"><button class="good" data-v="good">Looks good</button><button class="bad" data-v="bad">Needs work</button></div>
<textarea id="note-\${s.id}" rows="1" placeholder="Notes" aria-label="Notes on \${d.name}, \${s.board}, \${s.players} players"></textarea></figure>\`).join('')}</div></section>\`).join('');
const show=()=>{
  let done=0;
  for(const f of document.querySelectorAll('figure')){const n=notes[f.id]||{};
    for(const b of f.querySelectorAll('[data-v]'))b.setAttribute('aria-pressed',n.v===b.dataset.v);
    if(n.v||n.t)done++}
  $('count').textContent=done+' of '+document.querySelectorAll('figure').length+' reviewed'};
const save=(id,patch)=>{notes[id]={...notes[id],...patch};try{localStorage.setItem(KEY,JSON.stringify(notes))}catch{}show()};
const filter=()=>{for(const s of document.querySelectorAll('section')){let any=false;
  for(const f of s.querySelectorAll('figure')){f.hidden=!((!$('board').value||f.dataset.board===$('board').value)&&(!$('players').value||f.dataset.players===$('players').value));any||=!f.hidden}
  s.hidden=!any||($('device').value&&s.dataset.device!==$('device').value)}};
for(const f of document.querySelectorAll('figure'))f.querySelector('textarea').value=notes[f.id]?.t||'';
for(const id of['board','players','device'])$(id).addEventListener('change',filter);
$('list').addEventListener('input',e=>save(e.target.closest('figure').id,{t:e.target.value}));
$('list').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const f=b.closest('figure');
  if(b.dataset.v)return save(f.id,{v:notes[f.id]?.v===b.dataset.v?'':b.dataset.v});
  const i=$('zoom').querySelector('img'),s=f.querySelector('img');i.src=s.src;i.alt=s.alt;i.className=s.className;$('zoom').showModal()});
$('zoom').addEventListener('click',()=>$('zoom').close());
$('copy').addEventListener('click',async()=>{
  const lines=devices.flatMap(d=>d.shots.map(s=>[d,s,notes[s.id]||{}])).filter(([,,n])=>n.v||n.t?.trim())
    .map(([d,s,n])=>\`- \${d.name}, \${s.board}, \${s.players} players: \${[{good:'looks good',bad:'needs work'}[n.v],n.t?.trim()].filter(Boolean).join('. ')}\`);
  const text=lines.length?'Layout feedback:\\n'+lines.join('\\n'):'';
  if(!text){$('count').textContent='Nothing to copy yet';return}
  try{await navigator.clipboard.writeText(text);$('copy').textContent='Copied';setTimeout(()=>$('copy').textContent='Copy feedback',1500)}
  catch{$('text').hidden=false;$('text').value=text;$('text').select();scrollTo(0,0)}});
show();
}</script></body></html>
`;
