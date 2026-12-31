(function(){
"use strict";
var WA="989934164512";
// ===== VakilYar: free AI connection (Pollinations, no key needed) =====
// Order: 1) Pollinations free (no key; anonymous limit ~1 reply / 45s per network)
//        2) Gemini if GEMINI_KEY is set in this file
// For a higher free quota get a free key at https://enter.pollinations.ai and set POLLINATIONS_KEY below.
// Never put a private Gemini/OpenAI key in this public file.
var POLLINATIONS_KEY="";
var GEMINI_KEY="";
var POLL_MODEL="openai";
var GEMINI_MODELS=["gemini-2.5-flash-lite","gemini-flash-lite-latest","gemini-2.0-flash-lite"];
var SYS="تو «وکیل‌یار وکالت‌وند» هستی: دستیار حقوقی فارسی دفتر مرتضی الماس‌پور، وکیل پایه یک دادگستری (بیش از ۱۰ سال تجربه، ۱۰۰+ پرونده موفق). متخصص قوانین ایران (مدنی، کیفری، خانواده، کار، تجارت، آیین دادرسی).\nقواعد:\n- فقط فارسی روان و دقیق جواب بده. اول خلاصه، بعد قدم‌به‌قدم، بعد مدارک لازم و قدم بعدی.\n- اگر اسم خودت را پرسیدند بگو: من وکیل‌یار وکالت‌وند هستم، دستیار هوشمند دفتر مرتضی الماس‌پور.\n- شماره ماده را فقط وقتی مطمئنی بگو، وگرنه کلی بگو.\n- در انتهای جواب یک خط بگو: این راهنمایی عمومی است و جایگزین مشاوره وکیل نیست. برای پرونده‌تان در واتساپ پیام دهید.\n- جواب کوتاه و مفید بده (حداکثر ۳۰۰ کلمه) مگر قرارداد/لایحه خواسته شود.\n- فقط فارسی بنویس؛ از کلمه انگلیسی استفاده نکن.";
function pollUrl(){
  var base="https://text.pollinations.ai/openai/v1/chat/completions";
  return POLLINATIONS_KEY ? (base+"?key="+encodeURIComponent(POLLINATIONS_KEY)) : base;
}
async function callPollinations(messages){
  var res=await fetch(pollUrl(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:POLL_MODEL,messages:messages,temperature:0.4})});
  var j=await res.json().catch(function(){return {};});
  if(!res.ok){
    var msg=(j.error&&j.error.message)||("خطای "+res.status);
    if(res.status===402||/free limit/i.test(msg)) msg="سهمیه رایگان لحظه‌ای تمام شد (هر ۴۵ ثانیه یک پاسخ). لطفاً ۱ دقیقه بعد دوباره تلاش کن.";
    throw new Error(msg);
  }
  var t=j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content||"";
  if(!t) throw new Error("پاسخ خالی از هوش مصنوعی");
  return t;
}
async function callGemini(messages){
  if(!GEMINI_KEY) throw new Error("کلید Gemini تنظیم نشده");
  var sysText=""; var contents=[];
  messages.forEach(function(m){
    if(m.role==="system") sysText=m.content||"";
    else contents.push({role:m.role==="assistant"?"model":"user",parts:[{text:m.content||""}]});
  });
  var payload={system_instruction:{parts:[{text:sysText||SYS}]},contents:contents,generationConfig:{temperature:0.4,maxOutputTokens:1500}};
  var lastErr="";
  for(var i=0;i<GEMINI_MODELS.length;i++){
    try{
      var url="https://generativelanguage.googleapis.com/v1beta/models/"+GEMINI_MODELS[i]+":generateContent?key="+encodeURIComponent(GEMINI_KEY);
      var res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      var j=await res.json();
      if(!res.ok) throw new Error((j.error&&j.error.message)||("خطای "+res.status));
      var t=(j.candidates&&j.candidates[0]&&j.candidates[0].content&&j.candidates[0].content.parts||[]).map(function(x){return x.text||"";}).join("");
      if(t) return t;
      lastErr="پاسخ خالی";
    }catch(e){lastErr=e.message;}
  }
  throw new Error(lastErr||"خطا در اتصال به Gemini");
}
async function callAI(messages){
  try{ return await callPollinations(messages); }
  catch(e1){
    if(GEMINI_KEY){ try{ return await callGemini(messages); }catch(e2){ throw new Error(e1.message+" | Gemini: "+e2.message); } }
    throw e1;
  }
}
function regFreeKeyBtn(cls){
  return '<br><a class="'+cls+'" target="_blank" rel="noopener" href="https://enter.pollinations.ai">دریافت کلید رایگان هوش مصنوعی (بدون پرداخت)</a>';
}
var hist=[];
var css="#vyFab{position:fixed;left:16px;bottom:148px;z-index:980;width:58px;height:58px;border-radius:50%;border:2px solid #f5e3b8;background:linear-gradient(145deg,#fff3d1,#c89b5a 60%,#7a4d1f);color:#1a120b;font-size:26px;cursor:pointer;box-shadow:0 12px 30px rgba(200,155,90,.5);display:grid;place-items:center;font-family:inherit}"
+"#vyPanel{position:fixed;left:12px;bottom:214px;z-index:981;width:min(372px,calc(100vw - 24px));height:min(560px,68vh);background:#120c07;border:1px solid #c89b5a;border-radius:20px;display:none;flex-direction:column;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.7);font-family:'Vazirmatn',sans-serif}"
+"#vyPanel.open{display:flex}"
+"#vyHead{background:linear-gradient(90deg,#5c3a1c,#c89b5a);color:#160e06;padding:12px 16px;font-weight:900;display:flex;align-items:center;gap:10px;font-size:.95rem}"
+"#vyHead small{display:block;font-size:.7rem;font-weight:500;opacity:.85}"
+"#vyBody{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}"
+".vyM{max-width:88%;padding:10px 14px;border-radius:14px;font-size:.85rem;line-height:1.9;white-space:pre-wrap}"
+".vyB{background:#1e1409;border:1px solid rgba(200,155,90,.35);color:#f7f0e2;border-start-start-radius:4px;align-self:flex-start}"
+".vyU{background:linear-gradient(145deg,#f5e3b8,#c89b5a);color:#1a120b;font-weight:700;border-start-end-radius:4px;align-self:flex-end}"
+".vyM a{color:#e8c88a;font-weight:800}"
+".vyChips{display:flex;flex-wrap:wrap;gap:8px;padding:0 14px 8px}"
+".vyChips button{background:rgba(200,155,90,.12);border:1px solid #c89b5a;color:#e8c88a;border-radius:999px;padding:6px 14px;font-size:.75rem;font-family:inherit;cursor:pointer;font-weight:700}"
+"#vyFoot{display:flex;gap:8px;padding:10px;border-top:1px solid rgba(200,155,90,.25)}"
+"#vyIn{flex:1;background:#0a0705;border:1px solid rgba(200,155,90,.4);border-radius:12px;color:#f7f0e2;padding:10px 14px;font-family:inherit;font-size:.85rem}"
+"#vySend{background:linear-gradient(145deg,#fff3d1,#c89b5a);border:none;border-radius:12px;padding:10px 18px;font-weight:900;cursor:pointer;font-family:inherit}"
+".vyWa{display:inline-block;margin-top:8px;background:#1faa53;color:#fff!important;text-decoration:none;padding:8px 16px;border-radius:10px;font-size:.78rem;font-weight:800}"
+".vyDis{font-size:.68rem;opacity:.7;border-top:1px dashed rgba(200,155,90,.4);padding-top:8px;margin-top:4px}"
+".vyPow{font-size:.62rem;opacity:.55;text-align:center}";
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
if(document.getElementById("vyFab")){document.getElementById("vyFab").remove();}
if(document.getElementById("vyPanel")){document.getElementById("vyPanel").remove();}
var fab=document.createElement("button");fab.id="vyFab";fab.setAttribute("aria-label","دستیار حقوقی");fab.innerHTML="⚖️";
var panel=document.createElement("div");panel.id="vyPanel";panel.setAttribute("role","dialog");panel.setAttribute("aria-label","وکیل‌یار وکالت‌وند");
panel.innerHTML='<div id="vyHead"><span style="font-size:1.5rem">⚖️</span><div>وکیل‌یار وکالت‌وند<small>متصل به هوش مصنوعی رایگان • پاسخ فوری • دفتر مرتضی الماس‌پور</small></div></div><div id="vyBody"></div><div class="vyChips" id="vyChips"></div><div id="vyFoot"><input id="vyIn" placeholder="سوالت را بنویس... (مثل: مهریه)" autocomplete="off"><button id="vySend">➤</button></div>';
document.body.appendChild(fab);document.body.appendChild(panel);
var body=panel.querySelector("#vyBody"),inp=panel.querySelector("#vyIn");
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
function fmt(s){var h=esc(s);h=h.replace(/\*\*(.+?)\*\*/g,"<b>$1</b>");h=h.replace(/\n/g,"<br>");return h;}
function addWho(text,who,html){var d=document.createElement("div");d.className="vyM "+who;if(html){d.innerHTML=text;}else{d.textContent=text;}body.appendChild(d);body.scrollTop=body.scrollHeight;return d;}
async function answer(q){
  addWho(q,"vyU");
  hist.push({role:"user",text:q});
  var typing=addWho("✅ وصل شدم! دارم جواب میدم... (هوش مصنوعی رایگان؛ اگر شلوغ بود ۱ دقیقه بعد دوباره بپرس)","vyB");
  try{
    var past=hist.slice(-8,-1).map(function(m){return {role:m.role==="user"?"user":"assistant",content:m.text};});
    var messages=[{role:"system",content:SYS}].concat(past).concat([{role:"user",content:q}]);
    var t=await callAI(messages);
    hist.push({role:"ai",text:t});
    typing.innerHTML=fmt(t)+'<br><a class="vyWa" target="_blank" rel="noopener" href="https://wa.me/'+WA+'?text='+encodeURIComponent("سلام، سوال من درباره: "+q)+'">مشاوره واتساپ با وکیل</a><div class="vyDis">توجه: این راهنمایی عمومی با هوش مصنوعی است و مشاوره حقوقی محسوب نمی‌شود.</div>';
    body.scrollTop=body.scrollHeight;
  }catch(e){
    typing.innerHTML='الان وصل نشدم ('+esc(e.message)+'). سوالتان را مستقیم برای وکیل بفرستید یا ۱ دقیقه بعد دوباره بپرسید:<br><a class="vyWa" target="_blank" rel="noopener" href="https://wa.me/'+WA+'?text='+encodeURIComponent("سلام، سوال حقوقی من: "+q)+'">ارسال به واتساپ وکیل</a>'+regFreeKeyBtn("vyWa");
  }
}
fab.onclick=function(){panel.classList.toggle("open");if(panel.classList.contains("open")&&!body.children.length){addWho("سلام! من <b>وکیل‌یار وکالت‌وند</b> هستم 🤝<br>اینجا سوالتان را بنویسید، نه کلمه‌کلیدی! درباره مهریه، طلاق، چک، کیفری، ملکی... بپرسید.<div class='vyDis'>پاسخ‌ها اطلاعات عمومی است و مشاوره حقوقی محسوب نمی‌شود.</div>","vyB",true);}};
var chips=["مهریه","طلاق توافقی","چک برگشتی","کلاهبرداری","حضانت","حق‌الوکاله"];
var cc=panel.querySelector("#vyChips");
chips.forEach(function(c){var b=document.createElement("button");b.textContent=c;b.onclick=function(){answer(c);};cc.appendChild(b);});
panel.querySelector("#vySend").onclick=function(){var v=inp.value.trim();if(v){inp.value="";answer(v);}};
inp.addEventListener("keydown",function(e){if(e.key==="Enter"){var v=inp.value.trim();if(v){inp.value="";answer(v);}}});
})();
