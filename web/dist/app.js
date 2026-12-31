"use strict";(()=>{var s={view:"overview",overview:null,catalog:null,catalogError:null,watches:[],history:[],explore:{channel:"",action:"",params:{},backend:"",jobId:null,result:null,error:null,running:!1},watchForm:null,runs:{},jobs:{},toasts:[]},h=(e,n=document)=>n.querySelector(e),i=e=>String(e??"").replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]),B=e=>new Promise(n=>setTimeout(n,e)),J=e=>{let n=String(e??"");return n?n.startsWith("v")?n:"v"+n:"\u2026"},D=["overview","channels","explore","watches","settings"];function j(){let e=(location.hash||"").replace(/^#\/?/,"");return D.includes(e)?e:"overview"}function E(e){s.view=e,location.hash!=="#/"+e&&history.replaceState(null,"","#/"+e)}async function p(e,n,t){let a=await fetch(n,{method:e,headers:t!==void 0?{"Content-Type":"application/json"}:void 0,body:t!==void 0?JSON.stringify(t):void 0}),l=null;try{l=await a.json()}catch{}if(!a.ok)throw new Error(l&&l.error||`HTTP ${a.status}`);return l}var N=0;function u(e,n="info"){let t=++N;s.toasts.push({id:t,msg:e,kind:n}),M(),setTimeout(()=>{s.toasts=s.toasts.filter(a=>a.id!==t),M()},4600)}function M(){let e=h("#toasts");e&&(e.innerHTML=s.toasts.map(n=>`<div class="toast toast-${i(n.kind)}">${i(n.msg)}</div>`).join(""))}function k(){let e=h("#jobpanel");if(!e)return;let n=Object.values(s.jobs).sort((t,a)=>String(a.created_at).localeCompare(String(t.created_at))).slice(0,4);if(!n.length){e.innerHTML="";return}e.innerHTML=n.map(t=>{let a=t.status==="running",l=a?'<span class="spinner"></span>':t.status==="done"?"\u2713":"\u2715",c=a?"running":t.status==="done"?"ok":"err",o=t.error?` \u2014 ${i(String(t.error).slice(0,140))}`:"";return`<div class="job job-${c}"><span class="job-ic">${l}</span><span class="job-label">${i(t.label)}</span>${a?"":o}</div>`}).join("")}async function H(e,n){let t=Date.now();for(;Date.now()-t<1260*1e3;){await B(700);try{let a=await p("GET",`/api/jobs/${e}`);if(s.jobs[e]=a,k(),a.status!=="running"){n?.(a);return}}catch(a){s.jobs[e]={...s.jobs[e],status:"error",error:a.message},k();return}}}async function w(e,n,t){try{let a=await p("POST",e,n);s.jobs[a.id]=a,k(),H(a.id,t)}catch(a){u(a.message||"\u8BF7\u6C42\u5931\u8D25","err")}}async function b(){try{s.overview=await p("GET","/api/overview")}catch(e){u("\u52A0\u8F7D\u603B\u89C8\u5931\u8D25\uFF1A"+e.message,"err")}}async function g(e=!1){try{s.catalog=await p("GET","/api/catalog"+(e?"?refresh=1":"")),s.catalogError=null}catch(n){s.catalogError=n.message}}async function x(){try{let e=await p("GET","/api/watches");s.watches=e.watches||[]}catch(e){u("\u52A0\u8F7D\u76D1\u63A7\u5931\u8D25\uFF1A"+e.message,"err")}}async function F(){await b(),s.overview?.reach?.found?await Promise.all([g(),x()]):await x(),r()}var $={overview:'<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></svg>',channels:'<svg viewBox="0 0 24 24"><path d="M12 3 3 7.5 12 12l9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/></svg>',explore:'<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',watches:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/></svg>',settings:'<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>',refresh:'<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 5v6h-6"/></svg>',play:'<svg viewBox="0 0 24 24"><path d="M7 5v14l11-7L7 5Z"/></svg>',copy:'<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>'};function P(e){let n={default:"\u9ED8\u8BA4",optional:"\u53EF\u9009",experimental:"\u5B9E\u9A8C"};return`<span class="lvl lvl-${i(e)}">${i(n[e]||e)}</span>`}var q={ready:["\u6B63\u5E38","ok"],search_ready:["\u641C\u7D22\u6B63\u5E38","ok"],unverified:["\u672A\u5B9E\u6D4B","muted"],not_added:["\u672A\u6DFB\u52A0","dim"],needs_setup:["\u9700\u8865\u88C5","warn"],needs_login:["\u9700\u767B\u5F55","warn"],cooldown:["\u9650\u6D41\u51B7\u5374","warn"],needs_user_action:["\u9700\u4EBA\u5DE5\u5904\u7406","err"],broken:["\u5B9E\u6D4B\u5931\u8D25","err"]};function C(e){let[n,t]=q[e]||[e||"\u672A\u77E5","muted"];return`<span class="pill pill-${t}"><i></i>${i(n)}</span>`}function G(){let e={},n=s.overview?.doctor?.channels||[];for(let t of n)e[t.channel]=t;return e}function y(e){return(s.catalog?.channels||[]).find(t=>t.name===e)||null}function L(e){if(!e)return"\u2014";let n=new Date(e);if(isNaN(n.getTime()))return String(e);let t=a=>String(a).padStart(2,"0");return`${n.getMonth()+1}-${t(n.getDate())} ${t(n.getHours())}:${t(n.getMinutes())}`}function O(e){if(!e)return"\u2014";let n=new Date(e).getTime();if(isNaN(n))return"\u2014";let t=Date.now()-n,a=Math.floor(t/6e4);if(a<1)return"\u521A\u521A";if(a<60)return`${a} \u5206\u949F\u524D`;let l=Math.floor(a/60);return l<24?`${l} \u5C0F\u65F6\u524D`:L(e)}var U=[{id:"overview",label:"\u603B\u89C8"},{id:"channels",label:"\u6E20\u9053"},{id:"explore",label:"\u63A2\u7D22"},{id:"watches",label:"\u76D1\u63A7"},{id:"settings",label:"\u8BBE\u7F6E"}];function V(){let e=h("#sidebar");if(!e)return;let n=Object.keys(s.overview?.state?.channels||{}).length,t=s.watches.length,a={channels:s.catalog?.channels?.length?String(s.catalog.channels.length):"",watches:t?String(t):""};e.innerHTML=`
    <div class="brand">
      <div class="brand-logo">${$.explore}</div>
      <div>
        <div class="brand-name">Reach Studio</div>
        <div class="brand-sub">for Agent-Reach</div>
      </div>
    </div>
    <nav class="nav">
      ${U.map(l=>`
        <button class="nav-item ${s.view===l.id?"active":""}" data-act="nav" data-view="${l.id}">
          <span class="nav-ic">${$[l.id]}</span>
          <span class="nav-label">${l.label}</span>
          ${a[l.id]?`<span class="nav-count">${i(a[l.id])}</span>`:""}
        </button>`).join("")}
    </nav>
    <div class="side-foot">
      <div class="side-meta">
        <span class="dot ${n?"dot-ok":"dot-dim"}"></span>
        ${n?`\u5DF2\u542F\u7528 ${n} \u4E2A\u6E20\u9053`:"\u5C1A\u672A\u542F\u7528\u6E20\u9053"}
      </div>
      <div class="side-note">\u672C\u5730\u8FD0\u884C \xB7 \u6570\u636E\u4E0D\u51FA\u672C\u673A</div>
      <div class="side-ver">${i(J(s.overview?.studio?.version))}</div>
    </div>`}function z(e){let n="\u5E2E\u6211\u5B89\u88C5 Agent Reach\uFF1Ahttps://raw.githubusercontent.com/Panniantong/Agent-Reach/main/docs/install.md";return`
    <div class="page-head"><div><h1>\u603B\u89C8</h1><p class="sub">\u628A Agent-Reach \u53D8\u6210\u770B\u5F97\u89C1\u3001\u70B9\u5F97\u52A8\u7684\u672C\u5730\u63A7\u5236\u53F0\u3002</p></div></div>
    <div class="onboard panel">
      <div class="onboard-badge">\u7B2C 0 \u6B65</div>
      <h2>\u8FD8\u6CA1\u6709\u627E\u5230 <code>agent-reach</code> \u547D\u4EE4</h2>
      <p class="muted">Reach Studio \u662F Agent-Reach \u7684\u53EF\u89C6\u5316\u63A7\u5236\u53F0\uFF0C\u672C\u8EAB\u4E0D\u6293\u6570\u636E\u3002\u5148\u5728\u88C5 Agent-Reach \u7684\u90A3\u53F0\u7535\u8111\u4E0A\u628A\u5B83\u88C5\u597D\uFF0C\u518D\u56DE\u6765\u5237\u65B0\u3002</p>
      <div class="onboard-step">
        <div class="step-num">1</div>
        <div class="step-body">
          <div class="step-title">\u628A\u8FD9\u53E5\u8BDD\u76F4\u63A5\u53D1\u7ED9\u4F60\u7684 AI Agent\uFF08\u63A8\u8350\uFF09</div>
          <div class="copyline"><code>${i(n)}</code><button class="btn btn-sm" data-act="copy" data-text="${i(n)}">\u590D\u5236</button></div>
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
      ${e?.path?`<p class="muted small">\u4E0A\u6B21\u770B\u5230\u7684\u8DEF\u5F84\uFF1A${i(e.path)}</p>`:""}
    </div>`}function Z(){let e=s.overview;if(!e)return'<div class="page-head"><h1>\u603B\u89C8</h1></div><div class="empty">\u52A0\u8F7D\u4E2D\u2026</div>';if(!e.reach?.found)return z(e.reach||{});let t=e.doctor?.channels||[],a=Object.keys(e.state?.channels||{}),l=0,c=0;for(let v of t)(v.status==="ready"||v.status==="search_ready")&&l++,["needs_setup","needs_login","broken","needs_user_action","cooldown"].includes(v.status)&&c++;let o=t.length||s.catalog?.channels?.length||0,d=e.watch_stats||{total:0,new_last_24h:0,failing:0},f=(t.length?t:(s.catalog?.channels||[]).map(v=>({channel:v.name,level:v.level,status:"unverified"}))).map(v=>{let _=y(v.channel),T=_?.actions?.[0]?.name||"",S=v.problems||[];return`
      <div class="chan-card">
        <div class="chan-top">
          <div class="chan-title"><span class="chan-name">${i(v.channel)}</span>${P(v.level||"default")}</div>
          ${C(v.status)}
        </div>
        <div class="chan-desc">${i(_?.description||"")}</div>
        ${S.length?`<div class="chan-problem">${i(S[0])}</div>`:""}
        <div class="chan-actions">
          <button class="btn btn-sm" data-act="check" data-channel="${i(v.channel)}">\u5B9E\u6D4B</button>
          ${T?`<button class="btn btn-sm btn-ghost" data-act="go-explore" data-channel="${i(v.channel)}" data-action="${i(T)}">\u6253\u5F00 \u2192</button>`:""}
        </div>
      </div>`}).join(""),m=s.history.slice(0,5);return`
    <div class="page-head">
      <div><h1>\u603B\u89C8</h1><p class="sub">Agent-Reach <span class="mono">${i(J(e.reach.version))}</span> \xB7 ${i(e.reach.install_method||"local")}</p></div>
      <div class="head-actions">
        <button class="btn" data-act="run-doctor">${$.refresh}<span>\u5237\u65B0\u4F53\u68C0</span></button>
      </div>
    </div>

    ${e.doctor_error?`<div class="banner banner-err">\u4F53\u68C0\u5931\u8D25\uFF1A${i(e.doctor_error)}</div>`:""}

    <div class="stats">
      <div class="stat">
        <div class="stat-label">\u5DF2\u542F\u7528\u6E20\u9053</div>
        <div class="stat-value">${a.length}<span class="stat-sub">/ ${o}</span></div>
      </div>
      <div class="stat">
        <div class="stat-label">\u5B9E\u6D4B\u5C31\u7EEA</div>
        <div class="stat-value ok">${l}<span class="stat-sub">/ ${o}</span></div>
      </div>
      <div class="stat">
        <div class="stat-label">\u5F85\u5904\u7406</div>
        <div class="stat-value ${c?"warn":""}">${c}</div>
      </div>
      <div class="stat">
        <div class="stat-label">\u76D1\u63A7\u4EFB\u52A1</div>
        <div class="stat-value">${d.total}<span class="stat-sub">24h \u65B0\u589E ${d.new_last_24h}</span></div>
      </div>
    </div>

    <div class="section-head"><h2>\u6E20\u9053</h2><span class="muted small">\u5148\u300C\u5B9E\u6D4B\u300D\u786E\u8BA4\u771F\u7684\u80FD\u7528\uFF1B\u672A\u6DFB\u52A0\u7684\u6E20\u9053\u5230\u300C\u6E20\u9053\u300D\u9875\u542F\u7528</span></div>
    <div class="chan-grid">${f||'<div class="empty">\u6682\u65E0\u6E20\u9053\u6570\u636E</div>'}</div>

    <div class="section-head"><h2>\u6700\u8FD1\u67E5\u8BE2</h2><span class="muted small">\u6765\u81EA\u300C\u63A2\u7D22\u300D</span></div>
    ${m.length?`<div class="recent-list">${m.map(v=>`
          <button class="recent-row" data-act="open-recent" data-idx="${s.history.indexOf(v)}">
            <span class="pill ${v.ok?"pill-ok":"pill-err"}"><i></i>${v.ok?v.count+" \u6761":"\u5931\u8D25"}</span>
            <span class="recent-q">${i(v.channel)} ${i(v.action)}${Object.entries(v.params||{}).map(([_,T])=>` \xB7 ${_}=${T}`).join("")}</span>
            <span class="recent-time">${i(O(v.at))}</span>
          </button>`).join("")}</div>`:'<div class="empty small">\u8FD8\u6CA1\u6709\u67E5\u8BE2\u8BB0\u5F55\uFF0C\u53BB\u300C\u63A2\u7D22\u300D\u8DD1\u4E00\u6761\u8BD5\u8BD5\u3002</div>'}`}function K(){if(!s.catalog)return`<div class="page-head"><h1>\u6E20\u9053</h1></div>
      <div class="panel"><p class="muted">\u8BFB\u53D6\u6E20\u9053\u76EE\u5F55\u5931\u8D25\uFF1A${i(s.catalogError||"\u8BF7\u5148\u5B89\u88C5 Agent-Reach")}</p>
      <button class="btn btn-primary" data-act="recheck">\u91CD\u8BD5</button></div>`;let e=G(),n=s.catalog.channels,t=n.map(a=>{let l=e[a.name]||{status:"unverified"},c=l.status!=="not_added"&&a.name in(s.overview?.state?.channels||{}),o=a.login,d=(a.actions||[]).map(m=>`
          <div class="action-row">
            <div class="action-info">
              <div class="action-name">${i(m.name)} <span class="muted">${i(m.help||"")}</span></div>
              <code class="usage">${i(m.usage||"")}</code>
            </div>
            <button class="btn btn-sm" data-act="go-explore" data-channel="${i(a.name)}" data-action="${i(m.name)}">\u8FD0\u884C \u2192</button>
          </div>`).join(""),f=l.problems||[];return`
      <div class="panel chan-panel">
        <div class="chan-panel-head">
          <div>
            <div class="chan-title"><span class="chan-name big">${i(a.name)}</span>${P(a.level)}${C(l.status)}</div>
            <p class="chan-desc">${i(a.description||"")}</p>
          </div>
          <div class="chan-panel-actions">
            <button class="btn btn-sm" data-act="check" data-channel="${i(a.name)}">\u5B9E\u6D4B</button>
            ${c?`<button class="btn btn-sm btn-danger-ghost" data-act="remove-channel" data-channel="${i(a.name)}">\u79FB\u9664</button>`:`<button class="btn btn-sm btn-primary" data-act="add-channel" data-channel="${i(a.name)}">\u542F\u7528</button>`}
          </div>
        </div>
        ${f.length?`<ul class="problems">${f.map(m=>`<li>${i(m)}</li>`).join("")}</ul>`:""}
        ${l.hint?`<code class="hint-line">${i(l.hint)}</code>`:""}
        ${o?`<div class="login-row">
                <span class="muted small">\u9700\u8981\u767B\u5F55\uFF08\u53EA\u8BFB\uFF0C\u767B\u5F55\u6001\u53EA\u5728\u672C\u673A\uFF09</span>
                <code class="login-cmd">agent-reach login ${i(a.name)}</code>
                <button class="btn btn-sm" data-act="copy" data-text="agent-reach login ${i(a.name)}">\u590D\u5236</button>
                <button class="btn btn-sm btn-ghost" data-act="open-terminal" data-channel="${i(a.name)}">\u5728\u7EC8\u7AEF\u4E2D\u6253\u5F00</button>
              </div>`:'<div class="login-row"><span class="pill pill-muted"><i></i>\u65E0\u9700\u767B\u5F55</span></div>'}
        <div class="actions-list">${d}</div>
      </div>`}).join("");return`
    <div class="page-head">
      <div><h1>\u6E20\u9053</h1><p class="sub">${n.length} \u4E2A\u6E20\u9053 \xB7 \u6570\u636E\u76EE\u5F55 <span class="mono">~/.agent-reach</span></p></div>
      <div class="head-actions"><button class="btn" data-act="refresh-catalog">${$.refresh}<span>\u5237\u65B0\u76EE\u5F55</span></button></div>
    </div>
    ${t}`}function A(e,n){return e&&(e.actions||[]).find(a=>a.name===n)||null}function I(e,n,t){return e?(e.params||[]).map(a=>{let l=`${t}${a.name}`,c=`${i(a.name)}${a.required?" *":""}`,o=a.help?i(a.help):"",d=i(n[a.name]??"");return`<label class="field">
        <span class="field-label">${c}<span class="field-help">${o}</span></span>
        <input class="input" id="${i(l)}" data-param="${i(a.name)}" data-prefix="${i(t)}" type="text" value="${d}" placeholder="${o}" autocomplete="off" spellcheck="false" />
      </label>`}).join(""):""}function Q(e,n,t){let a=e?.backends||[];if(!a.length)return"";let l=e?.public_web!==null&&e?.public_web!==void 0&&Array.isArray(e.public_web),c=['<option value="">\u81EA\u52A8\uFF08\u63A8\u8350\uFF09</option>'].concat(a.map(o=>`<option value="${i(o)}" ${n===o?"selected":""}>${i(o)}</option>`)).concat(l?[`<option value="public-web" ${n==="public-web"?"selected":""}>public-web\uFF08\u4EC5\u516C\u5F00\u7F51\u9875\uFF09</option>`]:[]).join("");return`<label class="field"><span class="field-label">\u540E\u7AEF<span class="field-help">\u7559\u7A7A\u8BA9 Agent-Reach \u81EA\u5DF1\u6311</span></span>
    <select class="input" id="${i(t)}" data-backend-select="1">${c}</select></label>`}function X(){return`<div class="result-empty">
      <div class="result-empty-ic">${$.explore}</div>
      <div class="result-empty-title">\u5728\u8FD9\u91CC\u770B\u7ED3\u679C</div>
      <div class="muted small">\u9009\u4E00\u4E2A\u6E20\u9053\u548C\u52A8\u4F5C\uFF0C\u586B\u597D\u53C2\u6570\uFF0C\u70B9\u300C\u8FD0\u884C\u300D\u3002\u7B2C\u4E00\u6B21\u8DD1\u67D0\u4E2A\u6E20\u9053\u53EF\u80FD\u6BD4\u8F83\u6162\uFF08\u8981\u542F\u52A8\u5171\u4EAB\u6D4F\u89C8\u5668\u6216\u5B8C\u6210\u767B\u5F55\uFF09\u3002</div>
    </div>`}function Y(e,n){if(n)return`<div class="panel error-panel"><div class="err-code">\u8FD0\u884C\u5931\u8D25</div><div class="err-msg">${i(n)}</div></div>`;if(!e)return X();let t=e.envelope;if(!t)return'<div class="panel error-panel"><div class="err-msg">\u6CA1\u6709\u62FF\u5230 JSON \u7ED3\u679C</div></div>';let a=t.items||[],l=t.error,c=`
    <div class="result-head">
      <div class="result-meta">
        <span class="pill ${t.ok?"pill-ok":"pill-err"}"><i></i>${t.ok?"\u6210\u529F":i(l?.code||"\u5931\u8D25")}</span>
        <span class="muted small">${i(t.channel||"")} \xB7 ${i(t.action||"")}${t.backend?" \xB7 "+i(t.backend):""}</span>
      </div>
      <div class="muted small">${a.length} \u6761 \xB7 ${i(e.elapsed_ms??"?")} ms</div>
    </div>`;if(!t.ok)return`<div class="panel">
      ${c}
      <div class="error-box">
        <div class="err-code">${i(l?.code||"ERROR")}</div>
        <div class="err-msg">${i(l?.message||"Agent-Reach \u8FD4\u56DE\u4E86\u9519\u8BEF")}</div>
        ${l?.hint?`<div class="err-hint">${i(l.hint)}</div>`:""}
      </div>
    </div>`;let o=a.length?a.map((d,f)=>`
        <article class="item">
          <div class="item-index">${f+1}</div>
          <div class="item-body">
            <div class="item-title">${d.url?`<a href="${i(d.url)}" target="_blank" rel="noopener noreferrer">${i(d.title||d.url)}</a>`:i(d.title||"(\u65E0\u6807\u9898)")}</div>
            ${d.author||d.published_at?`<div class="item-meta">${d.author?i(d.author):""}${d.author&&d.published_at?" \xB7 ":""}${d.published_at?i(d.published_at):""}</div>`:""}
            ${d.text?`<div class="item-text">${i(d.text)}</div>`:""}
            ${d.url?`<div class="item-url">${i(d.url)}</div>`:""}
          </div>
        </article>`).join(""):'<div class="empty small">\u8FD9\u6B21\u67E5\u8BE2\u6CA1\u6709\u8FD4\u56DE\u6761\u76EE\u3002</div>';return`<div class="panel result-panel">${c}<div class="items">${o}</div></div>`}function aa(){let e=s.catalog;if(!e)return'<div class="page-head"><h1>\u63A2\u7D22</h1></div><div class="panel"><p class="muted">\u9700\u8981\u5148\u5B89\u88C5\u5E76\u542F\u7528 Agent-Reach\u3002</p><button class="btn btn-primary" data-act="recheck">\u91CD\u65B0\u68C0\u6D4B</button></div>';let n=s.explore,t=e.channels;(!n.channel||!t.find(o=>o.name===n.channel))&&(n.channel=t[0]?.name||"",n.action=t[0]?.actions?.[0]?.name||"");let a=y(n.channel),l=a?.actions||[];l.find(o=>o.name===n.action)||(n.action=l[0]?.name||"");let c=A(a,n.action);return`
    <div class="page-head">
      <div><h1>\u63A2\u7D22</h1><p class="sub">\u4E0D\u5199\u547D\u4EE4\uFF0C\u76F4\u63A5\u9009\u6E20\u9053\u8DD1\u4E00\u6B21 Agent-Reach\u3002</p></div>
    </div>
    <div class="explore-grid">
      <div class="panel form-panel">
        <label class="field">
          <span class="field-label">\u6E20\u9053</span>
          <select class="input" id="ex-channel">
            ${t.map(o=>`<option value="${i(o.name)}" ${o.name===n.channel?"selected":""}>${i(o.name)} \u2014 ${i(o.description||"")}</option>`).join("")}
          </select>
        </label>
        <label class="field">
          <span class="field-label">\u52A8\u4F5C</span>
          <select class="input" id="ex-action">
            ${l.map(o=>`<option value="${i(o.name)}" ${o.name===n.action?"selected":""}>${i(o.name)} \u2014 ${i(o.help||"")}</option>`).join("")}
          </select>
        </label>
        ${c?.usage?`<code class="usage block">${i(c.usage)}</code>`:""}
        ${I(c,n.params,"ex-p-")}
        ${Q(c,n.backend,"ex-backend")}
        <div class="form-actions">
          <button class="btn btn-primary" data-act="run-explore" ${n.running?"disabled":""}>${n.running?'<span class="spinner"></span> \u8FD0\u884C\u4E2D\u2026':"\u8FD0\u884C"}</button>
          <button class="btn btn-ghost" data-act="save-as-watch" ${c?"":"disabled"}>\u5B58\u4E3A\u76D1\u63A7</button>
        </div>
      </div>
      <div class="explore-result">
        ${Y(n.result,n.error)}
      </div>
    </div>`}function R(e){let n=s.explore,t=s.catalog,a=e?.channel||n.channel||t?.channels?.[0]?.name||"",l=e?.action||n.action||y(a)?.actions?.[0]?.name||"";s.watchForm={id:e?.id||"",name:e?.name||"",channel:a,action:l,params:{...e?.params||n.params||{}},backend:e?.backend||"",daily_at:e?.daily_at||"09:00",webhook:e?.webhook||"",error:null,saving:!1}}function ea(e){let n=s.catalog?.channels||[],t=y(e.channel),a=t?.actions||[];a.find(c=>c.name===e.action)||(e.action=a[0]?.name||"");let l=A(t,e.action);return`
    <form class="panel watch-form" id="watch-form">
      <div class="panel-title">${e.id?"\u7F16\u8F91\u76D1\u63A7":"\u65B0\u5EFA\u76D1\u63A7"}</div>
      <label class="field">
        <span class="field-label">\u540D\u79F0</span>
        <input class="input" id="wf-name" type="text" value="${i(e.name)}" placeholder="\u4F8B\u5982\uFF1A\u5C0F\u7EA2\u4E66 \xB7 AI \u7F16\u7A0B \u9009\u9898\u96F7\u8FBE" />
      </label>
      <div class="field-row">
        <label class="field">
          <span class="field-label">\u6E20\u9053</span>
          <select class="input" id="wf-channel">
            ${n.map(c=>`<option value="${i(c.name)}" ${c.name===e.channel?"selected":""}>${i(c.name)}</option>`).join("")}
          </select>
        </label>
        <label class="field">
          <span class="field-label">\u52A8\u4F5C</span>
          <select class="input" id="wf-action">
            ${a.map(c=>`<option value="${i(c.name)}" ${c.name===e.action?"selected":""}>${i(c.name)}</option>`).join("")}
          </select>
        </label>
      </div>
      ${I(l,e.params,"wf-p-")}
      <div class="field-row">
        <label class="field">
          <span class="field-label">\u6BCF\u5929\u8FD0\u884C\u65F6\u95F4<span class="field-help">\u7559\u7A7A = \u53EA\u624B\u52A8\u8FD0\u884C</span></span>
          <input class="input" id="wf-daily" type="time" value="${i(e.daily_at)}" />
        </label>
        <label class="field">
          <span class="field-label">Webhook<span class="field-help">\u53EF\u9009\uFF0C\u98DE\u4E66/\u9489\u9489/\u901A\u7528</span></span>
          <input class="input" id="wf-webhook" type="url" value="${i(e.webhook)}" placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/..." />
        </label>
      </div>
      ${e.error?`<div class="banner banner-err">${i(e.error)}</div>`:""}
      <div class="form-actions">
        <button class="btn btn-primary" type="submit" ${e.saving?"disabled":""}>${e.saving?"\u4FDD\u5B58\u4E2D\u2026":"\u4FDD\u5B58\u76D1\u63A7"}</button>
        <button class="btn btn-ghost" type="button" data-act="close-watch-form">\u53D6\u6D88</button>
      </div>
    </form>`}function na(e){let n=s.runs[e];return n===void 0?'<div class="muted small runs-loading">\u52A0\u8F7D\u5386\u53F2\u2026</div>':n.length?`<div class="runs">${n.map(t=>`
      <div class="run-row">
        <span class="run-time">${i(L(t.at))}</span>
        <span class="pill ${t.ok?"pill-ok":"pill-err"}"><i></i>${t.ok?t.count+" \u6761":"\u5931\u8D25"}</span>
        <span class="run-new">${t.new_count?`\u65B0\u589E ${t.new_count}`:"\u65E0\u65B0\u589E"}</span>
        <span class="run-trigger muted small">${t.trigger==="schedule"?"\u5B9A\u65F6":"\u624B\u52A8"}</span>
        ${t.error?`<span class="run-err">${i(t.error.code)}: ${i(t.error.message)}</span>`:""}
        ${t.new_items?.length?`<div class="run-items">${t.new_items.slice(0,6).map(a=>`<div class="run-item">\u2022 ${a.url?`<a href="${i(a.url)}" target="_blank" rel="noopener noreferrer">${i(a.title||a.url)}</a>`:i(a.title||a.text||"")}</div>`).join("")}${t.new_items.length>6?`<div class="muted small">\u2026 \u53E6\u6709 ${t.new_items.length-6} \u6761</div>`:""}</div>`:""}
      </div>`).join("")}</div>`:'<div class="muted small runs-empty">\u8FD8\u6CA1\u6709\u8FD0\u884C\u8BB0\u5F55\u3002</div>'}function sa(){let e=s.watchForm,n=s.watches,t=n.length?n.map(a=>{let l=a.last_ok,c=l===void 0?"muted":l?"ok":"err",o=l===void 0?"\u8FD8\u6CA1\u8DD1\u8FC7":l?"\u6B63\u5E38":"\u4E0A\u6B21\u5931\u8D25",d=Object.values(a.params||{}).join(" ");return`
          <div class="panel watch-card">
            <div class="watch-head">
              <div>
                <div class="watch-name">${i(a.name||a.channel+" "+a.action)}</div>
                <div class="watch-q"><span class="mono">${i(a.channel)} ${i(a.action)}</span>${d?" \xB7 "+i(d):""}${a.backend?" \xB7 "+i(a.backend):""}</div>
              </div>
              <div class="watch-sched">
                ${a.daily_at?`<span class="pill pill-info"><i></i>\u6BCF\u5929 ${i(a.daily_at)}</span>`:'<span class="pill pill-muted"><i></i>\u4EC5\u624B\u52A8</span>'}
                ${a.webhook?'<span class="pill pill-muted"><i></i>Webhook</span>':""}
              </div>
            </div>
            <div class="watch-stats">
              <span class="pill pill-${c}"><i></i>${o}</span>
              <span class="muted small">\u4E0A\u6B21 ${i(O(a.last_run_at))}</span>
              <span class="muted small">\u7ED3\u679C ${a.last_count??0} \u6761 \xB7 \u65B0\u589E ${a.last_new_count??0}</span>
              ${a.last_error?`<span class="run-err">${i(a.last_error)}</span>`:""}
            </div>
            <div class="watch-actions">
              <button class="btn btn-sm btn-primary" data-act="watch-run" data-id="${i(a.id)}">${$.play}<span>\u7ACB\u5373\u8FD0\u884C</span></button>
              <button class="btn btn-sm" data-act="watch-runs" data-id="${i(a.id)}">\u5386\u53F2</button>
              <button class="btn btn-sm" data-act="watch-edit" data-id="${i(a.id)}">\u7F16\u8F91</button>
              <button class="btn btn-sm btn-danger-ghost" data-act="watch-delete" data-id="${i(a.id)}">\u5220\u9664</button>
            </div>
            ${s.runs[a.id]!==void 0?`<div class="runs-wrap">${na(a.id)}</div>`:""}
          </div>`}).join(""):`<div class="empty">
        <div class="empty-ic">${$.watches}</div>
        <div class="empty-title">\u8FD8\u6CA1\u6709\u76D1\u63A7\u4EFB\u52A1</div>
        <div class="muted small">\u628A\u5E38\u770B\u7684\u641C\u7D22\u5B58\u6210\u76D1\u63A7\uFF1A\u6BCF\u5929\u81EA\u52A8\u8DD1\uFF0C\u53EA\u628A\u65B0\u51FA\u73B0\u7684\u5185\u5BB9\u5217\u51FA\u6765\uFF0C\u4E5F\u80FD\u63A8\u5230\u98DE\u4E66/\u9489\u9489\u3002</div>
      </div>`;return`
    <div class="page-head">
      <div><h1>\u76D1\u63A7</h1><p class="sub">\u6BCF\u5929\u5B9A\u65F6\u8DD1\u540C\u4E00\u6761\u67E5\u8BE2\uFF0C\u53EA\u62A5\u65B0\u589E\u5185\u5BB9\u3002</p></div>
      <div class="head-actions"><button class="btn btn-primary" data-act="new-watch">\uFF0B \u65B0\u5EFA\u76D1\u63A7</button></div>
    </div>
    ${e?ea(e):""}
    <div class="watch-list">${t}</div>`}function ta(){let e=s.overview;return`
    <div class="page-head"><div><h1>\u8BBE\u7F6E</h1><p class="sub">Reach Studio \u662F Agent-Reach \u7684\u975E\u5B98\u65B9\u793E\u533A\u63A7\u5236\u53F0\u3002</p></div></div>
    <div class="panel settings-grid">
      <div class="kv"><span class="k">Reach Studio \u7248\u672C</span><span class="v mono">${i(J(e?.studio?.version))}</span></div>
      <div class="kv"><span class="k">Agent-Reach \u7248\u672C</span><span class="v mono">${e?.reach?.version?i(J(e.reach.version)):"\u672A\u68C0\u6D4B\u5230"}</span></div>
      <div class="kv"><span class="k">Agent-Reach \u8DEF\u5F84</span><span class="v mono">${i(e?.reach?.path||"\u2014")}</span></div>
      <div class="kv"><span class="k">\u6570\u636E\u76EE\u5F55</span><span class="v mono">${i(e?.studio?.data_dir||"")}</span></div>
      <div class="kv"><span class="k">\u542F\u52A8\u65F6\u95F4</span><span class="v">${i(L(e?.studio?.started_at))}</span></div>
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
      <div class="panel-title">\u94FE\u63A5</div>
      <div class="links">
        <a class="btn btn-ghost" href="https://github.com/Panniantong/Agent-Reach" target="_blank" rel="noopener">Agent-Reach \u4ED3\u5E93 \u2197</a>
        <a class="btn btn-ghost" href="https://github.com/Panniantong/Agent-Reach/blob/main/README.md" target="_blank" rel="noopener">Agent-Reach \u6587\u6863 \u2197</a>
      </div>
    </div>`}function r(){V();let e=h("#view");e&&(s.view==="overview"?e.innerHTML=Z():s.view==="channels"?e.innerHTML=K():s.view==="explore"?e.innerHTML=aa():s.view==="watches"?e.innerHTML=sa():e.innerHTML=ta(),ia(),k(),M())}function ia(){let e=h("#watch-form");e&&e.addEventListener("submit",o=>{o.preventDefault(),la()});let n=h("#ex-channel");n&&n.addEventListener("change",()=>{s.explore.channel=n.value,s.explore.action="",s.explore.params={},s.explore.backend="",s.explore.result=null,s.explore.error=null,r()});let t=h("#ex-action");t&&t.addEventListener("change",()=>{s.explore.action=t.value,s.explore.params={},s.explore.backend="",s.explore.result=null,s.explore.error=null,r()});let a=h("#ex-backend");a&&a.addEventListener("change",()=>{s.explore.backend=a.value});let l=h("#wf-channel");l&&s.watchForm&&l.addEventListener("change",()=>{s.watchForm.channel=l.value,s.watchForm.action="",s.watchForm.params={},s.watchForm.backend="",r()});let c=h("#wf-action");c&&s.watchForm&&c.addEventListener("change",()=>{s.watchForm.action=c.value,s.watchForm.params={},s.watchForm.backend="",r()})}document.addEventListener("input",e=>{let n=e.target;if(!n)return;let t=n.dataset?.param;if(t){let l=n.value;n.dataset.prefix==="ex-p-"?s.explore.params[t]=l:n.dataset.prefix==="wf-p-"&&s.watchForm&&(s.watchForm.params[t]=l);return}if(!s.watchForm)return;let a=n.id;a==="wf-name"?s.watchForm.name=n.value:a==="wf-daily"?s.watchForm.daily_at=n.value:a==="wf-webhook"&&(s.watchForm.webhook=n.value)});async function la(){let e=s.watchForm;if(e){if(e.error=null,!e.channel||!e.action){e.error="\u8BF7\u9009\u62E9\u6E20\u9053\u548C\u52A8\u4F5C",r();return}e.saving=!0,r();try{let n={id:e.id||void 0,name:e.name,channel:e.channel,action:e.action,params:e.params,backend:e.backend,daily_at:e.daily_at,webhook:e.webhook};await p("POST","/api/watches",n),e.saving=!1,s.watchForm=null,await x(),u(e.id?"\u76D1\u63A7\u5DF2\u66F4\u65B0":"\u76D1\u63A7\u5DF2\u521B\u5EFA","ok"),r()}catch(n){e.saving=!1,e.error=n.message,r()}}}async function ca(e,n){let t=n.dataset;switch(e){case"nav":E(t.view||"overview"),r(),s.view==="overview"&&(await b(),r()),s.view==="explore"&&!s.catalog&&s.overview?.reach?.found&&(await g(),r());break;case"recheck":await F(),u("\u5DF2\u91CD\u65B0\u68C0\u6D4B","info");break;case"refresh-catalog":await g(!0),r(),u("\u6E20\u9053\u76EE\u5F55\u5DF2\u5237\u65B0","ok");break;case"run-doctor":await w("/api/doctor",{},async a=>{await b(),r();let l=a.result?.envelope;u(l?.ok?"\u4F53\u68C0\u5B8C\u6210\uFF0C\u6E20\u9053\u72B6\u6001\u5DF2\u66F4\u65B0":"\u4F53\u68C0\u8FD4\u56DE\u9519\u8BEF\uFF1A"+(l?.error?.message||a.error||""),l?.ok?"ok":"err")});break;case"check":{let a=t.channel||"";u(`\u6B63\u5728\u5B9E\u6D4B ${a}\u2026`,"info"),await w("/api/check",{channel:a},async l=>{let c=l.result?.envelope;c?.ok?u(`${a} \u5B9E\u6D4B\u901A\u8FC7`,"ok"):u(`${a} \u5B9E\u6D4B\u5931\u8D25\uFF1A${c?.error?.message||l.error||"\u89C1\u4EFB\u52A1\u9762\u677F"}`,"err"),await b(),r()});break}case"add-channel":{let a=t.channel||"";u(`\u5F00\u59CB\u542F\u7528 ${a}\uFF0C\u53EF\u80FD\u8981\u88C5\u4F9D\u8D56\uFF0C\u8BF7\u7A0D\u5019\u2026`,"info"),await w("/api/channels/add",{channel:a},async l=>{let c=l.result?.envelope;u(c?.ok?`${a} \u5DF2\u542F\u7528`:`${a} \u542F\u7528\u5931\u8D25\uFF1A${c?.error?.message||l.error||""}`,c?.ok?"ok":"err"),await b(),await g(!0),r()});break}case"remove-channel":{let a=t.channel||"";if(!confirm(`\u786E\u5B9A\u79FB\u9664\u6E20\u9053 ${a}\uFF1F\u8FD9\u4F1A\u6E05\u6389\u5B83\u7684\u767B\u5F55\u548C\u4E13\u7528\u5DE5\u5177\u3002`))break;await w("/api/channels/remove",{channel:a},async l=>{let c=l.result?.envelope;u(c?.ok?`${a} \u5DF2\u79FB\u9664`:`${a} \u79FB\u9664\u5931\u8D25\uFF1A${c?.error?.message||l.error||""}`,c?.ok?"ok":"err"),await b(),await g(!0),r()});break}case"open-recent":{let a=s.history[Number(t.idx)];a&&(s.explore.channel=a.channel,s.explore.action=a.action,s.explore.params={...a.params||{}},s.explore.backend=a.backend||"",s.explore.result=null,s.explore.error=null),E("explore"),s.catalog||await g(),r();break}case"go-explore":{let a=t.channel||"",l=t.action||"";(s.explore.channel!==a||s.explore.action!==l)&&(s.explore.channel=a,s.explore.action=l,s.explore.params={},s.explore.backend="",s.explore.result=null,s.explore.error=null),E("explore"),s.catalog||await g(),r();break}case"run-explore":{let a=s.explore;if(a.running)break;let l=y(a.channel),c=A(l,a.action);if(!l||!c)break;a.running=!0,a.error=null,a.result=null,r();try{let o=await p("POST","/api/run",{channel:a.channel,action:a.action,params:a.params,backend:a.backend,timeout:0});s.jobs[o.id]=o,k(),a.jobId=o.id,H(o.id,async d=>{a.running=!1,d.status==="error"?a.error=d.error||"\u8FD0\u884C\u5931\u8D25":(a.result=d.result,d.result?.envelope?.ok===!1&&(a.error=null)),await W(),r()})}catch(o){a.running=!1,a.error=o.message,r()}break}case"save-as-watch":R(),E("watches"),r();break;case"new-watch":R(),r();break;case"close-watch-form":s.watchForm=null,r();break;case"watch-run":{let a=t.id||"";await w(`/api/watches/${encodeURIComponent(a)}/run`,{},async l=>{if(l.status==="error")u("\u76D1\u63A7\u8FD0\u884C\u5931\u8D25\uFF1A"+(l.error||""),"err");else{let c=l.result;u(c?.ok?`\u300C${c.name}\u300D\u5B8C\u6210\uFF1A${c.count} \u6761\uFF0C\u65B0\u589E ${c.new_count}`:`\u300C${l.result?.name||""}\u300D\u5931\u8D25\uFF1A${c?.error?.message||""}`,c?.ok?"ok":"err")}await x(),await b(),r()});break}case"watch-delete":{let a=t.id||"";if(!confirm("\u786E\u5B9A\u5220\u9664\u8FD9\u4E2A\u76D1\u63A7\uFF1F\u5386\u53F2\u8BB0\u5F55\u4E5F\u4F1A\u4E00\u8D77\u5220\u9664\u3002"))break;try{await p("DELETE",`/api/watches/${encodeURIComponent(a)}`),delete s.runs[a],await x(),await b(),r(),u("\u5DF2\u5220\u9664","ok")}catch(l){u(l.message,"err")}break}case"watch-runs":{let a=t.id||"";if(s.runs[a]!==void 0)delete s.runs[a],r();else{s.runs[a]=void 0,r();try{let l=await p("GET",`/api/watches/${encodeURIComponent(a)}/runs?limit=20`);s.runs[a]=l.runs||[]}catch(l){s.runs[a]=[],u(l.message,"err")}r()}break}case"watch-edit":{let a=s.watches.find(l=>l.id===t.id);a&&(R(a),r());break}case"copy":{let a=t.text||"";try{await navigator.clipboard.writeText(a),u("\u5DF2\u590D\u5236","ok")}catch{u("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u9009\u62E9\u590D\u5236","err")}break}case"open-terminal":{let a=t.channel||"";try{let l=await p("POST","/api/login/open",{channel:a});if(l.opened)u("\u5DF2\u5728\u7EC8\u7AEF\u6253\u5F00\u767B\u5F55\u7A97\u53E3\uFF0C\u8BF7\u5728\u5F39\u51FA\u7684\u6D4F\u89C8\u5668\u91CC\u5B8C\u6210\u767B\u5F55","ok");else{try{await navigator.clipboard.writeText(l.command||`agent-reach login ${a}`)}catch{}u(`\u6CA1\u6CD5\u81EA\u52A8\u6253\u5F00\u7EC8\u7AEF\uFF1A\u5DF2\u590D\u5236\u547D\u4EE4\uFF0C\u8BF7\u7C98\u8D34\u5230\u7EC8\u7AEF\u8FD0\u884C\uFF1A${l.command}`,"info")}}catch(l){u(l.message,"err")}break}default:break}}document.addEventListener("click",e=>{let n=e.target?.closest?.("[data-act]");if(!n)return;let t=n.dataset.act;t&&(e.preventDefault(),ca(t,n))});async function W(){try{let e=await p("GET","/api/history?limit=12");s.history=e.records||[]}catch{}}async function oa(){s.view=j(),r(),await F(),await W(),r(),window.addEventListener("hashchange",async()=>{let e=j();e!==s.view&&(s.view=e,e==="explore"&&!s.catalog&&s.overview?.reach?.found&&await g(),r())})}oa();})();
