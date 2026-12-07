/* Masa Tenisi: sunucu bağlantısı (Supabase "masa-tenisi" projesi).
   Jeton, eşya, takılı ekipman ve maç geçmişi sunucuda tutulur; tarayıcı sadece sunucu fonksiyonlarını çağırır.
   Misafir hesap: her cihaz ilk açılışta sunucudan gizli bir anahtar alır (kayıt gerekmez). */
(function(){
  var URL_ = 'https://ofxkljbcyhlrtmhicfjg.supabase.co/rest/v1/rpc/';
  var KEY = 'sb_publishable_N7z6NVt_fqDWx1CK-HFyYw_R3V0D-0j';
  var TOKEN_KEY = 'masaTenisi.token.v1';
  var qs = new URLSearchParams(location.search);
  var dev = qs.get('dev') === '1';
  try { if (qs.get('dev') === '0') sessionStorage.removeItem('mt.dev'); else if (dev) sessionStorage.setItem('mt.dev', '1'); else dev = sessionStorage.getItem('mt.dev') === '1'; } catch (e) {}

  var MSG = {
    offline: 'İnternet bağlantısı yok. Maç ve mağaza için bağlantı gerekiyor.',
    not_enough: 'Yeterli jetonun yok.',
    owned: 'Bu eşya zaten sende.',
    not_owned: 'Bu eşya sende yok.',
    no_item: 'Bu eşya artık satışta değil.',
    no_table: 'Bu masa şu an kapalı.',
    bad_token: 'Oyuncu hesabı bulunamadı, yeniden bağlanılıyor.',
    server: 'Sunucuya ulaşılamadı. Biraz sonra tekrar dene.'
  };

  function token(){ try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } }
  function setToken(t){ try { localStorage.setItem(TOKEN_KEY, t); } catch (e) {} }

  function rpc(fn, body){
    if (navigator.onLine === false) return Promise.reject(err('offline'));
    return fetch(URL_ + fn, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body || {}),
      cache: 'no-store'
    }).then(function(r){
      return r.text().then(function(t){
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) {
          var code = j && j.message && MSG[j.message] ? j.message : 'server';
          throw err(code);
        }
        return j;
      });
    }, function(){ throw err(navigator.onLine === false ? 'offline' : 'server'); });
  }
  function err(code){ var e = new Error(MSG[code] || MSG.server); e.code = code; return e; }

  var ready = null;
  function login(){
    var t = token();
    var p = t ? rpc('mt_login', { p_token: t }).catch(function(e){
      if (e.code !== 'bad_token') throw e;
      return register();
    }) : register();
    return p;
  }
  function register(){
    return rpc('mt_register').then(function(r){ setToken(r.token); return r.state; });
  }
  // Her çağrıda anahtar gönderilir; anahtar geçersizse bir kez yeniden bağlanıp tekrar dener.
  function call(fn, args){
    var go = function(){ var a = Object.assign({ p_token: token() }, args || {}); return rpc(fn, a); };
    return (ready || connect()).catch(function(){ return null; }).then(function(){
      if (!token()) return connect().then(go);
      return go().catch(function(e){ if (e.code === 'bad_token') return connect().then(go); throw e; });
    });
  }
  var listeners = [];
  function connect(){
    ready = login().then(function(st){ listeners.forEach(function(f){ try { f(st); } catch (e) {} }); return st; });
    ready.catch(function(){ ready = null; });
    return ready;
  }

  window.MT = {
    dev: dev,
    MSG: MSG,
    onState: function(f){ listeners.push(f); },
    connect: connect,
    buy: function(kind, item){ return call('mt_buy', { p_kind: kind, p_item: item }); },
    equip: function(kind, item){ return call('mt_equip', { p_kind: kind, p_item: item }); },
    start: function(table, mode){ return call('mt_match_start', { p_table: table, p_mode: mode }); },
    finish: function(match, won, sp, sa){ return call('mt_match_finish', { p_match: match, p_won: !!won, p_sets_p: sp | 0, p_sets_a: sa | 0 }); },
    history: function(n){ return call('mt_history', { p_limit: n || 20 }); }
  };
  if (!dev) {
    addEventListener('online', function(){ connect().catch(function(){}); });
    // Uygulama gün değiştikten sonra öne gelirse günlük hediyeyi sunucudan iste
    var lastDay = new Date().toDateString();
    document.addEventListener('visibilitychange', function(){
      if (document.visibilityState === 'visible' && new Date().toDateString() !== lastDay) { lastDay = new Date().toDateString(); connect().catch(function(){}); }
    });
  }
})();
