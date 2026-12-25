// Syncs pegboard files (attachments, links, stickers) with Supabase. Run upgrade.sql once first.
(function(){
  var OUT="one-at-a-time:fileout", INIT="one-at-a-time:fileinit";
  function get(k,d){try{return JSON.parse(localStorage.getItem(k))||d;}catch(e){return d;}}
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
  async function run(){
    var db=CLOUD.db, u=await CLOUD.user(); if(!u||STORE.guest()) return false;
    if(!(await CLOUD.sync())) throw new Error("offline");
    var path=function(id){return u.id+"/"+id;}, store=db&&db.storage.from("files"), changed=false;
    var LOOK="one-at-a-time:board", DIRTY="one-at-a-time:lookdirty";
    var saved=ok(await db.from("files").select("meta").eq("id","_look"))[0], mine=get(LOOK,null), theirs=saved&&saved.meta.look;
    if(get(DIRTY,0)&&mine){
      var merged=Object.assign({},theirs,mine,{notes:Object.assign({},theirs&&theirs.notes,mine.notes)});
      ok(await db.from("files").upsert({id:"_look",meta:{look:merged}},{onConflict:"user_id,id"}));
      if(JSON.stringify(get(LOOK,null))===JSON.stringify(mine)){set(LOOK,merged);localStorage.removeItem(DIRTY);}
    }else if(theirs) set(LOOK,theirs);
    var local=await idb("readonly",function(s){return s.getAll();});
    if(get(INIT,"")!==u.id){local.forEach(function(f){mark(f.id,"put");});set(INIT,u.id);}
    var out=get(OUT,{});
    for(var id in out){
      try{
        var f=local.find(function(x){return x.id===id;});
        if(out[id].op==="del"){ok(await store.remove([path(id)]));ok(await db.from("files").delete().eq("id",id));}
        else if(f){
          if(f.blob&&!f.up){ok(await store.upload(path(id),f.blob,{upsert:true,contentType:f.blob.type||"application/octet-stream"}));f.up=true;await idb("readwrite",function(s){return s.put(f);});}
          var meta=Object.assign({},f,{type:f.blob&&f.blob.type});delete meta.blob;
          ok(await db.from("files").upsert({id:id,meta:meta},{onConflict:"user_id,id"}));
        }
        var now=get(OUT,{}); if(now[id]&&now[id].n===out[id].n){delete now[id];set(OUT,now);}
      }catch(e){console.warn("file not synced",id,e);}
    }
    var remote=await CLOUD.all(function(){return db.from("files").select("*").order("id");});
    remote=remote.filter(function(r){return r.id!=="_look";});
    // files whose task was deleted for good are removed; finished tasks keep theirs so Restore works
    if(!CLOUD.pending()){
      var tasks=await CLOUD.all(function(){return db.from("tasks").select("id").order("id");});
      var alive=new Set(tasks.map(function(t){return t.id;}));
      for(var r of remote.slice()){
        if(r.meta.task&&!alive.has(r.meta.task)){
          ok(await store.remove([path(r.id)]));ok(await db.from("files").delete().eq("id",r.id));
          remote.splice(remote.indexOf(r),1);
        }
      }
    }
    local=await idb("readonly",function(s){return s.getAll();});
    var waiting=get(OUT,{});
    for(var row of remote){
      if(waiting[row.id]) continue;
      var have=local.find(function(x){return x.id===row.id;}), next=Object.assign({},row.meta), type=next.type; delete next.type;
      if(have&&have.blob) next.blob=have.blob;
      else if(!next.link) next.blob=new Blob([ok(await store.download(path(row.id)))],{type:type});
      if(!have||["x","y","w","r"].some(function(k){return have[k]!==next[k];})){await idb("readwrite",function(s){return s.put(next);});changed=true;}
    }
    var keep=new Set(remote.map(function(r){return r.id;}));
    for(var old of local){
      if(!keep.has(old.id)&&!waiting[old.id]){await idb("readwrite",function(s){return s.delete(old.id);});changed=true;}
    }
    return changed;
  }
  window.FILES={mark:mark,
    sync:function(){return navigator.locks?navigator.locks.request("one-at-a-time-files",run):run();},
    pending:function(){return Object.keys(get(OUT,{})).length;}
  };
})();
