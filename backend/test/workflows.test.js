import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { once } from "node:events";

test("Business OS isolated HTTP workflows", async t => {
  const db = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  t.after(async () => { await mongoose.disconnect(); await db.stop(); });
  for (const key of Object.keys(process.env)) {
    if (/^(SMTP|TELEGRAM|WHATSAPP|GEMINI|OLLAMA|OPENAI|GOOGLE|EMAIL|MAIL)_/.test(key)) delete process.env[key];
  }
  Object.assign(process.env, {
    DOTENV_CONFIG_PATH: "nonexistent-test-environment", NODE_ENV: "test",
    MONGO_URI: db.getUri("business_os_test"), JWT_SECRET: randomBytes(48).toString("hex"),
  });
  const { mail, MailError } = await import("../src/services/mail.js");
  const { app } = await import("../src/server.js");
  await mongoose.connect(process.env.MONGO_URI);
  const server = app.listen(Number(process.env.TEST_PORT || 0), "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  async function request(path, token, body, expected = 200, method = body ? "POST" : "GET") {
    const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      method, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: body && JSON.stringify(body),
    });
    const result = await res.json();
    assert.equal(res.status, expected, method + " " + path + " " + res.status + " " + (result.message || ""));
    return result;
  }
  const password = randomBytes(16).toString("hex");
  const owner = name => request("auth/register", null, { name, email: name + "@example.test", password }, 201);
  const a = await owner("Alpha"), b = await owner("Beta");
  const token = a.token;
  await request("tenant/me", token, { onboardingCompleted: true }, 200, "PUT");
  const employee = await request("employees", token, { name: "Taylor", email: "staff@example.test", role: "Designer" }, 201);
  const staff = await request("auth/login", null, { email: employee.data.email, password: employee.temporaryPassword, role: "EMPLOYEE" });
  const id = staff.user.employeeId;
  await t.test("role boundaries, identity and workspace isolation", async () => {
    assert.ok(id);
    await request("customers", "invalid", null, 401);
    for (const path of ["customers", "employees", "inventory", "invoices", "analytics", "reports/summary", "ai/insights", "audit-logs", "masters", "payroll/rules", "leaves/balance/other"]) {
      await request(path, staff.token, null, 403);
    }
    await request("auth/register", null, { name: "Sam", email: staff.user.email, password }, 400);
    await request("masters", staff.token, { type: "Services", name: "Test" }, 403);
    await request("tenant/me", staff.token, { companyName: "Changed" }, 403, "PUT");
    assert.equal((await request("employees/me", staff.token)).data.employeeId, id);
    const customer = await request("customers", token, { name: "Morgan", phone: "1234567890" }, 201);
    await request("customers/" + customer.data._id, b.token, null, 404);
    await request("customers/" + customer.data._id, token, { tenantId: b.tenant._id, name: "Morgan C" }, 200, "PUT");
    assert.equal((await request("customers", b.token)).data.length, 0);
    await request("health/test-email", null, {}, 404);
  });
  await t.test("employee attendance, tasks and leave approval", async () => {
    const clock = await request("attendance/clock-in", staff.token, { employeeId: "other" }, 201);
    assert.equal(clock.data.employeeId, id);
    await request("attendance/clock-out", staff.token, {});
    const task = await request("tasks", token, { title: "Design", assignedTo: "Taylor" }, 201);
    assert.equal(task.data.assignedEmployeeId,id);
    await request("tasks",token,{title:"Missing assignee",assignedEmployeeId:"outside"},400);
    await request("tasks/" + task.data._id, staff.token, { status: "Completed" }, 200, "PATCH");
    assert.equal((await request("tasks", token)).data[0].status, "Completed");
    const leave = await request("leaves", staff.token, { type: "Casual Leave", from: "2035-01-02", to: "2035-01-03", days: 9, reason: "Travel" }, 201);
    assert.equal(leave.data.days, 2);
    await request("leaves/" + leave.data._id, staff.token, { status: "Approved" }, 403, "PATCH");
    await request("leaves/" + leave.data._id, token, { status: "Approved" }, 200, "PATCH");
    assert.equal((await request("leaves", staff.token)).data[0].status, "Approved");
    assert.equal((await request("attendance?date=2035-01-02", token)).data[0].status, "On Leave");
  });
  await t.test("employee profile allowlist, workspace and notifications", async () => {
    await request("employees/me", staff.token, { city: "Lake City", role: "OWNER", email: "wrong@example.test" }, 200, "PATCH");
    const profile = (await request("employees/me", staff.token)).data;
    assert.equal(profile.email, employee.data.email);
    assert.equal(profile.city, "Lake City");
    assert.equal(profile.role, "Designer");
    assert.equal((await request("tenant/me", staff.token)).data.companyName, (await request("tenant/me", token)).data.companyName);
    await request("notifications/read-all", staff.token, {}, 200, "PATCH");
    assert.equal((await request("notifications", staff.token)).unreadCount, 0);
  });
  await t.test("Masters, booking prices and staff schedule", async () => {
    const route = "public/booking/" + a.tenant._id;
    const service = { type: "Services", name: "Design", value: { price: 280, duration: 45 } };
    const entry = await request("masters", token, service, 201);
    await request("masters", token, { ...service, name: "design" }, 409);
    assert.equal((await request("masters?type=Services", b.token)).data.length, 0);
    await request("masters/" + entry.data._id, token, { name: "Review" }, 200, "PATCH");
    assert.equal((await request("appointments/services", token)).data[0].name, "Review");
    assert.equal((await request(route)).data.services[0].price, 280);
    await request(route, null, { service: "Review", customerName: "Robin", customerPhone: "1234567891", employee: "Taylor", date: "2035-02-05", time: "09:30 AM", amount: 1 }, 201);
    const duplicate = { service: "Review", customerName: "Robin", customerPhone: "1234567891", employee: "Taylor", date: "2035-02-05" };
    await request(route, null, { ...duplicate, time: "09:30 AM" }, 409);
    await request(route, null, { ...duplicate, time: "02:15 AM" }, 400);
    const apt = (await request("appointments", staff.token)).data[0];
    assert.equal(apt.amount, 280);
    assert.equal(apt.duration, 45);
    await request("appointments/" + apt._id, staff.token, { status: "COMPLETED" }, 200, "PATCH");
    await request("masters/" + entry.data._id, token, null, 200, "DELETE");
    assert.deepEqual((await request(route)).data.services, []);
    await request("masters", token, { ...service, name: "Review" });
    await request("appointments/services", token, { services: [] }, 200, "PUT");
    assert.deepEqual((await request(route)).data.services, []);
    await request("masters", token, { type: "Leave Type", name: "Study" }, 201);
    assert.ok((await request("masters?type=Leave%20Type", staff.token)).data.some(row => row.name === "Study"));
  });
  await t.test("stock, failed reservations, custom payments and rounding", async () => {
    const category = (await request("masters", token, { type: "Product Category", name: "Supplies" }, 201)).data;
    const unit = (await request("masters", token, { type: "Units of Measurement", name: "Ream" }, 201)).data;
    const p = (await request("inventory", token, { name: "Paper", category: category.name, unit: unit.name, sku: "P1", quantity: 5, minStockThreshold: 3, taxRate: 7.5 }, 201)).data;
    const product = async () => (await request("inventory/" + p._id, token)).data;
    await request("masters/" + category._id, token, { name: "Office supplies" }, 200, "PATCH");
    await request("masters/" + unit._id, token, { isActive: false }, 200, "PATCH");
    assert.equal((await product()).category, "Supplies");
    assert.equal((await product()).unit, "Ream");
    const item = { inventoryId: p._id, name: p.name, quantity: 2, unitPrice: 10, taxRate: p.taxRate };
    const order = { customer: "Robin", paymentMethod: "Local transfer", items: [item] };
    await request("invoices", token, { ...order, items: [item, { ...item, inventoryId: b.tenant._id }] }, 400);
    assert.equal((await product()).quantity, 5);
    const invoice = (await request("invoices", token, order, 201)).data;
    const route = "invoices/" + invoice._id;
    assert.equal(invoice.grandTotal, 21.5);
    await request(route, b.token, null, 404);
    await request(route + "/status", token, {status:"CANCELLED"}, 200, "PATCH");
    assert.equal((await product()).quantity, 5);
    await request(route + "/status", token, {status:"PENDING"}, 200, "PATCH");
    assert.equal((await product()).status, "LOW_STOCK");
    await request(route, token, { items: [{ ...item, quantity: 3 }] }, 200, "PUT");
    assert.equal((await product()).stockQuantity, 2);
    const report = async () => (await request("reports/summary", token)).data;
    assert.equal((await report()).revenue.dailySales.at(-1).sales, 0);
    await request(route + "/payment", token, { amount: 45 }, 400);
    await request(route + "/payment", token, { amount: 12.15 });
    assert.equal((await request(route, token)).data.balanceDue, 20.1);
    await request(route + "/payment", token, { amount: 20.1, paymentMethod: "Cash" });
    const receipts = (await request(route, token)).data.payments;
    assert.deepEqual(receipts.map(p => [p.method, p.amount]), [["Local transfer", 12.15], ["Cash", 20.1]]);
    assert.equal((await report()).revenue.dailySales.at(-1).sales, 32.25);
    await request(route + "/status", token, {status:"PENDING"}, 400, "PATCH");
    assert.equal((await request(route, token)).data.status, "PAID");
    assert.equal((await report()).revenue.totalRevenue, 32.25);
    assert.equal((await request("analytics", token)).data.summary.totalRevenue, 32.25);
    await request(route, token, null, 200, "DELETE");
    assert.equal((await product()).quantity, 5);
  });
  await t.test("role changes apply to live sessions and custom status persists", async () => {
    const save = disabled => request("tenant/staff-access", token, { staffAccess: [{ title: "Designer", disabled }] }, 200, "PUT");
    await save(["tasks"]);
    await request("tasks", staff.token, null, 403);
    await save([]);
    await request("tasks", staff.token);
    await request("masters", token, { type: "Appointment Status", name: "Waiting room" }, 201);
    const booking = { customer: "Avery", service: "Design", date: "2035-01-01", time: "09:00", status: "Waiting room" };
    assert.equal((await request("appointments", token, booking, 201)).data.status, "WAITING_ROOM");
    await request("appointments", token, { ...booking, status: "invalid" }, 400);
  });
  await t.test("private files round trip and isolation", async () => {
    const base = "http://127.0.0.1:" + server.address().port + "/api/files";
    const headers = { Authorization: "Bearer " + token, "Content-Type": "application/octet-stream" };
    const upload = await fetch(base + "?name=memo.txt&category=Reports", { method: "POST", headers, body: "document" });
    assert.equal(upload.status, 201);
    const path = "files/" + (await upload.json()).data.id;
    await request(path, b.token, null, 404);
    await request("files", staff.token, null, 403);
    assert.equal(await (await fetch(base + "/" + path.split("/")[1], { headers })).text(), "document");
    await request(path, token, null, 200, "DELETE");
  });
  await t.test("supplier, procurement and loss reporting", async () => {
    const supplier = (await request("suppliers", token, { name: "Supply Co" }, 201)).data;
    const product = (await request("inventory", token)).data[0];
    const order = (await request("purchase-orders", token, { items: [{ inventoryId: product._id, name: product.name, quantity: 4 }], supplier: supplier.name, amount: 100, itemsDescription: "Paper" }, 201)).data;
    await request("purchase-orders/" + order._id, token, { status: "Received" }, 200, "PATCH");
    await request("purchase-orders/" + order._id, token, { status: "Received" }, 200, "PATCH");
    assert.equal((await request("inventory/" + product._id, token)).data.quantity, 9);
    await request("expenses", token, { title: "Courier", category: "Delivery", amount: 43 }, 201);
    assert.equal((await request("reports/summary", token)).data.financials.netProfit, -43);
  });
  await t.test("payroll approval, payment and personal payslip PDF", async () => {
    const month = "January 2035";
    const payroll = (await request("payroll/calculate", token, { month })).data[0];
    const path = "payroll/" + payroll._id;
    await request(path + "/pay", token, {}, 400);
    await request(path + "/payslip", staff.token, null, 404);
    await request(path + "/send", token, {}, 409);
    await request(path + "/approve", token, {});
    await request(path + "/pay", token, { paymentRef: "Test" });
    assert.equal((await request("payroll/calculate", token, { month })).data[0].status, "Paid");
    const pdf = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path + "/payslip",
      { headers: { Authorization: "Bearer " + staff.token } });
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 4).toString(), "%PDF");
  });
  await t.test("mail acceptance, payroll PDFs and failed reset cleanup", async context => {
    const { default: User } = await import("../src/models/User.js");
    const email = "beta@example.test";
    const month = "January 2035";
    context.mock.method(mail, "configured", () => true);
    const send = context.mock.method(mail, "send", async () => { throw new MailError("AUTH"); });
    await request("auth/forgot-password", null, { email }, 503);
    assert.equal(await User.exists({ email, resetOtp: { $exists: true } }), null);
    const result = await request("payroll/send-all", token, { month }, 503);
    assert.equal(result.sentCount, 0);
    assert.equal(result.failedCount, 1);
    send.mock.mockImplementation(async () => true);
    assert.equal((await request("payroll/send-all", token, { month })).sentCount, 1);
    const statement = send.mock.calls.at(-1).arguments[0];
    assert.equal(statement.to, employee.data.email);
    assert.equal(statement.attachments[0].content.subarray(0, 4).toString(), "%PDF");
    await request("masters/send-greeting", token, { employeeId: employee.data._id, email: "other@example.test", message: "<test>" });
    const greeting = send.mock.calls.at(-1).arguments[0];
    assert.equal(greeting.to, employee.data.email);
    assert.match(greeting.html, /&lt;test&gt;/);
    const account = await owner("Recovery");
    const address = "recovery@example.test";
    await request("auth/forgot-password", null, { email: address });
    const otp = send.mock.calls.at(-1).arguments[0].html.match(/>\s*(\d{6})\s*</)?.[1];
    assert.ok(otp);
    const reset = { email: address, otp, newPassword: randomBytes(16).toString("hex") };
    await request("auth/reset-password", null, reset);
    await request("auth/reset-password", null, reset, 400);
    await request("tenant/me", account.token, null, 401);
  });
  await t.test("workspace boundaries, recovery without SMTP and password rotation", async () => {
    const email = "Beta@example.test";
    for (const path of ["employees", "inventory", "appointments", "suppliers", "expenses"]) {
      const response = await request(path, b.token);
      assert.deepEqual(response.data, [], path);
    }
    await request("auth/forgot-password", null, { email }, 503);
    const next = randomBytes(20).toString("hex");
    await request("auth/update-password", b.token, { currentPassword: password, newPassword: next }, 200, "PUT");
    await request("tenant/me", b.token, null, 401);
    const rotated = await request("auth/login", null, { email, password: next });
    await request("tenant/me", rotated.token);
    b.token = rotated.token;
  });
  if (process.env.BROWSER_TESTS === "1") {
    const { checkBrowser } = await import("./browser.mjs");
    await checkBrowser({t,server,request,token,a,employee,password});
  }
  await t.test("configuration lifecycle, CRM to booking, invoice and reporting", async context => {
    const defaults = await request("masters?type=Payment%20Method",token);
    assert.ok(defaults.data.some(m => m.name === "Cash"));
    const masterId = defaults.data[0]._id;
    await request("masters/" + masterId, token, {isActive:false}, 200, "PATCH");
    await request("masters/defaults", token, {});
    assert.equal((await request("masters?type=Payment%20Method",token)).data.length,defaults.data.length-1);
    assert.ok((await request("masters?includeInactive=true",token)).data.some(m => m._id === masterId && !m.isActive));
    await request("masters/" + masterId,b.token,{isActive:true},404,"PATCH");
    await request("masters/" + masterId,token,{isActive:true},200,"PATCH");
    const customer = (await request("customers",token,{name:"Jordan",phone:"555-125-4567",segment:"Business"},201)).data;
    await request("customers",token,{name:"Repeat",phone:"5551254567"},409);
    const event = {customerId:customer._id,customer:{name:customer.name},employee:"Taylor",date:"2036-01-02",time:"10:00",duration:90,service:"Review",amount:90};
    await request("appointments",token,{...event,employee:"Unknown"},409);
    await request("appointments",token,{...event,date:"2035-01-02"},409);
    const booking = (await request("appointments",token,event,201)).data;
    await request("appointments",token,{...event,time:"11:00"},409);
    await request("appointments/"+booking._id,staff.token,{status:"COMPLETED"},200,"PATCH");
    const payload = {sourceAppointment:booking._id,customer:event.customer,items:[{name:event.service,quantity:1,unitPrice:90}]};
    await request("invoices",b.token,payload,400);
    const invoice = (await request("invoices",token,payload,201)).data;
    const document = "invoices/" + invoice._id + "/send";
    const recipient = { email: "billing@example.test" };
    const transport = context.mock.method(mail, "send", async () => { throw new MailError("DELIVERY"); });
    await request(document, token, recipient, 503);
    transport.mock.mockImplementation(async () => true);
    await request(document, token, recipient);
    const pdf = transport.mock.calls.at(-1).arguments[0].attachments[0].content;
    assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
    assert.equal(invoice.customerId,customer._id);
    await request("invoices",token,payload,409);
    const before = (await request("analytics",token)).data.summary.totalRevenue;
    await request("invoices/"+invoice._id+"/payment",token,{amount:90,paymentMethod:"Cash"});
    assert.equal((await request("appointments/"+booking._id,token)).data.paymentStatus,"PAID");
    const {history} = await request("customers/"+customer._id,token);
    assert.equal(history.appointments[0]._id, booking._id);
    assert.equal(history.invoices[0]._id, invoice._id);
    assert.equal(history.invoices[0].balanceDue, 0);
    assert.equal((await request("analytics",token)).data.summary.totalRevenue,before+90);
    const report=(await request("reports/summary",token)).data;
    assert.equal(report.revenue.totalRevenue,before+90);
    const health=(await request("ai/health",token)).data;
    assert.equal(health.metrics.netProfit,report.financials.netProfit);
    assert.equal(health.metrics.totalRevenue,report.revenue.totalRevenue);
    assert.equal(health.score,(await request("analytics",token)).data.summary.healthScore);
  });
  await t.test("editable records, rollback and permission-aware priorities", async () => {
    const customer=(await request("customers",token,{name:"Private contact",email:"new@example.test"},201)).data;
    await request("customers",token,{name:"Duplicate",email:"NEW@example.test"},409);
    await request("customers/"+customer._id,token,{address:{city:"West",country:"India",postalCode:"123456"}},200,"PUT");
    assert.equal((await request("customers/"+customer._id,token)).data.address.city,"West");
    const supplier=(await request("suppliers",token,{name:"Vendor"},201)).data;
    await request("suppliers/"+supplier._id,token,{category:"General",name:"Vendor A"},200,"PATCH");
    const product=(await request("inventory",token,{name:"Ream",sku:"Q2",unit:"Box",quantity:2,minStockThreshold:0},201)).data;
    assert.equal(product.taxRate,0);
    await request("inventory/"+product._id,token,{price:30,taxRate:2.5},200,"PUT");
    const po=(await request("purchase-orders",token,{supplier:"Vendor A",itemsDescription:"Ream",amount:90,items:[{name:"Ream",inventoryId:product._id,quantity:3}]},201)).data;
    await request("purchase-orders/"+po._id,token,{status:"Received"},200,"PATCH");
    assert.equal((await request("inventory/"+product._id,token)).data.quantity,5);
    await request("purchase-orders/"+po._id,token,null,200,"DELETE");
    assert.equal((await request("inventory/"+product._id,token)).data.quantity,2);
    const expense=(await request("expenses",token,{title:"Supplies",amount:20},201)).data;
    await request("expenses/"+expense._id,token,{amount:30},200,"PATCH");
    assert.equal((await request("expenses/"+expense._id,token)).data.amount,30);
    for(const [type,record] of [["inventory",product],["expenses",expense],["suppliers",supplier],["customers",customer]]) {
      const route=type+"/"+record._id;
      await request(route,b.token,null,404,"DELETE");
      await request(route,token,null,200,"DELETE");
      await request(route,token,null,404);
    }
    await request("masters",token,{type:"Task Priority",name:"Urgent"},201);
    const custom=(await request("tasks",staff.token,{title:"Urgent task",priority:"Urgent"},201)).data;
    assert.equal(custom.priority,"Urgent");
    await request("tasks/"+custom._id,staff.token,null,200,"DELETE");
    await request("masters?type=Tax",staff.token,null,403);
    await request("masters/defaults",staff.token,{},403);
  });
  await t.test("deactivation revokes existing access", async () => {
    await request("employees/" + employee.data._id, token, { status: "INACTIVE" }, 200, "PATCH");
    await request("employees/me", staff.token, null, 401);
    const archived = await request("employees/" + employee.data._id, token, null, 200, "DELETE");
    const restored = await request("employees/archived/" + archived.archivedId + "/restore", token, {});
    const signedIn = await request("auth/login", null, { email: staff.user.email, password: restored.temporaryPassword });
    assert.equal((await request("leaves", signedIn.token)).data[0].status, "Approved");
    await request("employees/me", staff.token, null, 401);
  });
});
