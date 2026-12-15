// Cloudflare Worker — پروکسی امن وکیل‌یار
// کلید Gemini فقط داخل Secret ورکر می‌ماند، نه در گیت‌هاب نه در فرانت.
//
// نصب:
// 1) https://dash.cloudflare.com > Workers & Pages > Create Worker > Deploy
// 2) Settings > Variables > Secret: GEMINI_API_KEY = کلید AIza... از aistudio.google.com
// 3) این فایل را در ورکر Paste و Deploy کن
// 4) آدرس ورکر مثلا https://vakil-yar.XXXX.workers.dev را در vakil-yar.js جای YOUR-SUBDOMAIN بگذار

const ALLOWED_ORIGINS = [
  'https://vekalatvand-ir.github.io',
  'https://vekalatvand-ir.github.io',
  'http://localhost:3000',
  'http://127.0.0.1:5500',
];

const RATE = new Map(); // ip -> [timestamps]

function cors(origin) {
  const allow = ALLOWED_ORIGINS.some(o => origin && origin.startsWith(o)) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Content-Type': 'application/json; charset=utf-8',
  };
}

function rateLimited(ip) {
  const now = Date.now();
  const arr = (RATE.get(ip) || []).filter(t => now - t < 60_000);
  if (arr.length >= 12) return true;
  arr.push(now);
  RATE.set(ip, arr);
  return false;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = cors(origin);

    var _u = null; try { _u = new URL(request.url); } catch (e) {}
    var _path = _u ? _u.pathname : '/';
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method === 'GET' && _path === '/stats') { return vvStats(_u, env); }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'فقط POST' }), { status: 405, headers });
    }
    if (_path === '/hit' || _path === '/hit/') { return vvHit(request, env, headers); }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (rateLimited(ip)) {
      return new Response(JSON.stringify({ error: 'زیادی پرسیدی، یک دقیقه صبر کن' }), { status: 429, headers });
    }

    const KEY = env.GEMINI_API_KEY;
    if (!KEY) {
      return new Response(JSON.stringify({ error: 'کلید روی ورکر تنظیم نشده' }), { status: 500, headers });
    }

    let body;
    try { body = await request.json(); }
    catch { return new Response(JSON.stringify({ error: 'بدنه نامعتبر' }), { status: 400, headers }); }

    const q = String(body.q || '').trim().slice(0, 1500);
    if (!q) return new Response(JSON.stringify({ error: 'سوال خالی است' }), { status: 400, headers });

    const sys = String(body.sys || 'تو وکیل‌یار هستی، دستیار حقوقی فارسی.').slice(0, 2000);
    const history = Array.isArray(body.history) ? body.history.slice(-8).map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: String(m.text || '').slice(0, 1500) }],
    })) : [];

    const payload = {
      system_instruction: { parts: [{ text: sys }] },
      contents: [...history, { role: 'user', parts: [{ text: q }] }],
      generationConfig: { temperature: 0.6, maxOutputTokens: 700 },
    };

    // مدل‌ها به ترتیب اولویت (1.5-flash بازنشسته شده؛ AQ و AIza هر دو روی مسیر native با ?key= کار می‌کنند)
    const MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
    let data = null;
    let lastStatus = 0;
    let lastErr = '';
    for (const m of MODELS) {
      try {
        const g = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent?key=' + encodeURIComponent(KEY),
          { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify(payload) }
        );
        lastStatus = g.status;
        if (g.ok) { data = await g.json(); break; }
        else { try { lastErr = 'model=' + m + ' status=' + g.status + ' ' + (await g.text()).slice(0, 200); } catch (e2) {} }
      } catch (e) { lastStatus = 599; }
    }

    if (!data) {
      // حالت دیباگ موقت: کد واقعی گوگل را برگردان تا علت پیدا شود
      return new Response(JSON.stringify({ error: 'هوش مصنوعی فعلا جواب نداد', debug_status: lastStatus, debug_info: (lastErr || '').slice(0, 300) }), { status: 502, headers });
    }
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!text) {
      return new Response(JSON.stringify({ error: 'پاسخ خالی' }), { status: 502, headers });
    }
    return new Response(JSON.stringify({ text }), { headers });
  },
};


/* ================= VV private visit counter =================
   راه‌اندازی (یک‌بار، داخل داشبورد Cloudflare):
   1) Workers & Pages > KV > Create namespace: vv-stats
   2) ورکر vakil-yar > Settings > Bindings > Add > KV Namespace:
      Variable name = STATS ، Namespace = vv-stats ، بعد Deploy
   3) Settings > Variables > Secret: STATS_KEY = <رمز خودت>
   مشاهده آمار: https://<worker>/stats?key=<رمز خودت>  (فقط خودت)
================================================================ */
function vvTehranDate(d){try{return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(d||new Date());}catch(e){var n=d||new Date();return n.getUTCFullYear()+'-'+String(n.getUTCMonth()+1).padStart(2,'0')+'-'+String(n.getUTCDate()).padStart(2,'0');}}
function vvFa(n){try{return Number(n||0).toLocaleString('fa-IR');}catch(e){return String(n||0);}}
async function vvIncr(env,key){try{if(!env||!env.STATS)return 0;var v=parseInt(await env.STATS.get(key)||'0',10)||0;v++;await env.STATS.put(key,String(v));return v;}catch(e){return 0;}}
async function vvHit(request,env,headers){
  var path='/';
  try{var t=await request.text();var j=JSON.parse(t);if(j&&j.p)path=String(j.p).slice(0,150);}catch(e){}
  var day=vvTehranDate();
  try{
    if(env&&env.STATS){
      await vvIncr(env,'d:'+day);
      if(path&&path!=='/')await vvIncr(env,'p:'+day+':'+path);
    }
  }catch(e){}
  return new Response(JSON.stringify({ok:true}),{headers});
}
var VV_PAGES=['/vekalatvand/','/vekalatvand/vakil-yar/','/vekalatvand/legal-center/','/vekalatvand/legal-center/mahrieh/','/vekalatvand/legal-center/mahrieh/anvae-mahrieh/','/vekalatvand/legal-center/mahrieh/mohasebe-nrkh-rooz/','/vekalatvand/legal-center/mahrieh/nahve-motalebe/','/vekalatvand/legal-center/mahrieh/rahnamaye-jame/'];
async function vvStats(url,env){
  var key='';try{key=url.searchParams.get('key')||'';}catch(e){}
  if(!env||!env.STATS_KEY||key!==env.STATS_KEY){return new Response('private',{status:403});}
  var days=[];var now=new Date();
  for(var i=0;i<14;i++){days.push(vvTehranDate(new Date(now.getTime()-i*86400000)));}
  var rows='';var total=0;
  for(var k=0;k<days.length;k++){
    var v=0;try{v=parseInt(await env.STATS.get('d:'+days[k])||'0',10)||0;}catch(e){}
    total+=v;
    var lbl=k===0?'امروز':(k===1?'دیروز':vvFa(k)+' روز پیش');
    rows+='<tr><td>'+lbl+'</td><td dir="ltr" style="opacity:.65">'+days[k]+'</td><td><b>'+vvFa(v)+'</b></td></tr>';
  }
  var prows='';
  for(var q=0;q<VV_PAGES.length;q++){
    var pv=0;try{pv=parseInt(await env.STATS.get('p:'+days[0]+':'+VV_PAGES[q])||'0',10)||0;}catch(e){}
    if(pv>0){prows+='<tr><td dir="ltr" style="text-align:left">'+VV_PAGES[q]+'</td><td><b>'+vvFa(pv)+'</b></td></tr>';}
  }
  if(!prows)prows='<tr><td colspan="2" style="opacity:.6">هنوز بازدیدی برای امروز ثبت نشده</td></tr>';
  var html='<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>آمار بازدید وکالت‌وند (خصوصی)</title><style>body{font-family:Tahoma,sans-serif;background:#0a0705;color:#f7f0e2;margin:0;padding:20px}h1{color:#e8c88a;font-size:1.3rem}h2{color:#e8c88a;font-size:1.05rem;margin-top:26px}.card{background:#171007;border:1px solid rgba(200,155,90,.35);border-radius:16px;padding:18px;max-width:560px;margin:0 auto 16px}table{width:100%;border-collapse:collapse}td{padding:9px 6px;border-bottom:1px solid rgba(200,155,90,.15);font-size:.9rem}.tot{font-size:1.1rem;color:#f5e3b8}.note{opacity:.6;font-size:.75rem;text-align:center}</style></head><body><div class="card"><h1>آمار بازدید (۱۴ روز)</h1><p class="tot">جمع ۱۴ روز: <b>'+vvFa(total)+'</b> بازدید</p><table>'+rows+'</table></div><div class="card"><h2>امروز به تفکیک صفحه</h2><table>'+prows+'</table></div><p class="note">فقط شما با این لینک این صفحه را می‌بینید</p></body></html>';
  return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8'}});
}
