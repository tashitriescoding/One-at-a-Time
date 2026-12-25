(function(){
  var db=CLOUD.db, limit=20, verifiedSave=false;
  function $(id){return document.getElementById(id);}
  function say(s,err){
    var m=$("msg");
    m.textContent=s;
    m.classList.toggle("err",!!err);
  }
  if(!db) return say("Add your Supabase address and key to config.js first.",true);
  function ok(r){if(r.error) throw r.error;return r.data;}
  function act(fn){return function(){Promise.resolve(fn()).catch(function(e){say(e.message,true);});};}
  function line(text,buttons,primaryIdx){
    var d=document.createElement("div"), s=document.createElement("span"); d.className="line"; s.textContent=text; d.append(s);
    buttons.forEach(function(b,i){
      var e=document.createElement("button");
      e.className=i===primaryIdx?"btn":"btn2";
      if(/delete/i.test(b[0])) e.classList.add("danger");
      e.textContent=b[0];e.onclick=act(b[1]);d.append(e);
    });
    return d;
  }
  function load(text,sub,fn){
    if(window.LOADER) return LOADER.wrap(fn,text,sub);
    return Promise.resolve().then(fn);
  }
  function setSignoutError(err){
    var el=$("signoutError");
    if(!el) return;
    el.textContent=err||"";
    el.hidden=!err;
  }
  function updateSignoutState(status){
    var el=$("signoutState"), confirmBtn=$("confirmLogout");
    if(!el) return;
    var pending=CLOUD.pending()+(window.FILES?FILES.pending():0)+(localStorage.getItem("one-at-a-time:lookdirty")?1:0);
    if(status){el.textContent=status;}
    else if(verifiedSave&&!pending){el.textContent="Everything is saved to your account.";}
    else if(pending){el.textContent=pending+" change(s) still waiting to upload.";}
    else{el.textContent="Save your lists, tasks, and pegboard before signing out.";}
    if(confirmBtn){
      confirmBtn.textContent=verifiedSave&&!pending?"Sign out":"Sign out anyway";
      confirmBtn.classList.toggle("btn",verifiedSave&&!pending);
      confirmBtn.classList.toggle("btn2",!(verifiedSave&&!pending));
      confirmBtn.classList.toggle("danger",!(verifiedSave&&!pending));
    }
  }
  async function show(){
    var u=null;
    await load("Loading account","Checking your session & lists",async function(){
      try{
        u=await CLOUD.user();
      }catch(e){
        say(e.message||"Couldn't check your session.",true);
      }
      $("out").hidden=!!u;
      $("in").hidden=!u;
      if(!u){
        if(localStorage.getItem("one-at-a-time:owner")) say("Sign in again to save your latest changes.",true);
        return;
      }
      if(CLOUD.recovery) $("recover").hidden=false;
      say("Signed in as "+u.email);
      try{
        await CLOUD.sync();
        var lists=ok(await db.from("lists").select("*").order("created_at"));
        $("lists").replaceChildren(...lists.map(function(l){
          var active=l.id===CLOUD.list();
          var btns=[[active?"Open now":"Open",async function(){await CLOUD.use(l.id);location.href="index.html";}],
            ["Rename",async function(){var n=prompt("List name",l.name);if(n&&n.trim()){ok(await db.from("lists").update({name:n.trim().slice(0,60)}).eq("id",l.id));return show();}}]];
          if(lists.length>1) btns.push(["Delete",async function(){if(confirm("Delete this list and all its tasks?")){ok(await db.from("lists").delete().eq("id",l.id));return show();}}]);
          return line(l.name,btns,active?0:-1);
        }));
        await history(lists);
        updateSignoutState();
      }catch(e){
        say(e.message||"Couldn't load your account data.",true);
      }
    });
  }
  async function history(lists){
    lists=lists||ok(await db.from("lists").select("*"));
    var q=db.from("tasks").select("*").not("completed_at","is",null).order("completed_at",{ascending:false}).limit(limit), f=$("find").value.trim();
    if(f) q=q.ilike("title","%"+f.replace(/[\\%_]/g,"\\$&")+"%");
    var rows=ok(await q);
    $("more").hidden=rows.length<limit;
    $("history").replaceChildren(...rows.map(function(t){
      var name=(lists.find(function(l){return l.id===t.list_id;})||{}).name;
      return line(t.title+" ("+name+", "+new Date(t.completed_at).toLocaleDateString()+")",[
        ["Restore",async function(){ok(await db.from("tasks").update({completed_at:null}).eq("id",t.id));await CLOUD.sync();history();}],
        ["Delete",async function(){if(confirm("Delete forever?")){ok(await db.from("tasks").delete().eq("id",t.id));history();}}]],-1);
    }));
    if(!rows.length){
      var p=document.createElement("p");
      p.className="empty-msg";
      p.textContent="Finished tasks show up here.";
      $("history").replaceChildren(p);
    }
  }
  function creds(){return {email:$("email").value.trim(),password:$("pass").value};}
  var here=/^https?:/.test(location.protocol)?location.origin+location.pathname:CONFIG.site;
  $("login").onclick=act(async function(){await load("Signing in","Connecting to your account",async function(){ok(await db.auth.signInWithPassword(creds()));await show();});});
  $("signup").onclick=act(async function(){var c=creds();if(c.password.length<8) return say("Use at least 8 characters.",true);if(here) c.options={emailRedirectTo:here};await load("Creating account",null,async function(){var d=ok(await db.auth.signUp(c));if(d.session) await show();else say("Check your email to confirm your account.");});});
  $("forgot").onclick=act(async function(){if(!here) return say("Password reset needs the hosted app. See README.",true);await load("Sending reset link",null,async function(){ok(await db.auth.resetPasswordForEmail(creds().email,{redirectTo:here}));say("Check your email for a reset link.");});});
  $("setpass").onclick=act(async function(){if($("newpass").value.length<8) return say("Use at least 8 characters.",true);await load("Saving password",null,async function(){ok(await db.auth.updateUser({password:$("newpass").value}));$("recover").hidden=true;say("Password saved.");});});
  $("newlist").onclick=act(async function(){var n=prompt("List name");if(n&&n.trim()){await load("Creating list",null,async function(){var l=ok(await db.from("lists").insert({name:n.trim().slice(0,60)}).select().single());await CLOUD.use(l.id);await show();});}});
  $("find").oninput=act(function(){clearTimeout($("find")._t);$("find")._t=setTimeout(history,180);});
  $("more").onclick=act(function(){limit+=20;return history();});
  function every(table){return CLOUD.all(function(){return db.from(table).select("*").order("id");});}
  function base64(blob){return new Promise(function(done){var r=new FileReader();r.onload=function(){done(r.result);};r.readAsDataURL(blob);});}
  $("export").onclick=act(async function(){
    say("Preparing your download…");
    await load("Preparing download","Syncing tasks & pegboard files",async function(){
      await FILES.sync();
      var u=await CLOUD.user(), data={lists:await every("lists"),tasks:await every("tasks"),files:await every("files")};
      for(var f of data.files){if(!f.meta.link&&!f.meta.look) f.data=await base64(ok(await db.storage.from("files").download(u.id+"/"+f.id)));}
      var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));a.download="one-at-a-time.json";a.click();
      say(FILES.pending()?"Downloaded, but some files on this device haven't synced and are missing.":"Downloaded.",!!FILES.pending());
    });
  });
  async function saveWork(){
    say("Saving your changes…");
    setSignoutError("");
    var res=await load("Saving work","Syncing lists, tasks & pegboard",async function(){
      return window.FILES&&FILES.saveAll?await FILES.saveAll():{ok:await CLOUD.sync(),tasksPending:CLOUD.pending(),filesPending:0,lookPending:false,error:""};
    });
    verifiedSave=!!res.ok;
    if(verifiedSave){
      say("Everything is saved to your account.");
      updateSignoutState("Everything is saved to your account.");
    }else{
      var parts=[];
      if(res.tasksPending) parts.push(res.tasksPending+" task edit(s)");
      if(res.filesPending) parts.push(res.filesPending+" file(s)");
      if(res.lookPending) parts.push("board layout");
      var summary="Couldn't finish saving "+(parts.length?parts.join(", "):"everything")+".";
      say(summary,true);
      updateSignoutState(summary);
      setSignoutError(res.error||"Check your connection or Supabase storage permissions, then retry.");
    }
    return verifiedSave;
  }
  $("logout").onclick=function(){
    verifiedSave=false;
    setSignoutError("");
    $("signoutPanel").hidden=false;
    updateSignoutState();
  };
  $("saveWork").onclick=act(saveWork);
  $("cancelLogout").onclick=function(){$("signoutPanel").hidden=true;setSignoutError("");};
  $("confirmLogout").onclick=act(async function(){
    if(!verifiedSave){
      var okSave=await saveWork();
      if(!okSave&&!confirm("Some items couldn't be saved online. Sign out anyway?")) return;
    }
    var r=await db.auth.signOut({scope:"local"});
    if(r.error) return say("Couldn't sign out. Check your connection and try again.",true);
    await CLOUD.forget();
    location.reload();
  });
  $("remove").onclick=act(async function(){
    if(!confirm("Permanently delete your account, tasks and files?")) return;
    await load("Deleting account","Removing your files & profile",async function(){
      var u=await CLOUD.user(), paths=(await every("files")).map(function(f){return u.id+"/"+f.id;});
      while(paths.length) ok(await db.storage.from("files").remove(paths.splice(0,100)));
      ok(await db.rpc("delete_me"));await db.auth.signOut({scope:"local"});await CLOUD.forget();location.reload();
    });
  });
  db.auth.onAuthStateChange(function(e){if(e==="PASSWORD_RECOVERY") $("recover").hidden=false;});
  act(show)();
})();
