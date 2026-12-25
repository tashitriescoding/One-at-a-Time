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
    btn.innerHTML='<svg viewBox="0 0 40 40" aria-hidden="true"><path class="shape" d="M24 4a17 17 0 1 0 12 24A14 14 0 0 1 24 4z"/>'+
      '<g class="awake"><ellipse cx="12" cy="21" rx="1.7" ry="2.4"/><ellipse cx="20" cy="24" rx="1.7" ry="2.4"/></g>'+
      '<path class="asleep" d="M10 21q2 2 4 0M18 25q2 2 4 0"/><circle class="star" cx="31" cy="11" r="2"/><circle class="star" cx="35" cy="19" r="1.2"/></svg>';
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
