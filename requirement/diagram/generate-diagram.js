/* Ryppl architecture — single-page diagram generator.
 * Defines nodes + edges once, emits ryppl-architecture.svg and ryppl-architecture.drawio.
 * Run: node generate-diagram.js
 */
const fs = require('fs');
const path = require('path');

const W = 1720, H = 1180;

const C = {
  bg: '#F4F5F9', white: '#FFFFFF', border: '#D8DAE5', border2: '#C4C7D8',
  t1: '#1A1D2E', t2: '#555A78', t3: '#9096B8',
  accent: '#4A5CF7', accentL: '#EEF0FE',
  green: '#1DA85A', greenL: '#E8F8EF',
  comp: '#8B5CF6', compL: '#F3EFFE',
  teal: '#0D9488', tealL: '#E0F7F5',
  amber: '#E89B2A', amberL: '#FEF5E7',
  rose: '#E84591', roseL: '#FDE9F4',
  slate: '#334155', slateL: '#E8EDF4',
};

// Layer containers (translucent group boxes)
const layers = [
  { id:'L_client', x:32,  y:86,  w:1320, h:150, label:'CLIENT LAYER', fill:'#FFFFFF', stroke:C.border },
  { id:'L_edge',   x:32,  y:252, w:1320, h:92,  label:'EDGE / API LAYER', fill:'#FFFFFF', stroke:C.border },
  { id:'L_app',    x:32,  y:360, w:1320, h:280, label:'APPLICATION LAYER — Spring Boot 4 · JDK 25 · Virtual Threads (Modular Monolith)', fill:'#FFFFFF', stroke:C.border },
  { id:'L_bus',    x:32,  y:656, w:760,  h:60,  label:'EVENT BACKBONE', fill:C.slateL, stroke:C.border },
  { id:'L_ai',     x:32,  y:732, w:1320, h:158, label:'AI ORCHESTRATION SUBSYSTEM — internals of the “AI Orchestration” module above (Spring AI)', fill:C.compL, stroke:'#D6C4FB' },
  { id:'L_data',   x:32,  y:906, w:1320, h:172, label:'DATA LAYER — PostgreSQL ecosystem · cache · object store', fill:'#FFFFFF', stroke:C.border },
  { id:'L_ext',    x:1372,y:86,  w:316,  h:992, label:'EXTERNAL SERVICES & AWS (under BAA)', fill:C.amberL, stroke:'#F3DCB0' },
];

// Component nodes
const nodes = [
  // Client
  { id:'mobile', x:60,  y:128, w:430, h:92, title:'Flutter Mobile App', sub:'iOS · Android — Riverpod · Dio · SSE\noffline cache · secure storage', accent:C.accent, fill:C.accentL },
  { id:'admin',  x:520, y:128, w:430, h:92, title:'Angular 21 Admin Console', sub:'Ops · AI observability · audit/DSAR\nclinical advisory · RBAC', accent:C.teal, fill:C.tealL },
  { id:'nativeb',x:980, y:128, w:340, h:92, title:'Native Health Bridge', sub:'platform channels — HealthKit observer\n+ Health Connect background workers', accent:C.t3, fill:'#FFFFFF' },

  // Edge
  { id:'cdn', x:60,  y:278, w:300, h:56, title:'CDN + WAF', sub:'TLS 1.3 · DDoS shield', accent:C.slate, fill:C.white },
  { id:'gw',  x:390, y:278, w:560, h:56, title:'API Gateway', sub:'OIDC / JWT · rate-limit · routing · request validation', accent:C.slate, fill:C.white },
  { id:'lb',  x:980, y:278, w:340, h:56, title:'Load Balancer', sub:'multi-AZ · health checks', accent:C.slate, fill:C.white },

  // Application modules (4 cols x 3 rows)
  { id:'identity', x:60,  y:406, w:300, h:64, title:'Identity & Consent', sub:'auth · RBAC · consent ledger', accent:C.accent, fill:C.white },
  { id:'goals',    x:390, y:406, w:300, h:64, title:'User & Goals', sub:'9-dimension profile · milestones', accent:C.accent, fill:C.white },
  { id:'ingest',   x:720, y:406, w:300, h:64, title:'Health Ingestion', sub:'HealthKit / Health Connect', accent:C.green, fill:C.white },
  { id:'memory',   x:1050,y:406, w:270, h:64, title:'Memory Service', sub:'facts · embeddings · summaries', accent:C.comp, fill:C.white },

  { id:'aiorch',   x:60,  y:486, w:300, h:64, title:'AI Orchestration', sub:'routing · guardrails (→ below)', accent:C.comp, fill:C.compL },
  { id:'insight',  x:390, y:486, w:300, h:64, title:'Insight & Recommendation', sub:'earned, data-grounded insights', accent:C.green, fill:C.white },
  { id:'engage',   x:720, y:486, w:300, h:64, title:'Proactive Engagement', sub:'rules → nudge generation', accent:C.amber, fill:C.white },
  { id:'notify',   x:1050,y:486, w:270, h:64, title:'Notification', sub:'quality score · APNs/FCM', accent:C.rose, fill:C.white },

  { id:'food',     x:60,  y:566, w:300, h:64, title:'Food / Nutrition', sub:'logging · macro context', accent:C.green, fill:C.white },
  { id:'game',     x:390, y:566, w:300, h:64, title:'Scorecard / Ranking', sub:'Phase 2 · opt-in social', accent:C.amber, fill:C.white },
  { id:'media',    x:720, y:566, w:300, h:64, title:'Image & Document', sub:'Phase 3-4 · SaMD-gated', accent:C.teal, fill:C.white },
  { id:'audit',    x:1050,y:566, w:270, h:64, title:'Audit & Compliance', sub:'DSAR · erasure · logging', accent:C.slate, fill:C.white },

  // Event bus (single bar within L_bus)
  { id:'bus', x:56, y:678, w:712, h:34, title:'Event Bus — Kafka / Amazon MSK (or SQS)', sub:'topics: metric.updated · goal.missed · insight.ready · nudge.requested', accent:C.slate, fill:C.white, flat:true },

  // AI subsystem
  { id:'router',  x:60,  y:778, w:210, h:96, title:'Model Router', sub:'Haiku ↔ Sonnet\nby task type', accent:C.comp, fill:C.white },
  { id:'guard',   x:290, y:778, w:230, h:96, title:'Guardrails', sub:'in/out · medical-claim\ndisclaimer · escalation', accent:C.rose, fill:C.white },
  { id:'cache',   x:540, y:778, w:210, h:96, title:'Prompt Cache', sub:'system + stable\nmemory blocks', accent:C.amber, fill:C.white },
  { id:'rag',     x:770, y:778, w:260, h:96, title:'Memory / RAG', sub:'retrieve facts + top-k\nembeddings + summary', accent:C.green, fill:C.white },
  { id:'struct',  x:1050,y:778, w:270, h:96, title:'Structured Output', sub:'JSON schema · validated\ninsights · nudges · facts', accent:C.accent, fill:C.white },

  // Data layer (5 stores)
  { id:'pg',    x:60,  y:954, w:240, h:96, title:'PostgreSQL', sub:'users · consent · goals\nconversations · nudges', accent:C.accent, fill:C.white, cyl:true },
  { id:'vec',   x:320, y:954, w:240, h:96, title:'pgvector (HNSW)', sub:'semantic memory\nembeddings', accent:C.comp, fill:C.white, cyl:true },
  { id:'ts',    x:580, y:954, w:240, h:96, title:'TimescaleDB', sub:'health time-series\nhypertables', accent:C.green, fill:C.white, cyl:true },
  { id:'redis', x:840, y:954, w:230, h:96, title:'Redis', sub:'cache · sessions\nlocks · rate-limit', accent:C.rose, fill:C.white, cyl:true },
  { id:'s3',    x:1090,y:954, w:230, h:96, title:'Amazon S3', sub:'images · documents\n(P3/4) · encrypted', accent:C.amber, fill:C.white, cyl:true },

  // External column
  { id:'bedrock', x:1392, y:128, w:276, h:108, title:'AWS Bedrock', sub:'Claude Sonnet 4.6 (deep)\nHaiku 4.5 (frequent) · Embeddings\nVision (P3) — under BAA', accent:C.comp, fill:C.white },
  { id:'health',  x:1392, y:262, w:276, h:92,  title:'Apple HealthKit /\nAndroid Health Connect', sub:'on-device read +\nbackground delivery', accent:C.green, fill:C.white },
  { id:'push',    x:1392, y:380, w:276, h:72,  title:'APNs / FCM', sub:'push notification gateways', accent:C.rose, fill:C.white },
  { id:'foodapi', x:1392, y:478, w:276, h:64,  title:'Food / Nutrition API', sub:'macro / barcode data', accent:C.green, fill:C.white },
  { id:'ocr',     x:1392, y:568, w:276, h:64,  title:'OCR / Document AI', sub:'Phase 4 — Rx & lab extraction', accent:C.teal, fill:C.white },
  { id:'idp',     x:1392, y:658, w:276, h:64,  title:'Amazon Cognito (IdP)', sub:'OIDC / OAuth2', accent:C.accent, fill:C.white },
  { id:'obs',     x:1392, y:748, w:276, h:80,  title:'Observability / SIEM', sub:'CloudWatch · audit trail\ncost & token telemetry', accent:C.slate, fill:C.white },
];

// Edges: from/to node id + side (t,b,l,r), label = protocol
const edges = [
  { from:'mobile', fs:'b', to:'cdn', ts:'t', label:'HTTPS · REST/JSON · SSE (chat stream)', color:C.accent },
  { from:'admin',  fs:'b', to:'gw',  ts:'t', label:'HTTPS · REST/JSON', color:C.teal },
  { from:'mobile', fs:'r', to:'nativeb', ts:'l', label:'method channel', color:C.t3, dash:true },
  { from:'nativeb',fs:'r', to:'health', ts:'l', label:'on-device native APIs', color:C.green, dash:true },
  { from:'cdn', fs:'r', to:'gw', ts:'l', label:'TLS', color:C.slate },
  { from:'gw',  fs:'r', to:'lb', ts:'l', label:'', color:C.slate },
  { from:'lb',  fs:'b', to:'L_app', ts:'t', label:'routes · JWT · virtual threads', color:C.slate },
  // event flow shown as short layer-level publish/consume in the app↔bus gap (no module crossings)
  { from:'L_app', fs:'b', to:'bus', ts:'t', label:'publish', color:C.green, via:'pub', lx:300, ly:662 },
  { from:'bus', fs:'t', to:'L_app', ts:'b', label:'consume', color:C.amber, via:'con', lx:548, ly:662 },
  // AI subsystem → Bedrock, routed up the right gutter (clear of all boxes)
  { from:'L_ai', fs:'r', to:'bedrock', ts:'l', label:'Bedrock InvokeModel', color:C.comp, via:'gutterup', lx:1355, ly:300 },
  // consolidated persistence arrows
  { from:'L_ai', fs:'b', to:'L_data', ts:'t', label:'SQL · pgvector', color:C.comp },
  { from:'L_app', fs:'b', to:'L_data', ts:'t', label:'JDBC / SQL · RESP · time-series', color:C.accent, via:'leftlane3', lx:178, ly:899 },
  { from:'notify', fs:'r', to:'push', ts:'l', label:'HTTP/2', color:C.rose },
  { from:'media', fs:'b', to:'s3', ts:'t', label:'HTTPS · pre-signed URL', color:C.amber },
  { from:'media', fs:'r', to:'ocr', ts:'l', label:'HTTPS', color:C.teal },
  // far-left module → far-right service, routed around the perimeter
  { from:'food', fs:'l', to:'foodapi', ts:'r', label:'HTTPS REST', color:C.green, via:'perimeter', lx:780, ly:1058 },
  { from:'gw', fs:'b', to:'idp', ts:'l', label:'OIDC / OAuth2', color:C.accent, via:'gutter_idp', lx:1014, ly:344 },
  { from:'audit', fs:'r', to:'obs', ts:'l', label:'audit logs', color:C.slate, lx:1344, ly:656 },
];

// ---- geometry helpers ----
const byId = {};
[...layers, ...nodes].forEach(n => byId[n.id] = n);
function anchor(n, side) {
  switch (side) {
    case 't': return { x:n.x+n.w/2, y:n.y };
    case 'b': return { x:n.x+n.w/2, y:n.y+n.h };
    case 'l': return { x:n.x, y:n.y+n.h/2 };
    case 'r': return { x:n.x+n.w, y:n.y+n.h/2 };
  }
}

// ---- SVG ----
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function escAttr(s){return esc(s).replace(/"/g,'&quot;');}
function tspans(sub, x, y, fill){
  return sub.split('\n').map((line,i)=>`<tspan x="${x}" dy="${i===0?0:13}">${esc(line)}</tspan>`).join('');
}
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="'DM Sans','Segoe UI',Helvetica,Arial,sans-serif">
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<defs>
${Object.entries({arr_accent:C.accent,arr_green:C.green,arr_comp:C.comp,arr_amber:C.amber,arr_rose:C.rose,arr_teal:C.teal,arr_slate:C.slate,arr_t3:C.t3}).map(([id,col])=>
`<marker id="${id}" markerWidth="9" markerHeight="9" refX="7" refY="3.2" orient="auto"><path d="M0,0 L7,3.2 L0,6.4 Z" fill="${col}"/></marker>`).join('\n')}
</defs>
<!-- title -->
<text x="40" y="44" font-size="26" font-weight="700" fill="${C.t1}">Ryppl — AI Wellness Companion · System Architecture</text>
<text x="40" y="68" font-size="13" fill="${C.t2}">Single-page reference · components, layers &amp; protocols · v1 · 2026-06-04 · AWS · Claude via Bedrock (BAA)</text>
`;

// layers
for (const l of layers) {
  svg += `<rect x="${l.x}" y="${l.y}" width="${l.w}" height="${l.h}" rx="14" fill="${l.fill}" fill-opacity="0.55" stroke="${l.stroke}" stroke-width="1.5"/>
<text x="${l.x+16}" y="${l.y+20}" font-size="11.5" font-weight="700" letter-spacing="0.6" fill="${C.t3}">${esc(l.label)}</text>\n`;
}

// edge color -> marker
const mk = { [C.accent]:'arr_accent',[C.green]:'arr_green',[C.comp]:'arr_comp',[C.amber]:'arr_amber',[C.rose]:'arr_rose',[C.teal]:'arr_teal',[C.slate]:'arr_slate',[C.t3]:'arr_t3' };
function routePts(e){
  const a = anchor(byId[e.from], e.fs), b = anchor(byId[e.to], e.ts);
  // orthogonal-ish routing for a few special lanes
  if (e.via==='leftlane'){ const lx=46; return [a,{x:lx,y:a.y+14},{x:lx,y:b.y-14},b]; }
  if (e.via==='leftlane2'){ const lx=40; return [a,{x:lx,y:a.y+30},{x:lx,y:b.y-30},b]; }
  if (e.via==='leftlane3'){ const lx=18; return [{x:160,y:a.y},{x:lx,y:a.y+8},{x:lx,y:b.y-8},{x:160,y:b.y}]; }
  if (e.via==='pub'){ return [{x:300,y:640},{x:300,y:676}]; }
  if (e.via==='con'){ return [{x:548,y:676},{x:548,y:640}]; }
  if (e.via==='gutter_idp'){ return [{x:670,y:334},{x:670,y:350},{x:1335,y:350},{x:1335,y:690},{x:1392,y:690}]; }
  if (e.via==='gutterup'){ return [{x:1320,y:811},{x:1355,y:811},{x:1355,y:182},{x:1392,y:182}]; }
  if (e.via==='perimeter'){ return [{x:60,y:598},{x:14,y:598},{x:14,y:1058},{x:1702,y:1058},{x:1702,y:510},{x:1668,y:510}]; }
  if (e.via==='down'){ return [a,{x:a.x+ (byId[e.to].x> a.x? 30:-30), y:a.y}, {x:byId[e.to].x-20, y:b.y}, b]; }
  // default elbow when sides are b->t
  if (e.fs==='b' && e.ts==='t'){ const my=(a.y+b.y)/2; return [a,{x:a.x,y:my},{x:b.x,y:my},b]; }
  return [a,b];
}
function ptsStr(pts){return pts.map(p=>`${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(' ');}

for (const e of edges){
  const pts = routePts(e);
  svg += `<polyline points="${ptsStr(pts)}" fill="none" stroke="${e.color}" stroke-width="2" ${e.dash?'stroke-dasharray="5 4"':''} marker-end="url(#${mk[e.color]})"/>\n`;
  if (e.label){
    let lx, ly;
    if (e.lx!=null){ lx=e.lx; ly=e.ly; }
    else {
      const mid = pts[Math.floor((pts.length-1)/2)];
      const m2 = pts[Math.ceil((pts.length-1)/2)];
      lx=(mid.x+m2.x)/2; ly=(mid.y+m2.y)/2;
    }
    const w = e.label.length*5.3+8;
    svg += `<rect x="${(lx-w/2).toFixed(0)}" y="${(ly-9).toFixed(0)}" width="${w.toFixed(0)}" height="16" rx="4" fill="${C.bg}" fill-opacity="0.92"/>
<text x="${lx.toFixed(0)}" y="${(ly+2).toFixed(0)}" font-size="9.5" text-anchor="middle" fill="${e.color}" font-weight="600">${esc(e.label)}</text>\n`;
  }
}

// nodes (draw above edges)
for (const n of nodes){
  if (n.cyl){
    const ry=8;
    svg += `<path d="M${n.x},${n.y+ry} A${n.w/2},${ry} 0 0 1 ${n.x+n.w},${n.y+ry} L${n.x+n.w},${n.y+n.h-ry} A${n.w/2},${ry} 0 0 1 ${n.x},${n.y+n.h-ry} Z" fill="${n.fill}" stroke="${n.accent}" stroke-width="1.6"/>
<path d="M${n.x},${n.y+ry} A${n.w/2},${ry} 0 0 0 ${n.x+n.w},${n.y+ry}" fill="none" stroke="${n.accent}" stroke-width="1.6"/>
<text x="${n.x+n.w/2}" y="${n.y+30}" font-size="13" font-weight="700" text-anchor="middle" fill="${C.t1}">${esc(n.title)}</text>
<text x="${n.x+n.w/2}" y="${n.y+48}" font-size="9.5" text-anchor="middle" fill="${C.t2}">${tspans(n.sub,n.x+n.w/2)}</text>\n`;
    continue;
  }
  svg += `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="9" fill="${n.fill}" stroke="${n.accent}" stroke-width="1.6"/>
<rect x="${n.x}" y="${n.y}" width="4" height="${n.h}" rx="2" fill="${n.accent}"/>`;
  const titleLines = n.title.split('\n');
  let ty = n.y + (n.flat?22: (n.sub?22:n.h/2+5));
  titleLines.forEach((tl,i)=>{ svg += `<text x="${n.x+16}" y="${ty+i*14}" font-size="${n.flat?12.5:13}" font-weight="700" fill="${C.t1}">${esc(tl)}</text>`; });
  if (n.sub){
    const sy = ty + (titleLines.length-1)*14 + 15;
    svg += `<text x="${n.x+16}" y="${sy}" font-size="9.5" fill="${C.t2}">${tspans(n.sub,n.x+16)}</text>`;
  }
  svg += '\n';
}

// legend (protocols)
const lgY = 1096;
const protos = 'Protocols:  HTTPS / TLS 1.3   ·   REST + JSON   ·   SSE (token stream)   ·   OIDC / OAuth2 + JWT   ·   JDBC / SQL (pgvector, Timescale)   ·   RESP (Redis)   ·   Kafka / MSK   ·   APNs / FCM (HTTP/2)   ·   Bedrock InvokeModel';
svg += `<rect x="32" y="${lgY}" width="1656" height="44" rx="10" fill="#FFFFFF" stroke="${C.border}"/>
<text x="48" y="${lgY+27}" font-size="11.5" font-weight="600" fill="${C.t2}">${esc(protos)}</text>\n`;

svg += `</svg>\n`;

const outDir = __dirname;
fs.writeFileSync(path.join(outDir,'ryppl-architecture.svg'), svg);

// ---- draw.io (mxGraph) ----
function dnodeStyle(n){
  if (n.cyl) return `shape=cylinder3;whiteSpace=wrap;html=1;fillColor=${n.fill};strokeColor=${n.accent};strokeWidth=2;fontColor=${C.t1};fontStyle=1;verticalAlign=top;spacingTop=4;`;
  return `rounded=1;whiteSpace=wrap;html=1;fillColor=${n.fill};strokeColor=${n.accent};strokeWidth=2;fontColor=${C.t1};arcSize=14;align=left;spacingLeft=10;verticalAlign=top;spacingTop=6;`;
}
function dlayerStyle(l){
  return `rounded=1;whiteSpace=wrap;html=1;fillColor=${l.fill};fillOpacity=40;strokeColor=${l.stroke};fontColor=${C.t3};fontStyle=1;verticalAlign=top;align=left;spacingLeft=10;spacingTop=6;arcSize=6;`;
}
let cells = '';
let idn = 2;
const mxId = {};
for (const l of layers){ const id='n'+(idn++); mxId[l.id]=id;
  cells += `<mxCell id="${id}" value="${escAttr(l.label)}" style="${dlayerStyle(l)}" vertex="1" parent="1"><mxGeometry x="${l.x}" y="${l.y}" width="${l.w}" height="${l.h}" as="geometry"/></mxCell>\n`;
}
for (const n of nodes){ const id='n'+(idn++); mxId[n.id]=id;
  // build raw HTML label, then entity-escape the whole thing for the XML attribute (use single quotes in inline style)
  const titlePlain = n.title.replace(/\n/g,' ');
  const subPlain = n.sub ? n.sub.replace(/\n/g,' ') : '';
  const html = `<b>${titlePlain}</b>` + (subPlain ? `<br/><font style='font-size:9px;color:#555A78'>${subPlain}</font>` : '');
  cells += `<mxCell id="${id}" value="${escAttr(html)}" style="${dnodeStyle(n)}" vertex="1" parent="1"><mxGeometry x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" as="geometry"/></mxCell>\n`;
}
const exitMap={t:'0.5;0',b:'0.5;1',l:'0;0.5',r:'1;0.5'};
for (const e of edges){ const id='e'+(idn++);
  const [ex,ey]=exitMap[e.fs].split(';'), [tx,ty]=exitMap[e.ts].split(';');
  const style=`edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=${e.color};strokeWidth=2;fontColor=${e.color};fontSize=9;labelBackgroundColor=#FFFFFF;${e.dash?'dashed=1;':''}exitX=${ex};exitY=${ey};exitDx=0;exitDy=0;entryX=${tx};entryY=${ty};entryDx=0;entryDy=0;`;
  cells += `<mxCell id="${id}" value="${escAttr(e.label||'')}" style="${style}" edge="1" parent="1" source="${mxId[e.from]}" target="${mxId[e.to]}"><mxGeometry relative="1" as="geometry"/></mxCell>\n`;
}
const drawio = `<mxfile host="app.diagrams.net">
  <diagram name="Ryppl Architecture">
    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${W}" pageHeight="${H}" math="0" shadow="0">
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
${cells}      </root>
    </mxGraphModel>
  </diagram>
</mxfile>`;
fs.writeFileSync(path.join(outDir,'ryppl-architecture.drawio'), drawio);

console.log('Wrote ryppl-architecture.svg and ryppl-architecture.drawio');
