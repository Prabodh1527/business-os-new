import {MongoMemoryServer} from "mongodb-memory-server-core";
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const db=await MongoMemoryServer.create();
const env={DOTENV_CONFIG_PATH:"nonexistent-test-environment",HOST:"127.0.0.1",PORT:"0",NODE_ENV:"production",MONGO_URI:db.getUri("startup"),JWT_SECRET:randomBytes(48).toString("hex")};
for (const key of ['PATH','SystemRoot','TEMP','TMP']) env[key]=process.env[key];
const child=spawn(process.execPath,['backend/src/server.js'],{env,windowsHide:true});
try{
 const port=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error("Startup timed out")),30000);timer.unref();
  child.stdout.on("data",chunk=>{const match=String(chunk).match(/localhost:(\d+)/);if(match)resolve(match[1])});
  child.stderr.pipe(process.stderr);child.once("exit",()=>reject(Error("Startup failed")));
 });
 const res=await fetch("http://127.0.0.1:"+port+"/api/health");
 assert.equal((await res.json()).status,"ok");console.log("Production startup and health OK")
}finally{if(child.exitCode===null){const closed=once(child,'exit');child.kill();await closed}await db.stop()}
