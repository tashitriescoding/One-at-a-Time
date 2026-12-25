// Syncs the app's local task list with Supabase. Removing a task from the list means it was completed.
(function(){
  var KEY="one-at-a-time:v1", OWNER="one-at-a-time:owner", LIST="one-at-a-time:list", OUT="one-at-a-time:outbox";
  var raw=Storage.prototype.setItem, ls=localStorage, chain=Promise.resolve();
  function get(k,d){try{var v=JSON.parse(ls.getItem(k));return v===null?d:v;}catch(e){return d;}}
  function put(k,v){raw.call(ls,k,JSON.stringify(v));}
  function row(t,list){return {id:String(t.id),list_id:list||get(LIST),title:t.s,notes:t.n||"",due:t.d||"",urgency:t.u,created:t.t};}

  Storage.prototype.setItem=function(k,v){
    var track=this===ls&&k===KEY&&get(OWNER)&&get(LIST), old=track?get(KEY,{tasks:[]}).tasks:null;
    raw.call(this,k,v);
    if(!track) return;
    var data=JSON.parse(v), now=data.tasks, out=get(OUT,[]), before={};
    old.forEach(function(t){before[t.id]=JSON.stringify(t);});
    now.forEach(function(t){if(before[t.id]!==JSON.stringify(t)) out.push({row:row(t,data.list)});delete before[t.id];});
    Object.keys(before).forEach(function(id){out.push({done:id,at:new Date().toISOString()});});
    put(OUT,out); sync();
  };

  var link=document.createElement("a"); link.className="btn2 acct"; link.href="account.html";
  var label=document.createTextNode("Account"); link.append(label);
  if(!/account/.test(location.pathname)) (document.querySelector(".nav")||document.querySelector(".head")).append(link);

  var ready=window.CONFIG&&!/YOUR-/.test(CONFIG.url)&&window.supabase;
  var db=ready?supabase.createClient(CONFIG.url,CONFIG.key):null;
  function ok(r){if(r.error) throw r.error;return r;}
  async function user(){return db?(await db.auth.getSession()).data.session?.user:null;}

  async function all(query){
    var rows=[], page;
    do{page=ok(await query().range(rows.length,rows.length+999)).data;rows=rows.concat(page);}while(page.length);
    return rows;
  }
  function wipeBoard(){
    ["one-at-a-time:board","one-at-a-time:fileout","one-at-a-time:fileinit"].forEach(function(k){ls.removeItem(k);});
    return new Promise(function(done){var r=indexedDB.deleteDatabase("one-at-a-time");r.onsuccess=r.onerror=done;});
  }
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
    if(!first&&get(OWNER)!==u.id){ls.removeItem(KEY);ls.removeItem(OUT);ls.removeItem(LIST);await wipeBoard();}
    var lists=ok(await db.from("lists").select("*").order("created_at")).data;
    if(!lists.length) lists=ok(await db.from("lists").insert({name:"My list"}).select()).data;
    if(!lists.some(function(l){return l.id===get(LIST);})) put(LIST,lists[0].id);
    put(OWNER,u.id);
    if(adopt.length) put(OUT,adopt.map(function(t){return {row:row(t)};}));
    await flush();
    var id=get(LIST);
    var tasks=await all(function(){return db.from("tasks").select("*").eq("list_id",id).is("completed_at",null).order("id");});
    var done=ok(await db.from("tasks").select("id",{count:"exact",head:true}).eq("list_id",id).not("completed_at","is",null)).count;
    if(get(OUT,[]).length) return flush();
    var v=JSON.stringify({list:id,done:done,tasks:tasks.map(function(t){return {id:Number(t.id),s:t.title,n:t.notes,d:t.due,u:t.urgency,t:t.created};})});
    if(v!==ls.getItem(KEY)){raw.call(ls,KEY,v);window.dispatchEvent(new StorageEvent("storage",{key:KEY,newValue:v}));}
  }
  function sync(){
    chain=chain.then(run).then(function(){label.nodeValue="Account";return true;},function(e){console.warn(e);label.nodeValue="Not synced";return false;});
    return chain;
  }
  window.CLOUD={db:db,sync:sync,user:user,
    list:function(){return get(LIST);},
    use:async function(id){
      var no="Couldn't switch lists. Check your connection and try again.", old=get(LIST);
      if(!(await sync())||get(OUT,[]).length) throw new Error(no);
      put(LIST,id);
      if(!(await sync())){put(LIST,old);throw new Error(no);}
    },
    all:all,
    pending:function(){return get(OUT,[]).length;},
    forget:function(){[KEY,OUT,LIST,OWNER].forEach(function(k){ls.removeItem(k);});return wipeBoard();}
  };
  // round icon with the app's blob peeking in; hover fills the blob yellow
  if(!/account/.test(location.pathname)){
    var css=document.createElement("style");
    css.textContent=".acct{position:relative;display:inline-flex;align-items:center;gap:8px;transition:background .2s,border-color .2s}a.btn2.acct{padding:4px 14px 4px 5px}.acct svg{width:24px;height:24px}.acct .peek{fill:var(--yellow);transition:fill .2s}a.btn2.acct:hover,a.btn2.acct:focus-visible{background:var(--yellow);border-color:transparent}.acct:hover .peek,.acct:focus-visible .peek{fill:var(--pink)}.signedout::after{content:'make an account';position:absolute;right:0;top:calc(100% + 6px);z-index:20;white-space:nowrap;background:#fff;border:1.5px solid var(--line);border-radius:999px;padding:3px 12px;font-size:12px;color:var(--ink2);opacity:0;visibility:hidden;transform:translateY(-4px);transition:opacity .15s,transform .15s,visibility .15s;pointer-events:none}.signedout:hover::after,.signedout:focus-visible::after{opacity:1;visibility:visible;transform:none}";
    document.head.append(css);
    // same shapes as the logo: white blob, coloured blob in front, two eyes
    link.insertAdjacentHTML("afterbegin",'<svg viewBox="0 0 36 36" aria-hidden="true"><clipPath id="ring"><circle cx="18" cy="18" r="18"/></clipPath><g clip-path="url(#ring)"><circle cx="18" cy="18" r="18" fill="#fff"/><path class="peek" d="M9 40C4 27 10 17 21 17S38 24 36 33 25 42 9 40z"/><ellipse cx="14" cy="14" rx="2" ry="2.8" fill="#111"/><ellipse cx="23" cy="14" rx="2" ry="2.8" fill="#111"/></g></svg>');
    if(db) db.auth.onAuthStateChange(function(e,session){link.classList.toggle("signedout",!session);});
  }
  window.addEventListener("online",sync); window.addEventListener("focus",sync);
  sync();
})();
