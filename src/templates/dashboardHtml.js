export function dashboardHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>OBD Dashboard</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:#0d0d0d;color:#e0e0e0;font-family:'SF Mono','Monaco','Menlo',monospace;font-size:13px;height:100vh;display:flex;flex-direction:column;overflow:hidden}
header{display:flex;justify-content:space-between;align-items:center;padding:12px 20px;background:#111;border-bottom:1px solid #222;flex-shrink:0}
.brand{font-weight:600;letter-spacing:.02em}
.contract-name{color:#555;margin-left:12px}
.live{display:flex;align-items:center;gap:8px;font-size:11px;color:#555}
.dot{width:8px;height:8px;border-radius:50%;background:#22c55e;animation:pulse 2s infinite}
.dot.warn{background:#f97316;animation:none}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
.panels{display:grid;grid-template-columns:230px 1fr 300px;flex:1;overflow:hidden;gap:1px;background:#1a1a1a}
.panel{background:#0d0d0d;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:0}
.panel-label{font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#444;margin-bottom:14px;flex-shrink:0}

/* outcomes */
.tier-label{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#333;margin:10px 0 6px}
.tier-label:first-of-type{margin-top:0}
.outcome-row{display:flex;align-items:flex-start;gap:8px;padding:8px;border-radius:5px;border:1px solid transparent;margin-bottom:4px;transition:border-color .3s,background .3s}
.outcome-row.active{border-color:#3b82f6;background:#0a1628}
.o-icon{flex-shrink:0;width:14px;text-align:center;margin-top:1px}
.o-info{flex:1;min-width:0}
.o-id{font-size:10px;color:#555;margin-right:6px}
.o-desc{font-size:12px;color:#ccc;word-break:break-word}
.o-meta{font-size:10px;color:#444;margin-top:2px}
.progress-bar{height:2px;background:#1a1a1a;border-radius:1px;margin-top:14px;overflow:hidden}
.progress-fill{height:100%;background:#22c55e;transition:width .6s ease}
.progress-text{font-size:10px;color:#444;margin-top:6px}

/* agents panel */
.waiting{color:#333;font-size:12px;padding:8px 0}
.agent-card{background:#111;border:1px solid #222;border-radius:6px;padding:14px;margin-bottom:10px}
.agent-card-name{font-size:12px;font-weight:600;margin-bottom:6px}
.agent-card-sub{font-size:11px;color:#666}
.agent-detail{font-size:11px;color:#555;margin-top:6px;word-break:break-all}
.agent-detail span{color:#444}
.workers-section{margin-top:12px}
.workers-label{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#333;margin-bottom:6px}
.worker-row{display:flex;align-items:center;gap:8px;font-size:11px;color:#666;margin-bottom:4px;padding:3px 0}
.worker-file{word-break:break-all}

/* timeline */
.ev-row{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #141414;animation:fadein .3s ease}
@keyframes fadein{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.ev-ts{color:#333;flex-shrink:0;width:60px;font-size:10px;padding-top:1px}
.ev-icon{flex-shrink:0;width:14px;text-align:center;font-size:12px}
.ev-body{flex:1;min-width:0}
.ev-title{color:#bbb;font-size:12px}
.ev-detail{color:#555;font-size:11px;margin-top:3px;word-break:break-all}

/* status colours */
.done{color:#22c55e}
.active{color:#3b82f6}
.pending{color:#444}
.failed{color:#ef4444}
.escalated{color:#f97316}
.warn{color:#f97316}
</style>
</head>
<body>
<header>
  <div>
    <span class="brand">OBD</span>
    <span class="contract-name" id="cname"></span>
  </div>
  <div class="live">
    <span class="dot" id="dot"></span>
    <span id="live-label">connecting...</span>
  </div>
</header>
<div class="panels">
  <div class="panel" id="panel-outcomes">
    <div class="panel-label">Outcomes</div>
    <div id="outcomes"></div>
    <div class="progress-bar"><div class="progress-fill" id="pfill" style="width:0"></div></div>
    <div class="progress-text" id="ptext"></div>
  </div>
  <div class="panel" id="panel-agents">
    <div class="panel-label">Agent Communication</div>
    <div id="agents"><div class="waiting">Waiting for loop to start…</div></div>
  </div>
  <div class="panel" id="panel-timeline">
    <div class="panel-label">Timeline</div>
    <div id="timeline"></div>
  </div>
</div>
<script>
(function(){
  var contract = null;
  var outcomes = {};
  var workers = {};
  var activeAgentName = '';

  var STATUS = {
    done:       { icon: '✓', cls: 'done' },
    'in-progress':{ icon: '⟳', cls: 'active' },
    pending:    { icon: '○', cls: 'pending' },
    failed:     { icon: '✗', cls: 'failed' },
    escalated:  { icon: '!', cls: 'escalated' },
    success:    { icon: '✓', cls: 'done' },
    working:    { icon: '⟳', cls: 'active' }
  };

  var EV_ICONS = {
    loop_started:             { icon: '▶', cls: 'done' },
    outcome_started:          { icon: '◎', cls: 'active' },
    builder_started:          { icon: '⚒', cls: 'active' },
    worker_spawned:           { icon: '⊕', cls: 'active' },
    worker_done:              { icon: '·', cls: 'done' },
    builder_done:             { icon: '◉', cls: 'done' },
    verifier_started:         { icon: '⊙', cls: 'active' },
    verdict:                  { icon: '⊙', cls: '' },
    failure_reasoner_started: { icon: '◈', cls: 'warn' },
    new_strategy:             { icon: '→', cls: 'active' },
    outcome_done:             { icon: '✓', cls: 'done' },
    escalated:                { icon: '!', cls: 'escalated' },
    loop_done:                { icon: '■', cls: 'done' }
  };

  function statusOf(s) { return STATUS[s] || STATUS.pending; }
  function iconOf(type) { return EV_ICONS[type] || { icon: '·', cls: 'pending' }; }

  function ts(iso) {
    var d = new Date(iso);
    var pad = function(n){ return n < 10 ? '0'+n : ''+n; };
    return pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());
  }

  function evText(ev) {
    switch(ev.event) {
      case 'loop_started':             return { t:'Loop started', d: ev.contract||'' };
      case 'outcome_started':          return { t: ev.id+' — attempt '+ev.attempt, d:'' };
      case 'builder_started':          return { t:'Builder → '+ev.id, d:(ev.mode||'')+' · complexity '+(ev.complexity_score||'') };
      case 'worker_spawned':           return { t:'Worker '+ev.worker+' spawned', d: ev.file||'' };
      case 'worker_done':              return { t:'Worker '+ev.worker+' '+(ev.status||''), d: ev.file||'' };
      case 'builder_done':             return { t:'Builder done → '+ev.id, d: (ev.files_changed||[]).join(', ') };
      case 'verifier_started':         return { t:'Verifier → '+ev.id, d: ev.verify||'' };
      case 'verdict':                  return { t:'Verdict: '+(ev.verdict||'').toUpperCase()+' — '+ev.id, d: ev.detail||'' };
      case 'failure_reasoner_started': return { t:'Failure Reasoner → '+ev.id, d:'attempt '+(ev.attempt||'') };
      case 'new_strategy':             return { t:'New strategy → '+ev.id, d: ev.strategy||'' };
      case 'outcome_done':             return { t: ev.id+' done', d:(ev.attempts||0)+' attempt'+(ev.attempts!==1?'s':'') };
      case 'escalated':                return { t:'Escalated — '+ev.id, d: ev.reason||'' };
      case 'loop_done':                return { t:'Loop complete', d:(ev.must_passed||0)+' must outcomes passed' };
      default:                         return { t: ev.event, d:'' };
    }
  }

  function renderOutcomes() {
    if (!contract) return;
    var html = '';
    var totalMust = 0, doneMust = 0;
    var tiers = ['must','should','nice'];
    tiers.forEach(function(tier) {
      var items = (contract.outcomes && contract.outcomes[tier]) || [];
      if (!items.length) return;
      html += '<div class="tier-label">'+tier+'</div>';
      items.forEach(function(o) {
        var s = outcomes[o.id] || { status:'pending', attempts:0 };
        var st = statusOf(s.status);
        var active = s.status==='in-progress' ? ' active' : '';
        html += '<div class="outcome-row'+active+'">'
          + '<span class="o-icon '+st.cls+'">'+st.icon+'</span>'
          + '<div class="o-info">'
          + '<div><span class="o-id">'+o.id+'</span><span class="o-desc">'+o.description+'</span></div>'
          + '<div class="o-meta">'+(s.attempts||0)+' attempt'+(s.attempts!==1?'s':'')+'</div>'
          + '</div></div>';
        if (tier==='must') {
          totalMust++;
          if (s.status==='done') doneMust++;
        }
      });
    });
    document.getElementById('outcomes').innerHTML = html;
    var pct = totalMust ? Math.round(doneMust/totalMust*100) : 0;
    document.getElementById('pfill').style.width = pct+'%';
    document.getElementById('ptext').textContent = totalMust ? doneMust+'/'+totalMust+' must outcomes complete' : '';
  }

  function renderAgentCard(name, sub, details, workerList) {
    var detailsHtml = (details||[]).map(function(d) {
      return '<div class="agent-detail"><span>'+d.label+':</span> '+d.value+'</div>';
    }).join('');
    var workersHtml = '';
    if (workerList && workerList.length) {
      workersHtml = '<div class="workers-section"><div class="workers-label">Workers</div>';
      workerList.forEach(function(w) {
        var st = statusOf(w.status==='working'?'in-progress':w.status==='success'?'done':'failed');
        workersHtml += '<div class="worker-row"><span class="'+st.cls+'" style="flex-shrink:0">'+st.icon+'</span><span class="worker-file">'+w.file+'</span></div>';
      });
      workersHtml += '</div>';
    }
    document.getElementById('agents').innerHTML =
      '<div class="agent-card">'
      + '<div class="agent-card-name active">'+name+'</div>'
      + '<div class="agent-card-sub">'+sub+'</div>'
      + detailsHtml
      + workersHtml
      + '</div>';
  }

  function addTimelineRow(ev) {
    var info = iconOf(ev.event);
    var text = evText(ev);
    var row = document.createElement('div');
    row.className = 'ev-row';
    row.innerHTML = '<span class="ev-ts">'+ts(ev.ts)+'</span>'
      + '<span class="ev-icon '+(info.cls||'')+'">'+info.icon+'</span>'
      + '<div class="ev-body">'
      + '<div class="ev-title">'+text.t+'</div>'
      + (text.d ? '<div class="ev-detail">'+text.d+'</div>' : '')
      + '</div>';
    var tl = document.getElementById('timeline');
    tl.insertBefore(row, tl.firstChild);
  }

  function handleEvent(ev) {
    switch(ev.event) {
      case 'loop_started':
        renderAgentCard('Orchestrator','Loop started — '+ev.contract,[],[]);
        break;
      case 'outcome_started':
        outcomes[ev.id] = Object.assign({}, outcomes[ev.id]||{}, { status:'in-progress', attempts:ev.attempt });
        renderOutcomes();
        renderAgentCard('Orchestrator',''+ev.id+' — attempt '+ev.attempt,[],[]);
        break;
      case 'builder_started':
        outcomes[ev.id] = Object.assign({}, outcomes[ev.id]||{}, { status:'in-progress' });
        workers = {};
        renderOutcomes();
        renderAgentCard('Builder',''+ev.id+' · '+(ev.mode||'')+' mode',
          [{ label:'complexity', value:ev.complexity_score||0 }],[]);
        break;
      case 'worker_spawned':
        workers[ev.worker] = { file:ev.file, status:'working' };
        renderAgentCard('Builder',''+ev.id+' · coordinator',
          [],Object.values(workers));
        break;
      case 'worker_done':
        if (workers[ev.worker]) workers[ev.worker].status = ev.status||'success';
        renderAgentCard('Builder',''+ev.id+' · coordinator',
          [],Object.values(workers));
        break;
      case 'builder_done':
        renderAgentCard('Builder → done',''+ev.id,
          [{ label:'files', value:(ev.files_changed||[]).join(', ')||'none' },
           { label:'integration issues', value:(ev.integration_issues_found||0)+' found, '+(ev.integration_issues_fixed||0)+' fixed' },
           { label:'semantic merges', value:ev.semantic_merges_performed||0 }],[]);
        break;
      case 'verifier_started':
        renderAgentCard('Verifier',''+ev.id,
          [{ label:'cmd', value:ev.verify||'' }],[]);
        break;
      case 'verdict':
        outcomes[ev.id] = Object.assign({}, outcomes[ev.id]||{}, {
          status: ev.verdict==='pass' ? 'done' : 'failed'
        });
        renderOutcomes();
        renderAgentCard('Verifier → '+(ev.verdict||'').toUpperCase(),''+ev.id,
          [{ label:'detail', value:ev.detail||'' }],[]);
        break;
      case 'failure_reasoner_started':
        renderAgentCard('Failure Reasoner',''+ev.id+' — attempt '+(ev.attempt||''),[],[]);
        break;
      case 'new_strategy':
        renderAgentCard('Failure Reasoner → done',''+ev.id,
          [{ label:'prior assumptions failed', value:ev.prior_failed||'' },
           { label:'new strategy', value:ev.strategy||'' }],[]);
        break;
      case 'outcome_done':
        outcomes[ev.id] = { status:'done', attempts:ev.attempts };
        workers = {};
        renderOutcomes();
        renderAgentCard('Orchestrator',''+ev.id+' complete — '+(ev.attempts||0)+' attempt'+(ev.attempts!==1?'s':''),[],[]);
        break;
      case 'escalated':
        outcomes[ev.id] = Object.assign({}, outcomes[ev.id]||{}, { status:'escalated' });
        renderOutcomes();
        renderAgentCard('Escalated',''+ev.id,
          [{ label:'reason', value:ev.reason||'' }],[]);
        break;
      case 'loop_done':
        document.getElementById('dot').className = 'dot';
        document.getElementById('dot').style.animation = 'none';
        document.getElementById('live-label').textContent = 'done';
        renderAgentCard('Loop complete',''+(ev.must_passed||0)+' must outcomes passed',[],[]);
        break;
    }
    addTimelineRow(ev);
  }

  // Load initial state + contract
  fetch('/api/state').then(function(r){ return r.json(); }).then(function(s) {
    Object.keys(s.outcomes||{}).forEach(function(id) {
      outcomes[id] = s.outcomes[id];
    });
    renderOutcomes();
  }).catch(function(){});

  fetch('/api/contract').then(function(r){ return r.json(); }).then(function(c) {
    contract = c;
    document.getElementById('cname').textContent = c.name||'';
    renderOutcomes();
  }).catch(function(){});

  // Load existing events (history before serve started)
  fetch('/api/events').then(function(r){ return r.json(); }).then(function(evs) {
    evs.forEach(function(ev) { addTimelineRow(ev); });
  }).catch(function(){});

  // SSE live stream
  var es = new EventSource('/events');
  es.onopen = function() {
    document.getElementById('live-label').textContent = 'live';
    document.getElementById('dot').className = 'dot';
  };
  es.onerror = function() {
    document.getElementById('live-label').textContent = 'reconnecting…';
    document.getElementById('dot').className = 'dot warn';
  };
  es.onmessage = function(e) {
    try { handleEvent(JSON.parse(e.data)); } catch(ex) {}
  };
})();
</script>
</body>
</html>`;
}
