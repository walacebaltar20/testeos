/*
 * Teatro de mascotes. Cada peça tem uma articulação própria, em coordenadas
 * da arte original. Um único PNG por personagem também cobre a versão sem JS.
 */
(() => {
  'use strict';
  if (!('animate' in Element.prototype)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const control = document.querySelector('.motion-switch');
  let paused = false;
  try { paused = localStorage.getItem('pontoos-pausar') === 'sim'; } catch {}
  const glow = (x,y,r,fill='#ffcd52') =>
    `<path fill="${fill}" transform="translate(${x} ${y}) scale(${r/20})" d="M0-22Q3-3 20 0Q3 3 0 22Q-3 3-20 0Q-3-3 0-22"/>`;
  const lines = (x,y,angle,scale=1) =>
    `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})" fill="none" stroke="#75e5ff" stroke-width="10" stroke-linecap="round"><path d="M12-22L34-43M22 0H54M12 22L34 43"/></g>`;

  function assemble(button) {
    const name = button.dataset.character;
    const image = button.querySelector('img');
    const w = +image.getAttribute('width'), h = +image.getAttribute('height');
    let defs = `<image id="${name}-art" width="${w}" height="${h}" href="${image.getAttribute('src')}"/>`;
    let serial = 0;
    const piece = d => {
      const id = name + '-cut-' + serial++;
      defs += `<clipPath id="${id}"><path clip-rule="evenodd" d="${d}"/></clipPath>`;
      return `<use href="#${name}-art" clip-path="url(#${id})"/>`;
    };
    const base = (...cuts) => piece(`M0 0H${w}V${h}H0Z ${cuts.join(' ')}`);
    const joint = (part,x,y,body,hidden=false) =>
      `<g data-joint="${part}" style="transform-origin:${x}px ${y}px"${hidden?' opacity="0"':''}>${body}</g>`;
    const spark = (x,y,r) => joint('spark',x,y,glow(x,y,r)+glow(x+r,y-r*1.4,r*.45,'white'),true);
    const cheer = (x,y,angle,s) => joint('rays',x,y,lines(x,y,angle,s),true);
    let drawing;
    if (name === 'ponto') {
      const head = 'M130 0H1070V473L920 482Q822 549 689 568Q560 590 437 592Q378 587 333 553Q281 572 233 531H130Z';
      const arm = 'M60 532H228L290 590L355 621L438 593Q532 567 552 651Q574 748 463 780L455 830L80 874Z';
      const eye = `<path d="M704 285Q770 166 871 230L876 346L713 351Z" fill="url(#visor)"/>
        <ellipse cx="792" cy="283" rx="51" ry="65" transform="rotate(-13 792 283)" fill="none" stroke="#00effa" stroke-width="27"/>
        <circle cx="810" cy="252" r="13" fill="#fff"/>`;
      defs += '<linearGradient id="visor" x2="0" y2="1"><stop stop-color="#011944"/><stop offset="1" stop-color="#001032"/></linearGradient>';
      drawing = '<path fill="#06275d" d="M473 651L530 535L670 516L699 662Z"/><ellipse fill="#b6c5ea" cx="482" cy="693" rx="75" ry="80"/>' +
        base(head,arm) + joint('head',616,570,piece(head) + joint('eye',791,281,eye,true)) +
        joint('arm',480,686,piece(arm)) + cheer(130,580,205,2.15) + spark(1000,165,49);
    }
    if (name === 'nico') {
      const head = 'M14 0H461V304L414 304L392 312L377 319L358 319L336 327Q264 347 197 319L171 308L154 300L139 279L107 284L33 258Z';
      const arm = 'M329 362L354 341L372 341L384 313L406 313L415 322L426 303H469V461L344 462L340 399Z';
      const blink = `<ellipse cx="226" cy="219" rx="35" ry="46" fill="#fbf8fb" transform="rotate(12 226 219)"/>
        <path d="M198 225Q224 184 250 228" stroke="#000e27" stroke-width="13" stroke-linecap="round" fill="none"/>`;
      drawing = '<path fill="#08275a" d="M191 346L196 292H319L348 360L368 403L339 438L309 386Z"/>' +
        base(head,arm) + joint('head',261,319,piece(head) + joint('blink',226,219,blink,true)) +
        joint('arm',348,409,piece(arm)) + spark(446,182,23) + cheer(468,318,-25,.9);
    }
    if (name === 'tuca') {
      const head = 'M47 0H459L448 262Q413 304 364 322Q276 365 190 325L174 282L161 274L139 277L129 261L48 270Z';
      const arm = 'M357 329L390 323L425 290L433 267H525V445H406L393 417L379 368Z';
      const board = 'M0 261L81 269L128 259Q140 260 142 274Q171 262 178 281L222 435L215 451L82 492L63 462L0 457Z';
      const ticks = [0,1,2].map(i=>joint('tick'+i,99+i*10,352+i*37,
        `<path transform="translate(${i*10} ${i*37})" d="M84 354L96 363L108 337" fill="none" stroke="#11b578" stroke-linejoin="round" stroke-linecap="round" stroke-width="10"/>`,true)).join('');
      drawing = '<path fill="#0a316c" d="M170 365L185 251L368 284L420 380L412 415L374 420L349 357Z"/>' +
        base(head,arm) + joint('head',276,323,piece(head)) + joint('arm',373,374,piece(arm)) +
        piece(board) + ticks + cheer(497,261,-46,1.05) + spark(57,142,24);
    }
    if (name === 'cifrao') {
      const catchArm = 'M0 43L99 41L111 87C164 97 187 174 162 206L159 270L183 289Q203 298 217 280L217 330L182 367H0Z';
      const glove = 'M0 226L27 237Q56 216 74 247L102 247Q113 208 144 225L158 228L159 273L180 289Q202 297 217 280L217 330L182 367H0Z';
      const thumb = 'M469 218L474 163L494 124L594 127V333L482 335Z';
      defs += `<linearGradient id="ouro" x2=".3" y2="1"><stop stop-color="#fff374"/><stop offset=".4" stop-color="#ffca05"/><stop offset="1" stop-color="#f99200"/></linearGradient>
        <linearGradient id="relevo" x2=".35" y2="1"><stop stop-color="#ff8a00"/><stop offset=".98" stop-color="#ffbb00"/></linearGradient>`;
      const coin = `<circle cx="86" cy="167" r="80" fill="url(#ouro)" stroke="#501f00" stroke-width="5"/>
        <circle cx="86" cy="167" r="73" stroke="#ffe963" stroke-width="4" fill="none"/>
        <circle cx="86" cy="167" r="57" fill="url(#relevo)" stroke="#fff57c" stroke-width="4"/>
        <path d="M89 124V207M110 141C68 114 48 162 88 165S112 213 64 186" stroke-linecap="round" fill="none" stroke="#fff9b9" stroke-width="12"/>`;
      drawing = '<path d="M123 95Q156 144 166 214L185 284L190 332L240 320L184 123Z" fill="#01661c"/>' +
        base(catchArm,thumb) + joint('thumb',476,282,piece(thumb)) +
        joint('coin',86,167,joint('flip',86,167,coin)) + joint('arm',203,311,piece(glove)) +
        spark(12,64,27) + cheer(570,133,-45,1) +
        joint('shine',404,64,glow(404,64,26,'#fff')+glow(425,86,10,'#9cffff'),true);
    }
    if (name === 'lumi') {
      const arm = 'M0 368L60 369C42 345 70 318 94 357L116 369Q144 372 182 408Q213 436 238 415Q231 442 212 464L206 505H0Z';
      const hand = 'M0 368L60 369C42 345 70 318 94 357L116 369Q156 402 103 437L76 440L0 449Z';
      const blink = `<ellipse cx="297" cy="249" rx="37" ry="46" transform="rotate(15 297 249)" fill="#fdfbfc"/>
        <ellipse cx="410" cy="265" rx="31" ry="43" transform="rotate(12 410 265)" fill="#fcf9fc"/>
        <path d="M269 257 Q296 228 320 253M390 273 Q415 244 430 273" fill="none" stroke="#00112f" stroke-width="11" stroke-linecap="round"/>`;
      const heart = '<path d="M39 172C-35 124 20 84 39 119C65 84 107 125 39 172" fill="#ff6495" stroke="#ff9bac" stroke-width="3"/>';
      drawing = '<path d="M36 322Q124 279 245 357L234 424Q120 466 54 377Z" fill="#08255c" stroke="#001535" stroke-width="6"/><path d="M227 407L244 393L267 447L219 462L214 454Z" fill="#d3daf4"/>' +
        base(arm) + joint('arm',246,433,'<ellipse cx="111" cy="407" rx="39" ry="31" fill="#0656cc"/>' +
          piece(arm+' '+hand) + joint('hand',110,410,piece(hand))) +
        joint('blink',353,255,blink,true) + joint('heart',39,136,heart,true) + spark(560,245,21);
    }
    if (!drawing) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
    svg.setAttribute('width',w);
    svg.setAttribute('height',h);
    svg.setAttribute('aria-hidden','true');
    svg.classList.add('puppet');
    svg.innerHTML = `<defs>${defs}</defs>${drawing}`;
    button.append(svg);
    image.hidden = true;
    return svg;
  }

  // Os gestos vão do ombro à mão. O corpo mantém o apoio no chão enquanto
  // olhos, mãos e acessórios seguem ritmos próprios.
  function createLoop(button) {
    const name = button.dataset.character;
    const tracks = new Map();
    let gestureEnd = 0;
    const track = (part,frames,duration,delay=0,easing='ease-in-out') => {
      button.querySelectorAll(`[data-joint="${part}"]`).forEach(el => {
        gestureEnd = Math.max(gestureEnd,delay+duration);
        if (!tracks.has(el)) tracks.set(el,[]);
        const sequence = tracks.get(el);
        frames.forEach((frame,i)=>{
          const t = frame.offset ?? i/(frames.length-1);
          sequence.push({easing,...frame,offset:delay + t*duration});
        });
      });
    };
    const swing = (part,angles,duration,delay) => track(part,angles.map(a=>({
      transform: `rotate(${a}deg)`, easing:'ease-in-out'
    })),duration,delay,'linear');
    const pop = (part,delay) => track(part,[
      {opacity:0,transform:'scale(.1) rotate(-25deg)'},
      {opacity:1,transform:'scale(1.2) rotate(8deg)',offset:.33},
      {opacity:1,transform:'scale(.95)',offset:.64},
      {opacity:0,transform:'scale(.3) rotate(18deg)'}
    ],720,delay);
    const blink = delay => track('blink',[{opacity:0},{opacity:1,offset:.2},{opacity:1,offset:.76},{opacity:0}],168,delay);
    if(name==='ponto') {
      swing('head',[0,-3,9,6,8,0],1640,0);
      swing('arm',[0,-11,9,1,10,-2,0],1670,40);
      track('eye',[{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.9},{opacity:0}],584,60);
    }
    if(name==='nico') {
      swing('head',[0,4,-8,-3,1,0],1430);
      swing('arm',[0,18,4,23,5,17,0],1480);
      blink(360); blink(1100);
    }
    if(name==='tuca') {
      track('head',[0,13,-6,10,-3,0].map(y=>({transform:`translateY(${y}px) rotate(${y*.26}deg)`,easing:'ease-in-out'})),1320,0,'linear');
      swing('arm',[0,8,-14,-6,-13,2,0],1580,35);
      for(let i=0;i<3;i++)track('tick'+i,[{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.85},{opacity:0}],1390-i*185,100+i*185);
    }
    if(name==='cifrao') {
      swing('arm',[0,-6,11,-1,6,-3,0],1510);
      swing('thumb',[0,7,-12,1,-6,0],1450,80);
      track('coin',[
        {transform:'translateY(0)',easing:'ease-in'},
        {transform:'translateY(12px)',offset:.16,easing:'cubic-bezier(.2,.8,.3,1)'},
        {transform:'translate(0,-137px)',offset:.48,easing:'cubic-bezier(.7,0,.8,.25)'},
        {transform:'translateY(-7px)',offset:.79,easing:'ease-out'},
        {transform:'translateY(8px)',offset:.87,easing:'ease-in-out'},
        {transform:'translateY(0)'}
      ],1440,0,'linear');
      track('flip',[1,.08,-1,-.08,1].map(s=>({transform:'scaleX('+s+')'})),780,255,'linear');
      pop('shine',765);
    }
    if(name==='lumi') {
      swing('arm',[0,-2,22,14,21,8,0],1830);
      swing('hand',[0,18,-8,26,-5,23,0],1350,260);
      blink(512);
      track('heart',[
        {opacity:0,transform:'translateY(128px) scale(.2)'},
        {opacity:1,transform:'translateY(53px) rotate(-12deg) scale(1.1)',offset:.38},
        {opacity:1,transform:'translateY(6px) rotate(8deg) scale(.92)',offset:.77},
        {opacity:0,transform:'translateY(-24px) scale(.75)'}
      ],1240,390);
    }
    pop('spark',name==='cifrao'?330:710);
    pop('rays',505);

    // O ciclo inteiro, inclusive o repouso, tem a mesma duração para todas
    // as peças. Assim, as duas piscadas do Nico continuam no tempo dos braços.
    const period = gestureEnd + 1750;
    const animations = [];
    for (const [joint,frames] of tracks) {
      frames.forEach(frame=>frame.offset /= period);
      if (frames[0].offset>0) frames.unshift({...frames[0],offset:0});
      frames.push({...frames[frames.length-1],offset:1});
      animations.push(joint.animate(frames,{duration:period,iterations:Infinity}));
    }
    return {animations,period,gestureEnd};
  }

  const players = new Map();
  function sync(button,interactive=false) {
    const player = players.get(button);
    if (!player.ready) return;
    if (!player.visible || reduced.matches) {
      player.loop?.animations.forEach(a=>a.cancel());
      player.loop = null;
      return;
    }
    if (paused || document.hidden || document.body.classList.contains('p2-editing')) {
      player.loop?.animations.forEach(a=>a.pause());
      return;
    }
    if (!player.loop) {
      player.loop = createLoop(button);
      return;
    }
    const {animations,period,gestureEnd} = player.loop;
    // Um toque durante a pausa antecipa o próximo gesto sem cortar o atual.
    const restart = interactive && animations[0].currentTime % period >= gestureEnd;
    animations.forEach(a=>{
      if (restart) a.currentTime=0;
      if (a.playState==='paused') a.play();
    });
  }
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries=>{
    entries.forEach(({target,intersectionRatio,isIntersecting})=>{
      const player = players.get(target);
      // Deixe terminar o gesto durante a saída. Fora da tela, não há animações.
      player.visible = isIntersecting && (player.visible || intersectionRatio >= .35);
      sync(target);
    });
  },{threshold:[0,.35]}) : null;

  document.querySelectorAll('button[data-character]').forEach(button=>{
    const player = {loop:null,visible:!observer,ready:false};
    players.set(button,player);
    const img = button.querySelector('img');
    const ready = () => {
      if (player.ready || !img.naturalWidth) return;
      player.ready = !!assemble(button);
      if (observer) observer.observe(button);
      else sync(button);
    };
    if(img.complete) ready();
    else img.addEventListener('load',ready,{once:true});
    button.addEventListener('pointerenter',e=>{if(fine.matches && e.pointerType==='mouse')sync(button,true)});
    button.addEventListener('click',()=>sync(button,true));
  });
  function refresh() {
    document.documentElement.classList.toggle('still',paused||reduced.matches);
    control.hidden = reduced.matches;
    control.setAttribute('aria-label',paused?'Ativar animações':'Pausar animações');
    control.title = control.getAttribute('aria-label');
    for (const button of players.keys()) {
      button.disabled = reduced.matches || paused;
      sync(button);
    }
  }
  control.addEventListener('click',()=>{
    paused = !paused;
    try { localStorage.setItem('pontoos-pausar',paused?'sim':'não'); } catch {}
    refresh();
  });
  document.addEventListener('visibilitychange',refresh);
  reduced.addEventListener('change',refresh);
  new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['class']});
  refresh();
})();
