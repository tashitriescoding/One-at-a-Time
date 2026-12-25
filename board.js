(function(){
  var KEY="one-at-a-time:v1", LOOK="one-at-a-time:board", COLORS=["#FFB5C1","#FFE59A","#A9D3FF"], SWATCH=COLORS.concat("#B7E1D1","#E4D4FF","#FBF9F6");
  var board=document.getElementById("board"), msg=document.getElementById("msg"), db, urls=[], run=0;
  var wide=matchMedia("(min-width:760px)");
  function read(k){return STORE.get(k);}
  function write(k,v){try{STORE.set(k,v);return true;}catch(e){say("Couldn't save. Browser storage is full or blocked.");return false;}}
  var look=read(LOOK)||{}; look.notes=look.notes||{};
  function say(s){msg.textContent=s;}
  function save(){
    if(JSON.stringify(read(LOOK))===JSON.stringify(look)) return;
    if(write(LOOK,look)&&!STORE.guest()){localStorage.setItem("one-at-a-time:lookdirty","1");share();}
  }
  function sorted(s){return s.tasks.slice().sort(function(a,b){return a.u-b.u||a.t-b.t;});}
  function el(tag,props,kids){var e=Object.assign(document.createElement(tag),props||{});(kids||[]).forEach(function(k){if(k)e.append(k);});return e;}
  function store(mode,fn){
    return new Promise(function(ok,no){
      var tx=db.transaction("files",mode), req=fn(tx.objectStore("files"));
      tx.oncomplete=function(){ok(req.result);}; tx.onerror=tx.onabort=function(){say("Couldn't save that file. It may be too large.");no(tx.error);};
    });
  }
  function put(f){return store("readwrite",function(s){return s.put(f);}).then(function(){if(!STORE.guest()){FILES.mark(f.id,"put");share();}});}
  function drop(id){return store("readwrite",function(s){return s.delete(id);}).then(function(){if(!STORE.guest()){FILES.mark(id,"del");share();}});}
  var timer;
  function share(){
    clearTimeout(timer);
    timer=setTimeout(function(){FILES.sync().then(function(changed){if(changed)render();}).catch(function(e){console.warn(e);});},800);
  }
  addEventListener("online",share); addEventListener("focus",share);
  function toPng(file,cut,forceGif){
    if(file.type==="image/gif"&&!forceGif) return Promise.resolve(file);
    return createImageBitmap(file).then(function(img){
      var k=Math.min(1,800/Math.max(img.width,img.height));
      var w=Math.max(1,Math.round(img.width*k)), h=Math.max(1,Math.round(img.height*k));
      var c=el("canvas",{width:w,height:h}), g=c.getContext("2d");
      g.drawImage(img,0,0,w,h);
      if(cut) removeBackground(g,w,h);
      return new Promise(function(ok){c.toBlob(function(b){ok(b||file);},"image/png");});
    }).catch(function(){return file;});
  }
  // clears the colour of the top-left corner, working inward from the edges
  function removeBackground(g,w,h){
    var data=g.getImageData(0,0,w,h), d=data.data, seen=new Uint8Array(w*h), stack=[], x, y;
    if(d[3]===0) return; // already transparent
    var R=d[0], G=d[1], B=d[2];
    for(x=0;x<w;x++) stack.push(x,(h-1)*w+x);
    for(y=0;y<h;y++) stack.push(y*w,y*w+w-1);
    while(stack.length){
      var i=stack.pop(), p=i*4;
      if(seen[i]) continue;
      seen[i]=1;
      if(Math.abs(d[p]-R)+Math.abs(d[p+1]-G)+Math.abs(d[p+2]-B)>40) continue;
      d[p+3]=0;
      if(i%w>0) stack.push(i-1);
      if(i%w<w-1) stack.push(i+1);
      if(i>=w) stack.push(i-w);
      if(i<w*(h-1)) stack.push(i+w);
    }
    g.putImageData(data,0,0);
  }
  function addFiles(list,task,opts){
    if(!db) return say("This browser is blocking file storage.");
    opts=opts||{};
    var box=document.getElementById("cut"), cut=!box||box.checked;
    var gifBox=document.getElementById("gifToPng");
    var picked=Array.from(list).filter(function(f){return task||f.type.indexOf("image/")===0;});
    Promise.all(picked.map(function(f,i){
      var forceGif=f.type==="image/gif"&&(opts.forceGif!==undefined?opts.forceGif:!!(gifBox&&gifBox.checked));
      return (task&&!forceGif?Promise.resolve(f):toPng(f,task?false:cut,forceGif)).then(function(blob){
        if(blob.size>10485760) return say("Files must be 10 MB or smaller.");
        var converted=blob!==f&&blob.type==="image/png";
        var name=converted?f.name.replace(/\.\w+$/,"")+".png":f.name;
        return put({id:Date.now()+"-"+Math.random(),task:task,name:name,blob:blob,x:4+i*6,y:40+i*30,w:120,r:0});
      });
    })).then(render);
  }
  function url(b){var u=URL.createObjectURL(b);urls.push(u);return u;}

  function movable(node,pos,done){
    node.style.left=pos.x+"%"; node.style.top=pos.y+"px";
    node.addEventListener("pointerdown",function(e){
      if(!wide.matches||e.button||e.target.closest("button,a,label,input,select,summary")) return;
      var sx=e.clientX-node.offsetLeft, sy=e.clientY-node.offsetTop;
      node.setPointerCapture(e.pointerId); node.classList.add("drag");
      node.onpointermove=function(m){
        pos.x=Math.max(0,Math.min(m.clientX-sx,board.clientWidth-node.offsetWidth))/board.clientWidth*100;
        pos.y=Math.max(0,m.clientY-sy);
        node.style.left=pos.x+"%"; node.style.top=pos.y+"px";
      };
      node.onpointerup=node.onpointercancel=function(){node.onpointermove=null;node.classList.remove("drag");done();fit();};
    });
  }
  function fit(){
    var h=0; Array.from(board.children).forEach(function(c){h=Math.max(h,c.offsetTop+c.offsetHeight+60);});
    board.style.height=h+"px";
  }

  // plus button: choose a file, or type a link
  function addMenu(id,input){
    var field=el("input",{type:"text",placeholder:"Paste a link, press Enter",ariaLabel:"Link address",hidden:true});
    var plus=el("button",{className:"plus",type:"button",textContent:"+",ariaLabel:"Add a file or link"});
    var link=el("button",{type:"button",textContent:"Link",onclick:function(){field.hidden=false;field.focus();}});
    var box=el("div",{className:"add"},[plus,el("div",{className:"menu"},[el("label",{className:"attach"},["File",input]),link,field])]);
    plus.onclick=function(){box.classList.toggle("open");};
    field.onkeydown=function(e){
      if(e.key!=="Enter") return;
      var v=field.value.trim(), u;
      if(!v) return;
      try{u=new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v)?v:"https://"+v);}catch(x){return say("That link doesn't look right.");}
      if(u.protocol!=="http:"&&u.protocol!=="https:") return say("Links need to start with http or https.");
      if(!db) return say("This browser is blocking storage.");
      put({id:Date.now()+"-"+Math.random(),task:String(id),name:u.hostname.replace(/^www\./,""),link:u.href}).then(render);
    };
    return box;
  }

  function fileChip(f){
    var u=f.link||url(f.blob), img=!f.link&&f.blob.type.indexOf("image/")===0;
    return el("span",{className:"file"},[
      el("a",f.link?{href:u,target:"_blank",rel:"noopener noreferrer",title:u}:{href:u,download:f.name,title:"Download "+f.name},[img?el("img",{src:u,alt:f.name}):f.name]),
      el("button",{className:"x",type:"button",textContent:"×",ariaLabel:"Remove "+f.name,onclick:function(){drop(f.id).then(render);}})
    ]);
  }
  function sticky(t,i,files,top,open){
    var l=look.notes[t.id]=look.notes[t.id]||{};
    var cols=Math.max(1,Math.floor(board.clientWidth/((look.size||220)+30)));
    if(l.x===undefined){l.x=(i%cols)*(100/cols)+2; l.y=30+Math.floor(i/cols)*((look.size||220)+50);}
    function set(k,v){l[k]=v;save();render();}
    var opts=el("div",{className:"opt"},SWATCH.map(function(c){
      var b=el("button",{className:"sw",type:"button",ariaLabel:"Color "+c,onclick:function(){set("c",c);}});b.style.background=c;return b;
    }));
    var pick=el("input",{type:"color",value:l.c||COLORS[t.u],ariaLabel:"Custom color",onchange:function(){set("c",pick.value);}});
    var fix=el("select",{ariaLabel:"Fastener",onchange:function(){set("f",fix.value);}},[["tack","Pin"],["tape","Tape"],["none","Plain"]].map(function(o){return el("option",{value:o[0],textContent:o[1]});}));
    fix.value=l.f||"tack";
    var input=el("input",{type:"file",multiple:true,onchange:function(){addFiles(input.files,String(t.id));}});
    opts.append(pick,fix);
    var det=el("details",{open:open.has(String(t.id))},[el("summary",{textContent:"Style"}),opts]);
    var node=el("article",{className:"pin sticky "+(l.f||"tack")},[
      el("h2",{textContent:t.s}), t.d&&el("span",{className:"due",textContent:"Due "+new Date(t.d+"T00:00").toLocaleDateString(undefined,{month:"short",day:"numeric"})}), t.n&&el("p",{textContent:t.n}),
      el("div",{className:"files"},files.map(fileChip)),
      addMenu(t.id,input),
      det
    ]);
    node.dataset.id=t.id;
    node.style.setProperty("--c",l.c||COLORS[t.u]);
    node.style.setProperty("--r",look.tidy?"0deg":((Math.floor(t.t/7)%5)-2)+"deg");
    node.ondragover=function(e){e.preventDefault();};
    node.ondrop=function(e){e.preventDefault();addFiles(e.dataTransfer.files,String(t.id));};
    if(top) addCorner(node,t.id,files);
    movable(node,l,save);
    return node;
  }
  // drag the corner of the top note to peel it off; Enter or Space works from the keyboard
  function addCorner(node,id,files){
    var b=el("button",{className:"peel",type:"button",ariaLabel:"Peel off when done"});
    var sx,sy,pulled=0,holding=false;
    function reset(){holding=false;node.classList.remove("pulling");node.style.removeProperty("--p");}
    b.onpointerdown=function(e){
      if(e.button) return;
      e.preventDefault(); holding=true; pulled=0; sx=e.clientX; sy=e.clientY;
      b.setPointerCapture(e.pointerId); node.classList.add("pulling");
    };
    b.onpointermove=function(e){
      if(!holding) return;
      pulled=Math.max(0,((sx-e.clientX)+(sy-e.clientY))*0.8);
      node.style.setProperty("--p",Math.min(34+pulled,node.offsetWidth)+"px");
    };
    b.onpointerup=function(){
      if(!holding) return;
      if(pulled>90){holding=false;peel(node,id,files);} else reset();
    };
    b.onpointercancel=reset;
    b.onclick=function(e){if(e.detail===0) peel(node,id,files);};
    node.classList.add("top");
    node.append(el("span",{className:"hint",textContent:"Peel off when done"}),b);
  }
  function peel(node,id,files){
    node.classList.add("peeling");
    node.querySelector(".peel").disabled=true;
    setTimeout(function(){
      var s=STORE.tasks(), cur=sorted(s)[0];
      if(!cur||cur.id!==id) return render();
      if(!STORE.complete(id)) return render();
      delete look.notes[id]; save();
      render();
    },600);
  }
  function sticker(f){
    function change(k,v){f[k]=v;put(f).then(render);}
    function btn(txt,label,fn){return el("button",{className:"x",type:"button",textContent:txt,ariaLabel:label,onclick:fn});}
    var node=el("div",{className:"pin sticker"},[el("img",{src:url(f.blob),alt:f.name}),el("div",{className:"bar"},[
      btn("−","Smaller",function(){change("w",Math.max(50,f.w-20));}), btn("+","Bigger",function(){change("w",Math.min(360,f.w+20));}),
      btn("↻","Rotate",function(){change("r",(f.r+15)%360);}), btn("×","Remove sticker",function(){drop(f.id).then(render);})
    ])]);
    node.style.setProperty("--w",f.w+"px"); node.style.setProperty("--r",f.r+"deg");
    node.querySelector("img").onload=fit;
    movable(node,f,function(){put(f);});
    return node;
  }

  function render(){
    var mine=++run;
    (db?store("readonly",function(s){return s.getAll();}):Promise.resolve([])).then(function(files){
      if(mine!==run) return;
      look=read(LOOK)||{}; look.notes=look.notes||{}; size.value=look.size||220; theme();
      var s=read(KEY), tasks=s&&s.tasks?sorted(s):[];
      var open=new Set(Array.from(board.querySelectorAll("details[open]"),function(d){return d.closest("article").dataset.id;}));
      urls.forEach(URL.revokeObjectURL); urls=[];
      board.style.setProperty("--w",(look.size||220)+"px");
      board.replaceChildren();
      tasks.forEach(function(t,i){board.append(sticky(t,i,files.filter(function(f){return f.task===String(t.id);}),i===0,open));});
      files.filter(function(f){return !f.task;}).forEach(function(f){board.append(sticker(f));});
      if(!tasks.length) say("No notes yet. Add a task on the Tasks page and it shows up here.");
      save(); fit();
    });
  }

  var bg=document.getElementById("bg"), hole=document.getElementById("hole"), size=document.getElementById("size");
  // the board keeps separate colors for light and dark
  function dark(){return document.documentElement.dataset.theme==="dark";}
  function theme(){
    bg.value=look[dark()?"darkBg":"bg"]||(dark()?"#2a2634":"#f7f3ef");
    hole.value=look[dark()?"darkHole":"hole"]||(dark()?"#4a4459":"#d9d2ca");
    var r=document.documentElement.style;r.setProperty("--bg",bg.value);r.setProperty("--hole",hole.value);
  }
  size.value=look.size||220; theme();
  addEventListener("themechange",theme);
  bg.oninput=hole.oninput=function(){
    look[dark()?"darkBg":"bg"]=bg.value;look[dark()?"darkHole":"hole"]=hole.value;save();theme();
  };
  size.onchange=function(){look.size=+size.value;save();render();};
  document.getElementById("tidy").onclick=function(){look.tidy=true;look.notes=Object.fromEntries(Object.entries(look.notes).map(function(e){return[e[0],{c:e[1].c,f:e[1].f}];}));save();render();};
  var add=document.getElementById("addSticker");
  add.onchange=function(){addFiles(add.files,null);add.value="";};
  board.ondragover=function(e){e.preventDefault();};
  board.ondrop=function(e){e.preventDefault();if(!e.target.closest(".sticky"))addFiles(e.dataTransfer.files,null);};
  function refresh(){if(db&&db.name!==STORE.dbName()) return location.reload();if(!board.querySelector(".drag,.pulling,.add.open"))render();}
  addEventListener("storage",function(e){if(e.key===KEY||e.key===LOOK)refresh();});
  addEventListener("work",refresh);
  wide.addEventListener("change",render);

  function clipboardFiles(cd){
    if(!cd) return [];
    var direct=Array.from(cd.files||[]);
    if(direct.length) return direct;
    return Array.from(cd.items||[]).filter(function(item){return item.kind==="file";}).map(function(item,idx){
      var f=item.getAsFile();
      if(!f) return null;
      var ext=(item.type.split("/")[1]||"png").replace("+xml","");
      return f.name?f:new File([f],"pasted-"+Date.now()+"-"+(idx+1)+"."+ext,{type:f.type||item.type});
    }).filter(Boolean);
  }

  document.addEventListener("paste",function(e){
    if(e.target&&e.target.matches("input,textarea,[contenteditable]")) return;
    var files=clipboardFiles(e.clipboardData);
    if(!files.length) return;
    e.preventDefault();
    var note=board.querySelector(".sticky:hover");
    if(!note&&!files.some(function(f){return f.type.indexOf("image/")===0;})){
      return say("To paste a file, hover over a note first.");
    }
    var gifBox=document.getElementById("gifToPng");
    var hasGif=files.some(function(f){return f.type==="image/gif";});
    var forceGif=hasGif&&gifBox&&!gifBox.checked?confirm("Convert pasted GIF(s) to static PNG on the board? Cancel to keep GIF animation."):undefined;
    addFiles(files,note?note.dataset.id:null,{forceGif:forceGif});
  });

  STORE.ready.then(function(){
  var req=indexedDB.open(STORE.dbName(),1);
  req.onupgradeneeded=function(){req.result.createObjectStore("files",{keyPath:"id"});};
  req.onsuccess=function(){db=req.result;db.onversionchange=function(){db.close();location.reload();};render();share();};
  req.onerror=function(){say("File storage is blocked, so attachments and stickers are off.");render();};
  });
})();
