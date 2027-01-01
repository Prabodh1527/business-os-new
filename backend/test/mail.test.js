import test from "node:test";
import assert from "node:assert/strict";
import nodemailer from "nodemailer";
import { createMailService } from "../src/services/mail.js";

const env = { SMTP_USER: "sender@example.test", SMTP_PASS: "sample value" };
const message = { to: "person@example.test", subject: "Example\r\nSubject", html: "<b>Check</b>" };

test("reject missing, conflicting or malformed mail configuration before network access", async () => {
  for (const config of [{}, { ...env, SMTP_PORT: "0" }, { ...env, SMTP_SECURE: "yes" },
    { ...env, SMTP_PORT: "587", SMTP_SECURE: "true" }, { ...env, SMTP_FROM: "bad" }]) {
    const service = createMailService(config, () => assert.fail());
    assert.equal(service.configured(), false);
    await assert.rejects(service.verify(), { status: 503 });
  }
});

test("compose MIME in memory, enforce TLS, reuse transport and restrict recipients", async () => {
  const stream = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const options = [];
  const service = createMailService(env, config => {
    options.push(config);
    return { verify: async () => true, async sendMail(data) {
      const { message: mime } = await stream.sendMail(data);
      assert.match(mime.toString(), /Subject: Example Subject/);
      assert.match(mime.toString(), /<b>Check<\/b>/);
      return { accepted: [data.to.address] };
    }};
  });
  await service.verify();
  assert.equal(await service.send(message), true);
  await assert.rejects(service.send({ ...message, to: message.to + ",second@example.test" }), { code: "ADDRESS" });
  assert.equal(options.length, 1);
  assert.equal(options[0].secure, true);
  assert.equal(options[0].auth.pass, "samplevalue");
  assert.equal(options[0].disableFileAccess, true);
  const custom = createMailService({ ...env, SMTP_HOST: "mail.example.test", SMTP_PORT: "587", SMTP_SECURE: "false" }, config => {
    options.push(config);
    return { verify: async () => true };
  });
  await custom.verify();
  assert.equal(options[1].auth.pass, env.SMTP_PASS);
  assert.equal(options[1].requireTLS, true);
});

test("sanitize provider failures and reject ambiguous SMTP results", async () => {
  for (const result of [{}, { rejected: [message.to] }, { accepted: ["different@example.test"] }]) {
    const service = createMailService(env, () => ({
      verify() { throw Object.assign(new Error("private provider details"), { code: "EAUTH" }); },
      sendMail: async () => result,
    }));
    await assert.rejects(service.verify(), error => error.code === "AUTH" && !error.message.includes("private"));
    await assert.rejects(service.send(message), { code: "DELIVERY" });
  }
});
