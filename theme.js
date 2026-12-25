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
