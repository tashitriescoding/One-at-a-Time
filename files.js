// Syncs pegboard files (attachments, links, stickers) and board look with Supabase.
(function(){
  var OUT="one-at-a-time:fileout", INIT="one-at-a-time:fileinit", LOOK="one-at-a-time:board", DIRTY="one-at-a-time:lookdirty", TIMER="one-at-a-time:timer";
  var lastError="";
  function get(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v===null||v===undefined?d:v;}catch(e){return d;}}
  function set(k,v){localStorage.setItem(k,JSON.stringify(v));}
  function mark(id,op){var o=get(OUT,{});o[id]={op:op,n:Date.now()+Math.random()};set(OUT,o);}
  function ok(r){if(r.error) throw r.error;return r.data;}
  function idb(mode,fn){
    return new Promise(function(res,rej){
      var open=indexedDB.open("one-at-a-time",1);
      open.onupgradeneeded=function(){open.result.createObjectStore("files",{keyPath:"id"});};
      open.onerror=function(){rej(open.error);};
      open.onsuccess=function(){
        var d=open.result, tx=d.transaction("files",mode), req=fn(tx.objectStore("files"));
        tx.oncomplete=function(){d.close();res(req.result);};
        tx.onerror=tx.onabort=function(){d.close();rej(tx.error);};
      };
    });
  }
  function readLook(){
    if(window.STORE&&STORE.get){var v=STORE.get(LOOK);if(v)return v;}
    return get(LOOK,null);
  }
  function writeLook(v){
    if(window.STORE&&STORE.set){try{STORE.set(LOOK,v);}catch(e){}}
    set(LOOK,v);
  }
  function readTimer(){
    try{
      var raw=(window.STORE&&STORE.area?STORE.area().getItem(TIMER):null)||localStorage.getItem(TIMER);
      return raw?JSON.parse(raw):null;
    }catch(e){return null;}
  }
  function flushLook(){
    var look=readLook();
    if(look){
      set(LOOK,look);
      set(DIRTY,"1");
    }
  }
  async function run(){
    lastError="";
    var db=CLOUD.db, u=await CLOUD.user(); if(!u||STORE.guest()) return false;
    if(!(await CLOUD.sync())){lastError="Task sync failed.";throw new Error(lastError);}
    var path=function(id){return u.id+"/"+id;}, store=db&&db.storage.from("files"), changed=false;
    var saved=ok(await db.from("files").select("meta").eq("id","_look"))[0], mine=readLook(), theirs=saved&&saved.meta&&saved.meta.look;
    var timerSnap=readTimer();
    if(get(DIRTY,0)&&mine){
      var merged=Object.assign({},theirs,mine,{notes:Object.assign({},theirs&&theirs.notes,mine.notes)});
      var meta={look:merged};
      if(timerSnap) meta.timer=timerSnap;
      ok(await db.from("files").upsert({id:"_look",meta:meta},{onConflict:"user_id,id"}));
      writeLook(merged);
      localStorage.removeItem(DIRTY);
      changed=true;
    }else if(theirs){
      var cur=readLook();
      if(JSON.stringify(cur)!==JSON.stringify(theirs)){writeLook(theirs);changed=true;}
    }
    var local=await idb("readonly",function(s){return s.getAll();});
    if(get(INIT,"")!==u.id){local.forEach(function(f){mark(f.id,"put");});set(INIT,u.id);}
    var out=get(OUT,{});
    for(var id in out){
      try{
        var f=local.find(function(x){return x.id===id;});
        if(out[id].op==="del"){
          await store.remove([path(id)]);
          ok(await db.from("files").delete().eq("id",id));
        }else if(f){
          if(f.blob&&!f.up){
            ok(await store.upload(path(id),f.blob,{upsert:true,contentType:f.blob.type||"application/octet-stream"}));
            f.up=true;
            await idb("readwrite",function(s){return s.put(f);});
          }
          var meta=Object.assign({},f,{type:f.blob&&f.blob.type});delete meta.blob;
          ok(await db.from("files").upsert({id:id,meta:meta},{onConflict:"user_id,id"}));
        }else{
          // Missing local entry for a "put" queue item: drop stale outbox key so it can't block sign-out forever.
          var stale=get(OUT,{}); if(stale[id]&&stale[id].n===out[id].n){delete stale[id];set(OUT,stale);}
          continue;
        }
        var now=get(OUT,{}); if(now[id]&&now[id].n===out[id].n){delete now[id];set(OUT,now);}
      }catch(e){
        lastError=(e&&e.message)||"File upload failed.";
        console.warn("file not synced",id,e);
      }
    }
    var remote=await CLOUD.all(function(){return db.from("files").select("*").order("id");});
    remote=remote.filter(function(r){return r.id!=="_look";});
    if(!CLOUD.pending()){
      var tasks=await CLOUD.all(function(){return db.from("tasks").select("id").order("id");});
      var alive=new Set(tasks.map(function(t){return t.id;}));
      for(var r of remote.slice()){
        if(r.meta&&r.meta.task&&!alive.has(r.meta.task)){
          await store.remove([path(r.id)]);
          ok(await db.from("files").delete().eq("id",r.id));
          remote.splice(remote.indexOf(r),1);
        }
      }
    }
    local=await idb("readonly",function(s){return s.getAll();});
    var waiting=get(OUT,{});
    for(var row of remote){
      if(waiting[row.id]) continue;
      var have=local.find(function(x){return x.id===row.id;}), next=Object.assign({},row.meta), type=next.type; delete next.type;
      if(have&&have.blob&&have.up) next.blob=have.blob;
      else if(!next.link) next.blob=new Blob([ok(await store.download(path(row.id)))],{type:type||"application/octet-stream"});
      next.up=true;
      if(!have||["x","y","w","r","name","task","link"].some(function(k){return have[k]!==next[k];})||!have.blob){
        await idb("readwrite",function(s){return s.put(next);});
        changed=true;
      }
    }
    var keep=new Set(remote.map(function(r){return r.id;}));
    for(var old of local){
      if(!keep.has(old.id)&&!waiting[old.id]){await idb("readwrite",function(s){return s.delete(old.id);});changed=true;}
    }
    return changed;
  }
  function sync(){return navigator.locks?navigator.locks.request("one-at-a-time-files",run):run();}
  async function saveAll(){
    flushLook();
    var local=await idb("readonly",function(s){return s.getAll();}).catch(function(){return [];});
    local.forEach(function(f){if(!f.up||f.link) mark(f.id,"put");});
    var tasksOk=await CLOUD.sync();
    var filesOk=false;
    try{await sync();filesOk=true;}catch(e){filesOk=false;if(!lastError)lastError=(e&&e.message)||"Sync failed.";}
    var dirtyLook=!!localStorage.getItem(DIRTY);
    return {
      ok:!!tasksOk&&filesOk&&!CLOUD.pending()&&!pending()&&!dirtyLook,
      tasksPending:CLOUD.pending(),
      filesPending:pending(),
      lookPending:dirtyLook,
      error:lastError
    };
  }
  function pending(){return Object.keys(get(OUT,{})).length;}
  window.FILES={mark:mark,sync:sync,saveAll:saveAll,flushLook:flushLook,pending:pending};
})();
