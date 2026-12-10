/* Flora Batava, then and now: plates by species and habitat, and how the flora changed. */
const G = { lost: "Lost", rare: "Rare now", common: "Widespread now" };
/* species without an atlas record since 2000: "why" is their class in historical_only_status.csv */
const WHY = {
  "NDFF records since 1990": "no atlas block since 2000, but the atlas has records since 1990",
};
let DATA, cur = null, group = "all", kingdom = "plants", ART = {}, variant = "2", habitat = "", mode = "species", habK = "plants";
const HABS = ["dunes", "heath and dry sandy ground", "woods and hedges", "meadows and pastures", "arable fields",
  "towns, walls and roadsides", "water and river margins", "peat and bog", "coast and salt marsh"];
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function ringPath(rings) { return rings.map((r) => "M" + r.map((p) => p[0] + "," + (625 - p[1])).join("L") + "Z").join(""); }
function provPaths() {
  return DATA.provinces.map((p) => {
    const polys = p.geom.type === "Polygon" ? [p.geom.coordinates] : p.geom.coordinates;
    return polys.map(ringPath).join("");
  });
}
let PROV = null;

function mapSVG(s) {
  const cells = s.modern.map((i) => { const [x, y] = DATA.cells[i]; return `<rect class="cell" x="${x}" y="${625 - y - 5}" width="5" height="5"/>`; }).join("");
  const recs = s.records.map((r, i) => r.x == null ? "" : `<circle class="rec" data-i="${i}" cx="${r.x}" cy="${625 - r.y}" r="3.2" ><title>${esc(r.place)} (${esc(r.province)})</title></circle>`).join("");
  return `<svg class="map" viewBox="0 0 285 325" role="img" aria-label="Map of the Netherlands: ${s.records.length} Flora Batava records and ${s.modern.length} atlas blocks since 2000">
    <path class="land" d="${PROV.join("")}"/>${cells}<path class="prov" d="${PROV.join("")}"/>${recs}</svg>`;
}

function show(s) {
  cur = s;
  document.querySelectorAll(".card").forEach((c) => c.setAttribute("aria-current", c.dataset.sp === s.species ? "true" : "false"));
  const provs = [...new Set(s.records.map((r) => r.province).filter(Boolean))].sort();
  const NB = DATA.n_blocks[s.kingdom];
  const pct = (s.modern.length / NB * 100).toFixed(1);
  const plate = s.plate_name !== s.species ? `as <em>${esc(s.plate_name)}</em>` : "";
  const rows = s.records.map((r) => `<tr><td>${esc(r.place) || "—"}${r.remark ? `<span class="rm">${esc(r.remark)}</span>` : ""}</td>
    <td>${esc(r.province)}</td><td>${esc(r.observer) || "—"}</td><td class="yr">${esc(r.year) || "—"}</td></tr>`).join("");
  $("detail").innerHTML = `
    <button type="button" class="plate-back" id="plate-back">← ${plateFrom === "habitat" ? "Back to the habitat" : "All plates"}</button>
    <div class="dhead">
      <a href="${esc(s.commons)}" target="_blank" rel="noopener"><img src="${esc(s.img)}" alt="Flora Batava plate of ${esc(s.plate_name)}"></a>
      <div>
        <span class="badge ${s.group}">${G[s.group]}</span>
        <h2>${esc(s.species)}</h2>
        <p class="sub">${esc(s.family)} · ${esc(s.status)} in the Netherlands</p>
        <dl class="facts">
          <dt>Plate</dt><dd>Volume ${s.volume} (${esc(s.volume_year)}) ${plate}</dd>
          <dt>Then</dt><dd>${s.records.length} Flora Batava record${s.records.length === 1 ? "" : "s"}${provs.length ? " in " + provs.map(esc).join(", ") : ""}</dd>
          <dt>Habitat</dt><dd>${esc(s.habitat) || "—"}</dd>
          <dt>Now</dt><dd>${s.modern.length ? `${s.modern.length} of ${NB.toLocaleString("en")} atlas blocks since 2000 (${pct} %)` : esc(WHY[s.why] || "no atlas record since 2000")}</dd>
        </dl>
      </div>
    </div>
    <div class="maps"><h3>Then and now</h3>${mapSVG(s)}
      <div class="legend"><span><span class="dot" style="background:var(--then)"></span>Flora Batava record</span><span><span class="sq"></span>atlas block with records since 2000</span></div>
    </div>
    <div class="recs"><h3>Flora Batava records</h3><table><thead><tr><th>Place</th><th>Province</th><th>Observer</th><th>Year</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="note">Plate on <a href="${esc(s.commons)}" target="_blank" rel="noopener">Wikimedia Commons</a> · ${esc(s.licence)} · ${esc(s.artist)}</p>`;
  $("plate-back").onclick = closePlate;
  if (mode === "species" && (!narrow() || plateOpen())) try { history.replaceState(null, "", "#" + slug(s.species)); } catch (e) {}
}

/* phones: a plate opens in place of the list; the button, or the browser's Back, returns to the same spot */
const narrow = () => matchMedia("(max-width: 860px)").matches;
const plateOpen = () => $("by-species").classList.contains("open");
let plateFrom = "species", plateY = null;
function openPlate(s, from, y) {
  plateFrom = from;
  if (narrow()) {
    plateY = y;
    if (y != null) try { history.pushState(null, "", "#" + slug(s.species)); } catch (e) {}  /* y == null: opened by a link */
    $("by-species").classList.add("open");
  }
  show(s);
  if (!narrow()) return;
  $("detail").scrollIntoView({ block: "start" });
  $("detail").focus({ preventScroll: true });
}
function closePlate() {
  try { history.replaceState(null, "", "#" + plateFrom); } catch (e) {}
  setMode(plateFrom);
}

function artHTML(h, cls) {
  const a = ART[h];
  if (!a) return `<div class="noart">A painting for this habitat is still to be chosen.</div>`;
  const cap = `<em>${esc(a.title)}</em>, ${esc(a.artist)}${a.date ? ", " + esc(a.date) : ""} · ${esc(a.source)} · ${esc(a.licence)} · <a href="${esc(a.page)}" target="_blank" rel="noopener">Commons</a>`;
  return cls === "pop" ? `<div class="pop-art"><img src="${esc(a.img)}" alt="${esc(a.title)}"><div class="cap">${cap}</div></div>`
    : `<figure class="hab-art"><img src="${esc(a.img)}" alt="${esc(a.title)}"><figcaption>${cap}</figcaption></figure>`;
}

function goTo(name, linked) {
  const t = DATA.species.find((x) => x.species === name);
  if (!t) return;
  const from = mode === "habitat" && !linked ? "habitat" : "species", y = linked ? null : scrollY;
  setMode("species");
  if (t.kingdom !== kingdom) setKingdom(t.kingdom);
  group = "all"; document.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c.dataset.g === "all" ? "true" : "false"));
  list(); openPlate(t, from, y);
  if (!narrow()) $("detail").scrollIntoView({ behavior: "smooth", block: "start" });
}

function habGallery() {
  const n = (h, k) => DATA.species.filter((x) => x.habitat === h && x.kingdom === k).length;
  $("hab-gallery").innerHTML = HABS.map((h) => `<button class="htile" data-h="${esc(h)}" aria-current="${h === habitat}">
      ${ART[h] ? `<img loading="lazy" src="${esc(ART[h].img)}" alt="${esc(ART[h].title)}, ${esc(ART[h].artist)}">` : `<span class="ph">Painting to be chosen</span>`}
      <span class="hn">${esc(h)}</span><span class="hc">${n(h, "plants")} plants · ${n(h, "fungi")} fungi</span></button>`).join("");
  $("hab-gallery").querySelectorAll(".htile").forEach((b) => b.onclick = () => { habitat = b.dataset.h; habK = "plants"; habGallery(); habView();
    $("hab-browse").scrollIntoView({ behavior: "smooth", block: "start" }); });
}

const slug = (name) => name.replace(/[^A-Za-z0-9]+/g, "-");

function setMode(m) {
  const back = plateOpen() && m === plateFrom ? plateY : null;
  $("by-species").classList.remove("open");
  mode = m;
  document.querySelectorAll(".modeb").forEach((b) => b.dataset.m === m ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  $("by-change").hidden = m !== "change";
  $("plates-intro").hidden = m === "change";
  $("by-species").hidden = m !== "species";
  $("hab-browse").hidden = m !== "habitat";
  if (m === "habitat" && DATA) { habGallery(); habView(); }
  if (back != null) scrollTo(0, back);
}

/* links: #change, #species, #habitat, or #Genus-species (a plate) */
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h === "species" || h === "habitat") return setMode(h);
  const s = DATA && DATA.species.find((x) => slug(x.species) === h);
  if (s) return goTo(s.species, true);
  if (!DATA && h && h !== "change") return setMode("species");  /* a plate link: wait for the data */
  setMode("change");
}
route();
addEventListener("hashchange", route);

function habView() {
  const w = $("hab-wrap");
  $("hab-gallery").hidden = !!habitat;
  $("hab-intro").hidden = !!habitat;
  if (!habitat) { w.hidden = true; w.innerHTML = ""; return; }
  const all = DATA.species.filter((x) => x.habitat === habitat);
  const np = all.filter((x) => x.kingdom === "plants").length, nf = all.length - np;
  if (!np) habK = "fungi"; else if (!nf) habK = "plants";
  const sp = all.filter((x) => x.kingdom === habK).sort((a, b) => a.blocks - b.blocks || a.species.localeCompare(b.species));
  w.hidden = false;
  w.innerHTML = `<div class="hab">${artHTML(habitat, "hab")}
    <div class="hab-side"><button class="hab-back" id="hab-back">← All habitats</button><h2>${esc(habitat)}</h2>
      <p class="count">${np} plant${np === 1 ? "" : "s"} and ${nf} fung${nf === 1 ? "us" : "i"} on this page grew here according to the Flora Batava. Choose one to see its record.</p>
      <div class="seg" role="group" aria-label="Plants or fungi of this habitat">
        <button class="segb hk" data-k="plants" aria-pressed="${habK === "plants"}" ${np ? "" : "disabled"}>Plants <span class="n">${np}</span></button>
        <button class="segb hk" data-k="fungi" aria-pressed="${habK === "fungi"}" ${nf ? "" : "disabled"}>Fungi <span class="n">${nf}</span></button>
      </div>
      <div class="hab-strip">${sp.map((x) => `<button data-sp="${esc(x.species)}" title="${esc(x.species)}"><img loading="lazy" src="${esc(x.img)}" alt=""><span class="k">${G[x.group]}</span><span>${esc(x.species)}</span></button>`).join("")}</div>
    </div></div>`;
  w.querySelectorAll(".hab-strip button").forEach((b) => b.onclick = () => goTo(b.dataset.sp));
  w.querySelectorAll(".hk").forEach((b) => b.onclick = () => { habK = b.dataset.k; habView(); });
  $("hab-back").onclick = () => { habitat = ""; habGallery(); habView(); $("hab-browse").scrollIntoView({ behavior: "smooth", block: "start" }); };
}

function list() {
  const q = $("q").value.trim().toLowerCase();
  let a = DATA.species.filter((s) => s.kingdom === kingdom && (group === "all" || s.group === group) &&
    (!q || s.species.toLowerCase().includes(q) || s.plate_name.toLowerCase().includes(q) || s.family.toLowerCase().includes(q)));
  const k = $("sort").value;
  a.sort(k === "name" ? (x, y) => x.species.localeCompare(y.species) : k === "volume" ? (x, y) => x.volume - y.volume || x.species.localeCompare(y.species)
    : (x, y) => x.blocks - y.blocks || x.species.localeCompare(y.species));
  const max = DATA.n_blocks[kingdom];
  $("grid").innerHTML = a.length ? a.map((s) => `<button class="card" data-sp="${esc(s.species)}" aria-current="${cur && cur.species === s.species}">
      <img loading="lazy" src="${esc(s.img)}" alt="">
      <span class="nm">${esc(s.species)}</span>
      <span class="bar" aria-hidden="true"><i style="width:${Math.max(s.blocks / max * 100, s.blocks ? 1.5 : 0)}%"></i></span>
      <span class="meta"><span class="badge ${s.group}">${G[s.group]}</span><span>${s.blocks}</span></span></button>`).join("")
    : `<p class="empty">No plate matches “${esc(q)}”.</p>`;
}

function counts() {
  const c = (g) => DATA.species.filter((s) => s.kingdom === kingdom && (g === "all" || s.group === g)).length;
  for (const g of ["all", "lost", "rare", "common"]) $("n-" + g).textContent = c(g);
}

function setKingdom(k) {
  kingdom = k;
  document.querySelectorAll(".segb").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === k ? "true" : "false"));
  counts(); list();
  if (!cur || cur.kingdom !== k) {
    const first = DATA.species.filter((s) => s.kingdom === k).sort((x, y) => x.blocks - y.blocks)[0];
    if (first) show(first);
  }
}

function setGroup(g) {
  group = g;
  document.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c.dataset.g === g ? "true" : "false"));
  list();
}

Promise.all(["data_map.json", "data_plants.json", "data_fungi.json", "art.json"].map((f) => fetch(f).then((r) => r.json()))).then(([m, pl, fu, art]) => {
  ART = art;
  const d = Object.assign({}, m, { species: pl.concat(fu).filter((s) => s.group !== "concept") });  /* possible concept changes are left out */
  DATA = d; PROV = provPaths();
  for (const k of ["plants", "fungi"]) $("k-n-" + k).textContent = d.species.filter((s) => s.kingdom === k).length;
  document.querySelectorAll(".segb").forEach((b) => b.addEventListener("click", () => setKingdom(b.dataset.k)));
  document.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => setGroup(b.dataset.g)));
  $("q").addEventListener("input", list);
  $("sort").addEventListener("change", list);
  $("grid").addEventListener("click", (e) => { const b = e.target.closest(".card"); if (b) openPlate(d.species.find((s) => s.species === b.dataset.sp), "species", scrollY); });
  const h = decodeURIComponent(location.hash.slice(1));
  const linked = d.species.find((s) => slug(s.species) === h);
  const start = linked || d.species.find((s) => s.species === "Linaria arvensis") || d.species[0];
  kingdom = start.kingdom;
  document.querySelectorAll(".segb").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === kingdom ? "true" : "false"));
  counts(); list();
  if (linked) openPlate(start, "species", null); else show(start);
  if (mode === "habitat") { habGallery(); habView(); }
}).catch(() => { $("detail").innerHTML = '<p class="empty">The plate data could not be loaded. Reload the page to try again.</p>'; });
/* tab "How the flora changed": data from scripts/export_interactive.py (data_change.json) */
const changeReady = fetch("data_change.json").then((r) => r.json()).then((DATA) => {
  const G = DATA.groups, NL = DATA.country, C = DATA.counts;
  const PROVS = DATA.map.provinces;
  const LET = Object.fromEntries(PROVS.map(p => [p.name, p.letter]));
  const fmt = n => n.toLocaleString("en-GB");
  const sgn = n => (n > 0 ? "+" : n < 0 ? "−" : "±") + fmt(Math.abs(n));
  const pct = (a, b) => (b ? (a - b) / b * 100 : NaN);
  const sgnPct = v => isNaN(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "±") + Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0) + " %";
  const css = n => getComputedStyle(document.getElementById("by-change")).getPropertyValue(n).trim();
  G.forEach(g => {  // group colours from the data
    document.documentElement.style.setProperty(`--g-${g.id}`, g.colour[0]);
    document.documentElement.style.setProperty(`--g-${g.id}-line`, g.colour[1]);
  });
  const SETS = { all: G.map(g => g.id) };
  const gcol = id => `var(--g-${id})`, gline = id => `var(--g-${id}-line)`;
  const sw = id => `<i style="background:${gcol(id)};border:1.5px solid ${gline(id)}"></i>`;
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };
  const tip = document.getElementById("tip");
  const showTip = (ev, html) => {
    tip.innerHTML = html; tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 14;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  };
  const hideTip = () => { tip.hidden = true; };
  const sum = (u, ids, key) => ids.reduce((s, id) => s + C[u][id][key], 0);
  const total = (u, key) => sum(u, SETS.all, key);
  const val = (u, grp, key) => sum(u, SETS[grp] || [grp], key);

  // ---------------------------------------------------------------- national
  const nb = total(NL, "before"), na = total(NL, "after");
  document.getElementById("nl-totals").innerHTML =
    `<div><div class="big num">${fmt(nb)}</div><div class="lbl">species in the historical sources</div></div>` +
    `<div><div class="big num">${fmt(na)}</div><div class="lbl">species in the modern sources</div></div>` +
    `<div><div class="big num ${na >= nb ? "up" : "down"}">${sgnPct(pct(na, nb))}</div><div class="lbl">difference</div></div>`;
  const shared = total(NL, "persisted");
  document.getElementById("nl-text").textContent =
    `The historical sources named ${fmt(nb)} species of these six groups; ${fmt(shared)} of them ` +
    `(${Math.round(shared / nb * 100)} %) are also in the modern sources, which hold ${fmt(na)} species in all. ` +
    `Only ${fmt(total(NL, "lost"))} species named then have no modern record. Most of the difference is the ` +
    `${fmt(total(NL, "gained"))} species that the modern sources add: garden escapes and other newcomers, but also ` +
    `inconspicuous plants and small fungi that the historical authors did not record.`;
  const fu = C[NL].fungi;
  document.getElementById("nl-contrast").textContent =
    `Example: ${fmt(fu.lost)} fungi named by the historical sources have no atlas record since 2000, but not all ` +
    `of them are lost: 8 have records since 1990, and 12 are names that the atlas does not use and may be recorded under another name. ` +
    `Of the 23 that do seem lost, 17 are mycorrhizal partners of trees, such as tooth fungi and Tricholoma. In the same way, of the 112 plants ` +
    `(flowering plants and ferns) without a modern record, 80 seem lost and 32 are possible changes in what a name covers.`;  /* historical_only_status.csv */

  // stacked bars: before / after, segments by group
  (function nationalChart() {
    const svg = document.getElementById("nl-chart");
    const W = 640, L = 112, R = 70, top = 14, bh = 46, gap = 34;
    const max = Math.max(nb, na), x = s => L + s / max * (W - L - R);
    const rows = [["before", "historical", nb], ["after", "modern", na]];
    rows.forEach(([key, label, tot], i) => {
      const y = top + i * (bh + gap);
      el("text", { x: L - 10, y: y + bh / 2 + 4, "text-anchor": "end", class: "rowlab" }, svg).textContent = label;
      let s = 0;
      G.forEach(g => {
        const n = C[NL][g.id][key];
        if (!n) return;
        const r = el("rect", { x: x(s) + (s ? 2 : 0.75), y, width: Math.max(0, x(s + n) - x(s) - (s ? 2 : 0.75)), height: bh,
                               fill: gcol(g.id), stroke: gline(g.id), "stroke-width": 1.5, rx: 2 }, svg);
        r.addEventListener("mousemove", ev => showTip(ev, `<strong>${g.label}</strong>, ${label}<br>${fmt(n)} species`));
        r.addEventListener("mouseleave", hideTip);
        if (x(s + n) - x(s) > 64)
          el("text", { x: x(s) + 8, y: y + bh / 2 + 4, fill: "#1c211b", "font-size": 12, "font-weight": 600,
                       "pointer-events": "none" }, svg).textContent = fmt(n);
        s += n;
      });
      el("text", { x: x(tot) + 8, y: y + bh / 2 + 4, class: "netlab" }, svg).textContent = fmt(tot);
    });
    const ax = el("g", { class: "axis" }, svg);
    const yA = top + 2 * bh + gap + 18;
    for (let t = 0; t <= max; t += 2000) {
      el("line", { x1: x(t), x2: x(t), y1: top - 4, y2: yA - 12 }, ax).setAttribute("stroke-dasharray", "2 3");
      el("text", { x: x(t), y: yA, "text-anchor": "middle" }, ax).textContent = fmt(t);
    }
    svg.insertBefore(ax, svg.firstChild);
  })();

  (function nationalTable() {
    const t = document.getElementById("nl-table");
    let h = "<thead><tr><th>Group</th><th>Historical</th><th>Modern</th><th>Difference</th><th>Historical only</th><th>Modern only</th></tr></thead><tbody>";
    const row = (label, sw, b, a, l, g, cls = "") =>
      `<tr class="${cls}"><td>${sw}${label}</td><td>${fmt(b)}</td><td>${fmt(a)}</td>` +
      `<td class="${a >= b ? "up" : "down"}">${sgn(a - b)}</td><td>${fmt(l)}</td><td>${fmt(g)}</td></tr>`;
    G.forEach(g => { const c = C[NL][g.id];
      h += row(g.label, `<i class="swatch" style="background:${gcol(g.id)};border:1.5px solid ${gline(g.id)}"></i>`, c.before, c.after, c.lost, c.gained); });
    h += row("All six groups", "", nb, na, total(NL, "lost"), total(NL, "gained"));
    t.innerHTML = h + "</tbody>";
  })();

  // ---------------------------------------------------------------- profiles: numbers from scripts/export_profiles.py (notebook 12, section E)
  const PROFILES = /*PROFILES*/{"plants lost": {"n": 112, "bars": [[25, 112, 1175, 1487], [54, 112, 152, 1487], [61, 111, 532, 1487]]}, "plants gained": {"n": 1634, "bars": [[1391, 1634, 308, 1487], [372, 1634, 163, 1487], [557, 1634, 112, 1487]]}, "fungi lost": {"n": 43, "bars": [[29, 42, 290, 964], [21, 43, 7, 965]]}, "fungi gained": {"n": 3041, "bars": [[2771, 3041, 943, 965], [1801, 2968, 175, 956]]}}/*END*/;
  const plate = name => `<a href="#${slug(name)}">${name}</a>`;  // species with a plate under "Browse by species"
  const RED = `<a href="https://www.nederlandsesoorten.nl/rode-lijsten" target="_blank" rel="noopener">Red List</a>`;  // Rode Lijsten, Nederlands Soortenregister
  const CARDS = [
    { id: "plants lost", g: "flowering", title: "Plants lost",
      text: `About half are casual arrivals that never established. A small core are real losses: 15 species are on the ${RED} as disappeared.`,
      bars: ["Native", "Casual, never established", "Annual or biennial"],
      img: ["Galium tricornutum", "thumbs/Galium_tricorne_Flora_Batava_Volume_v19_jpg.jpg"],
      ex: `<em>${plate("Adonis aestivalis")}, ${plate("Galium tricornutum")}, ${plate("Linaria arvensis")}</em>` },
    { id: "plants gained", g: "flowering", title: "Plants gained",
      text: "Mostly introduced plants: garden escapes, planted trees and shrubs. A few are now found almost everywhere, but many are rare.",
      bars: ["Non-native", "Woody", "Found in five atlas blocks or fewer"],
      ex: "<em>Fallopia japonica, Senecio inaequidens, Heracleum mantegazzianum</em>" },
    { id: "fungi lost", g: "fungi", title: "Fungi lost",
      text: `Mostly native partners of tree roots, such as tooth fungi. About half are on the ${RED} as disappeared.`,
      bars: ["Partner of tree roots", `On the ${RED} as disappeared`],
      img: ["Hydnellum ferrugineum", "thumbs/Hydnum_ferrugineum_Flora_Batava_Volume_v20_jpg.jpg"],
      ex: `<em>${plate("Hydnellum ferrugineum")}, Hydnellum suaveolens, Tricholoma colossus</em>` },
    { id: "fungi gained", g: "fungi", title: "Fungi gained",
      text: "Mostly native species that the historical sources did not record, rather than new arrivals. Two thirds were already known before 2000.",
      bars: ["Native", "Very rare today"],
      ex: "<em>Lactarius quietus, Plicaturopsis crispa, Clathrus archeri</em> (a newcomer)" },
  ];
  document.getElementById("profile-cards").innerHTML = CARDS.map(c => {
    const P = PROFILES[c.id], what = c.id.split(" ")[1];
    const bar = (n, of, own) => `<div class="pbar${own ? " own" : ""}" role="img" aria-label="${own ? what : "kept"}: ${Math.round(n / of * 100)} %, ${fmt(n)} of ${fmt(of)} species">` +
      `<i style="--v:${(n / of).toFixed(4)};background:${own ? gcol(c.g) : "var(--kept)"};border-color:${own ? gline(c.g) : "var(--kept-line)"}"></i>` +
      `<b>${Math.round(n / of * 100)} %</b><small>${fmt(n)} of ${fmt(of)}</small></div>`;
    return `<article class="profile"><header><h3>${c.title}</h3><span>${fmt(P.n)} species</span></header><p>${c.text}</p>` +
      `<div class="pbody"><div class="pbars">${c.bars.map((l, i) => { const [n, of, kn, kof] = P.bars[i];
        return `<div><h4>${l}</h4>${bar(n, of, true)}${bar(kn, kof, false)}</div>`; }).join("")}</div>` +
      (c.img ? `<a class="pplate" href="#${slug(c.img[0])}"><img src="${c.img[1]}" alt="Plate of the Flora Batava">${c.img[0]}</a>` : "") +
      `</div><p class="pex"><span>For example</span>${c.ex}</p></article>`;
  }).join("");

  // ---------------------------------------------------------------- provinces: state
  const state = { group: "flowering", measure: "abs", sel: null };
  const swg = document.getElementById("sw-group");
  G.filter(g => ["flowering", "fungi"].includes(g.id)).forEach(g => {  // map groups with enough historical data
    const b = document.createElement("button");
    b.type = "button"; b.dataset.g = g.id; b.setAttribute("aria-pressed", g.id === state.group);
    b.innerHTML = (SETS[g.id] ? "" : sw(g.id)) + g.label;
    b.addEventListener("click", () => { state.group = g.id; render(); });
    swg.appendChild(b);
  });
  document.querySelectorAll("#sw-measure button").forEach(b =>
    b.addEventListener("click", () => { state.measure = b.dataset.m; render(); }));

  const MINB = 100;  // fewer historical species than this: not compared
  const metric = u => {
    const b = val(u, state.group, "before"), a = val(u, state.group, "after");
    if (b < MINB) return NaN;
    return state.measure === "abs" ? a - b : pct(a, b);
  };
  const fmtMetric = v => isNaN(v) ? "too few" : state.measure === "abs" ? sgn(v) : sgnPct(v);

  // diverging colour: --neg … --mid … --pos (fewer ← 0 → more)
  const hex = s => { s = s.replace("#", ""); return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)); };
  const mix = (a, b, t) => "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",") + ")";
  const colour = (v, span) => {
    if (isNaN(v)) return css("--line");
    const t = Math.max(-1, Math.min(1, v / span));
    const [n1, n2, m, p2, p1] = ["--neg", "--neg-2", "--mid", "--pos-2", "--pos"].map(k => hex(css(k)));
    if (t >= 0) return t < .5 ? mix(m, p2, t * 2) : mix(p2, p1, (t - .5) * 2);
    return -t < .5 ? mix(m, n2, -t * 2) : mix(n2, n1, (-t - .5) * 2);
  };

  // ---------------------------------------------------------------- map
  const map = document.getElementById("map");
  const [MW, MH] = DATA.map.size;
  map.setAttribute("viewBox", `0 0 ${MW} ${MH}`);
  const paths = {}, vlabs = {};
  PROVS.forEach(p => {
    const path = el("path", { d: p.path, class: "cprov", tabindex: 0, role: "button", "aria-label": p.name }, map);
    path.addEventListener("click", () => select(p.name));
    path.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(p.name); } });
    path.addEventListener("mousemove", ev => showTip(ev, provTip(p.name)));
    path.addEventListener("mouseleave", hideTip);
    paths[p.name] = path;
  });
  PROVS.forEach(p => {
    el("text", { x: p.cx, y: p.cy - 4, class: "maplab letter" }, map).textContent = p.letter;
    vlabs[p.name] = el("text", { x: p.cx, y: p.cy + 12, class: "maplab value" }, map);
  });
  const provTip = name => {
    const b = val(name, state.group, "before"), a = val(name, state.group, "after");
    const g = state.group === "all" ? "all six groups" : G.find(x => x.id === state.group).label.toLowerCase();
    return `<strong>${LET[name]}. ${name}</strong> · ${g}<br>${fmt(b)} → ${fmt(a)} species<br>` +
      `change ${sgn(a - b)} (${sgnPct(pct(a, b))})`;
  };

  // ---------------------------------------------------------------- beside the map: the provinces A-L; below them, the selected one
  const plist = document.getElementById("plist");
  [...PROVS].sort((a, b) => a.letter.localeCompare(b.letter)).forEach(p => {
    const li = document.createElement("li");
    li.innerHTML = `<button type="button" data-p="${p.name}" aria-pressed="false"><b>${p.letter}</b>${p.name}</button>`;
    li.firstChild.addEventListener("click", () => select(p.name));
    plist.appendChild(li);
  });
  // two circles per group, areas to scale (one scale for all provinces): historical species (dark outline) and modern species
  const VG = G.filter(g => g.id === "flowering" || g.id === "fungi"), VR = 56;
  const VK = VR / Math.sqrt(Math.max(...PROVS.flatMap(p => VG.map(g => C[p.name][g.id].after))));
  const lens = (d, r, R) => {  // area shared by two circles at distance d
    if (d <= Math.abs(R - r)) return Math.PI * Math.min(r, R) ** 2;
    if (d >= r + R) return 0;
    return r * r * Math.acos((d * d + r * r - R * R) / (2 * d * r)) + R * R * Math.acos((d * d + R * R - r * r) / (2 * d * R)) -
      Math.sqrt((-d + r + R) * (d + r - R) * (d - r + R) * (d + r + R)) / 2;
  };
  function venn(u, g) {
    const c = C[u][g.id], R = VK * Math.sqrt(c.after), cx = 146 - R, cy = VR + 2, few = c.before < MINB;
    const t = (x, n, more = "") => `<text x="${x}" y="${cy + 4}" ${more}>${fmt(n)}</text>`;
    let s = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${gcol(g.id)}" stroke="${gline(g.id)}" stroke-width="1.3"></circle>`, label, note;
    if (few) {
      s += t(cx, c.after, 'class="in"');
      label = `${g.label}, ${u}: ${fmt(c.after)} modern species; too few historical species to compare`;
      note = `<em>${c.before ? fmt(c.before) : "No"} historical species: too few to compare</em>`;
    } else {
      const r = VK * Math.sqrt(c.before), target = c.persisted * Math.PI * VK * VK;
      let lo = Math.abs(R - r), hi = R + r;
      for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (lens(m, r, R) > target) lo = m; else hi = m; }
      const hx = cx - lo;
      s = `<circle cx="${hx}" cy="${cy}" r="${r}" fill="#eceeea"></circle>` + s +  // light ground, so that the historical-only part also shows in dark mode
        `<circle cx="${hx}" cy="${cy}" r="${r}" fill="${gline(g.id)}" fill-opacity=".38"></circle>` +
        `<circle cx="${hx}" cy="${cy}" r="${r}" class="then"></circle>` +
        t(hx + 2, c.persisted, 'class="in both"') + t((hx + r + cx + R) / 2, c.gained, 'class="in"') +
        `<line x1="${hx - r - 1}" x2="${hx - r - 6}" y1="${cy}" y2="${cy}"></line>` + t(hx - r - 8, c.lost, 'class="out"');
      label = `${g.label}, ${u}: ${fmt(c.lost)} lost (historical only), ${fmt(c.persisted)} kept (both), ${fmt(c.gained)} gained (modern only)`;
      note = `<strong>${Math.round(c.persisted / c.before * 100)} %</strong> of ${fmt(c.before)} historical species remain`;
    }
    return `<div class="venn"><h4>${g.label}</h4><svg viewBox="0 0 148 ${2 * VR + 4}" role="img" aria-label="${label}">${s}</svg><p>${note}</p></div>`;
  }
  function side() {
    const u = state.sel, box = document.getElementById("side");
    plist.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.p === u));
    box.hidden = !u;
    if (!u) { box.innerHTML = ""; return; }
    const any = VG.some(g => C[u][g.id].before >= MINB);
    box.innerHTML = `<h3>${LET[u]}. ${u}</h3><div class="venns">${VG.map(g => venn(u, g)).join("")}</div>` +
      `<p class="sub">${any ? "Small circle with the dark outline: historical species; large circle: modern species. " +
        "Numbers from left to right: lost (historical only), kept (both), gained (modern only)." : "Circles: modern species."} Areas are to scale.</p>` +
      `<p class="hint">Select the province again to close this.</p>`;
  }

  function select(name) {
    state.sel = state.sel === name ? null : name;
    render();
  }

  // ---------------------------------------------------------------- render
  function render() {
    swg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.g === state.group));
    document.querySelectorAll("#sw-measure button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === state.measure));
    const vals = Object.fromEntries(PROVS.map(p => [p.name, metric(p.name)]));
    const span = Math.max(1e-9, ...Object.values(vals).filter(v => !isNaN(v)).map(Math.abs));
    PROVS.forEach(p => {
      paths[p.name].setAttribute("fill", colour(vals[p.name], span));
      paths[p.name].classList.toggle("sel", state.sel === p.name);
      vlabs[p.name].textContent = fmtMetric(vals[p.name]);
    });
    if (state.sel) map.appendChild(paths[state.sel]) && map.querySelectorAll(".maplab").forEach(t => map.appendChild(t));
    document.getElementById("scale-bar").style.background =
      `linear-gradient(90deg, ${colour(-span, span)}, ${colour(-span / 2, span)}, ${colour(0, span)}, ${colour(span / 2, span)}, ${colour(span, span)})`;
    document.getElementById("scale-lo").textContent = "fewer " + fmtMetric(-span).replace("−", "−");
    document.getElementById("scale-hi").textContent = "more " + fmtMetric(span);
    side();
  }
  render();
});
