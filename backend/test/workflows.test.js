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
    await request("tasks/" + task.data._id, staff.token, { status: "Completed" }, 200, "PATCH");
    assert.equal((await request("tasks", token)).data[0].status, "Completed");
    const leave = await request("leaves", staff.token, { type: "Casual Leave", from: "2035-01-02", to: "2035-01-03", days: 9, reason: "Travel" }, 201);
    assert.equal(leave.data.days, 2);
    await request("leaves/" + leave.data._id, staff.token, { status: "Approved" }, 403, "PATCH");
    await request("leaves/" + leave.data._id, token, { status: "Approved" }, 200, "PATCH");
    assert.equal((await request("leaves", staff.token)).data[0].status, "Approved");
    assert.equal((await request("attendance?date=2035-01-02", token)).data[0].status, "On Leave");
  });
  // EXTRA
  await t.test("deactivation revokes existing access", async () => {
    await request("employees/" + employee.data._id, token, { status: "INACTIVE" }, 200, "PATCH");
    await request("employees/me", staff.token, null, 401);
  });
});
