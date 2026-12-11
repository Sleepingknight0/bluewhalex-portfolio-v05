import {openMicrophone} from './mic.js';
import {unlockOutput,attachOutput,releaseOutput} from './orb-signal.js';

export async function initGuide({projects,openDossier,showMobile,setPortfolioLanguage}) {
  const topics=await fetch('assets/whalex/topics.json').then(r=>r.json());
  const $=s=>document.querySelector(s);
  const lang=()=>document.documentElement.lang==='th'?'th':'en';
  const t=(en,th)=>lang()==='th'?th:en;
  const VOICE_ENABLED=false;
  const orbButton=$('#wxMic'), box=$('#wxBox'), lab=$('#wxLab'), launcher=$('#wxLaunch');
  const notice=$('#wxNotice'), noticeBtn=$('#wxNoticeBtn');
  const feed=$('#wxFeed'), input=$('#wxInput'), status=$('#wxStatus'), projectDialog=$('#projectDialog');
  const localSetup=['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  let voiceAvailable=localSetup;
  let current='',pending='',resumeChat=false,connected=false,mic=null,starting=false,epoch=0;
  let controller=null,player=null,audioUrl='',chatBusy=false;
  let languageRevision=0;
  let state='idle',session=0;
  const demo=()=>location.hash==='#orb-demo';
  const l10n={
    ask:['Ask WhaleX','ถาม WhaleX'], tag:['Portfolio guide','ผู้ช่วยแนะนำพอร์ต'],
    intro:['Behind the work.','เบื้องหลังผลงาน'],
    introCopy:['Ask about BlueWhaleX’s projects, tools, and experience.','ชวนคุยเรื่องผลงาน เครื่องมือ และประสบการณ์ของ BlueWhaleX'],
    featuredAction:['Ask about this project','ถามเรื่องโปรเจกต์นี้'],
    language:['Language','ภาษา'],
    greeting:['Hi! I can tell you about BlueWhaleX’s projects and work.','สวัสดีครับ อยากรู้จักผลงานหรือประสบการณ์ของ BlueWhaleX ด้านไหนครับ?'],
    suggestions:['Suggestions','คำถามแนะนำ'],
    projects:['Which projects are in use?','มีงานไหนใช้จริงบ้าง?'],
    skills:['Skills & tech stack','ทักษะและเทคโนโลยี'],
    work:['Where do you work?','ตอนนี้ทำงานที่ไหน?'],
    contact:['Contact channels','ช่องทางติดต่อ'],
    design:['Tell me about your design work','เล่าเรื่องงานกราฟิกหน่อย'],
    allProjects:['All projects','ดูผลงานทั้งหมด'],
    send:['Send','ส่ง'],start:['Start voice chat','เริ่มคุยด้วยเสียง'],end:['End voice chat','จบการคุยเสียง'],
    idle:['Tap to talk','แตะลูกกลมเพื่อคุย'],demo:['Tap to hear a sample','แตะเพื่อฟังเสียงตัวอย่าง'],
    setup:['Opening microphone…','กำลังเปิดไมค์…'],listen:['WhaleX is listening','WhaleX กำลังฟังอยู่'],think:['Thinking…','กำลังหาคำตอบ…'],speak:['Speaking · interrupt anytime','กำลังพูด · พูดแทรกได้'],
    compare:['Compare Thai voices','เทียบเสียงไทย'],connect:['Connect OpenRouter','เชื่อมต่อ OpenRouter'],
    samples:['Thai comparison · same script','ฟังเทียบภาษาไทย · ใช้บทพูดเดียวกัน'],
    match:['Hear the same line via OpenRouter','ฟังประโยคเดียวกันผ่าน OpenRouter'],
    voicehint:['Voice uses your microphone and metered cloud audio.','โหมดเสียงใช้ไมค์และส่งเสียงไปยังคลาวด์ที่คิดตามการใช้งาน'],
    next:['View project','เปิดดูโปรเจกต์'],defer:['Keep chatting','คุยต่อ'],
    source:['Source in portfolio','ดูที่มาในพอร์ต'],
    stack:['Tech stack','เทคโนโลยีที่ใช้'],details:['More details','รายละเอียดเพิ่ม'],
    jumpContact:['Go to Contact','ไปส่วนติดต่อ'],copyEmail:['Copy email','คัดลอกอีเมล'],
    noticeState:['Standby · Patch Note','ยังไม่เปิดใช้งาน · ดูบันทึกสถานะ'],
    noticeTrigger:['SYSTEM PATCH NOTE · STANDBY','บันทึกสถานะระบบ · ยังไม่เปิดใช้งาน'],
    noticeAria:['View WhaleX Voice system notice','ดูประกาศสถานะระบบเสียง WhaleX'],
    noticeKicker:['SYSTEM CALL // FLUCTLIGHT CORE','SYSTEM CALL // FLUCTLIGHT CORE'],
    noticeTitle:['NOTIFICATION','ประกาศจากระบบ'],
    noticeModuleLabel:['MODULE','โมดูล'],
    noticeModule:['WhaleX Voice AI','ระบบคุยเสียง WhaleX AI'],
    noticeStatusLabel:['STATUS','สถานะ'],
    noticeStatus:['DISABLED · UNDER REVIEW','ปิดชั่วคราว · กำลังพิจารณา'],
    noticeLead:['Voice interface is not yet activated.','ระบบคุยด้วยเสียงยังไม่เปิดใช้งาน'],
    noticeBody:['Real-time voice conversation on the Fluctlight orb is temporarily disabled while we evaluate whether and how to open public live voice access.','ระบบสนทนาด้วยเสียงตรงลูกกลม AI Development ถูกปิดใช้งานไว้ชั่วคราว ขณะนี้อยู่ระหว่างพิจารณาว่าจะเปิดใช้งานจริงหรือไม่ เพื่อให้ได้คุณภาพเสียง ความเร็ว และความเสถียรที่เหมาะสมที่สุด'],
    noticeLogTitle:['PATCH NOTE // v0.9-STANDBY','PATCH NOTE // v0.9-STANDBY'],
    noticeLog1:['Live voice conversation on the AI Development orb is disabled for now.','ปิดการใช้งานโหมดพูดคุยด้วยเสียงตรงลูกกลม AI Development ชั่วคราว'],
    noticeLog2:['Currently considering whether to launch public voice mode based on latency, voice quality, and stability.','กำลังพิจารณาแนวทางและความเหมาะสมก่อนตัดสินใจเปิดใช้งานจริง'],
    noticeLog3:['Ask WhaleX text portfolio guide remains open and ready to use.','แชตข้อความ Ask WhaleX ยังเปิดใช้งานได้ตามปกติ'],
    noticeOpenChat:['OPEN TEXT CHAT','เปิดแชต Ask WhaleX'],
    noticeAck:['ACKNOWLEDGE','รับทราบ']
  };
  function label(id){return l10n[id][lang()==='th'?1:0];}
  const chatCopy=new WeakMap();
  function setChatText(el,source){
    if(typeof source==='function'){
      chatCopy.set(el,source);
      el.dataset.wxCopy='';
      source=source();
    }else{
      chatCopy.delete(el);
      delete el.dataset.wxCopy;
    }
    el.textContent=source;
  }
  box.querySelectorAll('[data-wx-lang]').forEach(b=>{
    b.addEventListener('click',()=>setPortfolioLanguage(b.dataset.wxLang));
  });
  function updateOrb(){
    if(!VOICE_ENABLED){
      document.body.dataset.wxState='standby';
      orbButton.setAttribute('aria-pressed','false');
      orbButton.setAttribute('aria-label',label('noticeAria'));
      $('#wxMicState').textContent=label('noticeState');
      return;
    }
    document.body.dataset.wxState=state;
    orbButton.setAttribute('aria-pressed',String(state!=='idle'));
    orbButton.setAttribute('aria-label',state!=='idle'?label('end'):label(demo()?'demo':'start'));
    $('#wxMicState').textContent=label(state==='idle'&&demo()?'demo':state);
  }
  function openNotice(){
    stopVoice();
    if(!notice)return;
    if(!notice.open)notice.showModal();
    $('#wxNoticeTitle')?.focus({preventScroll:true});
  }
  notice?.querySelector('.wx-close')?.addEventListener('click',()=>notice.close());
  $('#wxNoticeOk')?.addEventListener('click',()=>notice.close());
  notice?.addEventListener('click',e=>{if(e.target===notice)notice.close();});
  $('#wxNoticeChat')?.addEventListener('click',()=>{notice.close();showChat();});
  noticeBtn?.addEventListener('click',openNotice);
  function setState(next){state=next;updateOrb();}
  function translate(){
    document.querySelectorAll('[data-wx]').forEach(e=>e.textContent=label(e.dataset.wx));
    box.querySelectorAll('[data-wx-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.wxLang===lang())));
    box.querySelectorAll('[data-wx-aria]').forEach(el=>el.setAttribute('aria-label',label(el.dataset.wxAria)));
    box.querySelectorAll('[data-wx-copy]').forEach(el=>{
      const copy=chatCopy.get(el)();
      if(copy!==el.textContent)el.textContent=copy;
    });
    input.placeholder=t('Ask about the portfolio…','ถามเกี่ยวกับพอร์ต…');
    input.setAttribute('aria-label',input.placeholder);
    for(const b of document.querySelectorAll('.wx-close')) b.setAttribute('aria-label',t('Close','ปิด'));
    updateOrb();
    $('#wxLabCloud').hidden=!voiceAvailable;
    document.querySelectorAll('[data-quick]').forEach(el=>el.textContent=label(el.dataset.quick));
  }
  function note(text){status.textContent=text;$('#wxDialogState').textContent=text;}
  async function check(){
    try{
      const response=await fetch('/api/status',{cache:'no-store',signal:AbortSignal.timeout(5000)});
      const availability=await response.json();
      connected=response.ok&&availability.connected===true;
      voiceAvailable=response.ok&&(availability.voice??localSetup)===true;
    }catch{connected=false;voiceAvailable=localSetup;}
    translate();
  }
  const ready=check();window.addEventListener('focus',check);
  new MutationObserver(()=>{
    languageRevision++;
    translate();
  }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const button=(caption,cls,fn)=>{const e=document.createElement('button');e.type='button';e.className=cls;setChatText(e,caption);e.onclick=fn;return e;};
  const starters=$('#wxStarters'), topicsButton=$('#wxTopics');
  function setStarters(open){
    starters.hidden=!open;
    topicsButton.setAttribute('aria-expanded',String(open));
    if(open)feed.scrollTop=0;
  }
  topicsButton.onclick=()=>{
    const opening=starters.hidden;
    setStarters(opening);
    if(opening)starters.querySelector('button').focus({preventScroll:true});
    else feed.scrollTop=feed.scrollHeight;
  };
  function row(text,user=false){
    if(!$('#wxWelcome').hidden||user){
      const movingFocus=starters.contains(document.activeElement);
      $('#wxWelcome').hidden=true;
      topicsButton.hidden=false;
      setStarters(false);
      if(movingFocus)topicsButton.focus({preventScroll:true});
    }
    const message=document.createElement('p');
    message.className='wx-turn'+(user?' user':'');
    setChatText(message,text);
    $('#wxMessages').append(message);
    feed.scrollTop=feed.scrollHeight;
    return message;
  }
  function showChat(){stopVoice();box.showModal();$('#wxChatTitle').focus({preventScroll:true});}
  launcher.onclick=showChat;
  box.querySelector('.wx-close').onclick=()=>box.close();
  box.addEventListener('close',()=>{if(!projectDialog.open)launcher.focus({preventScroll:true});});
  function clearOffer(){pending='';feed.querySelectorAll('.wx-offer').forEach(el=>el.remove());}
  function chooseStarter(id){
    if(chatBusy)return;
    row(label(id),true);
    reply(id);
  }
  const feature=$('#wxFeature');
  const featuredProject='overnight';
  const featuredTitle=()=>topics[featuredProject][lang()][0];
  feature.querySelector('img').src=projects[featuredProject].catalog.thumb.src;
  setChatText($('#wxFeatureTitle'),featuredTitle);
  feature.onclick=()=>{
    if(chatBusy)return;
    row(featuredTitle(),true);
    reply(featuredProject);
    $('#wxMessages .wx-project')?.focus({preventScroll:true});
  };
  function suggestStarters(){
    clearOffer();
    const group=document.createElement('div');
    group.className='wx-offer';
    group.setAttribute('role','group');
    group.dataset.wxAria='suggestions';
    group.setAttribute('aria-label',label('suggestions'));
    [...starters.querySelectorAll('[data-quick]')].slice(0,3).forEach(starter=>{
      const id=starter.dataset.quick;
      group.append(button(()=>label(id),'wx-choice',()=>chooseStarter(id)));
    });
    $('#wxMessages').append(group);
    feed.scrollTop=feed.scrollHeight;
  }
  function offer(id){
    clearOffer();pending=id;
    const group=document.createElement('div');group.className='wx-offer';
    const card=button('','wx-project',()=>view(id));
    const copy=document.createElement('span');
    const action=document.createElement('small');
    const name=document.createElement('strong');
    setChatText(action,()=>label('next'));
    setChatText(name,()=>topics[id][lang()][0]);
    copy.append(action,name);
    card.append(copy);
    const image=document.createElement('img');
    image.src=(projects[id].catalog?.thumb||projects[id].gallery[0]).src;image.alt='';image.width=62;image.height=46;
    card.prepend(image);
    const actions=document.createElement('div');actions.className='wx-offer-actions';
    actions.append(
      button(()=>label('stack'),'wx-choice',()=>{row(label('stack'),true);reply('stack');}),
      button(()=>label('details'),'wx-choice',()=>{row(label('details'),true);reply('details');}),
      button(()=>label('defer'),'wx-link',clearOffer)
    );
    group.append(card,actions);
    $('#wxMessages').append(group);feed.scrollTop=feed.scrollHeight;
  }
  function renderContactActions(){
    const wrap=document.createElement('div');wrap.className='wx-contact-actions wx-offer';
    const jump=button(()=>label('jumpContact'),'wx-choice',()=>{
      if(box.open)box.close();
      $('#uplink')?.scrollIntoView({behavior:'smooth'});
    });
    const copy=button(()=>label('copyEmail'),'wx-choice',async()=>{
      try{
        await navigator.clipboard.writeText('bwcodex@gmail.com');
        setChatText(copy,()=>t('Copied bwcodex@gmail.com','คัดลอก bwcodex@gmail.com แล้ว'));
      }catch{
        setChatText(copy,'bwcodex@gmail.com');
      }
    });
    wrap.append(jump,copy);
    $('#wxMessages').append(wrap);
  }
  function view(id,mobile=false){
    if(!projects[id])return;
    clearOffer();current=id;
    if(box.open){resumeChat=true;box.close();}
    if(!projectDialog.open||location.hash!=='#project/'+id)openDossier(id,launcher);
    if(mobile)showMobile();
    $('#wxDialogBar').hidden=!mic;
  }
  projectDialog.addEventListener('close',()=>{if(resumeChat){resumeChat=false;box.showModal();input.focus({preventScroll:true});}});
  function appendSource(source){
    const link=document.createElement('a');
    link.className='wx-source';
    link.href=source;
    link.addEventListener('click',()=>box.close());
    setChatText(link,()=>label('source'));
    $('#wxMessages').append(link);
  }
  function reply(id,spoken=false,answerLang=lang()){
    if(typeof id!=='string')id='unknown';
    const revision=languageRevision;
    const responseLang=()=>languageRevision===revision?answerLang:lang();
    if(id==='stack'||id==='details'){
      id=current&&topics[current]?.[id]?current+'.'+id:id==='stack'?'skills':'allProjects';
    }
    if(id==='dismiss'){
      clearOffer();
      row(()=>topics.dismiss[responseLang()][1]);
      if(spoken){note(topics.dismiss[responseLang()][1]);return speak('dismiss',responseLang());}
      return;
    }
    if(id==='confirm'){
      if(!pending)return reply('unknown',spoken,answerLang);
      const target=pending;view(target);id=target;
    }else if(id==='mobile'){
      if(current!=='overnight')id='missing';
      else view(current,true);
    }else{
      clearOffer();
      const project=topics[id.split('.')[0]]?.project;
      if(project)current=project;
    }
    const [topic,facet]=id.split('.');
    const data=Object.hasOwn(topics,topic)?topics[topic]:topics.unknown;
    const answer=()=>facet&&data[facet]?data[facet][responseLang()]:data[responseLang()][1];
    row(answer);
    if(data.source)appendSource(data.source);
    if(!spoken&&(data===topics.unknown||id==='missing'))suggestStarters();
    if(data.project&&!projectDialog.open)offer(data.project);
    if(data.action==='contact')renderContactActions();
    const suggestions=id==='allProjects'
      ? Object.keys(projects)
      : ['projects','parkingCompare'].includes(id)?['overnight','parking','allProjects']:[];
    for(const key of suggestions){
      const title=()=>topics[key][lang()][0];
      $('#wxMessages').append(button(title,'wx-choice wx-offer',()=>{row(title(),true);reply(key);}));
    }
    feed.scrollTop=feed.scrollHeight;
    if(spoken){note(answer()+(pending?' '+t('Open this project?','เปิดดูโปรเจกต์นี้ไหมครับ?'):''));return speak(id,responseLang());}
  }
  const aliases={
    f1RaceDay:/^(?:f1 broadcast rehearsal|f1 race day(?: full)?|monaco 2024|podium studio|โปรเจกต์\s*(?:obs|f1)|ระบบซ้อมถ่ายทอดสด(?:\s*f1)?)[?？]?$/i,
    name:/^(?:เจ้าของ\s*(?:เว็บ(?:ไซต์)?(?:นี้)?|พอร์ต(?:โฟลิโอ)?|portfolio|(?:bluewhalex|whalex))\s*(?:มี)?ชื่อ(?:จริง|เต็ม)?(?:ว่า)?(?:อะไร|อะไรเหรอ|อะไรนะ|ใคร)|ใคร(?:เป็นเจ้าของ|ทำ|สร้าง)(?:เว็บ(?:นี้)?|พอร์ต(?:นี้)?|portfolio)|(?:ชื่อจริง|ชื่อเต็ม)(?:ของ)?\s*(?:bluewhalex|เจ้าของ(?:เว็บ|พอร์ต))?(?:คือ|ชื่อว่า)?(?:อะไร)?|(?:what(?: is|'s) (?:the (?:website|site|portfolio) owner(?:'s|’s) (?:full |real )?name|(?:bluewhalex|kittiphum)(?:'s|’s) (?:full |real )?name)|who (?:owns|built|made) (?:this|the) (?:site|website|portfolio)))(?:\s*(?:ครับ|คะ|ค่ะ))?[?？.]*$/iu,
    overnight:/^(?:overnight parking(?: log)?|nacc overnight parking log|บันทึกรถจอดค้างคืน|รถจอดค้างคืน|ระบบรถจอดค้างคืน)[?？]?$/i,
    parking:/^(?:parking requests?|parking allocation|nacc official-letter parking.*|จัดสรรที่จอด|ระบบขอจัดสรรที่จอด|ระบบขอและจัดที่จอดรถ.*)[?？]?$/i,
    starlink:/^(?:starlink|starlink mission control.*)$/i,
    chessVision:/^(?:chess ?vision.*|ผู้ช่วยวิเคราะห์หมากรุก.*)$/i,
    aiCliLauncher:/^(?:ai cli launcher|universal ai cli launcher)$/i,
    aiRcMissionControl:/^(?:ai[- ]rc mission control)$/i,
    about:/^(?:who are you|about(?: bluewhalex)?|แนะนำตัว|คุณคือใคร|เกี่ยวกับ bluewhalex)[?？]?$/i,
    skills:/^(?:skills?(?: & tech stack)?|tech stack|เทคโนโลยี|ทักษะ(?:และเทคโนโลยี)?)[?？]?$/i,
    career:/^(?:career|flight log|experience|ประวัติ|ประสบการณ์ทำงาน)[?？]?$/i,
    contact:/^(?:contact(?: channels)?|email|github|ติดต่อ|ช่องทางติดต่อ|อีเมล)[?？]?$/i,
    ai:/^(?:ai development|การพัฒนา ai|งาน ai)$/i,
    allProjects:/^(?:all(?: 7)? projects|list projects|ผลงานทั้งหมด.*|ดูผลงานทั้งหมด.*)$/i,
    stack:/^(?:tech stack|what tech|stack|เทคโนโลยีที่ใช้|ใช้อะไรทำ|สแตก)[?？]?$/i,
    details:/^(?:more details|details|tell me more|รายละเอียดเพิ่ม|เล่าเพิ่ม|รายละเอียด)[?？]?$/i,
    work:/^(?:work history|where do you work|ทำงานที่ไหน|งานปัจจุบัน|ประวัติการทำงาน)[?？]?$/i,
    projects:/^(?:projects|which projects are in use|มีงานอะไรบ้าง|มีงานที่ใช้จริงไหม|ระบบจอดรถ|มีโปรเจกต์อะไรบ้าง)[?？]?$/i,
    design:/^(?:graphic design|กราฟิก|กราฟิกดีไซน์)[?？]?$/i,
    mobile:/^(?:mobile|mobile view|หน้ามือถือ|ขอดูหน้ามือถือ)[?？]?$/i,
    confirm:/^(?:yes|open it|view project|ดูเลย|เปิดเลย|เปิดดูโปรเจกต์|ตกลง)[?？]?$/i,
    dismiss:/^(?:no|keep chatting|คุยต่อ|ไว้ก่อน|ไม่เป็นไร)[?？]?$/i
  };
  async function api(path,body,signal){
    const wav=body instanceof Blob;
    const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':wav?'audio/wav':'application/json'},body:wav?body:JSON.stringify(body),signal});
    if(!r.ok){
      const detail=await r.json().catch(()=>null);
      const error=new Error(String(r.status));
      error.code=detail?.error;
      throw error;
    }
    return r;
  }
  function errorText(e){
    if(e.message==='401'&&localSetup)return t('Connect OpenRouter first.','กรุณาเชื่อมต่อ OpenRouter ก่อน');
    if(e.message==='402')return t('OpenRouter credits are required for this request.','คำขอนี้ต้องมีเครดิต OpenRouter');
    if(e.code==='free_quota')return t('The free chat quota is full. Suggested questions still work.','โควตาแชตฟรีเต็มแล้ว แต่ยังใช้คำถามแนะนำได้');
    if(e.message==='429')return t('Too many requests. Try again shortly or use a suggested question.','มีคำขอมากเกินไป ลองใหม่สักครู่หรือใช้คำถามแนะนำ');
    return t('Cloud audio or routing is unavailable. Try again or use a suggested question.','คลาวด์ยังไม่พร้อม ลองอีกครั้งหรือเลือกคำถามแนะนำ');
  }
  function previewTopic(q){
    return Object.keys(aliases).find(k=>aliases[k].test(q.trim()))||
      Object.keys(topics).find(k=>k!=='sample'&&k!=='dismiss'&&['en','th'].some(l=>topics[k][l][0].toLowerCase()===q.trim().toLowerCase()));
  }
  async function ask(q,spoken=false,signal){
    const questionLang=()=>!spoken&&/\p{Script=Thai}/u.test(q)?'th':lang();
    if(!spoken&&/^(?:hi|hello|hey|สวัสดี(?:ครับ|ค่ะ|คะ)?|หวัดดี)[!.?！。？]*$/iu.test(q.trim())){
      row(q,true);
      const revision=languageRevision;
      row(()=>l10n.greeting[(revision===languageRevision?questionLang():lang())==='th'?1:0]);
      suggestStarters();
      return;
    }
    if(signal?.aborted)return;
    row(q,true);
    const fallback=previewTopic(q);
    if(fallback==='name')return reply(fallback,spoken,questionLang());
    await ready;
    if(signal?.aborted)return;
    let id;
    if(!connected){
      if(fallback)return reply(fallback,spoken,questionLang());
      row(()=>errorText(new Error('401')));suggestStarters();return;
    }else{
      let data;
      const indicator=$('#wxPending');
      if(!spoken){
        setChatText(indicator,()=>t('WhaleX is replying…','WhaleX กำลังตอบ…'));
        indicator.hidden=false;feed.scrollTop=feed.scrollHeight;
      }
      try{data=await (await api('route',{question:q,current,pending:!!pending,voice:spoken,lang:questionLang()},signal)).json();}
      catch(e){
        if(!spoken&&fallback&&['402','429','503','504'].includes(e.message))return reply(fallback,false,questionLang());
        throw e;
      }
      finally{if(!spoken)indicator.hidden=true;}
      if(signal?.aborted)return;
      id=data.topic;
    }
    return reply(id,spoken,questionLang());
  }
  $('#wxForm').onsubmit=async e=>{e.preventDefault();const q=input.value.trim();if(!q||chatBusy)return;
    input.value='';chatBusy=true;$('#wxSend').disabled=true;
    try{await ask(q);}catch(e){row(()=>errorText(e));suggestStarters();}finally{chatBusy=false;$('#wxSend').disabled=false;input.focus();}};
  starters.querySelectorAll('[data-quick]').forEach(b=>b.onclick=()=>chooseStarter(b.dataset.quick));
  function cancelTurn(){
    epoch++;controller?.abort();controller=null;
    mic?.setSpeaking?.(false);
    if(player){player.onended=null;player.pause();player=null;}
    releaseOutput();
    if(audioUrl){URL.revokeObjectURL(audioUrl);audioUrl='';}
  }
  async function playBlob(blob,token,ended,reactive=false){
    if(token!==epoch)return;
    audioUrl=URL.createObjectURL(blob);const audio=new Audio(audioUrl);player=audio;
    if(reactive){
      attachOutput(audio);
      audio.onplaying=()=>{if(token===epoch){mic?.setSpeaking?.(true);setState('speak');}};
      audio.onerror=()=>{if(token===epoch){mic?.setSpeaking?.(false);stopVoice(errorText(new Error('audio')));}};
    }
    audio.onended=()=>{if(token===epoch){cancelTurn();ended?.();}};
    await audio.play();
  }
  async function speak(topic,answerLang=lang()){
    const token=epoch;
    if(!controller)controller=new AbortController();
    const r=await api('speech',{topic,lang:answerLang,provider:'google',offer:!!pending,current:current||null},controller?.signal);
    const blob=await r.blob();if(token!==epoch)return;
    await playBlob(blob,token,()=>{if(mic&&state!=='idle')setState('listen');},true);
  }
  function stopVoice(message=''){
    session++;starting=false;cancelTurn();if(mic){mic();mic=null;}
    document.body.classList.remove('wx-listening');$('#wxDialogBar').hidden=true;
    setState('idle');note(message);translate();
  }
  async function startVoice(){
    if(!VOICE_ENABLED){openNotice();return;}
    if(state!=='idle'){stopVoice();return;}
    if(!demo()&&!voiceAvailable){
      note(t('Live voice is available in the local preview. You can use Ask WhaleX here.','คุยเสียงสดได้ในพรีวิวบนเครื่อง ลองใช้แชต WhaleX บนหน้านี้ได้ครับ'));return;
    }
    if(!demo()&&(!navigator.mediaDevices?.getUserMedia||!window.AudioContext)){
      note(t('This browser does not support the voice microphone. Open in Chrome or Safari, or use Ask WhaleX.',
             'เบราว์เซอร์นี้ไม่รองรับไมค์สำหรับโหมดเสียง ลองเปิดใน Chrome หรือ Safari หรือใช้แชต WhaleX'));return;
    }
    const ticket=++session;
    starting=true;cancelTurn();unlockOutput();note('');
    $('#wxVoiceConnect').hidden=true;
    setState(demo()?'think':'setup');
    try{
      if(demo()){
        controller=new AbortController();
        const token=epoch;
        const r=await fetch('assets/whalex/google-translate-th.mp3',{signal:controller.signal});
        if(!r.ok)throw new Error('sample');
        const blob=await r.blob();
        if(ticket!==session)return;
        await playBlob(blob,token,()=>stopVoice(),true);
        return;
      }
      await ready;await check();
      if(ticket!==session)return;
      if(!connected){
        stopVoice(errorText(new Error('401')));$('#wxVoiceConnect').hidden=!localSetup;return;
      }
      note(t('Allow microphone access to begin.','อนุญาตไมค์เพื่อเริ่มสนทนา'));
      const close=await openMicrophone(()=>{
        if(ticket!==session)return;
        cancelTurn();controller=new AbortController();setState('listen');note('');
      },async blob=>{
        if(ticket!==session)return;
        const token=epoch,signal=controller?.signal;
        try{
          setState('think');
          const {text}=await (await api('listen',blob,signal)).json();
          if(token!==epoch)return;
          if(text){note(text);await ask(text,true,signal);}
          if(token===epoch&&!player)setState('listen');
        }catch(e){if(token===epoch)stopVoice(errorText(e));}
      },()=>{if(ticket===session)stopVoice();},()=>{
        if(ticket===session&&state==='listen')note(t('Heard a brief tap — keep speaking normally.','เสียงสั้นเกินไป พูดต่อได้เลยครับ'));
      });
      if(ticket!==session){close();return;}
      mic=close;starting=false;document.body.classList.add('wx-listening');
      setState('listen');note('');translate();
    }catch{
      if(ticket===session)stopVoice(demo()?errorText(new Error('audio')):t('Microphone unavailable. Check browser permission or use chat.','เปิดไมค์ไม่ได้ ตรวจสิทธิ์ไมค์ของเบราว์เซอร์ หรือใช้แชตข้อความ'));
    }
  }
  $('#wxMic').onclick=startVoice;$('#wxDialogStop').onclick=()=>stopVoice();
  window.addEventListener('pagehide',()=>stopVoice());
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(mic||starting))stopVoice();});
  lab.querySelector('.wx-close').onclick=()=>lab.close();
  const samples=[...lab.querySelectorAll('audio')];
  samples.forEach(el=>el.addEventListener('play',()=>{cancelTurn();samples.filter(a=>a!==el).forEach(a=>a.pause());}));
  lab.addEventListener('close',()=>{samples.forEach(a=>a.pause());cancelTurn();});
  for(const b of lab.querySelectorAll('[data-voice]'))b.onclick=async()=>{
    cancelTurn();samples.forEach(a=>a.pause());const token=epoch;
    if(!connected){$('#wxLabState').textContent=errorText(new Error('401'));$('#wxLabConnect').hidden=!localSetup;return;}
    controller=new AbortController();
    try{const r=await api('speech',{topic:'sample',lang:'th',provider:b.dataset.voice},controller.signal);
      const blob=await r.blob();if(token!==epoch)return;
      $('#wxLabState').textContent=topics.sample.th[1];await playBlob(blob,token);
    }catch(e){if(token===epoch)$('#wxLabState').textContent=errorText(e);}
  };
  translate();
  document.body.classList.add('wx-ready');
  function showPreviewRoute(){
    updateOrb();
    const samplesRoute=location.hash==='#voice-samples';
    if(!samplesRoute&&lab.open)lab.close();
    const mobileChat=window.matchMedia('(max-width: 600px), (pointer: coarse)').matches;
    if(location.hash==='#ask-whalex'&&!mobileChat&&!box.open&&!projectDialog.open)showChat();
    if(!samplesRoute&&!demo())return;
    if(mic||starting)stopVoice();
    $('#reserved').scrollIntoView({behavior:'instant'});
    if(samplesRoute&&!lab.open)lab.showModal();
  }
  window.addEventListener('hashchange',()=>{
    if(starting&&!mic)stopVoice();
    showPreviewRoute();
  });
  if(document.body.classList.contains('ready'))showPreviewRoute();
  else{
    const boot=new MutationObserver(()=>{
      if(document.body.classList.contains('ready')){boot.disconnect();showPreviewRoute();}
    });
    boot.observe(document.body,{attributes:true,attributeFilter:['class']});
  }
}
