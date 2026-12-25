(function(){
  var LABELS=["Urgent","Soon","Later"], COLORS=["#FFB5C1","#FFE59A","#A9D3FF"], MINT="#B7E1D1", KEY="one-at-a-time:v1";
  var state={tasks:[],done:0}, busy=false, queueOpen=false, editing=null;
  try{var raw=localStorage.getItem(KEY); if(raw){var p=JSON.parse(raw); if(p&&Array.isArray(p.tasks)) state=p;}}catch(e){}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
  function sorted(){return state.tasks.slice().sort(function(a,b){return a.u-b.u||a.t-b.t;});}
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}

  function blob(color,id){
    return '<svg class="blob" viewBox="0 0 140 140" aria-hidden="true">'+
      '<path d="M68 8c32-6 60 14 58 44s-20 42-46 50S20 108 12 76 36 14 68 8z" fill="#fff"/>'+
      '<path class="front" id="'+(id||"")+'" d="M84 56c28-4 50 14 46 42s-30 40-56 34-34-22-28-44 18-28 38-32z" fill="'+color+'"/>'+
      '<ellipse class="eye" cx="60" cy="52" rx="4" ry="5.5" fill="#111"/><ellipse class="eye" cx="80" cy="52" rx="4" ry="5.5" fill="#111"/></svg>';
  }
  var CHECK='<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>';
  var PENCIL='<svg viewBox="0 0 16 16"><path d="M2.5 13.5l.7-3L11 2.7a1.4 1.4 0 0 1 2 2L5.5 12.5l-3 1z"/></svg>';

  function dueHtml(t){
    if(!t.d) return "";
    var p=t.d.split("-"), dt=new Date(+p[0],+p[1]-1,+p[2]), now=new Date();
    var diff=Math.round((dt-new Date(now.getFullYear(),now.getMonth(),now.getDate()))/864e5);
    var o={month:"short",day:"numeric"}; if(dt.getFullYear()!==now.getFullYear()) o.year="numeric";
    var s=dt.toLocaleDateString(undefined,o), txt, over=0;
    if(diff<0){txt="Overdue · "+s;over=1;} else if(diff===0) txt="Due today"; else if(diff===1) txt="Due tomorrow"; else txt="Due "+s;
    return '<span class="due'+(over?' over':'')+'">'+txt+'</span>';
  }
  function pop(t){return t.n?'<span class="pop" role="tooltip">'+esc(t.n)+'</span>':'';}
  function tipAttr(t){return t.n?' hastip" tabindex="0':'';}
  function editBtn(t){return '<button class="ib" data-edit="'+esc(t.id)+'" aria-label="Edit: '+esc(t.s)+'">'+PENCIL+'</button>';}

  var focus=document.getElementById("focus"), queue=document.getElementById("queue");
  var text=document.getElementById("text"), desc=document.getElementById("desc"), due=document.getElementById("due");
  var addBtn=document.getElementById("addBtn"), addLbl=document.getElementById("addLbl"), form=document.getElementById("form");
  var levels=document.getElementById("levels"), cancel=document.getElementById("cancel"), editNote=document.getElementById("editNote");
  document.getElementById("logo").innerHTML=blob("#FFE59A")+'One at a time';
  queue.addEventListener("toggle",function(){queueOpen=queue.open;});

  function render(){
    var list=sorted(), cur=list[0], rest=list.slice(1), later=rest.slice(1), nxt=rest[0];
    var chip=document.getElementById("doneChip");
    chip.hidden=!state.done; chip.textContent=state.done+" done";
    if(!cur){
      focus.innerHTML='<div class="hero"><div><p class="empty">Nothing left.</p><p class="empty-sub">All clear. Add the next thing below.</p></div>'+blob(MINT)+'</div>';
    }else{
      focus.innerHTML='<div class="task" id="task"><div class="hero"><div>'+
        '<h2 class="title'+tipAttr(cur)+'">'+esc(cur.s)+pop(cur)+'</h2>'+dueHtml(cur)+
        '<div class="tags"><span class="chip c'+cur.u+'">'+LABELS[cur.u]+'</span>'+(rest.length?'<span>'+rest.length+' more waiting</span>':'<span>Last one</span>')+'</div>'+
        '</div>'+blob(COLORS[cur.u],"front")+'</div>'+
        '<div class="focus-actions"><button class="btn" id="tick" aria-label="Mark done: '+esc(cur.s)+'">Tick it off<span class="go">'+CHECK+'</span></button>'+
        '<button class="btn2" id="editCur" data-edit="'+esc(cur.id)+'">Edit</button></div>'+
        (nxt?'<div class="next"><span class="chip c'+nxt.u+'">Next</span><div class="t"><b class="'+tipAttr(nxt).replace(/^ /,'')+'">'+esc(nxt.s)+pop(nxt)+'</b>'+dueHtml(nxt)+'</div>'+editBtn(nxt)+'</div>':'')+
        '</div>';
      document.getElementById("tick").addEventListener("click",finish);
    }
    if(later.length){
      queue.style.display="";
      queue.innerHTML='<summary>Then ('+later.length+')</summary><ol>'+
        later.map(function(t){return '<li><i style="background:'+COLORS[t.u]+'"></i><div class="t"><b class="'+tipAttr(t).replace(/^ /,'')+'">'+esc(t.s)+pop(t)+'</b>'+dueHtml(t)+'</div><small>'+LABELS[t.u]+'</small>'+editBtn(t)+'</li>';}).join("")+
        '</ol><p class="note">You can peek ahead, but you can&rsquo;t skip ahead.</p>';
      queue.open=queueOpen;
    }else{queue.style.display="none";queue.innerHTML="";}
  }

  function resetForm(){
    editing=null; text.value=""; desc.value=""; due.value="";
    form.querySelector("input[name=u][value='1']").checked=true;
    levels.classList.remove("locked"); cancel.hidden=true; editNote.hidden=true;
    addLbl.textContent="Add"; addBtn.disabled=true;
  }
  function startEdit(id){
    var t=state.tasks.filter(function(x){return String(x.id)===id;})[0]; if(!t||busy) return;
    editing=t.id; text.value=t.s; desc.value=t.n||""; due.value=t.d||"";
    form.querySelector("input[name=u][value='"+t.u+"']").checked=true;
    levels.classList.add("locked"); cancel.hidden=false; editNote.hidden=false;
    addLbl.textContent="Save"; addBtn.disabled=false;
    form.scrollIntoView({block:"center",behavior:"smooth"}); text.focus({preventScroll:true});
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest("[data-edit]"); if(b) startEdit(b.getAttribute("data-edit"));
  });
  cancel.addEventListener("click",resetForm);

  function finish(){
    if(busy) return; busy=true;
    var cur=sorted()[0]; if(!cur){busy=false;return;}
    document.getElementById("task").classList.add("leaving");
    var f=document.getElementById("front"); if(f) f.setAttribute("fill",MINT);
    document.getElementById("tick").disabled=true; document.getElementById("editCur").disabled=true;
    setTimeout(function(){
      state.tasks=state.tasks.filter(function(t){return t.id!==cur.id;});
      state.done=(state.done||0)+1; save(); busy=false;
      if(editing===cur.id) resetForm();
      render();
    },750);
  }

  text.addEventListener("input",function(){addBtn.disabled=!text.value.trim();});
  form.addEventListener("submit",function(e){
    e.preventDefault();
    var s=text.value.trim(); if(!s) return;
    if(editing!==null){
      state.tasks.forEach(function(t){if(t.id===editing){t.s=s;t.n=desc.value.trim();t.d=due.value;}});
    }else{
      var u=+form.querySelector("input[name=u]:checked").value;
      state.tasks.push({id:Date.now()+Math.random(),s:s,n:desc.value.trim(),d:due.value,u:u,t:Date.now()});
    }
    save(); resetForm(); render();
  });
  window.addEventListener("storage",function(e){
    if(e.key!==KEY) return;
    try{state=JSON.parse(e.newValue)||{tasks:[],done:0};}catch(x){return;}
    if(editing!==null&&!state.tasks.some(function(t){return t.id===editing;})) resetForm();
    render();
  });
  render();
})();
