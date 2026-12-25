// Where work lives. Signed in: localStorage, synced to the account. Guest: this tab only.
(function(){
  var KEY="one-at-a-time:v1", LOOK="one-at-a-time:board", TIMER="one-at-a-time:timer", OWNER="one-at-a-time:owner", OUT="one-at-a-time:outbox";
  var ls=localStorage, ss=sessionStorage, PRE="one-at-a-time-guest-", SEEN="one-at-a-time:seen:";
  var sid=ss.getItem("oaat:sid"); if(!sid){sid=Date.now()+"-"+Math.random().toString(36).slice(2);ss.setItem("oaat:sid",sid);}
  function guest(){return !ls.getItem(OWNER)||ss.getItem(KEY)!==null||ss.getItem(LOOK)!==null;}
  function area(){return guest()?ss:ls;}
  function get(k){try{return JSON.parse(area().getItem(k));}catch(e){return null;}}
  function set(k,v){area().setItem(k,JSON.stringify(v));}
  function changed(){dispatchEvent(new Event("work"));}
  function tasks(){var d=get(KEY);return d&&Array.isArray(d.tasks)?d:{tasks:[],done:0};}
  function queue(op){var o=JSON.parse(ls.getItem(OUT)||"[]");o.push(op);ls.setItem(OUT,JSON.stringify(o));}
  function commit(d,op){
    try{set(KEY,d);if(!guest()){queue(op(d));if(window.CLOUD)CLOUD.sync();}}
    catch(e){alert("Couldn't save. Browser storage is full or blocked.");return false;}
    changed();return true;
  }
  function open(name){return new Promise(function(res,rej){var r=indexedDB.open(name,1);r.onupgradeneeded=function(){r.result.createObjectStore("files",{keyPath:"id"});};r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};});}
  function run(d,mode,fn){return new Promise(function(res,rej){var tx=d.transaction("files",mode),q=fn(tx.objectStore("files"));tx.oncomplete=function(){res(q&&q.result);};tx.onerror=tx.onabort=function(){rej(tx.error);};});}
  async function move(from,to,each){
    var a=await open(from), files=await run(a,"readonly",function(s){return s.getAll();});
    if(files.length){var b=await open(to);await run(b,"readwrite",function(s){files.forEach(function(f){s.put(f);});});b.close();if(each)files.forEach(each);}
    a.close();indexedDB.deleteDatabase(from);
  }
  // work saved by the older version while signed out moves into this tab once
  var ready=Promise.resolve();
  if(!ls.getItem("one-at-a-time:migrated")){
    ls.setItem("one-at-a-time:migrated","1");
    if(!ls.getItem(OWNER)){
      [KEY,LOOK,TIMER].forEach(function(k){var v=ls.getItem(k);if(v!==null){ss.setItem(k,v);ls.removeItem(k);}});
      ready=move("one-at-a-time",PRE+sid).catch(console.warn);
    }
  }
  // delete files left behind by guest tabs that have been closed
  function seen(){ls.setItem(SEEN+sid,Date.now());}
  seen();addEventListener("pagehide",seen);
  if(navigator.locks&&indexedDB.databases){
    navigator.locks.request("oaat-tab-"+sid,function(){return new Promise(function(){});});
    Promise.all([indexedDB.databases(),navigator.locks.query()]).then(function(r){
      var live=r[1].held.map(function(l){return l.name;});
      r[0].forEach(function(d){
        if(d.name.indexOf(PRE)) return;
        var id=d.name.slice(PRE.length);
        if(id!==sid&&live.indexOf("oaat-tab-"+id)<0&&Date.now()-(+ls.getItem(SEEN+id)||0)>60000){indexedDB.deleteDatabase(d.name);ls.removeItem(SEEN+id);}
      });
    });
  }
  window.STORE={guest:guest,area:area,get:get,set:set,tasks:tasks,ready:ready,move:move,changed:changed,
    dbName:function(){return guest()?PRE+sid:"one-at-a-time";},
    save:function(t){
      var d=tasks(), i=d.tasks.findIndex(function(x){return x.id===t.id;});
      if(i<0) d.tasks.push(t); else d.tasks[i]=t;
      return commit(d,function(){return {row:{id:String(t.id),list_id:d.list||JSON.parse(ls.getItem("one-at-a-time:list")),title:t.s,notes:t.n||"",due:t.d||"",urgency:t.u,created:t.t}};});
    },
    complete:function(id){
      var d=tasks(), n=d.tasks.length;
      d.tasks=d.tasks.filter(function(x){return x.id!==id;}); if(n===d.tasks.length) return false;
      d.done=(d.done||0)+1;
      return commit(d,function(){return {done:String(id),at:new Date().toISOString()};});
    }
  };
  addEventListener("DOMContentLoaded",function(){
    var p=document.createElement("p"), m=document.querySelector("main");
    p.className="note";p.textContent="Not signed in: your work is cleared when you close this tab. Sign in from Account to keep it.";
    function show(){p.hidden=!guest();}
    m.append(p);show();addEventListener("work",show);addEventListener("storage",show);
  });
})();
