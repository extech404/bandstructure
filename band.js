const MATERIALS = {
  silicon: { name: "Silicon (Si)", Eg0: 1.17, alpha: 4.73e-4, beta: 636, me: 0.26, mh: 0.39, color: "#2E86AB" },
  germanium: { name: "Germanium (Ge)", Eg0: 0.74, alpha: 4.77e-4, beta: 235, me: 0.12, mh: 0.34, color: "#F6C85F" },
  gaas: { name: "GaAs", Eg0: 1.519, alpha: 5.41e-4, beta: 204, me: 0.067, mh: 0.45, color: "#E4572E" },
  inp: { name: "InP", Eg0: 1.424, alpha: 4.9e-4, beta: 327, me: 0.08, mh: 0.6, color:"#7FB069" },
  gan: { name: "GaN", Eg0: 3.5, alpha: 9.8e-4, beta: 830, me:0.2, mh:1.4, color:"#6A4C93" },
  zno: { name:"ZnO", Eg0:3.4, alpha:3.2e-4, beta:300, me:0.24, mh:0.59,color:"#4CC9F0" },
  cdte:{name:"CdTe", Eg0:1.6, alpha:3.8e-4, beta:170, me:0.11, mh:0.35,color:"#FFB86B"},
  mos2:{name:"MoS2", Eg0:1.9, alpha:2.5e-4, beta:100, me:0.45, mh:0.6,color:"#9B5DE5"},
  ws2:{name:"WS2", Eg0:2.1, alpha:2.5e-4, beta:120, me:0.35, mh:0.55,color:"#00BBF0"},
  sic:{name:"SiC", Eg0:2.36, alpha:2.3e-4, beta:700, me:0.42, mh:0.8,color:"#FF7A5A"}
};

const KP = 301, KMAX=1.0, CURVE_SCALE=0.6;
function genK(n=KP,kmax=KMAX){ const arr=[]; for(let i=0;i<n;i++) arr.push(-kmax+(2*kmax)*(i/(n-1))); return arr; }
function Eg_varshni(mat,T){ return mat.Eg0-(mat.alpha*T*T)/(T+mat.beta); }

function computeBands(matKey,T=300){
  const mat=MATERIALS[matKey]; const k=genK(); const Ec=[], Ev=[]; const EgT=Eg_varshni(mat,T);
  const Ce=CURVE_SCALE/Math.max(0.01,mat.me); const Ch=CURVE_SCALE/Math.max(0.01,mat.mh);
  for(let i=0;i<k.length;i++){ const kk=k[i]*k[i]; Ec.push(EgT/2+Ce*kk); Ev.push(-EgT/2-Ch*kk);}
  return {k,Ec,Ev,mat,EgT};
}

const kLabels=genK(); const n=kLabels.length;
const hsIndices={0:"Γ",[Math.floor(n*0.25)]:"X",[Math.floor(n*0.5)]:"L",[Math.floor(n*0.75)]:"K",[n-1]:"M"};
let chart=null;

function shadeColor(hex,percent){ const f=hex.slice(1),t=percent<0?0:255,p=Math.abs(percent)/100; const R=parseInt(f.substring(0,2),16), G=parseInt(f.substring(2,4),16), B=parseInt(f.substring(4,6),16); const newR=Math.round((t-R)*p+R), newG=Math.round((t-G)*p+G), newB=Math.round((t-B)*p+B); return `rgb(${newR},${newG},${newB})`; }

function baseOptions(){ return {
  responsive:true, maintainAspectRatio:false, interaction:{mode:"nearest",intersect:false},
  plugins:{legend:{display:true,labels:{color:"#ddd"}}, tooltip:{callbacks:{label:ctx=>`${ctx.dataset.label}: ${ctx.parsed.y.toFixed(3)} eV`}}},
  scales:{ x:{ticks:{color:"#ccc", callback:(v,i)=>hsIndices[i]||""}, grid:{color:"rgba(255,255,255,0.03)"}}, y:{ticks:{color:"#ccc"}, title:{display:true,text:"Energy (eV)",color:"#ccc"}, grid:{color:"rgba(255,255,255,0.04)"}} }
}; }

function buildDatasets(tempK,showValence,smooth){
  const datasets=[];
  Object.keys(MATERIALS).forEach(key=>{
    const {Ec,Ev,mat}=computeBands(key,tempK);
    datasets.push({label:`${mat.name} — CB`,data:Ec,borderColor:mat.color,borderWidth:2.6,tension:smooth?0.45:0,pointRadius:0,hidden:true});
    datasets.push({label:`${mat.name} — VB`,data:Ev,borderColor:shadeColor(mat.color,-35),borderWidth:1.6,tension:smooth?0.45:0,pointRadius:0,borderDash:[6,4],hidden:!showValence});
  });
  return datasets;
}

function destroyIfExists(obj){ if(obj && obj.destroy) try{obj.destroy();}catch(e){} }

function createEmptyChart(tempK=300){
  const ctx=document.getElementById("multiChart").getContext("2d");
  destroyIfExists(chart);
  const showValence=document.getElementById("showValence").checked;
  const smooth=document.getElementById("smoothToggle").checked;
  const datasets=buildDatasets(tempK,showValence,smooth);
  chart=new Chart(ctx,{type:"line",data:{labels:kLabels,datasets},options:baseOptions()});
  chart.options.plugins.legend.display=document.getElementById("showLegend").checked; chart.update();
}

function updateSelectedInfo(){
  if(!chart) return; const selected=[];
  Object.keys(MATERIALS).forEach((k,i)=>{try{ if(!chart.getDatasetMeta(i*2).hidden) selected.push(MATERIALS[k].name);}catch(e){}});
  document.getElementById("selectedInfo").innerText=selected.length ? "Visible: "+selected.join(", ") : "No materials visible — check a box to show a band.";
}

function onToggleMaterial(e){
  const key=e.target.dataset.key; const checked=e.target.checked;
  const keys=Object.keys(MATERIALS); const idx=keys.indexOf(key); if(idx===-1) return;
  const cbIndex=idx*2,vbIndex=cbIndex+1; if(!chart) createEmptyChart(300);
  chart.setDatasetVisibility(cbIndex,checked);
  chart.setDatasetVisibility(vbIndex,checked && document.getElementById("showValence").checked);
  chart.update(); updateSelectedInfo(); updateBandgapDisplay();
}

function rebuildDatasetsAndUpdate(){
  const showValence=document.getElementById("showValence").checked;
  const smooth=document.getElementById("smoothToggle").checked;
  const newDatasets=buildDatasets(Number(document.getElementById("tempSlider").value),showValence,smooth);
  const prevVisibility=chart.data.datasets.map(ds=>!ds.hidden);
  chart.data.datasets=newDatasets;
  for(let i=0;i<chart.data.datasets.length;i++) chart.data.datasets[i].hidden=!prevVisibility[i];
  chart.update(); updateSelectedInfo(); updateBandgapDisplay();
}

function updateBandgapDisplay(){
  const tempK=Number(document.getElementById("tempSlider").value);
  const popup=document.getElementById("tempMatList"); let texts=[];
  popup.querySelectorAll("input[type=checkbox]").forEach(cb=>{if(cb.checked){ const mat=MATERIALS[cb.dataset.key]; if(mat) texts.push(`${mat.name}: ${Eg_varshni(mat,tempK).toFixed(3)} eV`); }});
  document.getElementById("bandgapDisplay").innerText=texts.join(" | ") || "Bandgap Eg(T) will appear here";
}

function initUI(){
  const list=document.getElementById("materialList");
  Object.keys(MATERIALS).forEach(key=>{
    const mat=MATERIALS[key];
    const item=document.createElement("div"); item.className="material-item";
    const checkbox=document.createElement("input"); checkbox.type="checkbox"; checkbox.id=`chk_${key}`; checkbox.dataset.key=key;
    const sw=document.createElement("span"); sw.className="swatch"; sw.style.background=mat.color;
    const label=document.createElement("label"); label.htmlFor=checkbox.id; label.innerHTML=mat.name;
    item.appendChild(checkbox); item.appendChild(sw); item.appendChild(label); list.appendChild(item);
    checkbox.addEventListener("change",onToggleMaterial);
  });

  createEmptyChart(300);

  const def1=document.getElementById("chk_silicon"); const def2=document.getElementById("chk_gaas");
  if(def1){def1.checked=true; def1.dispatchEvent(new Event('change'));}
  if(def2){def2.checked=true; def2.dispatchEvent(new Event('change'));}

  document.getElementById("showValence").addEventListener("change",()=>rebuildDatasetsAndUpdate());
  document.getElementById("smoothToggle").addEventListener("change",()=>rebuildDatasetsAndUpdate());
  document.getElementById("showLegend").addEventListener("change",e=>{chart.options.plugins.legend.display=e.target.checked; chart.update();});

  // temperature slider
  const tempSlider=document.getElementById("tempSlider");
  const tempValue=document.getElementById("tempValue");
  tempSlider.addEventListener("input",e=>{ tempValue.innerText=e.target.value; rebuildDatasetsAndUpdate(); });

  // popup checkboxes
  const popupList=document.getElementById("tempMatList");
  Object.keys(MATERIALS).forEach(key=>{
    const mat=MATERIALS[key];
    const div=document.createElement("div"); div.className="material-item";
    const cb=document.createElement("input"); cb.type="checkbox"; cb.id=`temp_cb_${key}`; cb.dataset.key=key;
    cb.checked=false; cb.addEventListener("change",updateBandgapDisplay);
    const lbl=document.createElement("label"); lbl.htmlFor=cb.id; lbl.innerText=mat.name;
    div.appendChild(cb); div.appendChild(lbl); popupList.appendChild(div);
  });

  // Screenshot
  document.getElementById("screenshotBtn").addEventListener("click",()=>{
    const a=document.createElement("a"); a.href=chart.toBase64Image(); a.download="bandplot.png"; a.click();
  });

  // CSV Export
  document.getElementById("csvBtn").addEventListener("click",()=>{
    const rows=["Material,Band,k,Energy"];
    chart.data.datasets.forEach((ds,idx)=>{if(!chart.getDatasetMeta(idx).hidden){ ds.data.forEach((val,kidx)=>{ rows.push(`${ds.label},${ds.label.includes("CB")?"CB":"VB"},${kidx},${val}`); }); }});
    const blob=new Blob([rows.join("\n")],{type:"text/csv"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a"); a.href=url; a.download="band_data.csv"; a.click(); URL.revokeObjectURL(url);
  });

  // Custom Material
  const modal=document.getElementById("customMaterialModal");
  document.getElementById("addCustomBtn").addEventListener("click",()=>modal.style.display="block");
  document.getElementById("customAddCancel").addEventListener("click",()=>modal.style.display="none");
  document.getElementById("customAddConfirm").addEventListener("click",()=>{
    const name=document.getElementById("customName").value;
    const Eg0=parseFloat(document.getElementById("customEg0").value);
    const alpha=parseFloat(document.getElementById("customAlpha").value);
    const beta=parseFloat(document.getElementById("customBeta").value);
    const color=document.getElementById("customColor").value;
    if(!name || isNaN(Eg0) || isNaN(alpha) || isNaN(beta)) return alert("Fill all fields");
    const key=name.replace(/\s+/g,"_").toLowerCase();
    MATERIALS[key]={name,Eg0,alpha,beta,me:0.2,mh:0.4,color};
    const list=document.getElementById("materialList");
    const item=document.createElement("div"); item.className="material-item";
    const checkbox=document.createElement("input"); checkbox.type="checkbox"; checkbox.id=`chk_${key}`; checkbox.dataset.key=key;
    const sw=document.createElement("span"); sw.className="swatch"; sw.style.background=color;
    const label=document.createElement("label"); label.htmlFor=checkbox.id; label.innerHTML=name;
    item.appendChild(checkbox); item.appendChild(sw); item.appendChild(label); list.appendChild(item);
    checkbox.addEventListener("change",onToggleMaterial); modal.style.display="none"; checkbox.checked=true; checkbox.dispatchEvent(new Event('change'));
    const div=document.createElement("div"); div.className="material-item"; const cb=document.createElement("input");
    cb.type="checkbox"; cb.id=`temp_cb_${key}`; cb.dataset.key=key; cb.checked=true; cb.addEventListener("change",updateBandgapDisplay);
    const lbl=document.createElement("label"); lbl.htmlFor=cb.id; lbl.innerText=name; div.appendChild(cb); div.appendChild(lbl); popupList.appendChild(div);
  });

  // hover highlight
  const canvas=document.getElementById("multiChart");
  canvas.addEventListener("mousemove", e=>{
    if(!chart) return;
    const points=chart.getElementsAtEventForMode(e,"nearest",{intersect:false},true);
    chart.data.datasets.forEach((ds,i)=>{ ds.borderWidth=(points.find(p=>p.datasetIndex===i)?4:ds.borderWidth===4?2.6:ds.borderWidth); });
    chart.update();
  });

  updateBandgapDisplay();
}

document.addEventListener("DOMContentLoaded",()=>initUI());
