"use strict";(()=>{var s={view:"overview",overview:null,catalog:null,catalogError:null,watches:[],history:[],explore:{channel:"",action:"",params:{},backend:"",jobId:null,result:null,error:null,running:!1,filter:""},watchForm:null,runs:{},jobs:{},toasts:[]},v=(e,a=document)=>a.querySelector(e),o=e=>String(e??"").replace(/[&<>"']/g,a=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[a]),z=e=>new Promise(a=>setTimeout(a,e)),M=e=>{let a=String(e??"");return a?a.startsWith("v")?a:"v"+a:"\u2026"},Z=["overview","channels","explore","watches","settings"];function I(){let e=(location.hash||"").replace(/^#\/?/,"");return Z.includes(e)?e:"overview"}function S(e){s.view=e,location.hash!=="#/"+e&&history.replaceState(null,"","#/"+e)}async function h(e,a,n){let t=await fetch(a,{method:e,headers:n!==void 0?{"Content-Type":"application/json"}:void 0,body:n!==void 0?JSON.stringify(n):void 0}),i=null;try{i=await t.json()}catch{}if(!t.ok)throw new Error(i&&i.error||`HTTP ${t.status}`);return i}var K=0;function r(e,a="info"){let n=++K;s.toasts.push({id:n,msg:e,kind:a}),A(),setTimeout(()=>{s.toasts=s.toasts.filter(t=>t.id!==n),A()},4600)}function A(){let e=v("#toasts");e&&(e.innerHTML=s.toasts.map(a=>`<div class="toast toast-${o(a.kind)}">${o(a.msg)}</div>`).join(""))}function _(){let e=v("#jobpanel");if(!e)return;let a=Object.values(s.jobs).sort((n,t)=>String(t.created_at).localeCompare(String(n.created_at))).slice(0,4);if(!a.length){e.innerHTML="";return}e.innerHTML=a.map(n=>{let t=n.status==="running",i=t?'<span class="spinner"></span>':n.status==="done"?"\u2713":"\u2715",l=t?"running":n.status==="done"?"ok":"err",c=n.error?` \u2014 ${o(String(n.error).slice(0,140))}`:"";return`<div class="job job-${l}"><span class="job-ic">${i}</span><span class="job-label">${o(n.label)}</span>${t?"":c}</div>`}).join("")}async function D(e,a){let n=Date.now();for(;Date.now()-n<1260*1e3;){await z(700);try{let t=await h("GET",`/api/jobs/${e}`);if(s.jobs[e]=t,_(),t.status!=="running"){a?.(t);return}}catch(t){s.jobs[e]={...s.jobs[e],status:"error",error:t.message},_();return}}}async function T(e,a,n){try{let t=await h("POST",e,a);s.jobs[t.id]=t,_(),D(t.id,n)}catch(t){r(t.message||"\u8BF7\u6C42\u5931\u8D25","err")}}async function f(){try{s.overview=await h("GET","/api/overview")}catch(e){r("\u52A0\u8F7D\u603B\u89C8\u5931\u8D25\uFF1A"+e.message,"err")}}async function w(e=!1){try{s.catalog=await h("GET","/api/catalog"+(e?"?refresh=1":"")),s.catalogError=null}catch(a){s.catalogError=a.message}}async function y(){try{let e=await h("GET","/api/watches");s.watches=e.watches||[]}catch(e){r("\u52A0\u8F7D\u76D1\u63A7\u5931\u8D25\uFF1A"+e.message,"err")}}async function B(){await f(),s.overview?.reach?.found?await Promise.all([w(),y()]):await y(),d()}var x={overview:'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></svg>',channels:'<svg viewBox="0 0 24 24"><path d="M12 3 3 7.5 12 12l9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/></svg>',explore:'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',watches:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/></svg>',settings:'<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>',refresh:'<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 5v6h-6"/></svg>',play:'<svg viewBox="0 0 24 24"><path d="M7 5v14l11-7L7 5Z"/></svg>',copy:'<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>'};function W(e){let a={default:"\u9ED8\u8BA4",optional:"\u53EF\u9009",experimental:"\u5B9E\u9A8C"};return`<span class="lvl lvl-${o(e)}">${o(a[e]||e)}</span>`}var Y={ready:["\u6B63\u5E38","ok"],search_ready:["\u641C\u7D22\u6B63\u5E38","ok"],unverified:["\u672A\u5B9E\u6D4B","muted"],not_added:["\u672A\u6DFB\u52A0","dim"],needs_setup:["\u9700\u8865\u88C5","warn"],needs_login:["\u9700\u767B\u5F55","warn"],cooldown:["\u9650\u6D41\u51B7\u5374","warn"],needs_user_action:["\u9700\u4EBA\u5DE5\u5904\u7406","err"],broken:["\u5B9E\u6D4B\u5931\u8D25","err"]};function q(e){let[a,n]=Y[e]||[e||"\u672A\u77E5","muted"];return`<span class="pill pill-${n}"><i></i>${o(a)}</span>`}function Q(){let e={},a=s.overview?.doctor?.channels||[];for(let n of a)e[n.channel]=n;return e}function L(e){return(s.catalog?.channels||[]).find(n=>n.name===e)||null}function F(e){if(!e)return"\u2014";let a=new Date(e);if(isNaN(a.getTime()))return String(e);let n=t=>String(t).padStart(2,"0");return`${a.getMonth()+1}-${n(a.getDate())} ${n(a.getHours())}:${n(a.getMinutes())}`}function U(e){if(!e)return"\u2014";let a=new Date(e).getTime();if(isNaN(a))return"\u2014";let n=Date.now()-a,t=Math.floor(n/6e4);if(t<1)return"\u521A\u521A";if(t<60)return`${t} \u5206\u949F\u524D`;let i=Math.floor(t/60);return i<24?`${i} \u5C0F\u65F6\u524D`:F(e)}var X=[{id:"overview",label:"\u603B\u89C8"},{id:"channels",label:"\u6E20\u9053"},{id:"explore",label:"\u63A2\u7D22"},{id:"watches",label:"\u76D1\u63A7"},{id:"settings",label:"\u8BBE\u7F6E"}];function ee(){let e=v("#sidebar");if(!e)return;let a=Object.keys(s.overview?.state?.channels||{}).length,n=s.watches.length,t={channels:s.catalog?.channels?.length?String(s.catalog.channels.length):"",watches:n?String(n):""};e.innerHTML=`
    <div class="brand">
      <div class="brand-logo">${x.explore}</div>
      <div>
        <div class="brand-name">Reach Studio</div>
        <div class="brand-sub">for Agent-Reach</div>
      </div>
    </div>
    <nav class="nav">
      ${X.map(i=>`
        <button class="nav-item ${s.view===i.id?"active":""}" data-act="nav" data-view="${i.id}">
          <span class="nav-ic">${x[i.id]}</span>
          <span class="nav-label">${i.label}</span>
          ${t[i.id]?`<span class="nav-count">${o(t[i.id])}</span>`:""}
        </button>`).join("")}
    </nav>
    <div class="side-foot">
      <div class="side-meta">
        <span class="dot ${a?"dot-ok":"dot-dim"}"></span>
        ${a?`\u5DF2\u542F\u7528 ${a} \u4E2A\u6E20\u9053`:"\u5C1A\u672A\u542F\u7528\u6E20\u9053"}
      </div>
      <div class="side-note">\u672C\u5730\u8FD0\u884C \xB7 \u6570\u636E\u4E0D\u51FA\u672C\u673A</div>
      <div class="side-ver">${o(M(s.overview?.studio?.version))}</div>
    </div>`}function te(e){let a="\u5E2E\u6211\u5B89\u88C5 Agent Reach\uFF1Ahttps://raw.githubusercontent.com/Panniantong/Agent-Reach/main/docs/install.md";return`
    <div class="page-head"><div><h1>\u603B\u89C8</h1><p class="sub">\u628A Agent-Reach \u53D8\u6210\u770B\u5F97\u89C1\u3001\u70B9\u5F97\u52A8\u7684\u672C\u5730\u63A7\u5236\u53F0\u3002</p></div></div>
    <div class="onboard panel">
      <div class="onboard-badge">\u7B2C 0 \u6B65</div>
      <h2>\u8FD8\u6CA1\u6709\u627E\u5230 <code>agent-reach</code> \u547D\u4EE4</h2>
      <p class="muted">Reach Studio \u662F Agent-Reach \u7684\u53EF\u89C6\u5316\u63A7\u5236\u53F0\uFF0C\u672C\u8EAB\u4E0D\u6293\u6570\u636E\u3002\u5148\u5728\u88C5 Agent-Reach \u7684\u90A3\u53F0\u7535\u8111\u4E0A\u628A\u5B83\u88C5\u597D\uFF0C\u518D\u56DE\u6765\u5237\u65B0\u3002</p>
      <div class="onboard-step">
        <div class="step-num">1</div>
        <div class="step-body">
          <div class="step-title">\u628A\u8FD9\u53E5\u8BDD\u76F4\u63A5\u53D1\u7ED9\u4F60\u7684 AI Agent\uFF08\u63A8\u8350\uFF09</div>
          <div class="copyline"><code>${o(a)}</code><button class="btn btn-sm" data-act="copy" data-text="${o(a)}">\u590D\u5236</button></div>
        </div>
      </div>
      <div class="onboard-step">
        <div class="step-num">2</div>
        <div class="step-body">
          <div class="step-title">\u6216\u624B\u52A8\u5B89\u88C5 CLI</div>
          <div class="copyline"><code>uv tool install https://github.com/Panniantong/Agent-Reach/releases/latest/download/agent-reach.zip</code><button class="btn btn-sm" data-act="copy" data-text="uv tool install https://github.com/Panniantong/Agent-Reach/releases/latest/download/agent-reach.zip">\u590D\u5236</button></div>
        </div>
      </div>
      <div class="onboard-actions">
        <button class="btn btn-primary" data-act="recheck">\u91CD\u65B0\u68C0\u6D4B</button>
        <a class="btn btn-ghost" href="https://github.com/Panniantong/Agent-Reach" target="_blank" rel="noopener">\u6253\u5F00 Agent-Reach \u4ED3\u5E93 \u2197</a>
      </div>
      ${e?.path?`<p class="muted small">\u4E0A\u6B21\u770B\u5230\u7684\u8DEF\u5F84\uFF1A${o(e.path)}</p>`:""}
    </div>`}function ae(){let e=s.overview;if(!e)return'<div class="page-head"><h1>\u603B\u89C8</h1></div><div class="empty">\u52A0\u8F7D\u4E2D\u2026</div>';if(!e.reach?.found)return te(e.reach||{});let n=e.doctor?.channels||[],t=Object.keys(e.state?.channels||{}),i=0,l=0;for(let u of n)(u.status==="ready"||u.status==="search_ready")&&i++,["needs_setup","needs_login","broken","needs_user_action","cooldown"].includes(u.status)&&l++;let c=n.length||s.catalog?.channels?.length||0,p=e.watch_stats||{total:0,new_last_24h:0,failing:0},b=(n.length?n:(s.catalog?.channels||[]).map(u=>({channel:u.name,level:u.level,status:"unverified"}))).map(u=>{let $=L(u.channel),g=$?.actions?.[0]?.name||"",k=u.problems||[];return`
      <div class="chan-card">
        <div class="chan-top">
          <div class="chan-title"><span class="chan-name">${o(u.channel)}</span>${W(u.level||"default")}</div>
          ${q(u.status)}
        </div>
        <div class="chan-desc">${o($?.description||"")}</div>
        ${k.length?`<div class="chan-problem">${o(k[0])}</div>`:""}
        <div class="chan-actions">
          <button class="btn btn-sm" data-act="check" data-channel="${o(u.channel)}">\u5B9E\u6D4B</button>
          ${g?`<button class="btn btn-sm btn-ghost" data-act="go-explore" data-channel="${o(u.channel)}" data-action="${o(g)}">\u6253\u5F00 \u2192</button>`:""}
        </div>
      </div>`}).join(""),m=s.history.slice(0,5);return`
    <div class="page-head">
      <div><h1>\u603B\u89C8</h1><p class="sub">Agent-Reach <span class="mono">${o(M(e.reach.version))}</span> \xB7 ${o(e.reach.install_method||"local")}</p></div>
      <div class="head-actions">
        <button class="btn" data-act="run-doctor">${x.refresh}<span>\u5237\u65B0\u4F53\u68C0</span></button>
      </div>
    </div>

    ${e.doctor_error?`<div class="banner banner-err">\u4F53\u68C0\u5931\u8D25\uFF1A${o(e.doctor_error)}</div>`:""}

    <div class="stats">
      <div class="stat">
        <div class="stat-label">\u5DF2\u542F\u7528\u6E20\u9053</div>
        <div class="stat-value">${t.length}<span class="stat-sub">/ ${c}</span></div>
      </div>
      <div class="stat">
        <div class="stat-label">\u5B9E\u6D4B\u5C31\u7EEA</div>
        <div class="stat-value ok">${i}<span class="stat-sub">/ ${c}</span></div>
      </div>
      <div class="stat">
        <div class="stat-label">\u5F85\u5904\u7406</div>
        <div class="stat-value ${l?"warn":""}">${l}</div>
      </div>
      <div class="stat">
        <div class="stat-label">\u76D1\u63A7\u4EFB\u52A1</div>
        <div class="stat-value">${p.total}<span class="stat-sub">24h \u65B0\u589E ${p.new_last_24h}</span></div>
      </div>
    </div>

    <div class="section-head"><h2>\u6E20\u9053</h2><span class="muted small">\u5148\u300C\u5B9E\u6D4B\u300D\u786E\u8BA4\u771F\u7684\u80FD\u7528\uFF1B\u672A\u6DFB\u52A0\u7684\u6E20\u9053\u5230\u300C\u6E20\u9053\u300D\u9875\u542F\u7528</span></div>
    <div class="chan-grid">${b||'<div class="empty">\u6682\u65E0\u6E20\u9053\u6570\u636E</div>'}</div>

    <div class="section-head"><h2>\u6700\u8FD1\u67E5\u8BE2</h2><span class="muted small">\u6765\u81EA\u300C\u63A2\u7D22\u300D</span></div>
    ${m.length?`<div class="recent-list">${m.map(u=>`
          <button class="recent-row" data-act="open-recent" data-idx="${s.history.indexOf(u)}">
            <span class="pill ${u.ok?"pill-ok":"pill-err"}"><i></i>${u.ok?u.count+" \u6761":"\u5931\u8D25"}</span>
            <span class="recent-q">${o(u.channel)} ${o(u.action)}${Object.entries(u.params||{}).map(([$,g])=>` \xB7 ${$}=${g}`).join("")}</span>
            <span class="recent-time">${o(U(u.at))}</span>
          </button>`).join("")}</div>`:'<div class="empty small">\u8FD8\u6CA1\u6709\u67E5\u8BE2\u8BB0\u5F55\uFF0C\u53BB\u300C\u63A2\u7D22\u300D\u8DD1\u4E00\u6761\u8BD5\u8BD5\u3002</div>'}`}function ne(){if(!s.catalog)return`<div class="page-head"><h1>\u6E20\u9053</h1></div>
      <div class="panel"><p class="muted">\u8BFB\u53D6\u6E20\u9053\u76EE\u5F55\u5931\u8D25\uFF1A${o(s.catalogError||"\u8BF7\u5148\u5B89\u88C5 Agent-Reach")}</p>
      <button class="btn btn-primary" data-act="recheck">\u91CD\u8BD5</button></div>`;let e=Q(),a=s.catalog.channels,n=a.map(t=>{let i=e[t.name]||{status:"unverified"},l=i.status!=="not_added"&&t.name in(s.overview?.state?.channels||{}),c=t.login,p=(t.actions||[]).map(m=>`
          <div class="action-row">
            <div class="action-info">
              <div class="action-name">${o(m.name)} <span class="muted">${o(m.help||"")}</span></div>
              <code class="usage">${o(m.usage||"")}</code>
            </div>
            <button class="btn btn-sm" data-act="go-explore" data-channel="${o(t.name)}" data-action="${o(m.name)}">\u8FD0\u884C \u2192</button>
          </div>`).join(""),b=i.problems||[];return`
      <div class="panel chan-panel">
        <div class="chan-panel-head">
          <div>
            <div class="chan-title"><span class="chan-name big">${o(t.name)}</span>${W(t.level)}${q(i.status)}</div>
            <p class="chan-desc">${o(t.description||"")}</p>
          </div>
          <div class="chan-panel-actions">
            <button class="btn btn-sm" data-act="check" data-channel="${o(t.name)}">\u5B9E\u6D4B</button>
            ${l?`<button class="btn btn-sm btn-danger-ghost" data-act="remove-channel" data-channel="${o(t.name)}">\u79FB\u9664</button>`:`<button class="btn btn-sm btn-primary" data-act="add-channel" data-channel="${o(t.name)}">\u542F\u7528</button>`}
          </div>
        </div>
        ${b.length?`<ul class="problems">${b.map(m=>`<li>${o(m)}</li>`).join("")}</ul>`:""}
        ${i.hint?`<code class="hint-line">${o(i.hint)}</code>`:""}
        ${c?`<div class="login-row">
                <span class="muted small">\u9700\u8981\u767B\u5F55\uFF08\u53EA\u8BFB\uFF0C\u767B\u5F55\u6001\u53EA\u5728\u672C\u673A\uFF09</span>
                <code class="login-cmd">agent-reach login ${o(t.name)}</code>
                <button class="btn btn-sm" data-act="copy" data-text="agent-reach login ${o(t.name)}">\u590D\u5236</button>
                <button class="btn btn-sm btn-ghost" data-act="open-terminal" data-channel="${o(t.name)}">\u5728\u7EC8\u7AEF\u4E2D\u6253\u5F00</button>
              </div>`:'<div class="login-row"><span class="pill pill-muted"><i></i>\u65E0\u9700\u767B\u5F55</span></div>'}
        <div class="actions-list">${p}</div>
      </div>`}).join("");return`
    <div class="page-head">
      <div><h1>\u6E20\u9053</h1><p class="sub">${a.length} \u4E2A\u6E20\u9053 \xB7 \u6570\u636E\u76EE\u5F55 <span class="mono">~/.agent-reach</span></p></div>
      <div class="head-actions"><button class="btn" data-act="refresh-catalog">${x.refresh}<span>\u5237\u65B0\u76EE\u5F55</span></button></div>
    </div>
    ${n}`}function C(e,a){return e&&(e.actions||[]).find(t=>t.name===a)||null}function V(e,a,n){return e?(e.params||[]).map(t=>{let i=`${n}${t.name}`,l=`${o(t.name)}${t.required?" *":""}`,c=t.help?o(t.help):"",p=o(a[t.name]??"");return`<label class="field">
        <span class="field-label">${l}<span class="field-help">${c}</span></span>
        <input class="input" id="${o(i)}" data-param="${o(t.name)}" data-prefix="${o(n)}" type="text" value="${p}" placeholder="${c}" autocomplete="off" spellcheck="false" />
      </label>`}).join(""):""}function se(e,a,n){let t=e?.backends||[];if(!t.length)return"";let i=e?.public_web!==null&&e?.public_web!==void 0&&Array.isArray(e.public_web),l=['<option value="">\u81EA\u52A8\uFF08\u63A8\u8350\uFF09</option>'].concat(t.map(c=>`<option value="${o(c)}" ${a===c?"selected":""}>${o(c)}</option>`)).concat(i?[`<option value="public-web" ${a==="public-web"?"selected":""}>public-web\uFF08\u4EC5\u516C\u5F00\u7F51\u9875\uFF09</option>`]:[]).join("");return`<label class="field"><span class="field-label">\u540E\u7AEF<span class="field-help">\u7559\u7A7A\u8BA9 Agent-Reach \u81EA\u5DF1\u6311</span></span>
    <select class="input" id="${o(n)}" data-backend-select="1">${l}</select></label>`}function ie(){return`<div class="result-empty">
      <div class="result-empty-ic">${x.explore}</div>
      <div class="result-empty-title">\u5728\u8FD9\u91CC\u770B\u7ED3\u679C</div>
      <div class="muted small">\u9009\u4E00\u4E2A\u6E20\u9053\u548C\u52A8\u4F5C\uFF0C\u586B\u597D\u53C2\u6570\uFF0C\u70B9\u300C\u8FD0\u884C\u300D\u3002\u7B2C\u4E00\u6B21\u8DD1\u67D0\u4E2A\u6E20\u9053\u53EF\u80FD\u6BD4\u8F83\u6162\uFF08\u8981\u542F\u52A8\u5171\u4EAB\u6D4F\u89C8\u5668\u6216\u5B8C\u6210\u767B\u5F55\uFF09\u3002</div>
    </div>`}function P(e=new Date){let a=n=>String(n).padStart(2,"0");return`${e.getFullYear()}${a(e.getMonth()+1)}${a(e.getDate())}-${a(e.getHours())}${a(e.getMinutes())}`}function O(e,a,n){let t=new Blob([a],{type:n}),i=URL.createObjectURL(t),l=document.createElement("a");l.href=i,l.download=e,document.body.appendChild(l),l.click(),l.remove(),setTimeout(()=>URL.revokeObjectURL(i),1e3)}function R(e){return String(e||"result").replace(/[^a-zA-Z0-9_-]+/g,"-").replace(/^-+|-+$/g,"")||"result"}function j(){return s.explore.result?.envelope?.items||[]}function E(){let e=(s.explore.filter||"").trim().toLowerCase(),a=[];return j().forEach((n,t)=>{if(!e){a.push({it:n,idx:t});return}[n.title,n.text,n.author,n.url,n.published_at].map(l=>String(l||"")).join(" ").toLowerCase().includes(e)&&a.push({it:n,idx:t})}),a}function oe(e,a){return`<article class="item">
      <div class="item-index">${a+1}</div>
      <div class="item-body">
        <div class="item-title">${e.url?`<a href="${o(e.url)}" target="_blank" rel="noopener noreferrer">${o(e.title||e.url)}</a>`:o(e.title||"(\u65E0\u6807\u9898)")}</div>
        ${e.author||e.published_at?`<div class="item-meta">${e.author?o(e.author):""}${e.author&&e.published_at?" \xB7 ":""}${e.published_at?o(e.published_at):""}</div>`:""}
        ${e.text?`<div class="item-text">${o(e.text)}</div>`:""}
        ${e.url?`<div class="item-url">${o(e.url)}</div>`:""}
        <div class="item-actions">
          <button class="btn btn-sm btn-ghost" type="button" data-act="copy-item" data-idx="${a}">\u590D\u5236\u6807\u9898\u548C\u94FE\u63A5</button>
        </div>
      </div>
    </article>`}function H(){if(!j().length)return'<div class="empty small">\u8FD9\u6B21\u67E5\u8BE2\u6CA1\u6709\u8FD4\u56DE\u6761\u76EE\u3002</div>';let e=E();return e.length?e.map(({it:a,idx:n})=>oe(a,n)).join(""):`<div class="empty small">\u6CA1\u6709\u5339\u914D\u300C${o(s.explore.filter)}\u300D\u7684\u6761\u76EE\u3002</div>`}function le(){let e=v("#ex-items");e&&(e.innerHTML=H());let a=v("#ex-count");a&&(a.textContent=`${E().length} / ${j().length} \u6761`)}function ce(e){let a=String(e??"");return/^[=+\-@\t\r]/.test(a)&&(a="'"+a),'"'+a.replace(/"/g,'""')+'"'}function re(){let e=s.explore,a=E().map(({it:t})=>[t.title,t.url,t.author,t.published_at,t.text].map(ce).join(",")),n="\uFEFF"+['"\u6807\u9898","\u94FE\u63A5","\u4F5C\u8005","\u53D1\u5E03\u65F6\u95F4","\u6B63\u6587"'].concat(a).join(`\r
`)+`\r
`;O(`reach-studio-${R(e.channel)}-${R(e.action)}-${P()}.csv`,n,"text/csv;charset=utf-8"),r(`\u5DF2\u5BFC\u51FA ${a.length} \u6761 CSV`,"ok")}function N(e){return String(e??"").replace(/([\\\[\]])/g,"\\$1").replace(/\s*\n+\s*/g," ")}function de(){let e=s.explore,a=E(),n=[`# ${e.channel} \xB7 ${e.action} \u7ED3\u679C`,""];n.push(`- \u5BFC\u51FA\u65F6\u95F4\uFF1A${new Date().toLocaleString()}`),n.push(`- \u6761\u6570\uFF1A${a.length}${e.filter?`\uFF08\u5F53\u524D\u7B5B\u9009\uFF1A${e.filter}\uFF09`:""}`),n.push(""),a.forEach(({it:t},i)=>{let l=N(t.title||t.url||"(\u65E0\u6807\u9898)");n.push(`${i+1}. ${t.url?`[${l}](${t.url})`:l}`);let c=[t.author,t.published_at].filter(Boolean).join(" \xB7 ");c&&n.push(`   - ${c}`),t.text&&n.push(`   > ${N(t.text)}`),n.push("")}),O(`reach-studio-${R(e.channel)}-${R(e.action)}-${P()}.md`,n.join(`
`),"text/markdown;charset=utf-8"),r(`\u5DF2\u5BFC\u51FA ${a.length} \u6761 Markdown`,"ok")}function ue(e){let a=String(e?.error?.code||""),n=String(e?.error?.message||""),t=String(e?.error?.hint||""),i=String(e?.channel||s.explore.channel||""),l=`${a} ${n} ${t}`.toLowerCase();return/login|log in|logged|sign in|cookie|unauthor|credential|not authenticated|登录|未授权|凭据/.test(l)?`<div class="err-fix"><span>\u901A\u5E38\u662F\u8FD9\u4E2A\u6E20\u9053\u8FD8\u6CA1\u767B\u5F55\u3002</span><button class="btn btn-sm btn-primary" type="button" data-act="open-terminal" data-channel="${o(i)}">\u6253\u5F00\u767B\u5F55\u7A97\u53E3</button></div>`:/setup|not installed|missing|depend|command not found|未安装|未启用|缺少|依赖/.test(l)?`<div class="err-fix"><span>\u8FD9\u4E2A\u6E20\u9053\u8FD8\u6CA1\u51C6\u5907\u597D\u3002</span><button class="btn btn-sm btn-primary" type="button" data-act="add-channel" data-channel="${o(i)}">\u4E00\u952E\u542F\u7528 / \u4FEE\u590D</button></div>`:/rate.?limit|too many requests|throttl|限流|太频繁|频繁/.test(l)?'<div class="err-fix"><span>\u88AB\u76EE\u6807\u5E73\u53F0\u9650\u6D41\u4E86\uFF1A\u7B49\u51E0\u5206\u949F\u518D\u8BD5\uFF0C\u6216\u628A\u67E5\u8BE2\u8303\u56F4\u8C03\u5C0F\u3002</span></div>':/timeout|timed out|deadline exceeded|超时/.test(l)?'<div class="err-fix"><span>\u8FD9\u6B21\u8FD0\u884C\u8D85\u65F6\u4E86\uFF1A\u53EF\u4EE5\u5C11\u67E5\u4E00\u70B9\uFF0C\u6216\u7A0D\u540E\u91CD\u8BD5\u3002</span></div>':""}function pe(e,a){if(a)return`<div class="panel error-panel"><div class="err-code">\u8FD0\u884C\u5931\u8D25</div><div class="err-msg">${o(a)}</div></div>`;if(!e)return ie();let n=e.envelope;if(!n)return'<div class="panel error-panel"><div class="err-msg">\u6CA1\u6709\u62FF\u5230 JSON \u7ED3\u679C</div></div>';let t=n.items||[],i=n.error,l=`
    <div class="result-head">
      <div class="result-meta">
        <span class="pill ${n.ok?"pill-ok":"pill-err"}"><i></i>${n.ok?"\u6210\u529F":o(i?.code||"\u5931\u8D25")}</span>
        <span class="muted small">${o(n.channel||"")} \xB7 ${o(n.action||"")}${n.backend?" \xB7 "+o(n.backend):""}</span>
      </div>
      <div class="muted small">${t.length} \u6761 \xB7 ${o(e.elapsed_ms??"?")} ms</div>
    </div>`;if(!n.ok)return`<div class="panel">
      ${l}
      <div class="error-box">
        <div class="err-code">${o(i?.code||"ERROR")}</div>
        <div class="err-msg">${o(i?.message||"Agent-Reach \u8FD4\u56DE\u4E86\u9519\u8BEF")}</div>
        ${i?.hint?`<div class="err-hint">${o(i.hint)}</div>`:""}
        ${ue(n)}
      </div>
    </div>`;let c;if(!t.length)c=`<div class="items" id="ex-items">${H()}</div>`;else{let p=E().length;c=`<div class="result-tools">
        <input class="input result-filter" id="ex-filter" type="search" placeholder="\u7B5B\u9009\uFF1A\u6807\u9898 / \u4F5C\u8005 / \u6B63\u6587" value="${o(s.explore.filter)}" autocomplete="off" spellcheck="false" />
        <span class="muted small" id="ex-count">${p} / ${t.length} \u6761</span>
        <div class="result-tools-actions">
          <button class="btn btn-sm" type="button" data-act="copy-all-links">\u590D\u5236\u5168\u90E8\u94FE\u63A5</button>
          <button class="btn btn-sm" type="button" data-act="export-csv">\u5BFC\u51FA CSV</button>
          <button class="btn btn-sm" type="button" data-act="export-md">\u5BFC\u51FA Markdown</button>
        </div>
      </div>
      <div class="items" id="ex-items">${H()}</div>`}return`<div class="panel result-panel">${l}${c}</div>`}function ve(){let e=s.catalog;if(!e)return'<div class="page-head"><h1>\u63A2\u7D22</h1></div><div class="panel"><p class="muted">\u9700\u8981\u5148\u5B89\u88C5\u5E76\u542F\u7528 Agent-Reach\u3002</p><button class="btn btn-primary" data-act="recheck">\u91CD\u65B0\u68C0\u6D4B</button></div>';let a=s.explore,n=e.channels;(!a.channel||!n.find(c=>c.name===a.channel))&&(a.channel=n[0]?.name||"",a.action=n[0]?.actions?.[0]?.name||"");let t=L(a.channel),i=t?.actions||[];i.find(c=>c.name===a.action)||(a.action=i[0]?.name||"");let l=C(t,a.action);return`
    <div class="page-head">
      <div><h1>\u63A2\u7D22</h1><p class="sub">\u4E0D\u5199\u547D\u4EE4\uFF0C\u76F4\u63A5\u9009\u6E20\u9053\u8DD1\u4E00\u6B21 Agent-Reach\u3002</p></div>
    </div>
    <div class="explore-grid">
      <div class="panel form-panel">
        <label class="field">
          <span class="field-label">\u6E20\u9053</span>
          <select class="input" id="ex-channel">
            ${n.map(c=>`<option value="${o(c.name)}" ${c.name===a.channel?"selected":""}>${o(c.name)} \u2014 ${o(c.description||"")}</option>`).join("")}
          </select>
        </label>
        <label class="field">
          <span class="field-label">\u52A8\u4F5C</span>
          <select class="input" id="ex-action">
            ${i.map(c=>`<option value="${o(c.name)}" ${c.name===a.action?"selected":""}>${o(c.name)} \u2014 ${o(c.help||"")}</option>`).join("")}
          </select>
        </label>
        ${l?.usage?`<code class="usage block">${o(l.usage)}</code>`:""}
        ${V(l,a.params,"ex-p-")}
        ${se(l,a.backend,"ex-backend")}
        <div class="form-actions">
          <button class="btn btn-primary" data-act="run-explore" ${a.running?"disabled":""}>${a.running?'<span class="spinner"></span> \u8FD0\u884C\u4E2D\u2026':"\u8FD0\u884C"}</button>
          <button class="btn btn-ghost" data-act="save-as-watch" ${l?"":"disabled"}>\u5B58\u4E3A\u76D1\u63A7</button>
        </div>
      </div>
      <div class="explore-result">
        ${pe(a.result,a.error)}
      </div>
    </div>`}function J(e){let a=s.explore,n=s.catalog,t=e?.channel||a.channel||n?.channels?.[0]?.name||"",i=e?.action||a.action||L(t)?.actions?.[0]?.name||"";s.watchForm={id:e?.id||"",name:e?.name||"",channel:t,action:i,params:{...e?.params||a.params||{}},backend:e?.backend||"",daily_at:e?.daily_at||"09:00",webhook:e?.webhook||"",error:null,saving:!1}}function he(e){let a=s.catalog?.channels||[],n=L(e.channel),t=n?.actions||[];t.find(l=>l.name===e.action)||(e.action=t[0]?.name||"");let i=C(n,e.action);return`
    <form class="panel watch-form" id="watch-form">
      <div class="panel-title">${e.id?"\u7F16\u8F91\u76D1\u63A7":"\u65B0\u5EFA\u76D1\u63A7"}</div>
      <label class="field">
        <span class="field-label">\u540D\u79F0</span>
        <input class="input" id="wf-name" type="text" value="${o(e.name)}" placeholder="\u4F8B\u5982\uFF1A\u5C0F\u7EA2\u4E66 \xB7 AI \u7F16\u7A0B \u9009\u9898\u96F7\u8FBE" />
      </label>
      <div class="field-row">
        <label class="field">
          <span class="field-label">\u6E20\u9053</span>
          <select class="input" id="wf-channel">
            ${a.map(l=>`<option value="${o(l.name)}" ${l.name===e.channel?"selected":""}>${o(l.name)}</option>`).join("")}
          </select>
        </label>
        <label class="field">
          <span class="field-label">\u52A8\u4F5C</span>
          <select class="input" id="wf-action">
            ${t.map(l=>`<option value="${o(l.name)}" ${l.name===e.action?"selected":""}>${o(l.name)}</option>`).join("")}
          </select>
        </label>
      </div>
      ${V(i,e.params,"wf-p-")}
      <div class="field-row">
        <label class="field">
          <span class="field-label">\u6BCF\u5929\u8FD0\u884C\u65F6\u95F4<span class="field-help">\u7559\u7A7A = \u53EA\u624B\u52A8\u8FD0\u884C</span></span>
          <input class="input" id="wf-daily" type="time" value="${o(e.daily_at)}" />
        </label>
        <div class="field">
          <span class="field-label">Webhook<span class="field-help">\u53EF\u9009\uFF0C\u98DE\u4E66/\u9489\u9489/\u901A\u7528</span></span>
          <div class="input-row">
            <input class="input" id="wf-webhook" type="url" value="${o(e.webhook)}" placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/..." />
            <button class="btn btn-sm" type="button" data-act="test-webhook">\u53D1\u6D4B\u8BD5</button>
          </div>
        </div>
      </div>
      ${e.error?`<div class="banner banner-err">${o(e.error)}</div>`:""}
      <div class="form-actions">
        <button class="btn btn-primary" type="submit" ${e.saving?"disabled":""}>${e.saving?"\u4FDD\u5B58\u4E2D\u2026":"\u4FDD\u5B58\u76D1\u63A7"}</button>
        <button class="btn btn-ghost" type="button" data-act="close-watch-form">\u53D6\u6D88</button>
      </div>
    </form>`}function me(e){let a=s.runs[e];return a===void 0?'<div class="muted small runs-loading">\u52A0\u8F7D\u5386\u53F2\u2026</div>':a.length?`<div class="runs">${a.map(n=>`
      <div class="run-row">
        <span class="run-time">${o(F(n.at))}</span>
        <span class="pill ${n.ok?"pill-ok":"pill-err"}"><i></i>${n.ok?n.count+" \u6761":"\u5931\u8D25"}</span>
        <span class="run-new">${n.new_count?`\u65B0\u589E ${n.new_count}`:"\u65E0\u65B0\u589E"}</span>
        <span class="run-trigger muted small">${n.trigger==="schedule"?"\u5B9A\u65F6":"\u624B\u52A8"}</span>
        ${n.error?`<span class="run-err">${o(n.error.code)}: ${o(n.error.message)}</span>`:""}
        ${n.new_items?.length?`<div class="run-items">${n.new_items.slice(0,6).map(t=>`<div class="run-item">\u2022 ${t.url?`<a href="${o(t.url)}" target="_blank" rel="noopener noreferrer">${o(t.title||t.url)}</a>`:o(t.title||t.text||"")}</div>`).join("")}${n.new_items.length>6?`<div class="muted small">\u2026 \u53E6\u6709 ${n.new_items.length-6} \u6761</div>`:""}</div>`:""}
      </div>`).join("")}</div>`:'<div class="muted small runs-empty">\u8FD8\u6CA1\u6709\u8FD0\u884C\u8BB0\u5F55\u3002</div>'}function be(){let e=s.watchForm,a=s.watches,n=a.length?a.map(t=>{let i=t.last_ok,l=i===void 0?"muted":i?"ok":"err",c=i===void 0?"\u8FD8\u6CA1\u8DD1\u8FC7":i?"\u6B63\u5E38":"\u4E0A\u6B21\u5931\u8D25",p=Object.values(t.params||{}).join(" ");return`
          <div class="panel watch-card">
            <div class="watch-head">
              <div>
                <div class="watch-name">${o(t.name||t.channel+" "+t.action)}</div>
                <div class="watch-q"><span class="mono">${o(t.channel)} ${o(t.action)}</span>${p?" \xB7 "+o(p):""}${t.backend?" \xB7 "+o(t.backend):""}</div>
              </div>
              <div class="watch-sched">
                ${t.daily_at?`<span class="pill pill-info"><i></i>\u6BCF\u5929 ${o(t.daily_at)}</span>`:'<span class="pill pill-muted"><i></i>\u4EC5\u624B\u52A8</span>'}
                ${t.webhook?'<span class="pill pill-muted"><i></i>Webhook</span>':""}
              </div>
            </div>
            <div class="watch-stats">
              <span class="pill pill-${l}"><i></i>${c}</span>
              <span class="muted small">\u4E0A\u6B21 ${o(U(t.last_run_at))}</span>
              <span class="muted small">\u7ED3\u679C ${t.last_count??0} \u6761 \xB7 \u65B0\u589E ${t.last_new_count??0}</span>
              ${t.last_error?`<span class="run-err">${o(t.last_error)}</span>`:""}
            </div>
            <div class="watch-actions">
              <button class="btn btn-sm btn-primary" data-act="watch-run" data-id="${o(t.id)}">${x.play}<span>\u7ACB\u5373\u8FD0\u884C</span></button>
              <button class="btn btn-sm" data-act="watch-runs" data-id="${o(t.id)}">\u5386\u53F2</button>
              <button class="btn btn-sm" data-act="watch-edit" data-id="${o(t.id)}">\u7F16\u8F91</button>
              <button class="btn btn-sm" data-act="watch-duplicate" data-id="${o(t.id)}">\u590D\u5236\u4E00\u4EFD</button>
              <button class="btn btn-sm btn-danger-ghost" data-act="watch-delete" data-id="${o(t.id)}">\u5220\u9664</button>
            </div>
            ${s.runs[t.id]!==void 0?`<div class="runs-wrap">${me(t.id)}</div>`:""}
          </div>`}).join(""):`<div class="empty">
        <div class="empty-ic">${x.watches}</div>
        <div class="empty-title">\u8FD8\u6CA1\u6709\u76D1\u63A7\u4EFB\u52A1</div>
        <div class="muted small">\u628A\u5E38\u770B\u7684\u641C\u7D22\u5B58\u6210\u76D1\u63A7\uFF1A\u6BCF\u5929\u81EA\u52A8\u8DD1\uFF0C\u53EA\u628A\u65B0\u51FA\u73B0\u7684\u5185\u5BB9\u5217\u51FA\u6765\uFF0C\u4E5F\u80FD\u63A8\u5230\u98DE\u4E66/\u9489\u9489\u3002</div>
      </div>`;return`
    <div class="page-head">
      <div><h1>\u76D1\u63A7</h1><p class="sub">\u6BCF\u5929\u5B9A\u65F6\u8DD1\u540C\u4E00\u6761\u67E5\u8BE2\uFF0C\u53EA\u62A5\u65B0\u589E\u5185\u5BB9\u3002</p></div>
      <div class="head-actions"><button class="btn btn-primary" data-act="new-watch">\uFF0B \u65B0\u5EFA\u76D1\u63A7</button></div>
    </div>
    ${e?he(e):""}
    <div class="watch-list">${n}</div>`}function ge(){let e=s.overview;return`
    <div class="page-head"><div><h1>\u8BBE\u7F6E</h1><p class="sub">Reach Studio \u662F Agent-Reach \u7684\u975E\u5B98\u65B9\u793E\u533A\u63A7\u5236\u53F0\u3002</p></div></div>
    <div class="panel settings-grid">
      <div class="kv"><span class="k">Reach Studio \u7248\u672C</span><span class="v mono">${o(M(e?.studio?.version))}</span></div>
      <div class="kv"><span class="k">Agent-Reach \u7248\u672C</span><span class="v mono">${e?.reach?.version?o(M(e.reach.version)):"\u672A\u68C0\u6D4B\u5230"}</span></div>
      <div class="kv"><span class="k">Agent-Reach \u8DEF\u5F84</span><span class="v mono">${o(e?.reach?.path||"\u2014")}</span></div>
      <div class="kv"><span class="k">\u6570\u636E\u76EE\u5F55</span><span class="v mono">${o(e?.studio?.data_dir||"")}</span></div>
      <div class="kv"><span class="k">\u542F\u52A8\u65F6\u95F4</span><span class="v">${o(F(e?.studio?.started_at))}</span></div>
    </div>
    <div class="panel">
      <div class="panel-title">\u6570\u636E\u4E0E\u5B89\u5168</div>
      <ul class="bullets">
        <li>Reach Studio \u53EA\u76D1\u542C <code>127.0.0.1</code>\uFF0C\u6240\u6709\u6570\u636E\u7559\u5728\u672C\u673A\uFF1B\u4E0D\u8054\u7F51\u3001\u4E0D\u91C7\u96C6\u3001\u65E0\u9065\u6D4B\u3002</li>
        <li>\u5B83\u4E0D\u4FDD\u5B58\u4EFB\u4F55\u767B\u5F55\u6001\uFF1A\u767B\u5F55\u4ECD\u7531 <code>agent-reach login &lt;\u6E20\u9053&gt;</code> \u5728 Agent-Reach \u7684\u72EC\u7ACB\u6D4F\u89C8\u5668\u91CC\u5B8C\u6210\u3002</li>
        <li>\u6240\u6709\u67E5\u8BE2\u90FD\u8C03\u7528\u672C\u673A\u7684 <code>agent-reach</code> CLI\uFF0C\u7ED3\u679C\u6587\u4EF6\u653E\u5728 <code>~/.reach-studio/</code>\u3002</li>
        <li>\u8BF7\u4E0D\u8981\u628A\u5B83\u66B4\u9732\u5230\u516C\u7F51\uFF1B\u5982\u6539\u4E86 <code>--hostname</code>\uFF0C\u53EA\u5728\u81EA\u5DF1\u7684\u53EF\u4FE1\u7F51\u7EDC\u91CC\u4F7F\u7528\u3002</li>
      </ul>
    </div>
    <div class="panel">
      <div class="panel-title">\u5907\u4EFD\u4E0E\u8FC1\u79FB</div>
      <p class="muted small">\u628A\u76D1\u63A7\u4EFB\u52A1\u5BFC\u51FA\u6210 JSON \u5907\u4EFD\uFF0C\u6216\u8005\u4ECE\u53E6\u4E00\u53F0\u7535\u8111\u5BFC\u8FDB\u6765\u3002\u53EA\u5305\u542B\u4EFB\u52A1\u8BBE\u7F6E\uFF0C\u4E0D\u542B\u767B\u5F55\u6001\u548C\u5DF2\u8BFB\u8BB0\u5F55\uFF1B\u5BFC\u5165\u4F1A\u65B0\u5EFA\u4EFB\u52A1\uFF0C\u4E0D\u4F1A\u8986\u76D6\u73B0\u6709\u4EFB\u52A1\u3002</p>
      <div class="form-actions">
        <button class="btn" type="button" data-act="export-watches" ${s.watches.length?"":"disabled"}>\u5BFC\u51FA\u76D1\u63A7\uFF08JSON\uFF09</button>
        <label class="btn btn-ghost file-btn">\u5BFC\u5165\u76D1\u63A7<input type="file" id="import-watches" accept="application/json,.json" hidden /></label>
      </div>
    </div>
    <div class="panel">
      <div class="panel-title">\u94FE\u63A5</div>
      <div class="links">
        <a class="btn btn-ghost" href="https://github.com/Panniantong/Agent-Reach" target="_blank" rel="noopener">Agent-Reach \u4ED3\u5E93 \u2197</a>
        <a class="btn btn-ghost" href="https://github.com/Panniantong/Agent-Reach/blob/main/README.md" target="_blank" rel="noopener">Agent-Reach \u6587\u6863 \u2197</a>
      </div>
    </div>`}function d(){ee();let e=v("#view");e&&(s.view==="overview"?e.innerHTML=ae():s.view==="channels"?e.innerHTML=ne():s.view==="explore"?e.innerHTML=ve():s.view==="watches"?e.innerHTML=be():e.innerHTML=ge(),fe(),_(),A())}function fe(){let e=v("#watch-form");e&&e.addEventListener("submit",b=>{b.preventDefault(),$e()});let a=v("#ex-channel");a&&a.addEventListener("change",()=>{s.explore.channel=a.value,s.explore.action="",s.explore.params={},s.explore.backend="",s.explore.result=null,s.explore.error=null,s.explore.filter="",d()});let n=v("#ex-action");n&&n.addEventListener("change",()=>{s.explore.action=n.value,s.explore.params={},s.explore.backend="",s.explore.result=null,s.explore.error=null,s.explore.filter="",d()});let t=v("#ex-filter");t&&t.addEventListener("input",()=>{s.explore.filter=t.value,le()});let i=v("#import-watches");i&&i.addEventListener("change",()=>{let b=i.files?.[0];b&&(b.text().then(async m=>{let u;try{u=JSON.parse(m)}catch{r("\u6587\u4EF6\u4E0D\u662F\u6709\u6548\u7684 JSON","err");return}let $=Array.isArray(u)?u:u?.watches;if(!Array.isArray($)||!$.length){r("\u6587\u4EF6\u91CC\u6CA1\u6709\u76D1\u63A7\u4EFB\u52A1","err");return}try{let g=await h("POST","/api/watches/import",{watches:$}),k=g.skipped?.length||0;r(`\u5DF2\u5BFC\u5165 ${g.imported} \u4E2A\u76D1\u63A7`+(k?`\uFF0C${k} \u4E2A\u8DF3\u8FC7\uFF08\u8BBE\u7F6E\u4E0D\u5B8C\u6574\uFF09`:""),k?"info":"ok"),await y(),await f(),d()}catch(g){r("\u5BFC\u5165\u5931\u8D25\uFF1A"+g.message,"err")}}),i.value="")});let l=v("#ex-backend");l&&l.addEventListener("change",()=>{s.explore.backend=l.value});let c=v("#wf-channel");c&&s.watchForm&&c.addEventListener("change",()=>{s.watchForm.channel=c.value,s.watchForm.action="",s.watchForm.params={},s.watchForm.backend="",d()});let p=v("#wf-action");p&&s.watchForm&&p.addEventListener("change",()=>{s.watchForm.action=p.value,s.watchForm.params={},s.watchForm.backend="",d()})}document.addEventListener("input",e=>{let a=e.target;if(!a)return;let n=a.dataset?.param;if(n){let i=a.value;a.dataset.prefix==="ex-p-"?s.explore.params[n]=i:a.dataset.prefix==="wf-p-"&&s.watchForm&&(s.watchForm.params[n]=i);return}if(!s.watchForm)return;let t=a.id;t==="wf-name"?s.watchForm.name=a.value:t==="wf-daily"?s.watchForm.daily_at=a.value:t==="wf-webhook"&&(s.watchForm.webhook=a.value)});async function $e(){let e=s.watchForm;if(e){if(e.error=null,!e.channel||!e.action){e.error="\u8BF7\u9009\u62E9\u6E20\u9053\u548C\u52A8\u4F5C",d();return}e.saving=!0,d();try{let a={id:e.id||void 0,name:e.name,channel:e.channel,action:e.action,params:e.params,backend:e.backend,daily_at:e.daily_at,webhook:e.webhook};await h("POST","/api/watches",a),e.saving=!1,s.watchForm=null,await y(),r(e.id?"\u76D1\u63A7\u5DF2\u66F4\u65B0":"\u76D1\u63A7\u5DF2\u521B\u5EFA","ok"),d()}catch(a){e.saving=!1,e.error=a.message,d()}}}async function we(e,a){let n=a.dataset;switch(e){case"nav":S(n.view||"overview"),d(),s.view==="overview"&&(await f(),d()),s.view==="explore"&&!s.catalog&&s.overview?.reach?.found&&(await w(),d());break;case"recheck":await B(),r("\u5DF2\u91CD\u65B0\u68C0\u6D4B","info");break;case"refresh-catalog":await w(!0),d(),r("\u6E20\u9053\u76EE\u5F55\u5DF2\u5237\u65B0","ok");break;case"run-doctor":await T("/api/doctor",{},async t=>{await f(),d();let i=t.result?.envelope;r(i?.ok?"\u4F53\u68C0\u5B8C\u6210\uFF0C\u6E20\u9053\u72B6\u6001\u5DF2\u66F4\u65B0":"\u4F53\u68C0\u8FD4\u56DE\u9519\u8BEF\uFF1A"+(i?.error?.message||t.error||""),i?.ok?"ok":"err")});break;case"check":{let t=n.channel||"";r(`\u6B63\u5728\u5B9E\u6D4B ${t}\u2026`,"info"),await T("/api/check",{channel:t},async i=>{let l=i.result?.envelope;l?.ok?r(`${t} \u5B9E\u6D4B\u901A\u8FC7`,"ok"):r(`${t} \u5B9E\u6D4B\u5931\u8D25\uFF1A${l?.error?.message||i.error||"\u89C1\u4EFB\u52A1\u9762\u677F"}`,"err"),await f(),d()});break}case"add-channel":{let t=n.channel||"";r(`\u5F00\u59CB\u542F\u7528 ${t}\uFF0C\u53EF\u80FD\u8981\u88C5\u4F9D\u8D56\uFF0C\u8BF7\u7A0D\u5019\u2026`,"info"),await T("/api/channels/add",{channel:t},async i=>{let l=i.result?.envelope;r(l?.ok?`${t} \u5DF2\u542F\u7528`:`${t} \u542F\u7528\u5931\u8D25\uFF1A${l?.error?.message||i.error||""}`,l?.ok?"ok":"err"),await f(),await w(!0),d()});break}case"remove-channel":{let t=n.channel||"";if(!confirm(`\u786E\u5B9A\u79FB\u9664\u6E20\u9053 ${t}\uFF1F\u8FD9\u4F1A\u6E05\u6389\u5B83\u7684\u767B\u5F55\u548C\u4E13\u7528\u5DE5\u5177\u3002`))break;await T("/api/channels/remove",{channel:t},async i=>{let l=i.result?.envelope;r(l?.ok?`${t} \u5DF2\u79FB\u9664`:`${t} \u79FB\u9664\u5931\u8D25\uFF1A${l?.error?.message||i.error||""}`,l?.ok?"ok":"err"),await f(),await w(!0),d()});break}case"open-recent":{let t=s.history[Number(n.idx)];t&&(s.explore.channel=t.channel,s.explore.action=t.action,s.explore.params={...t.params||{}},s.explore.backend=t.backend||"",s.explore.result=null,s.explore.error=null,s.explore.filter=""),S("explore"),s.catalog||await w(),d();break}case"go-explore":{let t=n.channel||"",i=n.action||"";(s.explore.channel!==t||s.explore.action!==i)&&(s.explore.channel=t,s.explore.action=i,s.explore.params={},s.explore.backend="",s.explore.result=null,s.explore.error=null,s.explore.filter=""),S("explore"),s.catalog||await w(),d();break}case"run-explore":{let t=s.explore;if(t.running)break;let i=L(t.channel),l=C(i,t.action);if(!i||!l)break;t.running=!0,t.error=null,t.result=null,t.filter="",d();try{let c=await h("POST","/api/run",{channel:t.channel,action:t.action,params:t.params,backend:t.backend,timeout:0});s.jobs[c.id]=c,_(),t.jobId=c.id,D(c.id,async p=>{t.running=!1,p.status==="error"?t.error=p.error||"\u8FD0\u884C\u5931\u8D25":(t.result=p.result,p.result?.envelope?.ok===!1&&(t.error=null)),await G(),d()})}catch(c){t.running=!1,t.error=c.message,d()}break}case"save-as-watch":J(),S("watches"),d();break;case"new-watch":J(),d();break;case"close-watch-form":s.watchForm=null,d();break;case"watch-run":{let t=n.id||"";await T(`/api/watches/${encodeURIComponent(t)}/run`,{},async i=>{if(i.status==="error")r("\u76D1\u63A7\u8FD0\u884C\u5931\u8D25\uFF1A"+(i.error||""),"err");else{let l=i.result;r(l?.ok?`\u300C${l.name}\u300D\u5B8C\u6210\uFF1A${l.count} \u6761\uFF0C\u65B0\u589E ${l.new_count}`:`\u300C${i.result?.name||""}\u300D\u5931\u8D25\uFF1A${l?.error?.message||""}`,l?.ok?"ok":"err")}await y(),await f(),d()});break}case"watch-delete":{let t=n.id||"";if(!confirm("\u786E\u5B9A\u5220\u9664\u8FD9\u4E2A\u76D1\u63A7\uFF1F\u5386\u53F2\u8BB0\u5F55\u4E5F\u4F1A\u4E00\u8D77\u5220\u9664\u3002"))break;try{await h("DELETE",`/api/watches/${encodeURIComponent(t)}`),delete s.runs[t],await y(),await f(),d(),r("\u5DF2\u5220\u9664","ok")}catch(i){r(i.message,"err")}break}case"watch-runs":{let t=n.id||"";if(s.runs[t]!==void 0)delete s.runs[t],d();else{s.runs[t]=void 0,d();try{let i=await h("GET",`/api/watches/${encodeURIComponent(t)}/runs?limit=20`);s.runs[t]=i.runs||[]}catch(i){s.runs[t]=[],r(i.message,"err")}d()}break}case"watch-edit":{let t=s.watches.find(i=>i.id===n.id);t&&(J(t),d());break}case"copy-item":{let t=j()[Number(n.idx)];if(!t)break;let i=[t.title||t.text||"",t.url||""].filter(Boolean).join(`
`);try{await navigator.clipboard.writeText(i),r("\u5DF2\u590D\u5236\u6807\u9898\u548C\u94FE\u63A5","ok")}catch{r("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u9009\u62E9\u590D\u5236","err")}break}case"copy-all-links":{let t=E().map(({it:i})=>i.url).filter(Boolean);if(!t.length){r("\u5F53\u524D\u7ED3\u679C\u91CC\u6CA1\u6709\u53EF\u590D\u5236\u7684\u94FE\u63A5","info");break}try{await navigator.clipboard.writeText(t.join(`
`)),r(`\u5DF2\u590D\u5236 ${t.length} \u6761\u94FE\u63A5`,"ok")}catch{r("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u6D4F\u89C8\u5668\u526A\u8D34\u677F\u6743\u9650","err")}break}case"export-csv":re();break;case"export-md":de();break;case"test-webhook":{let i=(v("#wf-webhook")?.value||"").trim();if(!/^https?:\/\//i.test(i)){r("\u5148\u586B\u4E00\u4E2A http(s) \u5F00\u5934\u7684 Webhook \u5730\u5740","err");break}let l=a.textContent||"\u53D1\u6D4B\u8BD5";a.setAttribute("disabled",""),a.textContent="\u53D1\u9001\u4E2D\u2026";try{await h("POST","/api/webhook/test",{url:i}),r("\u6D4B\u8BD5\u6D88\u606F\u5DF2\u53D1\u9001\uFF0C\u53BB\u7FA4\u91CC\u770B\u770B\u6536\u5230\u6CA1\u6709","ok")}catch(c){r("\u53D1\u9001\u5931\u8D25\uFF1A"+c.message,"err")}finally{a.removeAttribute("disabled"),a.textContent=l}break}case"watch-duplicate":{let t=s.watches.find(i=>i.id===n.id);if(t){let i={...t,id:"",name:(t.name||t.channel+" "+t.action)+" \u526F\u672C"};J(i),d(),v("#watch-form")?.scrollIntoView({behavior:"smooth",block:"start"})}break}case"export-watches":{let t={exported_at:new Date().toISOString(),watches:s.watches};O(`reach-studio-watches-${P()}.json`,JSON.stringify(t,null,2),"application/json"),r(`\u5DF2\u5BFC\u51FA ${s.watches.length} \u4E2A\u76D1\u63A7`,"ok");break}case"copy":{let t=n.text||"";try{await navigator.clipboard.writeText(t),r("\u5DF2\u590D\u5236","ok")}catch{r("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u9009\u62E9\u590D\u5236","err")}break}case"open-terminal":{let t=n.channel||"";try{let i=await h("POST","/api/login/open",{channel:t});if(i.opened)r("\u5DF2\u5728\u7EC8\u7AEF\u6253\u5F00\u767B\u5F55\u7A97\u53E3\uFF0C\u8BF7\u5728\u5F39\u51FA\u7684\u6D4F\u89C8\u5668\u91CC\u5B8C\u6210\u767B\u5F55","ok");else{try{await navigator.clipboard.writeText(i.command||`agent-reach login ${t}`)}catch{}r(`\u6CA1\u6CD5\u81EA\u52A8\u6253\u5F00\u7EC8\u7AEF\uFF1A\u5DF2\u590D\u5236\u547D\u4EE4\uFF0C\u8BF7\u7C98\u8D34\u5230\u7EC8\u7AEF\u8FD0\u884C\uFF1A${i.command}`,"info")}}catch(i){r(i.message,"err")}break}default:break}}document.addEventListener("click",e=>{let a=e.target?.closest?.("[data-act]");if(!a)return;let n=a.dataset.act;n&&(e.preventDefault(),we(n,a))});async function G(){try{let e=await h("GET","/api/history?limit=12");s.history=e.records||[]}catch{}}async function xe(){s.view=I(),d(),await B(),await G(),d(),window.addEventListener("hashchange",async()=>{let e=I();e!==s.view&&(s.view=e,e==="explore"&&!s.catalog&&s.overview?.reach?.found&&await w(),d())})}xe();})();
