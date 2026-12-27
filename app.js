const $=id=>document.getElementById(id), nr=n=>n==null?"–":String(n).padStart(3,"0");
let kod=sessionStorage.kod||"";
const url=()=>`${DB}/personal/${encodeURIComponent(kod)}.json`;
function fragaKod(){ if(!kod) kod=sessionStorage.kod=prompt("Personalkod")||"" }
function felKod(){ kod="";sessionStorage.removeItem("kod");alert("Fel personalkod, eller fel inställningar i Firebase. Ladda om sidan.") }

// Läser, ändrar och sparar. Försöker igen om någon annan hann före.
async function andra(fn){
  for(let i=0;i<5;i++){
    const r=await fetch(url(),{headers:{"X-Firebase-ETag":"true"}});
    if(!r.ok){felKod();return null}
    const d=await r.json()||{}; d.ko=d.ko||[]; d.senaste=d.senaste||0;
    if(fn(d)===false) return null;
    const s=await fetch(url(),{method:"PUT",headers:{"if-match":r.headers.get("ETag")},body:JSON.stringify(d)});
    if(s.status===412) continue;
    if(!s.ok){felKod();return null}
    await fetch(`${DB}/publikt.json`,{method:"PUT",body:JSON.stringify({aktuell:d.aktuell?.nummer??null,nasta:d.ko[0]?.nummer??null})});
    return d;
  }
  alert("Kunde inte spara, försök igen.");return null;
}
function lyssna(adress,cb){
  const es=new EventSource(adress);
  const hamta=async()=>{const r=await fetch(adress);if(r.ok)cb(await r.json()||{})};
  es.addEventListener("put",hamta);es.addEventListener("patch",hamta);
}
function personal(visa){ fragaKod(); lyssna(url(),d=>visa({...d,ko:d.ko||[]})) }

// Påminner om databasadressen saknas
if(DB.includes("DITT-PROJEKT")) alert("Klistra in adressen till din Firebase-databas i config.js");
// Animerar numret varje gång det ändras
document.querySelectorAll(".nr").forEach(el=>{
  let forra=el.textContent;
  new MutationObserver(()=>{
    if(el.textContent===forra) return; forra=el.textContent;
    el.classList.remove("byt"); void el.offsetWidth; el.classList.add("byt");
  }).observe(el,{childList:true});
});
