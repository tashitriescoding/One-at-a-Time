// Light and dark mode. Loaded in <head> so the page never flashes the wrong colors.
(function(){
  var KEY="one-at-a-time:theme", root=document.documentElement, system=matchMedia("(prefers-color-scheme: dark)"), btn;
  function saved(){try{return localStorage.getItem(KEY);}catch(e){return null;}}
  function apply(t){
    root.dataset.theme=t||saved()||(system.matches?"dark":"light");
    var dark=root.dataset.theme==="dark";
    if(btn){btn.setAttribute("aria-pressed",dark);btn.title=dark?"Switch to light mode":"Switch to dark mode";}
    dispatchEvent(new Event("themechange"));
  }
  apply();
  addEventListener("DOMContentLoaded",function(){
    btn=document.createElement("button");
    btn.type="button"; btn.className="moon"; btn.setAttribute("aria-label","Dark mode");
    btn.innerHTML=
      // sun in light mode, moon and sparkles in dark mode
      '<svg class="sun" viewBox="110 110 280 280" aria-hidden="true"><circle cx="250" cy="250" r="51"/>'+
        '<path class="line" d="M250 131v42M250 327v42M131 250h42M327 250h42M166 166l30 30M304 304l30 30M334 166l-30 30M196 304l-30 30"/></svg>'+
      '<svg class="night" viewBox="110 110 280 280" aria-hidden="true"><path d="M208 151.5A116 116 0 1 0 349.5 292C352 285 347 280 340 282C332 284 324 284 315 284A98 98 0 0 1 217 186C217 177 218 169 219.5 162C221 155 215 149.5 208 151.5Z"/>'+
        '<path class="line" d="M281 131v41M260 152h42M340 182v59M311 211h59"/></svg>';
    btn.onclick=function(){var t=root.dataset.theme==="dark"?"light":"dark";try{localStorage.setItem(KEY,t);}catch(e){}apply(t);};
    document.body.append(btn); apply(root.dataset.theme);
  });
  // the logo and title in every page header
  addEventListener("DOMContentLoaded",function(){
    document.querySelectorAll(".logo").forEach(function(el){
      el.innerHTML='<svg class="blob" viewBox="0 0 140 140" aria-hidden="true">'+
        '<path d="M68 8c32-6 60 14 58 44s-20 42-46 50S20 108 12 76 36 14 68 8z" fill="#fff"/>'+
        '<path class="front" d="M84 56c28-4 50 14 46 42s-30 40-56 34-34-22-28-44 18-28 38-32z" fill="#FFE59A"/>'+
        '<ellipse class="eye" cx="60" cy="52" rx="4" ry="5.5" fill="#111"/><ellipse class="eye" cx="80" cy="52" rx="4" ry="5.5" fill="#111"/></svg>One at a time';
    });
  });
  system.addEventListener("change",function(){apply();});
  addEventListener("storage",function(e){if(e.key===KEY)apply();});
})();

// Shared loading screen API (reference-counted so overlapping syncs don't flicker off early).
(function(){
  var depth=0, guard, el, msgEl, subEl;
  function ensure(){
    if(el) return el;
    el=document.createElement("div");
    el.className="loader";
    el.setAttribute("role","status");
    el.setAttribute("aria-live","polite");
    el.setAttribute("aria-hidden","true");
    el.innerHTML='<div class="loader-card">'+
      '<svg class="blob" viewBox="0 0 140 140" aria-hidden="true">'+
        '<path d="M68 8c32-6 60 14 58 44s-20 42-46 50S20 108 12 76 36 14 68 8z" fill="#fff"/>'+
        '<path class="front" d="M84 56c28-4 50 14 46 42s-30 40-56 34-34-22-28-44 18-28 38-32z" fill="#FFE59A"/>'+
        '<ellipse class="eye" cx="60" cy="52" rx="4" ry="5.5" fill="#111"/><ellipse class="eye" cx="80" cy="52" rx="4" ry="5.5" fill="#111"/></svg>'+
      '<p class="loader-msg"><span class="loader-text">Just a moment</span><span class="loader-dots" aria-hidden="true"></span></p>'+
      '<p class="loader-sub"></p></div>';
    msgEl=el.querySelector(".loader-text");
    subEl=el.querySelector(".loader-sub");
    (document.body||document.documentElement).append(el);
    return el;
  }
  function show(text,sub){
    depth++;
    var box=ensure();
    if(text) msgEl.textContent=text;
    subEl.textContent=sub||"";
    box.classList.add("on");
    box.setAttribute("aria-hidden","false");
    clearTimeout(guard);
    guard=setTimeout(function(){depth=0;hide();},12000);
  }
  function hide(){
    depth=Math.max(0,depth-1);
    if(depth>0||!el) return;
    clearTimeout(guard);
    el.classList.remove("on");
    el.setAttribute("aria-hidden","true");
  }
  async function wrap(promiseOrFn,text,sub){
    show(text,sub);
    try{return await (typeof promiseOrFn==="function"?promiseOrFn():promiseOrFn);}
    finally{hide();}
  }
  window.LOADER={show:show,hide:hide,wrap:wrap};
})();

// Cute sound effects for buttons, with a speaker button to turn them off. No audio files needed.
(function(){
  var KEY="one-at-a-time:sfx", ctx, last=0;
  function on(){try{return localStorage.getItem(KEY)!=="off";}catch(e){return true;}}
  // each note: [start pitch, end pitch, delay, length]
  var SOUNDS={
    pop:[[520,880,0,.09]],
    done:[[660,700,0,.1],[880,930,.08,.1],[1320,1400,.16,.18]],
    bye:[[640,320,0,.14]],
    twinkle:[[1050,1100,0,.09],[1580,1660,.07,.14]],
    hello:[[600,900,0,.08],[900,1350,.09,.12]]
  };
  function play(name){
    try{
      ctx=ctx||new AudioContext(); ctx.resume();
      SOUNDS[name].forEach(function(n){
        var o=ctx.createOscillator(), g=ctx.createGain(), t=ctx.currentTime+n[2];
        o.frequency.setValueAtTime(n[0],t); o.frequency.exponentialRampToValueAtTime(n[1],t+n[3]*.7);
        g.gain.setValueAtTime(.001,t); g.gain.exponentialRampToValueAtTime(.12,t+.012); g.gain.exponentialRampToValueAtTime(.001,t+n[3]);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t+n[3]+.02);
      });
    }catch(e){}
  }
  function pick(el){
    var word=(el.textContent+" "+(el.getAttribute("aria-label")||"")).toLowerCase();
    if(el.id==="tick"||el.classList.contains("peel")) return "done";
    if(el.classList.contains("moon")) return "twinkle";
    if(/delete|remove|hide|cancel|reset|sign out|×/.test(word)) return "bye";
    return "pop";
  }
  document.addEventListener("click",function(e){
    var el=e.target.closest("button,a,summary,label,input[type=checkbox],input[type=color]");
    if(!el||el.classList.contains("sfx")||!on()||Date.now()-last<60) return;
    last=Date.now(); play(pick(el));
  },true);
  // give the sound a moment before a link changes the page
  addEventListener("click",function(e){
    var a=e.target.closest&&e.target.closest("a[href]");
    if(!a||!on()||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute("download")) return;
    if(a.protocol!==location.protocol||a.host!==location.host) return;
    e.preventDefault(); setTimeout(function(){location.href=a.href;},130);
  });
  addEventListener("DOMContentLoaded",function(){
    var b=document.createElement("button");
    b.type="button"; b.className="sfx"; b.setAttribute("aria-label","Sound effects");
    b.innerHTML='<svg viewBox="0 0 40 40" aria-hidden="true"><path class="horn" d="M7 15h6l9-8v26l-9-8H7z"/>'+
      '<path class="waves" d="M27 14q5 6 0 12M31 9q10 11 0 22"/><path class="mute" d="M27 15l10 10M37 15l-10 10"/></svg>';
    function show(){b.setAttribute("aria-pressed",on());b.title=on()?"Turn sound effects off":"Turn sound effects on";}
    b.onclick=function(){
      var next=!on();
      try{localStorage.setItem(KEY,next?"on":"off");}catch(e){}
      show(); if(next) play("hello");
    };
    addEventListener("storage",function(e){if(e.key===KEY)show();});
    show(); document.body.append(b);
  });
})();
