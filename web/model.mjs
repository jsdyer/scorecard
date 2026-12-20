export function months(records) {
  return [...new Set(records.map(row => row.target))].sort().reverse();
}

export function selected(records, target, view) {
  if (view === "target") {
    return records.filter(row => row.target === target).sort((a,b) => b.published.localeCompare(a.published));
  }
  const latest = new Map();
  for (const row of records) {
    if (row.actual === null) continue;
    const prior = latest.get(row.target);
    if (!prior || prior.published < row.published) latest.set(row.target, row);
  }
  return [...latest.values()].sort((a,b) => b.target.localeCompare(a.target));
}

export function errorBp(row) {
  return row.actual === null ? null : Math.round((row.median - row.actual) * 100);
}

export function summary(rows) {
  const errors = rows.map(errorBp).filter(error => error !== null);
  return {
    hits: errors.filter(error => error === 0).length,
    total: errors.length,
    mae: errors.length ? errors.reduce((sum,x) => sum + Math.abs(x), 0) / errors.length : null,
  };
}

export function csv(rows) {
  const keys = ["target","decision","edition","published","respondents","low","median","high","actual","error_bp","source"];
  if (rows[0]?.baseline_date) keys.push("days","baseline_date","baseline","baseline_source","decision_source");
  return [keys.join(","), ...rows.map(row => keys.map(key => key === "error_bp" ? errorBp(row) : row[key]).join(","))].join("\r\n")+"\r\n";
}

// Freeze the comparison at publication. Using the meeting immediately before
// the outcome could give the simple forecast information unavailable then.
export function withBaseline(data) {
  const days = Object.keys(data.decisions).sort();
  return data.receipts.map(row => {
    const baseline_date = days.filter(day => day < row.published).at(-1);
    if (!baseline_date) throw Error("Missing earlier decision");
    return {...row, baseline_date, baseline:data.decisions[baseline_date],
      baseline_source:data.announcements[baseline_date],
      decision_source:data.announcements[row.decision] || "",
      days:row.decision ? (Date.parse(row.decision)-Date.parse(row.published))/86400000 : null};
  });
}

export function history(records, horizon="latest", year="") {
  const eligible = records.filter(row => row.actual!==null && row.target.startsWith(year) &&
    (horizon!=="90" || row.days>=90));
  if (horizon==="first") {
    const first = new Map();
    for (const row of eligible) {
      const prior=first.get(row.target);
      if (!prior || row.published<prior.published) first.set(row.target,row);
    }
    return [...first.values()].sort((a,b)=>b.target.localeCompare(a.target));
  }
  return selected(eligible,"","latest");
}

export function compare(rows) {
  const scored=rows.filter(r=>r.actual!==null);
  const survey=summary(scored);
  const baseline=summary(scored.map(r=>({...r,median:r.baseline})));
  let closer=0, equal=0, inside=0;
  for (const r of scored) {
    const diff=Math.abs(errorBp(r))-Math.abs(errorBp({...r,median:r.baseline}));
    if (diff<0) closer++;
    if (!diff) equal++;
    if (r.low<=r.actual && r.actual<=r.high) inside++;
  }
  return {survey,baseline,closer,equal,inside,worse:scored.length-closer-equal};
}

export function scale(rows) {
  const values=rows.flatMap(r=>[r.low,r.high,r.actual]).filter(Number.isFinite);
  const min=Math.floor(Math.min(...values)*2)/2;
  const max=Math.max(min+.5,Math.ceil(Math.max(...values)*2)/2);
  return {min,max,position:v=>100*(v-min)/(max-min)};
}

// Sort an independent copy so the decision timeline always stays chronological.
export function byGap(rows) {
  return [...rows].sort((a,b) => Math.abs(errorBp(b)) - Math.abs(errorBp(a)) ||
    b.target.localeCompare(a.target));
}
