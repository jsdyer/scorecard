// Equal spacing represents successive decisions, not elapsed calendar time.
export function timeline(completed, month, rate) {
  const rows = [...completed].reverse();
  const get = id => document.getElementById(id);
  const plot = get("pathway"), slider = get("cursor");
  const values = rows.flatMap(r=>[r.actual, r.median]);
  const low = Math.floor(Math.min(...values)*2)/2;
  const high = Math.max(low+1, Math.ceil(Math.max(...values)*2)/2);
  const x = index => rows.length===1 ? 50 : 100*index/(rows.length-1);
  const y = value => 100*(high-value)/(high-low);
  const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 100 100");
  svg.setAttribute("preserveAspectRatio","none");
  // Centre each dot on its own decision step. A change should not run through
  // a median lying between the previous rate and the new one.
  const stairs = rows.map((r,i) => (i ? "H"+(x(i-1)+x(i))/2+"V" : "M0 ") + y(r.actual)).join("")+"H100";
  for (const [cls,d] of [["shade",stairs+"V100H0Z"],["line",stairs]]) {
    const path = document.createElementNS(svg.namespaceURI,"path");
    path.setAttribute("class",cls);
    path.setAttribute("d",d);
    svg.append(path);
  }
  for(const tick of [high,(low+high)/2,low]){
    const label = document.createElement("span");
    label.textContent = rate(tick);
    document.querySelector("#timeline .rate-axis").append(label);
  }
  plot.append(svg);
  for (const [index,row] of rows.entries()) {
    const mark = document.createElement("i");
    mark.className = "dot";
    mark.style.left = x(index)+"%";
    mark.style.top = y(row.median)+"%";
    plot.append(mark);
  }
  const focus = document.createElement("span");
  focus.className = "guide";
  plot.append(focus);
  function update() {
    const row=rows[slider.valueAsNumber];
    const title=month(row.target);
    focus.style.left=x(slider.valueAsNumber)+"%";
    get("bank").textContent=rate(row.actual);
    get("median").textContent=rate(row.median);
    get("inspect").textContent=title+" →";
    get("inspect").href="?target="+row.target+"#results";
    slider.setAttribute("aria-valuetext",title+", decision "+rate(row.actual)+", last public median "+rate(row.median));
  }
  const monthLabel = row => month(row.target).slice(0,3)+" "+row.target.slice(0,4);
  get("period-start").textContent = monthLabel(rows[0]);
  get("period-end").textContent = monthLabel(rows.at(-1));
  slider.max = String(rows.length-1);
  slider.addEventListener("input",update);
  get("timeline").hidden = false;
  return target => {
    const i = rows.findIndex(row=>row.target===target);
    slider.value = String(i<0 ? rows.length-1 : i);
    update();
  };
}
