const $=id=>document.getElementById(id), nr=n=>n==null?"–":String(n).padStart(3,"0");

// Visar fel och besked direkt på sidan
function meddela(text){
  let m=$("medd");
  if(!m){m=document.createElement("p");m.id="medd";m.setAttribute("role","alert");document.body.append(m)}
  m.textContent=text;m.hidden=false;clearTimeout(m.t);m.t=setTimeout(()=>m.hidden=true,8000);
}
window.alert=meddela;
window.addEventListener("error",e=>meddela("Fel i sidan: "+e.message));
window.addEventListener("unhandledrejection",e=>meddela("Kunde inte nå databasen: "+e.reason.message));

// Hämtar adressen ur config.js
const BAS=(typeof DB==="string"?DB:typeof firebaseConfig==="object"?firebaseConfig.databaseURL||"":"").trim().replace(/\/+$/,"");
const adressOk=/^https:\/\/[^/]+\.(firebaseio\.com|firebasedatabase\.app)$/.test(BAS)&&!BAS.includes("DITT-PROJEKT");
if(!adressOk) meddela('config.js är fel. Den ska innehålla: const DB = "adressen till din Realtime Database";');

let kod=sessionStorage.kod||"";
const url=()=>`${BAS}/personal/${encodeURIComponent(kod)}.json`;
async function anrop(adress,val){
  const r=await fetch(adress,val);
  if(r.status===401||r.status===403){
    if(adress.includes("/personal/")){sessionStorage.removeItem("kod");inloggning()}
    throw new Error("nekad. Kontrollera personalkoden och reglerna i Firebase");
  }
  if(!r.ok) throw new Error("fel "+r.status+". Kontrollera adressen i config.js");
  return r.json();
}
async function andra(fn){
  if(!adressOk){meddela("Rätta adressen i config.js först.");return null}
  if(!kod){inloggning();return null}
  const d=await anrop(url())||{}; d.ko=d.ko||[]; d.senaste=d.senaste||0;
  if(fn(d)===false) return null;
  await anrop(url(),{method:"PUT",body:JSON.stringify(d)});
  await anrop(BAS+"/publikt.json",{method:"PUT",body:JSON.stringify({aktuell:d.aktuell?.nummer??null,nasta:d.ko[0]?.nummer??null})});
  visaNu(d);
  return d;
}
function lyssna(adress,cb){
  if(!adressOk) return;
  adress=adress.replace(typeof DB==="string"?DB:BAS,BAS);
  const es=new EventSource(adress);
  const hamta=()=>anrop(adress).then(d=>cb(d||{}));
  es.addEventListener("put",hamta);es.addEventListener("patch",hamta);
}
let visaNu=()=>{};
function personal(visa){
  visaNu=d=>visa({...d,ko:d.ko||[]});
  kod?lyssna(url(),visaNu):inloggning();
}
function inloggning(){
  if($("login")) return;
  const f=document.createElement("form");f.id="login";
  f.innerHTML='<label>Personalkod<input type="password" required></label><button>Logga in</button>';
  document.querySelector("main").prepend(f);
  f.onsubmit=async e=>{e.preventDefault();
    kod=f.querySelector("input").value.trim();
    const d=await anrop(url()).catch(err=>{f.remove();inloggning();throw err});
    sessionStorage.kod=kod;f.remove();visaNu(d||{});lyssna(url(),visaNu);
  };
}

// Animerar numret varje gång det ändras
document.querySelectorAll(".nr").forEach(el=>{
  let forra=el.textContent;
  new MutationObserver(()=>{
    if(el.textContent===forra) return; forra=el.textContent;
    el.classList.remove("byt"); void el.offsetWidth; el.classList.add("byt");
  }).observe(el,{childList:true});
});
