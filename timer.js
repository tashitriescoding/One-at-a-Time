// Study timer: shared state, the dial, and the floating widget used on the other pages.
(function(){
  var KEY="one-at-a-time:timer", TASKS="one-at-a-time:v1";
  var NAMES={focus:"Focus",short:"Short break",long:"Long break"};
  var onPage=!!document.getElementById("timerPage"), s, audio, root, widget;
  function load(){
    var d={mode:"focus",len:{focus:25,short:5,long:15},left:1500,end:null,rounds:0,widget:false,x:1,y:1,min:false,clear:false};
    try{s=Object.assign(d,JSON.parse(localStorage.getItem(KEY)));}catch(e){s=s||d;}
    // focus is always 25 minutes and a short break 5; only the long break can be 15 to 30
    var len={focus:25,short:5,long:Math.max(15,Math.min(30,+(s.len&&s.len.long)||15))};
    if(!s.len||s.len[s.mode]!==len[s.mode]){s.end=null;s.left=len[s.mode]*60;}
    s.len=len;
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}}
  function left(){return s.end?Math.max(0,Math.ceil((s.end-Date.now())/1000)):s.left;}
  function setMode(m){s.mode=m;s.end=null;s.left=s.len[m]*60;}
  function setMinutes(m){if(s.end||s.mode!=="long")return;m=Math.max(15,Math.min(30,m));s.len.long=m;s.left=m*60;save();paint();}
  function toggle(){
    load();
    if(s.end){s.left=left();s.end=null;}
    else{
      s.end=Date.now()+s.left*1000;
      try{audio=audio||new AudioContext();audio.resume();}catch(e){}
    }
    save();paint();
  }
  function reset(){load();setMode(s.mode);save();paint();}
  // plays ringtone.mp3 from the app folder; falls back to the beeps if it can't
  var tone=new Audio("ringtone.mp3"), stopper;
  tone.preload="auto";
  function quiet(){clearTimeout(stopper);tone.pause();tone.currentTime=0;}
  function ring(){
    quiet();
    var p=tone.play(); if(p) p.catch(chime);
    stopper=setTimeout(quiet,30000);
  }
  // any click or key press stops the ringtone, and lets this page make sound later
  function wake(){
    quiet();
    try{audio=audio||new AudioContext();audio.resume();}catch(e){}
  }
  document.addEventListener("pointerdown",wake,true);
  document.addEventListener("keydown",wake,true);
  function chime(){
    if(!audio) return;
    [0,.25,.5].forEach(function(d,i){
      var o=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime+d;
      o.frequency.value=[660,880,990][i];
      g.gain.setValueAtTime(.18,t); g.gain.exponentialRampToValueAtTime(.001,t+.4);
      o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t+.4);
    });
  }

  function point(min,r){var a=min/60*2*Math.PI;return (100+r*Math.sin(a)).toFixed(2)+" "+(100-r*Math.cos(a)).toFixed(2);}
  function dial(small){
    var marks="",i;
    if(!small){
      for(i=0;i<60;i++) marks+='<path class="tick'+(i%5?'':' major')+'" d="M'+point(i,95)+'L'+point(i,i%5?92:89)+'"/>';
      for(i=0;i<60;i+=5){var p=point(i,80).split(" ");marks+='<text x="'+p[0]+'" y="'+p[1]+'">'+i+'</text>';}
    }
    return '<svg class="dial" viewBox="0 0 200 200"><circle class="face" cx="100" cy="100" r="98"/><path class="wedge"/>'+marks+
      (small?'':'<text class="motto" x="100" y="143">One thing at a time.</text>')+
      '<circle class="knob" cx="100" cy="100" r="'+(small?20:16)+'"/><circle class="eye" cx="95" cy="98" r="2.4"/><circle class="eye" cx="105" cy="98" r="2.4"/></svg>';
  }
  function clock(){
    return '<div class="clock"><div class="body">'+dial(!onPage)+'<b class="time"></b><div class="controls">'+
      '<button type="button" class="play" data-act="toggle"></button>'+
      '<button type="button" class="again" data-act="reset" aria-label="Reset timer"><span aria-hidden="true">\u21BB</span>'+(onPage?' Reset':'')+'</button></div></div></div>';
  }
  function paint(){
    var sec=left(), min=sec/60, time=Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");
    if(!root) return;
    root.dataset.mode=s.mode;
    root.querySelector(".wedge").setAttribute("d",
      min>=60?"M100 4a96 96 0 1 1 -.1 0z":min>0?"M100 100L"+point(0,96)+"A96 96 0 "+(min>30?1:0)+" 1 "+point(min,96)+"z":"");
    root.querySelector(".time").textContent=time;
    var play=root.querySelector(".play"), label=s.end?"Pause":sec<s.len[s.mode]*60?"Resume":"Start";
    if(play.textContent!==label) play.textContent=label;
    play.setAttribute("aria-label",label+" "+NAMES[s.mode].toLowerCase());
    if(onPage){
      document.title=(s.end?time+" · ":"")+"Timer · One at a time";
      var d=root.querySelector(".dial");
      d.setAttribute("aria-valuenow",Math.ceil(min));
      d.classList.toggle("locked",!!s.end||s.mode!=="long");
      d.setAttribute("aria-valuemin",s.mode==="long"?15:s.len[s.mode]);
      d.setAttribute("aria-valuemax",s.mode==="long"?30:s.len[s.mode]);
      d.setAttribute("aria-disabled",s.mode!=="long");
      document.querySelectorAll("[data-mode-btn]").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.modeBtn===s.mode);b.querySelector("small").textContent=s.len[b.dataset.modeBtn]+" min";});
      document.getElementById("rounds").textContent=s.rounds+(s.rounds===1?" focus round":" focus rounds")+" finished";
      document.getElementById("float").textContent=s.widget?"Remove widget":"Add as widget";
      var t=null;
      try{t=JSON.parse(localStorage.getItem(TASKS)).tasks.sort(function(a,b){return a.u-b.u||a.t-b.t;})[0];}catch(e){}
      document.getElementById("now").textContent=t?"Working on: "+t.s:"No task yet. Add one on the Tasks page.";
    }else{
      widget.hidden=!s.widget;
      widget.classList.toggle("min",!!s.min);
      widget.classList.toggle("clear",!!s.clear);
      var mb=widget.querySelector("[data-act=min]"), cb=widget.querySelector("[data-act=clear]");
      mb.textContent=s.min?"Expand":"Minimize";
      cb.textContent=s.clear?"Solid":"Transparent";
    }
  }
  function tick(){
    load();
    if(s.end&&left()===0){
      if(s.mode==="focus"){s.rounds++;setMode(s.rounds%4?"short":"long");}else setMode("focus");
      save();ring();
      if(root){root.classList.add("done");setTimeout(function(){root.classList.remove("done");},4000);}
    }
    paint();
  }
  function onClick(e){
    var a=e.target.closest("[data-act]"); if(!a) return;
    var act=a.dataset.act;
    if(act==="toggle") toggle();
    if(act==="reset") reset();
    if(act==="close"){
      // touch screens have no hover, so the first tap opens the options
      var w=a.parentNode;
      if(matchMedia("(hover:none)").matches&&!w.classList.contains("open")){w.classList.add("open");return;}
      load();s.widget=false;save();paint();
    }
    if(act==="min"||act==="clear"){load();s[act]=!s[act];save();paint();place();}
  }

  // drag on the big dial to set the minutes; arrow keys do the same
  function settable(d){
    d.setAttribute("role","slider"); d.setAttribute("tabindex","0");
    d.setAttribute("aria-label","Minutes"); d.setAttribute("aria-valuemin","1"); d.setAttribute("aria-valuemax","60");
    var last=null;
    function from(e){
      var r=d.getBoundingClientRect(), a=Math.atan2(e.clientX-r.left-r.width/2,-(e.clientY-r.top-r.height/2));
      var m=Math.round((a<0?a+2*Math.PI:a)/(2*Math.PI)*60)||60;
      if(last>45&&m<15) m=60; else if(last!==null&&last<15&&m>45) m=1;
      last=m; setMinutes(m);
    }
    d.onpointerdown=function(e){if(s.end||s.mode!=="long"||e.button)return;last=null;d.setPointerCapture(e.pointerId);from(e);d.onpointermove=from;};
    d.onpointerup=d.onpointercancel=function(){d.onpointermove=null;};
    d.onkeydown=function(e){
      var step={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key]; if(!step) return;
      e.preventDefault(); setMinutes(Math.ceil(left()/60)+step);
    };
  }

  // widget position is stored as a fraction of the free space, so it stays on screen at any size
  function place(){
    widget.style.left=8+s.x*Math.max(0,innerWidth-widget.offsetWidth-16)+"px";
    widget.style.top=8+s.y*Math.max(0,innerHeight-widget.offsetHeight-16)+"px";
    widget.classList.toggle("below",widget.offsetTop<100);
  }
  function draggable(){
    widget.addEventListener("pointerdown",function(e){
      if(e.button||e.target.closest("button,a")) return;
      var dx=e.clientX-widget.offsetLeft, dy=e.clientY-widget.offsetTop;
      widget.setPointerCapture(e.pointerId); widget.classList.add("drag");
      var x=s.x, y=s.y;
      widget.onpointermove=function(m){
        s.x=x=Math.max(0,Math.min(1,(m.clientX-dx-8)/Math.max(1,innerWidth-widget.offsetWidth-16)));
        s.y=y=Math.max(0,Math.min(1,(m.clientY-dy-8)/Math.max(1,innerHeight-widget.offsetHeight-16)));
        place();
      };
      widget.onpointerup=widget.onpointercancel=function(){
        widget.onpointermove=null; widget.classList.remove("drag");
        load(); s.x=x; s.y=y; save();
      };
    });
  }

  // short descriptions on hover: each one disappears after 2 seconds
  function describe(b){
    if(b.classList.contains("play")) return s.end?"Pause the countdown":"Begin counting down";
    if(b.classList.contains("again")) return "Start this timer over";
    var m=b.dataset.modeBtn, a=b.dataset.act;
    if(m) return {focus:"Time to work on your task",short:"A quick breather",long:"A longer rest"}[m];
    if(a==="close") return "Put the widget away";
    if(a==="min") return s.min?"Show the full clock":"Shrink to a small bar";
    if(a==="clear") return s.clear?"Make the widget solid":"See the page behind it";
    if(b.id==="float") return s.widget?"Stop showing it on other pages":"Keep the timer on other pages";
    if(b.classList.contains("moon")){if(b.title){b.dataset.tip=b.title;b.removeAttribute("title");}return b.dataset.tip;}
    if(b.tagName==="A") return b.closest(".tw")?"Go to the full timer":"Return to your task list";
  }
  function descriptions(){
    var tip=document.createElement("div"), current=null, wait;
    tip.className="tip"; tip.setAttribute("role","tooltip"); tip.id="tip"; document.body.append(tip);
    function hide(){clearTimeout(wait);tip.classList.remove("on");}
    function leave(){hide();if(current)current.removeAttribute("aria-describedby");current=null;}
    function show(b){
      if(b===current) return;
      leave();
      var text=b&&describe(b); if(!text) return;
      current=b; b.setAttribute("aria-describedby","tip");
      tip.textContent=text; tip.classList.add("on");
      var r=b.getBoundingClientRect(), w=tip.offsetWidth, h=tip.offsetHeight;
      var x=r.left+r.width/2-w/2, y=r.top-h-8;
      if(b.closest(".tw-menu")){x=r.left-w-8;y=r.top+(r.height-h)/2;if(x<6)x=r.right+8;}
      else if(b.dataset.act==="close"||b.dataset.act==="toggle"||b.dataset.act==="reset"||y<6) y=r.bottom+8;
      if(y+h>innerHeight-6) y=r.top-h-8;
      tip.style.left=Math.max(6,Math.min(x,innerWidth-w-6))+"px"; tip.style.top=y+"px";
      wait=setTimeout(hide,2000);
    }
    var sel=onPage?"button,a.btn2":".tw button,.tw a";
    function find(e){return e.target.closest&&e.target.closest(sel);}
    document.addEventListener("pointerover",function(e){if(e.pointerType==="touch")return;var b=find(e);if(b)show(b);else leave();});
    document.addEventListener("focusin",function(e){var b=find(e);if(b&&b.matches(":focus-visible"))show(b);});
    document.addEventListener("focusout",leave);
    document.addEventListener("pointerdown",hide);
    document.documentElement.addEventListener("pointerleave",leave);
  }

  load();
  if(onPage){
    root=document.getElementById("timerPage");
    document.getElementById("slot").innerHTML=clock();
    settable(root.querySelector(".dial"));
    root.addEventListener("click",function(e){
      onClick(e);
      var m=e.target.closest("[data-mode-btn]"); if(m){load();setMode(m.dataset.modeBtn);save();paint();}
      if(e.target.id==="float"){load();s.widget=!s.widget;save();paint();}
    });
  }else{
    widget=document.createElement("aside");
    widget.className="tw"; widget.setAttribute("aria-label","Study timer");
    widget.innerHTML=clock()+'<div class="tw-bar"><a href="timer.html">Open</a><span class="hidewrap"><button type="button" data-act="close">Hide</button>'+
      '<span class="tw-menu"><button type="button" data-act="min">Minimize</button><button type="button" data-act="clear">Transparent</button></span></span></div>';
    document.body.append(widget); root=widget;
    widget.addEventListener("click",onClick);
    draggable();
    addEventListener("resize",place);
  }
  paint();
  descriptions();
  if(widget){place();new ResizeObserver(place).observe(widget);}
  setInterval(tick,250);
  addEventListener("storage",function(e){if(e.key===KEY){load();paint();if(widget&&!widget.classList.contains("drag"))place();}});
  tick();
})();
