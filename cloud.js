// Syncs the app's local task list with Supabase. Removing a task from the list means it was completed.
(function(){
  var KEY="one-at-a-time:v1", OWNER="one-at-a-time:owner", LIST="one-at-a-time:list", OUT="one-at-a-time:outbox";
  var raw=Storage.prototype.setItem, ls=localStorage, chain=Promise.resolve();
  function get(k,d){try{var v=JSON.parse(ls.getItem(k));return v===null?d:v;}catch(e){return d;}}
  function put(k,v){raw.call(ls,k,JSON.stringify(v));}
  function row(t){return {id:String(t.id),list_id:get(LIST),title:t.s,notes:t.n||"",due:t.d||"",urgency:t.u,created:t.t};}

  Storage.prototype.setItem=function(k,v){
    var track=this===ls&&k===KEY&&get(OWNER)&&get(LIST), old=track?get(KEY,{tasks:[]}).tasks:null;
    raw.call(this,k,v);
    if(!track) return;
    var now=JSON.parse(v).tasks, out=get(OUT,[]), before={};
    old.forEach(function(t){before[t.id]=JSON.stringify(t);});
    now.forEach(function(t){if(before[t.id]!==JSON.stringify(t)) out.push({row:row(t)});delete before[t.id];});
    Object.keys(before).forEach(function(id){out.push({done:id,at:new Date().toISOString()});});
    put(OUT,out); sync();
  };

  var link=document.createElement("a"); link.className="btn2"; link.href="account.html";
  var label=document.createTextNode("Account"); link.append(label);
  if(!/account/.test(location.pathname)) {var nav=document.querySelector(".nav"); if(nav){nav.prepend(link);
    // the done count is a status, not a button: keep it beside the app name
    var chip=document.getElementById("doneChip"); document.querySelector(".logo").after(chip);
    chip.style.marginLeft="12px"; nav.style.marginLeft="auto";
  } else document.querySelector(".head").append(link);}

  var ready=window.CONFIG&&!/YOUR-/.test(CONFIG.url)&&window.supabase;
  var db=ready?supabase.createClient(CONFIG.url,CONFIG.key):null;
  function ok(r){if(r.error) throw r.error;return r;}
  async function user(){return db?(await db.auth.getSession()).data.session?.user:null;}

  async function flush(){
    var out;
    while((out=get(OUT,[])).length){
      var op=out[0];
      var r=op.row?await db.from("tasks").upsert(op.row,{onConflict:"user_id,id"}):await db.from("tasks").update({completed_at:op.at}).eq("id",op.done);
      // drop changes that can never save (their list was deleted); keep everything else for a retry
      if(r.error&&!["23503","23514"].includes(r.error.code)) throw r.error;
      put(OUT,get(OUT,[]).slice(1));
    }
  }
  async function run(){
    var u=await user(); if(!u) return;
    var first=!get(OWNER), adopt=first?get(KEY,{tasks:[]}).tasks:[];
    if(!first&&get(OWNER)!==u.id){ls.removeItem(KEY);ls.removeItem(OUT);ls.removeItem(LIST);}
    var lists=ok(await db.from("lists").select("*").order("created_at")).data;
    if(!lists.length) lists=ok(await db.from("lists").insert({name:"My list"}).select()).data;
    if(!lists.some(function(l){return l.id===get(LIST);})) put(LIST,lists[0].id);
    put(OWNER,u.id);
    if(adopt.length) put(OUT,adopt.map(function(t){return {row:row(t)};}));
    await flush();
    var tasks=ok(await db.from("tasks").select("*").eq("list_id",get(LIST)).is("completed_at",null)).data;
    var done=ok(await db.from("tasks").select("id",{count:"exact",head:true}).eq("list_id",get(LIST)).not("completed_at","is",null)).count;
    if(get(OUT,[]).length) return flush();
    var v=JSON.stringify({done:done,tasks:tasks.map(function(t){return {id:Number(t.id),s:t.title,n:t.notes,d:t.due,u:t.urgency,t:t.created};})});
    if(v!==ls.getItem(KEY)){raw.call(ls,KEY,v);window.dispatchEvent(new StorageEvent("storage",{key:KEY,newValue:v}));}
  }
  function sync(){
    chain=chain.then(run).then(function(){label.nodeValue="Account";},function(e){console.warn(e);label.nodeValue="Not synced";});
    return chain;
  }
  window.CLOUD={db:db,sync:sync,user:user,
    list:function(){return get(LIST);},
    use:async function(id){await sync();put(LIST,id);await sync();},
    pending:function(){return get(OUT,[]).length;},
    forget:function(){[KEY,OUT,LIST,OWNER].forEach(function(k){ls.removeItem(k);});}
  };
  // doodle pointing at Account while nobody is signed in
  if(db&&document.querySelector(".nav")){
    var css=document.createElement("style");
    css.textContent=".doodle{position:absolute;right:calc(100% + 8px);top:50%;transform:translateY(-50%);display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:13px;font-weight:700;color:var(--ink2);pointer-events:none}.doodle svg{width:34px;height:20px;fill:none;stroke:var(--ink2);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}.hinting .nav>a[href='account.html']{background:var(--ink);border-color:var(--ink);color:#fff}@media (max-width:759px){.doodle{display:none}.head{flex-wrap:wrap;row-gap:10px}}";
    document.head.append(css);
    var doodle=document.createElement("div");
    doodle.className="doodle"; doodle.hidden=true;
    doodle.innerHTML='<span>make an account</span><svg viewBox="0 0 34 20" aria-hidden="true"><path d="M2 8c8 9 19 9 29 2M24 8l7 2-3 7"/></svg>';
    link.style.position="relative"; link.append(doodle);
    db.auth.onAuthStateChange(function(e,session){doodle.hidden=!!session;document.body.classList.toggle("hinting",!session);});
  }
  window.addEventListener("online",sync); window.addEventListener("focus",sync);
  sync();
})();
