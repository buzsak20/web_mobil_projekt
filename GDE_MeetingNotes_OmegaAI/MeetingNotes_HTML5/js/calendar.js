/* W01 – naptár, a hitelesített MeetingNotes API-ra építve. */
(function (root, factory) {
  const calendar = factory();
  if (typeof module === 'object' && module.exports) module.exports = calendar;
  else root.MeetingCalendar = calendar;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+n, 12);
  const weekStart = d => addDays(day(d), -((d.getDay()+6)%7));
  function parseStart(value) {
    if (typeof value !== 'string') return null;
    // Régi webes feltöltések helyi időpontot, a mobil ISO offsetet küld.
    const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})?$/.exec(value.trim());
    if (!m) return null;
    const [y,mo,d,h,min,s] = m.slice(1,7).map(v=>Number(v||0));
    const check = new Date(Date.UTC(y,mo-1,d,h,min,s));
    if (y<1000 || check.getUTCFullYear()!==y || check.getUTCMonth()!==mo-1 ||
        check.getUTCDate()!==d || h>23 || min>59 || s>59) return null;
    const parsed = new Date(value.trim().replace(' ','T'));
    if (!Number.isFinite(parsed.getTime())) return null;
    // A DST miatt nem létező helyi időpont ne csússzon át másik órára.
    if (!m[7] && (parsed.getFullYear()!==y || parsed.getMonth()!==mo-1 ||
        parsed.getDate()!==d || parsed.getHours()!==h || parsed.getMinutes()!==min)) return null;
    return parsed;
  }
  function datesFor(anchor, mode) {
    if (mode==='week') return Array.from({length:7},(_,i)=>addDays(weekStart(anchor),i));
    const first = new Date(anchor.getFullYear(),anchor.getMonth(),1,12);
    const last = new Date(anchor.getFullYear(),anchor.getMonth()+1,0,12);
    const count = Math.ceil((((first.getDay()+6)%7)+last.getDate())/7)*7;
    return Array.from({length:count},(_,i)=>addDays(weekStart(first),i));
  }
  function move(anchor, mode, delta) {
    return mode==='week' ? addDays(anchor,7*delta) :
      new Date(anchor.getFullYear(),anchor.getMonth()+delta,1,12);
  }
  async function loadMeetings(api, signal, concurrency=5) {
    const entries = await api('/meetings',{signal});
    if (!Array.isArray(entries)) throw new Error('A szerver nem megbeszéléslistát adott vissza.');
    const own = [...new Map(entries.filter(e=>e && /^[a-f0-9]{32}$/i.test(e.id)).map(e=>[e.id,e])).values()];
    const meetings=[], unavailable=[]; let next=0;
    async function worker() {
      while (next<own.length && !signal?.aborted) {
        const row = own[next++];
        try {
          const detail = await api('/meetings/'+encodeURIComponent(row.id),{signal});
          if (!detail || detail.id!==row.id) throw new Error('Érvénytelen részletválasz.');
          const start = parseStart(detail.started_at);
          const item = {id:row.id,title:detail.title||row.title||row.id,start,status:detail.status||'unknown'};
          if(start) meetings.push(item);
          else unavailable.push({...item,reason:'Hiányzó vagy érvénytelen kezdési időpont'});
        } catch(err) {
          if(signal?.aborted || err.status===401) throw err;
          if(err.status===403) continue;
          unavailable.push({id:row.id,title:row.title||row.id,reason:err.status===404?'A részletek nem érhetők el':'Sikertelen részletlekérés'});
        }
      }
    }
    await Promise.all(Array.from({length:Math.min(concurrency,own.length)},worker));
    meetings.sort((a,b)=>a.start-b.start || a.title.localeCompare(b.title,'hu'));
    return {meetings,unavailable,limited:entries.length>=200};
  }
  const labels={queued:'Sorban áll',running:'Feldolgozás',completed:'Elkészült',failed:'Hiba',canceled:'Megszakítva',interrupted:'Megszakadt',cancel_requested:'Megszakítás folyamatban'};
  function mount({element,api,openJob,isAuthenticated}) {
    const $=id=>element.querySelector('#'+id);
    const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
    let anchor=day(new Date()), selected=dayKey(anchor), mode='month', data=null, generation=0, controller=null, loading=false, error='';
    const formatDate=d=>d.toLocaleDateString('hu-HU',{year:'numeric',month:'long',day:'numeric'});
    const formatTime=d=>d.toLocaleTimeString('hu-HU',{hour:'2-digit',minute:'2-digit'});
    const statusBadge=item=>make('span',labels[item.status]||'Ismeretlen','calendar-status calendar-status-'+(Object.hasOwn(labels,item.status)?item.status:'unknown'));
    function render() {
      const dates=datesFor(anchor,mode), today=dayKey(new Date());
      $('calendarPeriod').textContent=mode==='month'?anchor.toLocaleDateString('hu-HU',{year:'numeric',month:'long'}):formatDate(dates[0])+' – '+formatDate(dates[6]);
      $('calendarMonth').setAttribute('aria-pressed',String(mode==='month'));
      $('calendarWeek').setAttribute('aria-pressed',String(mode==='week'));
      $('calendarMessage').textContent=loading?'Megbeszélések betöltése…':error||(!data?'':data.limited?'A szerver legfeljebb 200 legutóbbi rekordot ad vissza.':'');
      $('calendarRefresh').disabled=loading;
      const grid=$('calendarGrid');grid.replaceChildren();
      for(const weekday of ['Hétfő','Kedd','Szerda','Csütörtök','Péntek','Szombat','Vasárnap'])grid.append(make('div',weekday,'calendar-weekday'));
      for(const d of dates) {
        const key=dayKey(d), items=(data?.meetings||[]).filter(e=>dayKey(e.start)===key);
        const cell=make('div',null,'calendar-cell'+(mode==='month'&&d.getMonth()!==anchor.getMonth()?' calendar-other':'')+(key===today?' calendar-today':'')+(key===selected?' calendar-selected':''));
        const button=make('button',String(d.getDate()),'calendar-day');button.type='button';
        button.setAttribute('aria-label',formatDate(d)+', '+items.length+' megbeszélés');
        button.setAttribute('aria-pressed',String(key===selected));if(key===today)button.setAttribute('aria-current','date');
        button.onclick=()=>{selected=key;render();$('calendarSelectedTitle').focus();};cell.append(button);
        for(const item of items) {
          const event=make('button',null,'calendar-event');event.type='button';
          event.append(make('strong',formatTime(item.start)+' '+item.title),statusBadge(item));
          event.onclick=()=>openJob(item.id);cell.append(event);
        }
        grid.append(cell);
      }
      const list=$('calendarSelected');list.replaceChildren();
      const selectedDate=dates.find(d=>dayKey(d)===selected);
      $('calendarSelectedTitle').textContent=selectedDate?formatDate(selectedDate):'Kiválasztott nap';
      const items=(data?.meetings||[]).filter(e=>dayKey(e.start)===selected);
      if(!items.length)list.append(make('p',loading?'Betöltés…':error?'Az adatok nem érhetők el.':'Erre a napra nincs megbeszélés.','calendar-empty'));
      for(const item of items) {
        const line=make('button',null,'calendar-list-item');line.type='button';
        line.append(make('strong',formatTime(item.start)+' – '+item.title),statusBadge(item));
        line.onclick=()=>openJob(item.id);list.append(line);
      }
      const missing=$('calendarUnavailable');missing.replaceChildren();
      if(data?.unavailable.length) {
        missing.append(make('h3','Naptárba nem helyezhető megbeszélések'));
        for(const item of data.unavailable)missing.append(make('p',item.title+' – '+item.reason));
      }
    }
    async function refresh() {
      if(!isAuthenticated())return;
      controller?.abort(); controller=new AbortController();
      const token=++generation,signal=controller.signal;
      loading=true;error='';data=null;render();
      try {
        const result=await loadMeetings(api,signal);
        if(token===generation&&isAuthenticated())data=result;
      } catch(e) {
        if(token===generation&&!signal.aborted){error='A naptár betöltése sikertelen. Próbáld újra. '+(e.message||'');}
      } finally {
        if(token===generation){loading=false;render();}
      }
    }
    function reset() {
      generation++;controller?.abort();controller=null;data=null;loading=false;error='';
      anchor=day(new Date());selected=dayKey(anchor);mode='month';render();
    }
    function navigate(delta) {
      anchor=move(anchor,mode,delta);selected=dayKey(mode==='week'?weekStart(anchor):anchor);render();
    }
    $('calendarPrev').onclick=()=>navigate(-1);$('calendarNext').onclick=()=>navigate(1);
    $('calendarToday').onclick=()=>{anchor=day(new Date());selected=dayKey(anchor);render();};
    $('calendarMonth').onclick=()=>{mode='month';render();};
    $('calendarWeek').onclick=()=>{mode='week';anchor=parseStart(selected+'T12:00')||anchor;render();};
    $('calendarRefresh').onclick=refresh;
    reset();return {refresh,reset};
  }
  return {parseStart,dayKey,datesFor,move,loadMeetings,mount};
});
