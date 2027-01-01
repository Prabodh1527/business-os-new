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
    page.setDefaultTimeout(30000);
    const url = "http://127.0.0.1:5173";
    await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:")?route.continue():route.abort());
    page.on("pageerror",e=>failures.push([page.url(),e.message]));
    page.on("response",r=>{if(r.status()>=400)failures.push([r.url(), r.status()])});
    await page.goto(url+"/login"+(isStaff?"?role=employee":""));
    await page.locator('input[type=email]').fill(isStaff?employee.data.email:"Alpha@example.test");
    await page.locator('input[type=password]').fill(isStaff?employee.temporaryPassword:password);
    await page.locator('button[type=submit]').click();
    await page.waitForURL("**/dashboard");
    const paths=isStaff?["employee/dashboard","employee/leaves","employee/schedule","employee/tasks","employee/attendance","employee/payslips","employee/ai","employee/settings","employee/notifications","settings/masters"]:["dashboard","appointments/booking","settings/masters","appointments","crm","billing/create","billing/invoices","inventory","inventory/products","employees","employees/payroll","employees/leaves","reports","ai","settings/business","settings/roles","inventory/purchase-orders","inventory/suppliers","employees/tasks","employees/attendance","settings/integrations","billing/expenses","billing/payments","settings/subscription","files","inventory/create","crm/add","appointments/calendar","book/"+a.tenant._id];
    for(const path of paths){
      await page.goto(url+"/"+path);
      await page.waitForTimeout(450);
      console.log("Checked",path);
      await page.waitForFunction(()=>!document.body.innerText.includes("Loading workspace...") && document.body.innerText.trim().length>25);
      assert.equal(new URL(page.url()).pathname, path === "settings/masters" && isStaff ? "/employee/dashboard" : "/" + path);
      assert.equal(await page.evaluate(() => document.body.scrollWidth > innerWidth + 1), false, path);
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
      if(path==="employee/leaves") assert.equal(await page.locator("select").first().inputValue(),"Study");
    }
    await page.close();
  }
  assert.deepEqual(failures,[]);
}
