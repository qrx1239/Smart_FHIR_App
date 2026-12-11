
(function(){
  var h = preact.h, render = preact.render, PComponent = preact.Component;
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g, WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  function lookup(p, sc){
    if (p === 'true') return true; if (p === 'false') return false; if (p === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(p)) return +p;
    var q = p.match(/^(['"])(.*)\1$/); if (q) return q[2];
    var parts = p.split('.'), v = sc[parts[0]];
    for (var i = 1; i < parts.length && v != null; i++) v = v[parts[i]];
    return v;
  }
  function interp(s, sc){ return s.replace(HOLE, function(_, p){ var v = lookup(p, sc); return v == null ? '' : String(v); }); }
  function isTextInput(n){ var t = (n.a.type || 'text').toLowerCase(); return n.t === 'textarea' || (n.t === 'input' && ['checkbox','radio','file','submit','button','reset','range','color'].indexOf(t) < 0); }
  function props(n, sc){
    var o = {};
    for (var k in n.a){
      var raw = n.a[k], w = raw.match(WHOLE), v = w ? lookup(w[1], sc) : (raw.indexOf('{{') >= 0 ? interp(raw, sc) : raw);
      if (k.slice(0,2) === 'on' && k.length > 2){ if (typeof v !== 'function') continue; var ev = k; if (/^onchange$/i.test(k) && isTextInput(n)) ev = 'onInput'; o[ev] = v; continue; }
      if (k === 'className') k = 'class'; if (k === 'htmlFor') k = 'for';
      if (/^hint-/.test(k)) continue;
      if (k === 'value' && v == null) v = '';
      o[k] = v;
    }
    return o;
  }
  function kids(list, sc){ var out = []; for (var i = 0; i < list.length; i++){ var r = node(list[i], sc); if (Array.isArray(r)) out.push.apply(out, r); else if (r != null) out.push(r); } return out; }
  function node(n, sc){
    if (typeof n === 'string'){
      if (n.indexOf('{{') < 0) return n;
      var out = [], last = 0, m; HOLE.lastIndex = 0;
      while ((m = HOLE.exec(n))){ if (m.index > last) out.push(n.slice(last, m.index)); var v = lookup(m[1], sc); if (v != null && v !== false) out.push(String(v)); last = HOLE.lastIndex; }
      if (last < n.length) out.push(n.slice(last));
      return out;
    }
    if (n.t === 'sc-if'){ var w = (n.a.value || '').match(WHOLE); var c = w ? lookup(w[1], sc) : n.a.value; return c ? kids(n.c, sc) : null; }
    if (n.t === 'sc-for'){ var lw = (n.a.list || '').match(WHOLE), list = lw ? lookup(lw[1], sc) : null, as = n.a.as || 'item', out2 = [];
      if (list && list.length) for (var i = 0; i < list.length; i++){ var s2 = Object.create(sc); s2[as] = list[i]; s2.$index = i; out2.push.apply(out2, kids(n.c, s2)); }
      return out2; }
    if (n.t === 'helmet') return null;
    var type = n.t === 'htt-medication-entry' ? window.HTT_MedicationEntry : n.t;
    return h(type, props(n, sc), kids(n.c, sc));
  }
  window.DCLogic = function DCLogic(props){ this.props = props || {}; this.state = {}; };
  DCLogic.prototype.setState = function(u, cb){ var p = typeof u === 'function' ? u(this.state, this.props) : u; if (p) this.state = Object.assign({}, this.state, p); if (this.__host) this.__host.forceUpdate(cb); };
  DCLogic.prototype.forceUpdate = function(cb){ if (this.__host) this.__host.forceUpdate(cb); };
  window.__dcMount = function(Comp, tree, el){
    function Host(){ PComponent.call(this); this.inst = new Comp({}); this.inst.__host = this; }
    Host.prototype = Object.create(PComponent.prototype); Host.prototype.constructor = Host;
    Host.prototype.componentDidMount = function(){ if (this.inst.componentDidMount) this.inst.componentDidMount(); };
    Host.prototype.componentWillUnmount = function(){ if (this.inst.componentWillUnmount) this.inst.componentWillUnmount(); };
    Host.prototype.componentDidUpdate = function(){ if (this.inst.componentDidUpdate) this.inst.componentDidUpdate(); };
    Host.prototype.render = function(){ var vals = this.inst.renderVals() || {}; return h(preact.Fragment, null, kids(tree, vals)); };
    render(h(Host), el);
  };
})();

