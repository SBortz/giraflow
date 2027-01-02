(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var e={$schema:`https://www.giraflow.dev/giraflow.schema.json`,name:`Bike repair shop`,description:`Made in one conversation`,timeline:[{type:`chapter`,name:`The bike comes in`,tick:10,note:`Somebody brings a bike.`},{type:`actor`,name:`Owner`,tick:10,role:`Owner`,readsView:[],sendsCommand:`CheckInBike`,wireframes:[`wireframes/check-in.html`]},{type:`command`,name:`CheckInBike`,tick:20,example:{bike:`Blue city bike`,customer:`Mia`,problem:`Flat tire`,price:60}},{type:`event`,name:`BikeCheckedIn`,tick:30,producedBy:`CheckInBike-20`,example:{repair:`R-1`,bike:`Blue city bike`,customer:`Mia`,problem:`Flat tire`,price:60}},{type:`chapter`,name:`In the workshop`,tick:40,note:`The mechanic has to know what is waiting.`},{type:`state`,name:`Workbench`,tick:40,sourcedFrom:[`BikeCheckedIn`,`ExtraCostReported`,`ExtraCostAccepted`,`RepairFinished`],example:{waiting:[{repair:`R-1`,bike:`Blue city bike`,customer:`Mia`,problem:`Flat tire`}]},note:`Keep the reason private until approval. Show “new brakes” for “The brakes are worn”, otherwise append the approved reason.`},{type:`actor`,name:`Mechanic`,tick:50,role:`Mechanic`,readsView:[`Workbench`],sendsCommand:`ReportExtraCost`,wireframes:[`wireframes/extra.html`]},{type:`command`,name:`ReportExtraCost`,tick:60,example:{repair:`R-1`,reason:`The brakes are worn`,extra:45}},{type:`event`,name:`ExtraCostReported`,tick:70,producedBy:`ReportExtraCost-60`,example:{repair:`R-1`,reason:`The brakes are worn`,extra:45}},{type:`chapter`,name:`The customer decides`,tick:80,note:`Nobody had written this down before.`},{type:`state`,name:`PriceQuestion`,tick:80,note:`The total is the price on the tag and the extra cost.`,sourcedFrom:[`BikeCheckedIn`,`ExtraCostReported`],example:{repair:`R-1`,bike:`Blue city bike`,reason:`The brakes are worn`,price:60,extra:45,total:105}},{type:`actor`,name:`Customer`,tick:90,role:`Customer`,readsView:[`PriceQuestion`],sendsCommand:`AcceptExtraCost`,wireframes:[`wireframes/question.html`]},{type:`command`,name:`AcceptExtraCost`,tick:100,example:{repair:`R-1`}},{type:`event`,name:`ExtraCostAccepted`,tick:110,producedBy:`AcceptExtraCost-100`,example:{repair:`R-1`,total:105}},{type:`chapter`,name:`Ready`,tick:120,note:`And only now the brakes are changed.`},{type:`state`,name:`Workbench`,tick:120,sourcedFrom:[`BikeCheckedIn`,`ExtraCostReported`,`ExtraCostAccepted`,`RepairFinished`],example:{waiting:[{repair:`R-1`,bike:`Blue city bike`,customer:`Mia`,problem:`Flat tire, new brakes`}]},note:`Keep the reason private until approval. Show “new brakes” for “The brakes are worn”, otherwise append the approved reason.`},{type:`actor`,name:`Mechanic`,tick:130,role:`Mechanic`,readsView:[`Workbench`],sendsCommand:`FinishRepair`,wireframes:[`wireframes/workbench.html`]},{type:`command`,name:`FinishRepair`,tick:140,example:{repair:`R-1`}},{type:`event`,name:`RepairFinished`,tick:150,producedBy:`FinishRepair-140`,example:{repair:`R-1`}},{type:`state`,name:`RepairStatus`,tick:160,note:`The status is Ready as soon as the repair is finished.`,sourcedFrom:[`BikeCheckedIn`,`RepairFinished`,`ExtraCostAccepted`],example:{bike:`Blue city bike`,status:`Ready`,price:105}},{type:`actor`,name:`Customer`,tick:170,role:`Customer`,readsView:[`RepairStatus`],wireframes:[`wireframes/ready.html`]}],specifications:[{type:`command`,name:`FinishRepair`,scenarios:[{name:`No extra work without a yes`,steps:[{type:`events-only`,events:[{event:`BikeCheckedIn`,data:{repair:`R-1`,price:60}},{event:`ExtraCostReported`,data:{repair:`R-1`,reason:`The brakes are worn`,extra:45}}]},{type:`command`,when:{repair:`R-1`},fails:`The customer has not answered yet`}]},{name:`After a yes, it can go on`,steps:[{type:`events-only`,events:[{event:`BikeCheckedIn`,data:{repair:`R-1`,price:60}},{event:`ExtraCostReported`,data:{repair:`R-1`,reason:`The brakes are worn`,extra:45}},{event:`ExtraCostAccepted`,data:{repair:`R-1`,total:105}}]},{type:`command`,when:{repair:`R-1`},produces:[{event:`RepairFinished`,data:{repair:`R-1`}}]}]}]}]},t=e.timeline.filter(({type:e})=>e!==`chapter`).map((e,t)=>({step:e,i:t})).sort((e,t)=>e.step.tick-t.step.tick||e.i-t.i).map(({step:e})=>e),n=({readsView:e})=>[e??[]].flat().filter(Boolean),r=Object.assign({"../../model.giraflow/wireframes/check-in.html":`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=768">
  <script type="module" src="/lib/wired-elements.js"><\/script>
  <style>
    body { font-family: sans-serif; font-size: 2rem; padding: 1rem; }
    wired-button, wired-input { font-size: 2rem; }
    wired-card { display: block; padding: 1rem; }
    .price { font-size: 3.4rem; margin: .4rem 0; }
  </style>
</head>
<body>
  <wired-card>
    <h2>A new repair</h2>
    <p>Bike<br><wired-input data-input="bike"></wired-input></p>
    <p>Customer<br><wired-input data-input="customer"></wired-input></p>
    <p>What is wrong?<br><wired-input data-input="problem"></wired-input></p>
    <p>Price<br><wired-input data-input="price"></wired-input></p>
    <wired-button data-command="CheckInBike">Check in</wired-button>
  </wired-card>
</body>
</html>
`,"../../model.giraflow/wireframes/extra.html":`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=768">
  <script type="module" src="/lib/wired-elements.js"><\/script>
  <style>
    body { font-family: sans-serif; font-size: 2rem; padding: 1rem; }
    wired-button, wired-input { font-size: 2rem; }
    wired-card { display: block; padding: 1rem; }
    .price { font-size: 3.4rem; margin: .4rem 0; }
  </style>
</head>
<body>
  <wired-card>
    <h2>Waiting</h2>
    <p data-each="waiting"><b data-show="bike"></b><br><span data-show="problem"></span></p>
    <h3>It costs more</h3>
    <p>Why?<br><wired-input data-input="reason"></wired-input></p>
    <p>How much more?<br><wired-input data-input="extra"></wired-input></p>
    <wired-button data-command="ReportExtraCost">Ask the customer</wired-button>
  </wired-card>
</body>
</html>
`,"../../model.giraflow/wireframes/question.html":`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=390">
  <script type="module" src="/lib/wired-elements.js"><\/script>
  <style>
    body { font-family: sans-serif; font-size: 1.5rem; padding: 1rem; }
    wired-button, wired-input { font-size: 1.5rem; }
    wired-card { display: block; padding: 1rem; }
    .price { font-size: 3.4rem; margin: .4rem 0; }
  </style>
</head>
<body>
  <wired-card>
    <h2 data-show="bike"></h2>
    <p data-show="reason"></p>
    <p><span data-show="price"></span> + <span data-show="extra"></span></p>
    <p class="price" data-show="total"></p>
    <wired-button data-command="AcceptExtraCost">Yes, do it</wired-button>
  </wired-card>
</body>
</html>
`,"../../model.giraflow/wireframes/ready.html":`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=390">
  <script type="module" src="/lib/wired-elements.js"><\/script>
  <style>
    body { font-family: sans-serif; font-size: 1.5rem; padding: 1rem; }
    wired-button, wired-input { font-size: 1.5rem; }
    wired-card { display: block; padding: 1rem; }
    .price { font-size: 3.4rem; margin: .4rem 0; }
  </style>
</head>
<body>
  <wired-card>
    <h2 data-show="bike"></h2>
    <p class="price" data-show="status"></p>
    <p>Price: <span data-show="price"></span></p>
  </wired-card>
</body>
</html>
`,"../../model.giraflow/wireframes/workbench.html":`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=768">
  <script type="module" src="/lib/wired-elements.js"><\/script>
  <style>
    body { font-family: sans-serif; font-size: 2rem; padding: 1rem; }
    wired-button, wired-input { font-size: 2rem; }
    wired-card { display: block; padding: 1rem; }
    .price { font-size: 3.4rem; margin: .4rem 0; }
  </style>
</head>
<body>
  <wired-card>
    <h2>Waiting</h2>
    <div data-each="waiting"><p><b data-show="bike"></b><br><span data-show="problem"></span></p>
    <wired-button data-command="FinishRepair">Finished</wired-button></div>
  </wired-card>
</body>
</html>
`});function i(e){let t=e?.wireframes?.[0],n=t&&Object.entries(r).find(([e])=>e.endsWith(`/${t}`))?.[1];return n?{text:n,width:Number(/name="viewport"[^>]*width=(\d+)/.exec(n)?.[1]??768)}:void 0}var a=(e,t)=>e===t||!!e&&!!t&&typeof e==`object`&&typeof t==`object`&&Object.keys(e).length===Object.keys(t).length&&Object.keys(e).every(n=>a(e[n],t[n]));export{e as a,i,t as n,n as r,a as t};