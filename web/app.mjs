import {months,selected,errorBp,csv,withBaseline,history as byDecision,compare,scale,byGap} from "./model.mjs?v=edition";
import {timeline} from "./timeline.mjs";

const el=id=>document.getElementById(id);
const date=value=>new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"}).format(new Date(value+"T00:00:00Z"));
const month=value=>new Intl.DateTimeFormat("en-CA",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(value+"-01T00:00:00Z"));
const rate=value=>value.toFixed(2)+"%";
const signed=value=>(value>0?"+":"")+value+" bp";
let records=[],visible=[],focusDecision;

function node(tag,text="",cls=""){
  const item=document.createElement(tag);
  item.textContent=text;
  if(cls)item.className=cls;
  return item;
}
function link(text,url){
  const a=node("a",text);
  a.href=url;
  return a;
}
function stat(name,value,note){
  const card=node("div");
  card.append(node("span",name),node("strong",value),node("small",note));
  return card;
}
function score(){
  const {survey:s,baseline:b,closer,equal,worse,inside}=compare(visible);
  el("headline").textContent=s.hits+" of "+s.total+" survey medians matched the decision";
  const tally = node("span","","tally");
  for (const [label,n] of [["Survey closer",closer],["Tied",equal],["No change closer",worse]]) {
    const side=node("span",label+" ");
    side.append(node("b",n));
    tally.append(side);
  }
  el("reading").replaceChildren(tally,node("span","No change means keeping the last announced rate known when the survey came out. One basis point (bp) is 0.01 percentage point."));
  el("scores").append(
    stat("Survey median",s.mae.toFixed(1)+" bp","Average gap · "+s.hits+" exact matches"),
    stat("No change",b.mae.toFixed(1)+" bp","Average gap · "+b.hits+" exact matches"),
    stat("Inside the middle half",inside+" of "+s.total,"Decisions within the survey band, including its ends")
  );
  el("caption").textContent="Rates in percent. Error is the median minus the decision. One basis point (bp) is 0.01 percentage point.";
}
function decision(){
  const r=visible[0],first=visible.at(-1);
  el("headline").textContent=month(r.target)+" decision";
  const p=el("reading");
  p.replaceChildren();
  if(r.actual===null)p.append("This decision is pending in the saved data. ");
  else p.append("On ",link(date(r.decision),r.decision_source)," the Bank announced "+rate(r.actual)+". ");
  p.append("The latest eligible survey, published ",link(date(r.published),r.source),", put the median at "+rate(r.median)+" across "+r.respondents+" responses.");
  const err=errorBp(r);
  el("scores").append(
    stat("First public median",rate(first.median),date(first.published)),
    stat("Last public median",rate(r.median),date(r.published)),
    stat("Bank decision",r.actual===null?"Pending":rate(r.actual),err===null?"Excluded from scores":err===0?"The last median matched":"Last median "+Math.abs(err)+" bp too "+(err>0?"high":"low"))
  );
  el("caption").textContent="All eligible surveys, newest first. The error is the median minus the announced rate.";
}
function plot(single){
  const area=el("plot"),axis=scale(visible);
  const pending=visible[0].actual===null;
  el("actual-key").hidden=pending;
  el("chart-title").textContent=single?"What did each survey expect for "+month(visible[0].target)+"?":"Where did the forecasts miss"+(el("year").value?" in "+el("year").value:"")+"?";
  el("hint").textContent=(single?"Select a publication date to read that survey.":"Select a decision to follow its earlier forecasts.")+
    (pending?"":" A diamond inside a circle marks a match. 25 bp is a quarter of a percentage point.")+" All rates are percentages.";
  const labels=node("div","","plot-row axis"),ticks=node("span","","ticks");
  for(let i=0;i<=4;i++)ticks.append(node("span",rate(axis.min+(axis.max-axis.min)*i/4)));
  labels.append(node("span",single?"Published":"Decision"),ticks,node("span",pending?"Median":"Median error"));
  area.replaceChildren(labels);
  for(const r of visible){
    const row=link("",single?r.source:"?target="+r.target+"#results");
    row.className="plot-row";
    const label=single?date(r.published):month(r.target);
    const line=node("span","","track");
    const range=node("i","","band"),median=node("i","","forecast");
    range.style.left=axis.position(r.low)+"%";
    range.style.width=(axis.position(r.high)-axis.position(r.low))+"%";
    median.style.left=axis.position(r.median)+"%";
    line.append(range);
    if(!pending){
      const actual=node("i","","actual");
      actual.style.left=axis.position(r.actual)+"%";
      line.append(actual);
    }
    line.append(median);
    const err=errorBp(r);
    const result=pending?rate(r.median):err===0?"Match":Math.abs(err)+" bp "+(err>0?"high":"low");
    const title=label+". Median "+rate(r.median)+". Middle half "+rate(r.low)+" to "+rate(r.high)+
      (pending?". Decision pending.":". Bank "+rate(r.actual)+". "+result+".");
    row.title=title;row.setAttribute("aria-label",title);
    row.append(node("span",label),line,node("span",result,err===0?"hit":""));
    area.append(row);
  }
}
function table(){
  const body=el("rows");
  body.replaceChildren();
  for(const r of visible){
    const tr=body.insertRow();
    const err=errorBp(r);
    for(const item of [link(date(r.published),r.source),r.days??"—",r.respondents,
      rate(r.low)+" – "+rate(r.high),rate(r.median),link(rate(r.baseline)+" · "+date(r.baseline_date),r.baseline_source),
      r.decision?link(date(r.decision),r.decision_source):month(r.target),
      r.actual===null?"Pending":rate(r.actual),err===null?"—":signed(err)])tr.insertCell().append(item);
  }
}
function draw(){
  const view=el("view").value,target=el("target").value,year=el("year").value,single=view==="target";
  el("target").disabled=!single;el("year").disabled=single;
  el("meetings").hidden=!single;el("years").hidden=single;
  visible=single?selected(records,target,"target"):byDecision(records,view,year);
  el("selection").textContent=single ? "All eligible surveys" :
    (year || "All years")+" / "+el("view").selectedOptions[0].textContent;
  el("ranking").hidden=single;
  if(single)focusDecision(target);
  const params=new URLSearchParams(single?{target}:{view});
  if(!single&&year)params.set("year",year);
  if(!single && el("largest").checked){
    params.set("sort","gap");
    visible=byGap(visible);
  }
  el("share").href="?"+params+"#results";
  el("scores").replaceChildren();
  for(const id of ["scores","chart","numbers","download"])el(id).hidden=!visible.length;
  table();
  if(!visible.length){
    el("headline").textContent="No qualifying decisions";
    el("reading").textContent="Try all years or a shorter forecast horizon.";
    return;
  }
  if(single)decision();else score();
  plot(single);
}
function restore(){
  const params=new URLSearchParams(location.search);
  const set=(id,value)=>{if([...el(id).options].some(o=>o.value===value))el(id).value=value;};
  el("view").value="latest";el("year").value="";el("target").value=byDecision(records)[0].target;
  el("largest").checked=params.get("sort")==="gap";
  set("target",params.get("target"));set("year",params.get("year"));
  set("view",params.get("target")?"target":params.get("view"));
  draw();
}
async function start(){
  try{
    const response=await fetch("./data/scorecard.json");
    if(!response.ok)throw Error("snapshot unavailable");
    const data=await response.json();
    records=withBaseline(data);
    for(const target of months(records)){
      const pending=records.find(r=>r.target===target).actual===null;
      el("target").add(new Option(month(target)+(pending?" · pending":""),target));
    }
    const completed=byDecision(records),pending=months(records.filter(r=>r.actual===null)).at(-1);
    for(const year of new Set(completed.map(r=>r.target.slice(0,4))))el("year").add(new Option(year,year));
    for(const [id,target] of [["last",completed[0].target],["next",pending]]){
      if(!target)continue;
      el(id).href="?target="+target+"#results";
      el(id).textContent+=" · "+month(target);el(id).hidden=false;
    }
    el("status").textContent="Checked "+date(data.retrieved)+" · "+new Set(records.map(r=>r.edition)).size+" surveys · "+records.length+" eligible forecasts · "+completed.length+" completed decisions";
    focusDecision=timeline(completed,month,rate);
    focusDecision(completed[0].target);
    restore();el("results").hidden=false;
    if(["#results","#chart","#numbers"].includes(location.hash))el(location.hash.slice(1)).scrollIntoView();
    window.addEventListener("popstate",restore);
    for(const id of ["view","year","target","largest"])el(id).addEventListener("change",()=>{
      draw();window.history.replaceState(null,"",el("share").href.split("#")[0]);
    });
    el("download").addEventListener("click",()=>{
      const url=URL.createObjectURL(new Blob([csv(visible)],{type:"text/csv;charset=utf-8"}));
      const a=link("",url);const view=el("view").value;
      a.download="policy-rate-"+(view==="latest"?"history":view==="target"?el("target").value:view)+(view!=="target"&&el("year").value?"-"+el("year").value:"")+".csv";
      a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
  }catch{
    el("status").textContent="This comparison could not load. Open the decision archive above for the saved results.";
  }
}
start();
