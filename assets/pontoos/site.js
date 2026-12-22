(() => {
  'use strict';
  const header = document.querySelector('.p2-header');
  const menu = document.getElementById('navigation');
  const toggle = header.querySelector('.menu-toggle');
  const links = [...menu.querySelectorAll('a')];
  const sections = links.map(a => document.querySelector(a.hash));

  function setMenu(open) {
    menu.classList.toggle('open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open ? 'Fechar menu' : 'Abrir menu');
  }
  toggle.addEventListener('click',event=>{
    const opening = !menu.classList.contains('open');
    setMenu(opening);
    if (opening && event.detail===0) links[0].focus();
  });
  document.addEventListener('click',event=>{
    if (!toggle.contains(event.target)) setMenu(false);
  });
  document.addEventListener('focusin',event=>{
    if (!header.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && menu.classList.contains('open')) {
      setMenu(false);
      toggle.focus();
    }
  });
  matchMedia('(max-width:930px)').addEventListener('change',()=>setMenu(false));
  // Um único deslocamento, definido em scroll-padding-top, para todas as seções.
  let scheduled = false;
  const progress = document.querySelector('.progress');
  function update() {
    scheduled = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    const position = Math.min(1, Math.max(0, scrollY / Math.max(1,max)));
    const threshold = header.offsetHeight + Math.min(130, innerHeight * .22);
    let active = 0;
    sections.forEach((section,i)=>{
      if(section.getBoundingClientRect().top <= threshold) active=i;
    });
    if(max>0 && scrollY >= max - 2) active=sections.length-1;
    links.forEach((a,i)=>{
      if(i===active) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
    progress.style.setProperty('--read',position);
  }
  function schedule() {
    if(scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  addEventListener('load',update);
  update();

  // Só preparamos elementos que estão inteiramente abaixo da janela. Assim
  // a volta para cima e a abertura direta de uma seção mantêm o texto visível.
  if ('IntersectionObserver' in window) {
    const targets = document.querySelectorAll([
      '.section .stage', '.p2-character-speech', '.p2-feature-grid article',
      '.p2-flow-cards button', '.preview', '.p2-plans article',
      '.payment-note', '.banner', 'footer .footer'
    ].join(','));
    const reveal = new IntersectionObserver(entries=>{
      const groups = new Map();
      for (const {target, isIntersecting, boundingClientRect, rootBounds} of entries) {
        if (!isIntersecting) {
          if (boundingClientRect.top >= (rootBounds?.bottom ?? innerHeight)) {
            target.dataset.entrance = 'waiting';
          } else {
            delete target.dataset.entrance;
          }
          continue;
        }
        if (target.dataset.entrance !== 'waiting') continue;
        if (boundingClientRect.bottom <= 0 || document.documentElement.classList.contains('still') ||
            document.body.classList.contains('p2-editing') || target.matches(':focus-within')) {
          delete target.dataset.entrance;
          continue;
        }
        // Apenas os itens que chegam juntos recebem um intervalo em sequência.
        const group = target.parentElement;
        const index = groups.get(group) || 0;
        groups.set(group, index+1);
        target.style.setProperty('--stagger', index*55+'ms');
        target.dataset.entrance = 'entering';
      }
    }, {
      // Inclui o trecho acima da tela para reconhecer também os blocos
      // ultrapassados de uma só vez ao navegar pelos links do menu.
      rootMargin: document.documentElement.scrollHeight+'px 0px 0px 0px'
    });
    targets.forEach(el=>reveal.observe(el));
    function clearEntrance(event) {
      const el = event.target;
      if (event.animationName==='section-enter' && el.dataset.entrance==='entering') {
        delete el.dataset.entrance;
        el.style.removeProperty('--stagger');
      }
    }
    document.addEventListener('animationend',clearEntrance);
    document.addEventListener('animationcancel',clearEntrance);
  }

  const steps = [...document.querySelectorAll('[role=tab]')];
  function select(tab) {
    steps.forEach(item=>{
      const active = item===tab;
      item.setAttribute('aria-selected',String(active));
      item.tabIndex = active ? 0 : -1;
      document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
    });
  }
  steps.forEach((tab,i)=>{
    tab.addEventListener('click',()=>select(tab));
    tab.addEventListener('keydown',event=>{
      if(event.target.isContentEditable) return;
      const next = {ArrowUp:(i+steps.length-1)%steps.length,ArrowDown:(i+1)%steps.length,Home:0,End:steps.length-1}[event.key];
      if(next===undefined) return;
      event.preventDefault();
      select(steps[next]);
      steps[next].focus();
    });
  });

  const cover=document.getElementById('page-slide-transition');
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href*="index.html?auth=login"]');
    if(!link || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey ||
       event.shiftKey || event.altKey || document.documentElement.classList.contains('still') ||
       matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    event.preventDefault();
    cover.classList.add('active');
    setTimeout(()=>location.assign(link.href),355);
  });
  addEventListener('pageshow',()=>cover.classList.remove('active'));
})();
