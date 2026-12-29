// SPDX-License-Identifier: GPL-3.0-only
"use strict";
const I=typeof I18n!=="undefined"?I18n:require("./i18n.js");
const bi=(es,en)=>I.pair(es,en);
const dec=v=>Number(v).toLocaleString(I.locale(),{maximumFractionDigits:1});
let instrumentMode=false, checkedRaw=null, checkedAt=0, planAmounts=[""];
function finiteField(o,k,min,max){
  if(!o||o[k]===null||o[k]===undefined||typeof o[k]==="boolean"||(typeof o[k]==="string"&&!o[k].trim()))return null;
  const n=Number(o[k]);return Number.isFinite(n)&&n>=min&&n<=max?n:null;
}
function isRecent(t,now){return Number.isFinite(t)&&t>0&&t<=now&&now-t<=15000;}
function finishEstimate(raw,sampledAt,now=Date.now()){
  // Never extrapolate a stale/paused/missing estimate. The firmware reports remaining seconds.
  if(!raw||String(raw.status).toLowerCase()!=="printing"||!isRecent(sampledAt,now))return null;
  if(typeof raw.printFileName!=="string"||!raw.printFileName.trim())return null;
  const remaining=finiteField(raw,"estimatedTime",1,1e8);
  if(remaining===null)return null;
  const result=sampledAt+remaining*1000;
  return result>=now&&Number.isFinite(result)?result:null;
}
function finishLabel(stamp,now=Date.now()){
  if(stamp===null||!Number.isFinite(stamp))return "—";
  const d=new Date(stamp),today=new Date(now),tomorrow=new Date(now);
  tomorrow.setDate(tomorrow.getDate()+1);
  const hh=d.toLocaleTimeString(I.locale(),{hour:"2-digit",minute:"2-digit",hour12:false});
  if(d.toDateString()===today.toDateString())return hh;
  if(d.toDateString()===tomorrow.toDateString())return bi("Mañana ","Tomorrow ")+hh;
  return d.toLocaleDateString(I.locale(),{day:"numeric",month:"short"})+" "+hh;
}
function stockForSlot(spools,slot){
  if(!Array.isArray(spools))return null;
  const matches=spools.filter(s=>s&&s.slot===slot&&Number.isFinite(s.g)&&s.g>=0&&s.g<=10000);
  return matches.length===1?matches[0]:null;
}
function autoFilament(raw,spools,sampledAt,now=Date.now()){
  if(!raw||!isRecent(sampledAt,now)||!["printing","pause","paused"].includes(String(raw.status).toLowerCase())||typeof raw.printFileName!=="string"||!raw.printFileName.trim())
    return {status:"idle"};
  const estimate=finiteField(raw,"estimatedRightWeight",0.0001,100000);
  if(estimate===null)return {status:"noestimate"};
  const spool=stockForSlot(spools,1);
  if(!spool)return {status:"incomplete",estimate};
  return {status:spool.g<estimate?"low":"total",estimate,stock:spool.g,loaded:[1]};
}
function checkPlan(amounts,spools){
  let rows=[],low=false,unknown=false,invalid=false;
  const raw=Array.isArray(amounts)?amounts[0]:amounts;
  if(raw!==null&&raw!==undefined&&String(raw).trim()!==""){
    const need=Number(raw);
    if(!Number.isFinite(need)||need<0||need>100000)invalid=true;
    else if(need>0){
      const spool=stockForSlot(spools,1);
      const status=!spool?"unknown":spool.g<need?"low":"ok";
      if(status==="unknown")unknown=true;if(status==="low")low=true;
      rows.push({slot:1,need,stock:spool?spool.g:null,status});
    }
  }
  return {status:invalid?"invalid":low?"low":unknown?"unknown":rows.length?"ok":"empty",rows};
}
function describeAuto(result){
  switch(result.status){
    case "low":return {level:"warning",short:bi("Revisar stock de filamento","Check filament stock"),detail:bi("Bobina activa registrada: ","Active spool stock: ")+dec(result.stock)+" g < "+dec(result.estimate)+bi(" g estimados para el trabajo completo."," g estimated for the entire job.")};
    case "total":return {level:"neutral",short:bi("Sin déficit detectado","No deficit detected"),detail:dec(result.stock)+" g / "+dec(result.estimate)+bi(" g estimados · confirma la bobina."," g estimated · verify spool.")};
    case "incomplete":return {level:"neutral",short:bi("Sin bobina activa asignada","No active spool assigned"),detail:bi("Asigna la bobina cargada en Taller → Bobinas. Estimación del trabajo: ","Assign the loaded spool in Workshop → Spools. Job estimate: ")+dec(result.estimate)+" g."};
    case "noestimate":return {level:"neutral",short:bi("Sin estimación del firmware","No firmware estimate"),detail:bi("Comprueba los gramos del laminador.","Check slicer grams.")};
    default:return {level:"neutral",short:bi("Comprobar filamento","Check filament"),detail:bi("Comprueba los gramos necesarios antes de imprimir.","Check required grams before printing.")};
  }
}
function refreshFilament(){
  if(!document.getElementById("filamentStatus"))return;
  // Demo must never expose or compare actual spool inventory against simulated firmware readings.
  const spools=typeof workshop!=="undefined"&&mode==="live"?workshop.spools:[];
  let result=mode==="live"?autoFilament(checkedRaw,spools,checkedAt):{status:"idle"};
  const output=describeAuto(result);
  $("filamentStatus").textContent=output.level==="warning"?output.short+" · "+dec(result.stock)+"/"+dec(result.estimate)+" g":output.short;
  $("filamentStatus").className="filament-status "+output.level;
  $("filamentStatus").title=output.detail;
  $("bigStock").className="card instrument-stock "+output.level;
  $("bigStockMessage").textContent=output.short;
  $("bigStockDetail").textContent=output.detail;
  $("checkAuto").textContent=output.short+" — "+output.detail;
  $("checkAuto").className="check-summary "+output.level;
  if($("workshop").open&&activeTab==="check")renderPlanResult();
}
function renderPlanResult(){
  const spools=typeof workshop!=="undefined"&&mode==="live"?workshop.spools:[];
  const r=checkPlan(planAmounts,spools);
  const messages={
    empty:bi("Introduce los gramos previstos para comprobar la bobina activa.","Enter planned grams to check the active spool."),
    invalid:bi("Introduce cantidades válidas entre 0 y 100 000 g.","Enter valid amounts between 0 and 100,000 g."),
    low:bi("Aviso: la bobina activa tiene menos gramos registrados de los necesarios.","Warning: the active spool has less recorded stock than required."),
    unknown:bi("Faltan datos de inventario para la bobina activa.","No active spool assigned in inventory."),
    ok:bi("Según el inventario registrado, la bobina activa cubre tu estimación. Confirma el stock real.","According to recorded inventory, the active spool covers your estimate. Verify actual stock.")
  };
  $("checkResult").textContent=messages[r.status];$("checkResult").className="control-status "+(r.status==="low"?"pending":r.status==="ok"?"success":r.status==="invalid"?"error":"");
  const spool=stockForSlot(spools,1),row=r.rows[0],el=$("checkStock1"),res=$("checkSlotResult1");
  if(el&&res){
    el.textContent=spool?spool.name+" · "+dec(spool.g)+" g":bi("Sin bobina asignada","No spool assigned");
    res.textContent=!row?"—":row.status==="low"?bi("Faltan ","Short by ")+dec(row.need-row.stock)+" g":row.status==="ok"?bi("Margen ","Margin ")+dec(row.stock-row.need)+" g":bi("Stock desconocido","Stock unknown");
    res.className="check-slot-result "+(row?row.status:"");
  }
}
function renderFilamentCheck(){
  const box=$("checkRows");box.replaceChildren();
  const row=document.createElement("div"),name=document.createElement("strong"),stock=document.createElement("small"),label=document.createElement("label"),input=document.createElement("input"),res=document.createElement("span");
  row.className="check-slot";name.textContent=I.t("Bobina activa");stock.id="checkStock1";
  label.textContent=bi("Gramos previstos","Planned grams");input.type="number";input.min=0;input.max=100000;input.step="any";input.inputMode="decimal";input.value=planAmounts[0];
  input.addEventListener("input",()=>{planAmounts[0]=input.validity.badInput?"invalid":input.value;renderPlanResult();});
  input.setAttribute("aria-label",bi("Gramos previstos","Planned grams"));
  res.id="checkSlotResult1";label.append(input);row.append(name,stock,label,res);box.append(row);
  refreshFilament();renderPlanResult();
}
function resetFilamentCheck(){planAmounts=[""];if(typeof document!=="undefined"&&$("workshop").open&&activeTab==="check")renderFilamentCheck();}
function refreshInstruments(raw,x,sampledAt){
  checkedRaw=raw;checkedAt=sampledAt;
  const finish=finishEstimate(raw,sampledAt);
  const finishText=finishLabel(finish);
  $("finishTime").textContent=finishText;$("bigFinish").textContent=finishText;
  $("bigFinishNote").textContent=finish!==null?bi("Según la última estimación de la impresora","From the latest printer estimate"):x&&["pause","paused","pausing"].includes(x.state)?bi("En pausa · sin hora de fin","Paused · no finish time"):bi("Solo con una impresión en curso","Only while printing");
  const pairs=[["jobState","bigState"],["fileName","bigFile"],["progress","bigProgress"],["remaining","bigRemaining"],["layer","bigLayer"],["speed","bigSpeed"],["nozzle","bigNozzle"],["nozzleTarget","bigNozzleTarget"],["bed","bigBed"],["bedTarget","bigBedTarget"]];
  for(const [a,b] of pairs)$(b).textContent=$(a).textContent;
  $("bigState").className=$("jobState").className;
  $("bigBar").style.width=$("bar").style.width;
  const progress=$("track").getAttribute("aria-valuenow");
  if(progress!==null)$("bigTrack").setAttribute("aria-valuenow",progress);else $("bigTrack").removeAttribute("aria-valuenow");
  refreshFilament();
}
function setInstrumentMode(on,persist=true){
  instrumentMode=!!on;
  document.body.classList.toggle("instruments",instrumentMode);
  document.querySelector(".dashboard").hidden=instrumentMode;$("instrumentView").hidden=!instrumentMode;
  $("instrumentButton").textContent=I.t(instrumentMode?"Vista normal":"Vista grande");
  $("instrumentButton").setAttribute("aria-pressed",String(instrumentMode));
  if(persist&&native&&typeof native.setDashboardMode==="function")try{native.setDashboardMode(instrumentMode?"instrument":"normal");}catch(_){}
  if(!instrumentMode)requestAnimationFrame(drawChart);
}
function initInstruments(){
  let stored="normal";try{if(native&&typeof native.getDashboardMode==="function")stored=native.getDashboardMode();}catch(_){}
  setInstrumentMode(stored==="instrument",false);
  $("instrumentButton").addEventListener("click",()=>setInstrumentMode(!instrumentMode));
  $("languageButton").addEventListener("change",e=>I.set(e.target.value));
  $("filamentStatus").addEventListener("click",()=>{$("workshopButton").click();selectTab("check");});
  $("clearCheck").addEventListener("click",resetFilamentCheck);
  window.addEventListener("ad5mlang",()=>{setInstrumentMode(instrumentMode,false);refreshFilament();});
  refreshFilament();
}
if(typeof window!=="undefined")document.addEventListener("DOMContentLoaded",initInstruments);
if(typeof module!=="undefined")module.exports={finishEstimate,finishLabel,autoFilament,checkPlan,stockForSlot,finiteField};
