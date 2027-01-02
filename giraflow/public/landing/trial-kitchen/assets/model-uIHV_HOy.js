(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var e={$schema:`https://www.giraflow.dev/giraflow.schema.json`,name:`Kitchen`,description:`A guest orders a burger. Grill, assembly and counter each see only what they need for their part.`,version:`1.0.0`,timeline:[{type:`chapter`,name:`The order`,tick:10,note:`A guest is hungry.`},{type:`actor`,name:`Guest`,tick:10,readsView:[],sendsCommand:`PlaceOrder`,wireframes:[`wireframes/guest-10.html`]},{type:`command`,name:`PlaceOrder`,tick:20,example:{table:2,burgers:1}},{type:`event`,name:`OrderPlaced`,tick:30,note:`Nobody can undo this. Everything that follows starts here.`,producedBy:`PlaceOrder-20`,example:{order:`A`,table:2,burgers:1}},{type:`chapter`,name:`At the grill`,tick:40,note:`It only has to know how many patties are missing.`},{type:`state`,name:`GrillBoard`,tick:40,note:`The grill does not need to know who has ordered.`,sourcedFrom:[`OrderPlaced`,`PattiesGrilled`],example:{pattiesToGrill:1}},{type:`actor`,name:`Grill`,tick:50,readsView:`GrillBoard`,sendsCommand:`GrillPatties`,wireframes:[`wireframes/grill-50.html`]},{type:`command`,name:`GrillPatties`,tick:60,example:{count:1}},{type:`event`,name:`PattiesGrilled`,tick:70,producedBy:`GrillPatties-60`,example:{count:1}},{type:`state`,name:`GrillBoard`,tick:80,sourcedFrom:[`OrderPlaced`,`PattiesGrilled`],example:{pattiesToGrill:0}},{type:`chapter`,name:`The assembly`,tick:90,note:`Patty and order come together.`},{type:`state`,name:`AssemblyBoard`,tick:90,note:`The same events, but another view: only what the assembly needs.`,sourcedFrom:[`OrderPlaced`,`PattiesGrilled`,`BurgerFinished`],example:{pattiesReady:1,next:[{order:`A`,table:2}]}},{type:`actor`,name:`Assembly`,tick:100,readsView:`AssemblyBoard`,sendsCommand:`FinishBurger`,wireframes:[`wireframes/assembly-100.html`]},{type:`command`,name:`FinishBurger`,tick:110,example:{order:`A`}},{type:`event`,name:`BurgerFinished`,tick:120,producedBy:`FinishBurger-110`,example:{order:`A`}},{type:`chapter`,name:`At the counter`,tick:130,note:`The guest gets the burger.`},{type:`state`,name:`CounterBoard`,tick:130,note:`And another one, for the counter.`,sourcedFrom:[`OrderPlaced`,`BurgerFinished`,`OrderHandedOver`],example:{ready:[{order:`A`,table:2}]}},{type:`actor`,name:`Counter`,tick:140,readsView:`CounterBoard`,sendsCommand:`HandOverOrder`,wireframes:[`wireframes/counter-140.html`]},{type:`command`,name:`HandOverOrder`,tick:150,example:{order:`A`}},{type:`event`,name:`OrderHandedOver`,tick:160,note:`Nothing was deleted on the way. There was only more to tell.`,producedBy:`HandOverOrder-150`,example:{order:`A`}},{type:`state`,name:`CounterBoard`,tick:170,sourcedFrom:[`OrderPlaced`,`BurgerFinished`,`OrderHandedOver`],example:{ready:[]}}],specifications:[{type:`command`,name:`PlaceOrder`,scenarios:[{name:`Nobody can order nothing`,steps:[{type:`command`,when:{table:2,burgers:0},fails:`Order at least one burger`}]}]},{type:`command`,name:`GrillPatties`,scenarios:[{name:`Not more patties than were ordered`,steps:[{type:`events-only`,events:[{event:`OrderPlaced`,data:{order:`A`,table:2,burgers:2}}]},{type:`command`,when:{count:2},produces:[{event:`PattiesGrilled`,data:{count:2}}]},{type:`command`,when:{count:1},fails:`Nothing to grill`}]}]},{type:`state`,name:`GrillBoard`,scenarios:[{name:`Counts what is left to grill`,initialState:{pattiesToGrill:0},steps:[{given:{event:`OrderPlaced`,data:{order:`A`,table:2,burgers:1}},then:{pattiesToGrill:1}},{given:{event:`OrderPlaced`,data:{order:`B`,table:5,burgers:3}},then:{pattiesToGrill:4}},{given:{event:`PattiesGrilled`,data:{count:3}},then:{pattiesToGrill:1}}]}]}]},t=e.timeline.filter(({type:e})=>e!==`chapter`).map((e,t)=>({step:e,i:t})).sort((e,t)=>e.step.tick-t.step.tick||e.i-t.i).map(({step:e})=>e),n=({readsView:e})=>[e??[]].flat().filter(Boolean),r=Object.assign({"../../model.giraflow/wireframes/assembly-100.html":`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=768">
  <script type="module" src="/lib/wired-elements.js"><\/script>
  <style>
    body { font-family: sans-serif; font-size: 2rem; padding: 1rem; }
    wired-button, wired-input { font-size: 2rem; }
    wired-card { display: block; padding: 1rem; }
  </style>
</head>
<body>
  <wired-card>
    <h2>Assembly</h2>
    <p>Patties ready: <b data-show="pattiesReady"></b></p>
    <wired-card data-each="next">
      <h3>Order <span data-show="order"></span></h3>
      <p>Table <span data-show="table"></span></p>
      <wired-button data-command="FinishBurger">Finished</wired-button>
    </wired-card>
  </wired-card>
</body>
</html>
`,"../../model.giraflow/wireframes/counter-140.html":`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=768">
  <script type="module" src="/lib/wired-elements.js"><\/script>
  <style>
    body { font-family: sans-serif; font-size: 2rem; padding: 1rem; }
    wired-button, wired-input { font-size: 2rem; }
    wired-card { display: block; padding: 1rem; }
  </style>
</head>
<body>
  <wired-card>
    <h2>Ready</h2>
    <wired-card data-each="ready">
      <h3>Order <span data-show="order"></span></h3>
      <p>Table <span data-show="table"></span></p>
      <wired-button data-command="HandOverOrder">Handed over</wired-button>
    </wired-card>
  </wired-card>
</body>
</html>
`,"../../model.giraflow/wireframes/grill-50.html":`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=768">
  <script type="module" src="/lib/wired-elements.js"><\/script>
  <style>
    body { font-family: sans-serif; font-size: 2rem; padding: 1rem; }
    wired-button, wired-input { font-size: 2rem; }
    wired-card { display: block; padding: 1rem; }
    .number { font-size: 5rem; margin: 0.5rem 0; }
  </style>
</head>
<body>
  <wired-card>
    <h2>Grill</h2>
    <p>Patties to grill</p>
    <p class="number" data-show="pattiesToGrill"></p>
    <wired-button data-command="GrillPatties">Grilled: <span data-input="count"></span></wired-button>
  </wired-card>
</body>
</html>
`,"../../model.giraflow/wireframes/guest-10.html":`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=390">
  <script type="module" src="/lib/wired-elements.js"><\/script>
  <style>
    body { font-family: sans-serif; font-size: 1.5rem; padding: 1rem; }
    wired-button, wired-input { font-size: 1.5rem; }
    wired-card { display: block; padding: 1rem; }
  </style>
</head>
<body>
  <wired-card>
    <h2>Table <span data-input="table"></span></h2>
    <p>How many burgers?</p>
    <p><wired-input data-input="burgers"></wired-input></p>
    <wired-button data-command="PlaceOrder">Order</wired-button>
  </wired-card>
</body>
</html>
`});function i(e){let t=e?.wireframes?.[0],n=t&&Object.entries(r).find(([e])=>e.endsWith(`/${t}`))?.[1];return n?{text:n,width:Number(/name="viewport"[^>]*width=(\d+)/.exec(n)?.[1]??768)}:void 0}var a=(e,t)=>e===t||!!e&&!!t&&typeof e==`object`&&typeof t==`object`&&Object.keys(e).length===Object.keys(t).length&&Object.keys(e).every(n=>a(e[n],t[n]));export{e as a,i,t as n,n as r,a as t};