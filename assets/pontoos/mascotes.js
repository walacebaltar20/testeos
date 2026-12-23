/*
 * Teatro de mascotes. Cada peça tem uma articulação própria, em coordenadas
 * da arte original. Um único arquivo por personagem também cobre a versão sem JS.
 */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.p2-header');
  const control = document.querySelector('.motion-switch');
  // A pausa vale nesta visita. A preferência do sistema é o padrão ao abrir.
  let paused = reduced.matches;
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
    // Pivô local em unidades da ilustração, inclusive nos grupos aninhados.
    const joint = (part,x,y,body,hidden=false) =>
      `<g transform="translate(${x} ${y})"><g data-joint="${part}"${hidden?' opacity="0"':''}><g transform="translate(${-x} ${-y})">${body}</g></g></g>`;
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
      // A manga termina no punho. A mão gira à frente do cabelo, sem arrastar a cadeira.
      const wave = 'M245 478L291 449L314 447L330 434Q353 416 377 445L389 472L395 493Q413 465 443 489L412 554L404 565Q387 586 349 579L273 563Z';
      const keys = 'M657 767Q683 711 751 733Q800 751 769 788L743 786L702 798L660 791Z';
      defs += '<linearGradient id="lumi-lid" x2=".8" y2="1"><stop stop-color="#f4ecfa"/><stop offset="1" stop-color="#f6eff7"/></linearGradient>';
      const wink = '<path d="M470 324Q551 288 597 334L599 428Q563 470 494 438Z" fill="url(#lumi-lid)"/><path d="M503 397Q548 350 589 400M504 396l-14-5"  stroke="#03132b" fill="none" stroke-width="17" stroke-linecap="round"/>';
      const heart = '<path d="M987 408C867 326 954 267 987 321C1035 262 1108 331 987 408" fill="#ff638a" stroke="#ffacb6" stroke-width="5"/>';
      drawing = '<path fill="#101e46" d="M314 430L368 411L396 473L316 447Z"/><ellipse cx="380" cy="573" rx="26" ry="17" fill="#eee7ff"/><path fill="#101d42" d="M661 773Q685 725 743 731L773 773L724 795H668Z"/>' +
        base(wave,keys) + joint('arm',379,569,piece(wave)) + joint('typing',765,751,piece(keys)) +
        joint('blink',548,390,wink,true) + joint('heart',987,352,heart,true) + spark(956,557,43) + cheer(237,463,208,1.42);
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

  // Interpola entre poses com velocidade zero em cada mudança de direção.
  const clamp = value => Math.min(1,Math.max(0,value));
  const ease = k => k*k*(3-2*k);
  function curve(t, values) {
    const pos = clamp(t)*(values.length-1);
    const i = Math.min(Math.floor(pos),values.length-2);
    return values[i] + (values[i+1]-values[i])*ease(pos-i);
  }
  function pulse(t, start, duration, fade) {
    return ease(clamp(Math.min(t-start,start+duration-t)/fade));
  }

  function createGesture(svg,name) {
    const parts = {};
    svg.querySelectorAll('[data-joint]').forEach(el=>parts[el.dataset.joint]=el);
    const tracks = [];
    const end = {ponto:1710,nico:1480,tuca:1615,cifrao:1530,lumi:1830}[name];
    const total = end + 740;
    const move = (part,transform) => {
      const el = parts[part];
      if (el.getAttribute('transform')!==transform) el.setAttribute('transform',transform);
    };
    const show = (part,value) => {
      const el = parts[part], opacity = String(value);
      if (el.getAttribute('opacity')!==opacity) el.setAttribute('opacity',opacity);
      return value>0;
    };

    // O último trecho devolve a mão e a cabeça à posição de repouso.
    function swing(part,values,duration,delay=0) {
      const settle = values[values.length-1];
      tracks.push(t=>{
        const angle = t < delay+duration
          ? curve((t-delay)/duration,values)
          : settle*ease(clamp((total-t)/(total-delay-duration)));
        move(part,'rotate('+angle+')');
      });
    }
    function pop(part,delay) {
      if (!parts[part]) return;
      tracks.push(t=>{
        if (!show(part,pulse(t,delay,720,225))) return;
        const x = (t-delay)/720;
        move(part,'scale('+curve(x,[.1,1.2,.95,.3])+') rotate('+curve(x,[-25,8,0,18])+')');
      });
    }
    if (name==='ponto') {
      swing('head',[0,-3,9,6,8,2],1640);
      swing('arm',[0,-11,9,1,10,-2,3],1670,40);
      tracks.push(t=>show('eye',pulse(t,60,584,64)));
    }
    if (name==='nico') {
      swing('head',[0,4,-8,-3,1,-2],1430);
      swing('arm',[0,18,4,23,5,17,5],1480);
      tracks.push(t=>show('blink',pulse(t,360,168,36)+pulse(t,1100,168,36)));
    }
    if (name==='tuca') {
      tracks.push(t=>{
        const y = curve(t/1460,[0,13,-6,10,-3,0]);
        move('head','translate(0 '+y+') rotate('+y*.26+')');
        for (let i=0;i<3;i++) show('tick'+i,pulse(t,100+i*185,1390-i*185,135));
      });
      swing('arm',[0,8,-16,-6,-13,2,-5],1580,35);
    }
    if (name==='cifrao') {
      swing('arm',[0,-6,11,-1,6,-3,0],1510);
      swing('thumb',[0,7,-12,1,-8,-4],1450,80);
      tracks.push(t=>{
        // Impulso, trajetória parabólica e amortecimento na luva.
        const flight = clamp((t-230)/910);
        const y = t<230 ? curve(t/230,[0,12]) : t<1140
          ? 12-19*flight-558*flight*(1-flight)
          : curve((t-1140)/300,[-7,8,0]);
        move('coin','translate(0 '+y+')');
        move('flip','scale('+Math.cos(2*Math.PI*clamp((t-255)/780))+' 1)');
      });
      pop('shine',765);
    }
    if (name==='lumi') {
      swing('typing',[0,4,-2,4,0,3,0],710);
      swing('arm',[0,-9,13,-16,15,-10,4,-1],1570,150);
      tracks.push(t=>{
        show('blink',pulse(t,732,226,42));
        if (!show('heart',pulse(t,645,1310,285))) return;
        const x = (t-645)/1310;
        move('heart','translate(0 '+curve(x,[144,50,0,-45])+') rotate('+curve(x,[0,-12,8,0])+') scale('+curve(x,[.2,1.1,.92,.75])+')');
      });
    }
    pop('spark',name==='cifrao'?330:710);
    pop('rays',505);
    return {total,draw:t=>tracks.forEach(track=>track(t))};
  }

  // Cada personagem faz o gesto uma vez por entrada, em qualquer direção.
  const players = new Map();
  let frame = null, measure = true;
  function schedule() {
    if (frame===null && !paused && !document.hidden && !document.body.classList.contains('p2-editing')) {
      frame = requestAnimationFrame(render);
    }
  }
  function recheck() {
    measure = true;
    schedule();
  }
  function render(now) {
    frame = null;
    if (paused || document.hidden || document.body.classList.contains('p2-editing')) return;
    if (measure) {
      measure = false;
      const top = header.getBoundingClientRect().bottom;
      for (const [button,player] of players) {
        const rect = button.getBoundingClientRect();
        const visible = Math.min(innerHeight,rect.bottom) - Math.max(top,rect.top);
        // Começa com metade do personagem à vista. Só uma saída completa
        // permite outra entrada, evitando repetições em pequenas rolagens.
        if (visible<=0 && player.entered) {
          player.draw(0);
          player.entered = false;
          player.time = 0;
          player.last = null;
        } else if (visible>0 && visible>=Math.min(rect.height,innerHeight-top)/2) {
          player.entered = true;
        }
      }
    }
    let active = false;
    for (const player of players.values()) {
      if (!player.entered || player.time>=player.total) continue;
      const delta = player.last===null ? 0 : Math.min(now-player.last,100);
      player.last = now;
      player.time = Math.min(player.total,player.time+delta);
      player.draw(player.time);
      if (player.time<player.total) active = true;
      else player.last = null;
    }
    if (active) schedule();
  }

  document.querySelectorAll('button[data-character]').forEach(button=>{
    const img = button.querySelector('img');
    function ready() {
      if (!img.naturalWidth || players.has(button)) return;
      const svg = assemble(button);
      if (!svg) return;
      const player = {...createGesture(svg,button.dataset.character),time:0,last:null,entered:false};
      players.set(button,player);
      // O botão continua permitindo repetir o gesto por toque, clique ou teclado.
      button.addEventListener('click',()=>{
        if (player.entered && player.time<player.total) return;
        player.entered = true;
        player.time = 0;
        player.last = null;
        recheck();
      });
      recheck();
    }
    if (img.naturalWidth) ready();
    else img.addEventListener('load',ready,{once:true});
  });

  function refresh() {
    if (frame!==null) cancelAnimationFrame(frame);
    frame = null;
    document.documentElement.classList.toggle('still',paused);
    control.hidden = false;
    control.setAttribute('aria-label',paused?'Ativar animações':'Pausar animações');
    control.title = control.getAttribute('aria-label');
    document.querySelectorAll('button[data-character]').forEach(button=>button.disabled=paused);
    for (const player of players.values()) player.last = null;
    recheck();
  }
  control.addEventListener('click',()=>{paused=!paused; refresh()});
  const preference = ()=>{paused=reduced.matches; refresh()};
  if (reduced.addEventListener) reduced.addEventListener('change',preference);
  else reduced.addListener(preference);
  addEventListener('scroll',recheck,{passive:true});
  addEventListener('resize',recheck);
  addEventListener('pageshow',refresh);
  document.addEventListener('visibilitychange',refresh);
  document.addEventListener('animationend',recheck);
  new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['class']});
  refresh();
})();
