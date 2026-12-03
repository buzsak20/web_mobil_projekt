const { chromium, request } = require('playwright');
const assert = require('node:assert/strict');
const api = 'http://127.0.0.1:5200/api';
const password = 'IntegrationTest-2026!';
function wav() {
  const b=Buffer.alloc(44+3200);
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22);
  b.writeUInt32LE(16000,24); b.writeUInt32LE(32000,28);
  b.writeUInt16LE(2,32); b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(3200,40);
  return b;
}
async function session(email) {
  const ctx=await request.newContext();
  const csrf=async()=> (await (await ctx.get(api+'/auth/csrf')).json()).csrfToken;
  const login=await ctx.post(api+'/auth/login',{headers:{'X-CSRF-TOKEN':await csrf()},data:{email,password}});
  assert.equal(login.status(),200,await login.text());
  const token=await csrf();
  return {ctx,token};
}
async function seed(s,title,date) {
  let res;
  for(let attempt=0;attempt<15;attempt++){
    res=await s.ctx.post(api+'/meetings',{headers:{'X-CSRF-TOKEN':s.token},multipart:{
    audio:{name:'integration.wav',mimeType:'audio/wav',buffer:wav()},title,startedAt:date,diarize:'false',summarize:'false'
    }});
    if(res.status()!==429)break;
    await new Promise(r=>setTimeout(r,1000));
  }
  assert.equal(res.status(),202,await res.text());
  const {id}=await res.json();
  assert.match(id,/^[a-f0-9]{32}$/);
  const detail=await s.ctx.get(api+'/meetings/'+id);
  assert.equal(detail.status(),200,await detail.text());
  const body=await detail.json();
  assert.equal(body.started_at,date);assert.equal(body.title,title);assert.equal(body.bytes,wav().length);
  return id;
}
(async()=>{
 let browser,one,two,anon;
 try {
  anon=await request.newContext();
  assert.equal((await anon.get(api+'/meetings')).status(),401);
  one=await session('one@example.test');two=await session('two@example.test');
  const a=await seed(one,'W01 own meeting','2026-12-03T09:00:00+01:00');
  const ids=[a];
  for (const day of [1,2,4,5,6]) ids.push(await seed(one,'W01 date '+day,'2026-12-0'+day+'T10:00:00+01:00'));
  ids.push(await seed(one,'W01 timezone boundary','2026-12-31T23:30:00Z'));
  ids.push(await seed(one,'W01 bad date','invalid'));
  const c=await seed(two,'W01 other account','2026-12-03T11:00:00+01:00');
  assert.deepEqual(new Set((await (await one.ctx.get(api+'/meetings')).json()).map(x=>x.id)),new Set(ids));
  assert.equal((await one.ctx.get(api+'/meetings/'+c)).status(),404);
  assert.equal((await two.ctx.get(api+'/meetings/'+a)).status(),404);
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({timezoneId:'Europe/Budapest',viewport:{width:1440,height:1000}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00+01:00'));
  await page.goto('http://127.0.0.1:5500/');
  const login=async email=>{
    await page.locator('#loginBackdrop').waitFor({state:'visible'});
    await page.locator('#loginEmail').fill(email);
    await page.locator('#loginPassword').fill(password);
    await page.locator('#loginButton').click();
    await page.locator('#loginBackdrop').waitFor({state:'hidden'});
  };
  await login('one@example.test');
  await page.locator('[data-nav=calendar]').click();
  await page.locator('.calendar-event').filter({hasText:'W01 own meeting'}).waitFor();
  assert.equal(await page.locator('.calendar-cell:not(.calendar-other) .calendar-event').count(),6);
  assert.match(await page.locator('.calendar-event').filter({hasText:'W01 own meeting'}).textContent(),/09:00/);
  assert.equal(await page.locator('.calendar-event').filter({hasText:'W01 other account'}).count(),0);
  assert.equal(await page.locator('.calendar-today').count(),1);
  assert.match(await page.locator('#calendarUnavailable').textContent(),/W01 bad date/);
  await page.locator('#calendarNext').click();
  assert.match(await page.locator('#calendarPeriod').textContent(),/2027/);
  const boundary=page.locator('.calendar-event').filter({hasText:'W01 timezone boundary'});
  assert.match(await boundary.textContent(),/00:30/);
  assert.match(await boundary.locator('..').locator('.calendar-day').getAttribute('aria-label'),/2027.*január.*1/);
  await page.locator('#calendarPrev').click();
  await page.locator('#calendarToday').click();
  await page.locator('#calendarWeek').click();
  assert.equal(await page.locator('.calendar-cell').count(),7);
  assert.equal(await page.locator('.calendar-cell:not(.calendar-other) .calendar-event').count(),6);
  await page.locator('#calendarMonth').click();
  const statusRequest=page.waitForResponse(r=>r.url()===api+'/meetings/'+a && r.status()===200);
  await page.locator('.calendar-event').filter({hasText:'W01 own meeting'}).click();
  await statusRequest;
  await page.locator('[data-view=results].is-visible').waitFor();
  await page.locator('[data-nav=calendar]').click();
  await page.locator('.calendar-event').first().waitFor();
  await page.context().setOffline(true);
  await page.locator('#calendarRefresh').click();
  await page.getByText('A naptár betöltése sikertelen.',{exact:false}).waitFor();
  assert.equal(await page.locator('.calendar-event').count(),0);
  await page.context().setOffline(false);
  await page.locator('#calendarRefresh').click();
  await page.locator('.calendar-event').filter({hasText:'W01 own meeting'}).waitFor();
  assert.equal(await page.locator('.calendar-cell:not(.calendar-other) .calendar-event').count(),6);
  await page.locator('#logoutBtn').click();
  await page.locator('#loginBackdrop').waitFor({state:'visible'});
  assert.equal(await page.locator('.calendar-event').count(),0);
  await login('two@example.test');
  await page.locator('[data-nav=calendar]').click();
  await page.locator('.calendar-event').filter({hasText:'W01 other account'}).waitFor();
  assert.equal(await page.locator('.calendar-event').count(),1);
  assert.deepEqual(errors,[]);
  console.log('PASS W01: real login/cookies/CSRF, actual multipart upload, SQLite ownership, real OmegaAI details, six distinct dates, month/week, UTC year boundary, invalid date, network loss/recovery, event details, logout, second account isolation.');
 }finally{
   await browser?.close();await one?.ctx.dispose();await two?.ctx.dispose();await anon?.dispose();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
