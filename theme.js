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
  system.addEventListener("change",function(){apply();});
  addEventListener("storage",function(e){if(e.key===KEY)apply();});
})();
