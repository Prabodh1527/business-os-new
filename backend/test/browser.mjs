import assert from "node:assert/strict";

export async function checkBrowser({t,server,request,token,a,employee,password}) {
  for(let i=0;i<21;i++) await request("customers",token,{name:"Sample "+i,phone:String(8000000000+i)},201);
  process.env.VITE_API_URL = "http://127.0.0.1:" + server.address().port + "/api/";
  const { build,preview } = await import("../../frontend/node_modules/vite/dist/node/index.js");
  await build({root:'frontend',build:{outDir:'../.audit-tools/dist',emptyOutDir:false},logLevel:'error'});
  const vite = await preview({root:'frontend',build:{outDir:'../.audit-tools/dist'},preview:{host:'127.0.0.1',port:5173,strictPort:true}});
  t.after(()=>vite.httpServer.close());
  const { chromium } = await import("../../.audit-tools/node_modules/playwright/index.mjs");
  const browser = await chromium.launch({ channel:"chrome", headless:true });
  t.after(()=>browser.close());
  await request("masters",token,{type:"Services",name:"Consultation",value:{price:350,duration:60}},201);
  const invoice = (await request("invoices", token, { customer:"Morgan C", items:[{name:"Service",quantity:1,unitPrice:50}] },201)).data;
  await request("invoices/" + invoice._id + "/payment", token, { amount:10, paymentMethod:"Cash" });
  await request("invoices/" + invoice._id + "/payment", token, { amount:20, paymentMethod:"Card" });
  const failures=[];
  for(const isStaff of [false,true]){
    const page = await browser.newPage({viewport:isStaff?{width:390,height:844}:{width:1440,height:900}});
    page.setDefaultTimeout(12000);
    const url = "http://127.0.0.1:5173";
    await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:")?route.continue():route.abort());
    page.on("pageerror",e=>{console.error("Page error",e.message);failures.push([page.url(),e.message])});
    page.on("response",r=>{if(r.status()>=400)failures.push([r.url(), r.status()])});
    await page.goto(url+"/login"+(isStaff?"?role=employee":""));
    await page.locator('input[type=email]').fill(isStaff?employee.data.email:"Alpha@example.test");
    await page.locator('input[type=password]').fill(isStaff?employee.temporaryPassword:password);
    await page.locator('button[type=submit]').click();
    await page.waitForURL("**/dashboard");
    const paths=isStaff?["employee/dashboard","employee/leaves","employee/schedule","employee/tasks","employee/attendance","employee/payslips","employee/ai","employee/settings","employee/notifications","settings/masters"]:["dashboard","appointments/booking","settings/masters","appointments","crm","billing/create","billing/invoices","inventory","inventory/products","employees","employees/payroll","employees/leaves","reports","ai","settings/business","settings/roles","inventory/purchase-orders","inventory/suppliers","employees/tasks","employees/attendance","settings/integrations","billing/expenses","billing/payments","settings/subscription","settings","settings/ai","settings/security","settings/users","settings/appearance","settings/archived-employees","notifications","reports/revenue","reports/sales","reports/employees","reports/inventory","ai/chat","ai/health","ai/insights","ai/predictions","ai/recommendations","files","inventory/create","crm/add","appointments/calendar","book/"+a.tenant._id];
    for(const path of paths){
      await page.goto(url+"/"+path);
      await page.waitForTimeout(450);
      console.log("Checked",path);
      await page.waitForFunction(()=>!document.body.innerText.includes("Loading workspace...") && document.body.innerText.trim().length>25);
      assert.equal(new URL(page.url()).pathname, path === "settings/masters" && isStaff ? "/employee/dashboard" : "/" + path);
      assert.equal(await page.evaluate(() => document.body.scrollWidth > innerWidth + 1), false, path);
      if(path==="settings/masters" && !isStaff){
        await page.getByRole("button",{name:"Add Master",exact:true}).click();
        await page.getByLabel("Master type",{exact:true}).selectOption("Customer Segment");
        await page.getByLabel("Master name").fill("Wholesale");
        await page.getByRole("button",{name:"Save Master"}).click();
        await page.getByText("Wholesale",{exact:true}).waitFor();
        await page.getByLabel("Search masters").fill("Wholesale");
        page.once("dialog",dialog=>dialog.accept());
        await page.getByTitle("Deactivate",{exact:true}).click();
        await page.getByText("Wholesale deactivated.").waitFor();
        await page.getByLabel("Master visibility").selectOption("Inactive");
        await page.getByTitle("Restore",{exact:true}).click();
        await page.getByText("Wholesale restored.").waitFor();
        await page.getByLabel("Master visibility").selectOption("Active");
        await page.getByTitle("Edit",{exact:true}).click();
        await page.getByLabel("Master name").fill("Wholesale clients");
        await page.getByRole("button",{name:"Update Master"}).click();
        await page.getByText("Wholesale clients",{exact:true}).waitFor();
      }
      if(path==="billing/payments"){
        await page.getByText("2 of 2 payments").waitFor();
        await page.getByLabel("Payment method").selectOption("Cash");
        await page.getByText("1 of 2 payments").waitFor();
      }
      if(path==="inventory"){
        await page.getByLabel("Stock level",{exact:true}).selectOption("Out of stock");
        await page.getByText("0 of 1 products").waitFor();
        await page.getByText("Reset filters").click();
        await page.getByText("1 of 1 products").waitFor();
      }
      if(path==="crm"){
        await page.getByRole("button",{name:"Next page"}).click();
        await page.getByRole("button",{name:"Previous page"}).click();
        await page.fill('input[placeholder*="Search customers"]','Morgan');
        await page.getByText("Morgan C",{exact:true}).first().waitFor();
        assert.equal(await page.getByRole("button",{name:"Next page"}).count(),0);
      }
      if(path==="appointments"){
        await page.getByLabel("From",{exact:true}).fill("2099-01-01");
        await page.getByText("0 of 2 appointments").waitFor();
        await page.getByText("Reset filters").click();
        await page.fill('input[placeholder*="Search by customer"]','Robin');
        await page.getByText("1 of 2 appointments").waitFor();
        await page.getByText("Reset filters").click();
        await page.getByText("2 of 2 appointments").waitFor();
        await page.locator('a[href*="appointments/details?id="]').first().click();
        await page.getByText("Appointment Details",{exact:true}).waitFor();
      }
      if(path==="appointments/booking"){
        await page.waitForSelector('#service-list option',{state:'attached'});
        await page.fill('input[name=service]',"Consultation");
        assert.equal(await page.inputValue('input[name=amount]'),"350");
        assert.equal(await page.inputValue('input[name=duration]'),"60");
      }
      if(path==="employee/dashboard"){
        await page.getByRole("button",{name:"Open navigation"}).click();
        await page.getByRole("link",{name:"My Tasks",exact:true}).first().waitFor();
        await page.keyboard.press("Escape");
      }
      if(path==="employee/leaves") await page.locator("select").first().selectOption("Study");
    }
    if (!isStaff) {
      await page.setViewportSize({width:390,height:844});
      for(const path of ["dashboard","settings/masters","crm","appointments","billing/invoices","employees","inventory","reports","files","settings"]){
        await page.goto(url+"/"+path);
        await page.waitForSelector("main");
        await page.waitForTimeout(350);
        const overflow=await page.evaluate(()=>[document.body.scrollWidth-innerWidth,document.querySelector("main").scrollWidth-document.querySelector("main").clientWidth]);
        console.log("Owner mobile",path,overflow);
        if(overflow.some(n=>n>2)) failures.push([path,overflow]);
      }
      await page.goto(url+"/crm/add");
      await page.fill("input[name=name]","Mobile contact");
      await page.fill("input[name=phone]","8013391234");
      await page.fill("input[name='address.city']","Test City");
      await page.fill("input[name='address.country']","Test Country");
      await page.waitForSelector('#segment-options option[value="Wholesale clients"]',{state:"attached"});
      await page.fill("input[name=segment]","Wholesale clients");
      await page.locator('form button[type=submit]').click();
      await page.waitForURL("**/crm");
      await page.goto(url+"/appointments/booking");
      await page.fill("input[name=customer]","801339");
      await page.getByRole("option",{name:/Mobile contact/}).click();
      await page.fill("input[name=employee]","Taylor");
      await page.fill("input[name=service]","Consultation");
      await page.fill("input[name=date]","2036-05-06");
      await page.selectOption("select[name=status]","COMPLETED");
      await page.locator('form button[type=submit]').click();
      await page.waitForURL("**/appointments");
      await page.locator("tr").filter({hasText:"Mobile contact"}).getByText("Create invoice").click();
      await page.waitForSelector('input[aria-label="Unit price"]');
      await page.waitForFunction(()=>document.querySelector('input[aria-label="Unit price"]').value==="350");
      assert.equal(await page.inputValue("input[name=name]"),"Mobile contact");
      await page.locator('form button[type=submit]').click();
      await page.waitForURL("**/billing/invoices");
      const row=page.locator("tr").filter({hasText:"Mobile contact"});
      await row.getByText("Log Payment").click();
      await page.getByLabel("Payment method").selectOption("Cash");
      await page.locator("form button[type=submit]").click();
      await page.waitForFunction(()=>Array.from(document.querySelectorAll("tr")).some(r=>r.innerText.includes("Mobile contact") && r.querySelector("select")?.value==="PAID"));
      console.log("Mobile CRM to booking, invoice and payment passed");
    }
    await page.close();
  }
  assert.deepEqual(failures,[]);
}
