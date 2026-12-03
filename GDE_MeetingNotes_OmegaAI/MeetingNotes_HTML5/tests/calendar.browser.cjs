// Real Chromium UI with a simulated API; does not replace live backend testing.
const {chromium}=require('playwright'), fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'), http=require('node:http');
(async()=>{
 const root=path.resolve(__dirname,'..'); const server=http.createServer((req,res)=>{
   const file=path.join(root,req.url.split('?')[0]==='/'?'index.html':req.url.split('?')[0]);
   if(!file.startsWith(root)||!fs.existsSync(file)){res.writeHead(404).end();return;}
   const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream';
   res.writeHead(200,{'Content-Type':mime});res.end(fs.readFileSync(file));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({timezoneId:'Europe/Budapest',viewport:{width:1440,height:1000}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let account='one',offline=false, requests=[];
 const id=n=>n.toString(16).padStart(32,'0');
 const list=()=>Array.from({length:account==='one'?7:1},(_,i)=>({id:id(account==='one'?i+1:99),title:account==='one'?'Saját '+(i+1):'Második fiók',time:'2000-01-01'}));
 await page.route('http://127.0.0.1:5200/api/**',async route=>{
  const url=new URL(route.request().url()),p=url.pathname.replace('/api','');requests.push(p);
  let body={},status=200;
  if(p==='/auth/me'||p==='/auth/login')body={email:account+'@example.test',client:account};
  else if(p==='/auth/csrf')body={csrfToken:'test'};
  else if(p==='/meetings'){body=list();if(offline)status=503;}
  else if(/^\/meetings\/[a-f0-9]{32}$/.test(p)){
   const n=parseInt(p.split('/').at(-1),16);
   body={id:id(n),title:n===99?'Második fiók':n===1?'<img src=x onerror=alert(1)>':'Saját '+n,started_at:n===7?'invalid':`2026-12-0${n===99?2:n}T08:00+01:00`,status:'completed',progress:100};
  }
  else if(p==='/people')body=[];
  await route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':`http://127.0.0.1:${server.address().port}`,'access-control-allow-credentials':'true','access-control-allow-headers':'content-type,x-csrf-token','access-control-allow-methods':'GET,POST,OPTIONS'},body:JSON.stringify(body)});
 });
 await page.clock.setFixedTime(new Date('2026-12-03T10:00:00+01:00'));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 await page.locator('#loginBackdrop').waitFor({state:'hidden'});
 await page.locator('[data-nav=calendar]').click();
 await page.locator('.calendar-event').first().waitFor();
 assert.equal(await page.locator('.calendar-event').count(),6);
 assert.equal(await page.locator('.calendar-event img').count(),0);
 assert.ok((await page.locator('#calendarUnavailable').textContent()).includes('érvénytelen'));
 await page.locator('#calendarNext').click();
 assert.match(await page.locator('#calendarPeriod').textContent(),/2027/);
 await page.locator('#calendarToday').click();
 await page.locator('#calendarWeek').click();
 assert.equal(await page.locator('.calendar-cell').count(),7);
 await page.locator('#calendarMonth').click();
 await page.locator('.calendar-event').first().click();
 await page.locator('[data-view=results].is-visible').waitFor();
 assert.ok(requests.includes('/meetings/'+id(1)));
 await page.locator('[data-nav=calendar]').click();
 await page.locator('.calendar-event').first().waitFor();
 offline=true;await page.locator('#calendarRefresh').click();
 await page.getByText('A naptár betöltése sikertelen.',{exact:false}).waitFor();
 assert.equal(await page.locator('.calendar-event').count(),0);
 offline=false;await page.locator('#calendarRefresh').click();await page.locator('.calendar-event').first().waitFor();
 await page.locator('#logoutBtn').click();await page.locator('#loginBackdrop').waitFor({state:'visible'});
 assert.equal(await page.locator('.calendar-event').count(),0);
 account='two';await page.locator('#loginEmail').fill('two@example.test');await page.locator('#loginPassword').fill('dummy-password');await page.locator('#loginButton').click();
 await page.locator('.calendar-event').first().waitFor();assert.equal(await page.locator('.calendar-event').count(),1);
 assert.match(await page.locator('.calendar-event').textContent(),/Második fiók/);
 assert.deepEqual(errors,[]);
 console.log('Chromium UI: six meetings, XSS-safe text, invalid date, month/week, details, API error, account reset PASS');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
