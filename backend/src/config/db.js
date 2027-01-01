import dns from "node:dns";
import { isIP } from "node:net";
import mongoose from "mongoose";

let mainDbConnection = null;

export function configureDns(uri) {
  const setting = process.env.MONGO_DNS_SERVERS?.trim();
  if (!setting || !uri.startsWith("mongodb+srv://")) return;

  // Node's default resolver also handles the driver's periodic SRV refreshes.
  const servers = setting.split(",").map(server => server.trim());
  if (servers.some(server => !isIP(server))) {
    throw new Error("MONGO_DNS_SERVERS must contain comma-separated DNS server IP addresses.");
  }
  dns.setServers(servers);
}

const connectDB = async () => {
  if (mainDbConnection) return mainDbConnection;

  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error("MONGO_URI is missing. Check the backend environment.");
  configureDns(uri);

  try {
    mainDbConnection = await mongoose.connect(uri);
    console.log("MongoDB connected.");
    return mainDbConnection;
  } catch (error) {
    // Driver messages can include connection details. Only report safe diagnostics.
    if (["querySrv", "queryTxt", "getaddrinfo"].includes(error.syscall)) {
      const code = /^[A-Z_]+$/.test(error.code) ? error.code : "DNS_ERROR";
      throw new Error(`DNS lookup failed (${error.syscall} ${code}). Check MONGO_DNS_SERVERS and network DNS access.`);
    }
    if (error.code === 18 || error.code === 8000) {
      throw new Error("MongoDB authentication failed. Check the database user and credentials.");
    }
    if (error.name === "MongoParseError") {
      throw new Error("Invalid MongoDB connection settings. Check MONGO_URI.");
    }
    throw new Error("Unable to connect to MongoDB. Check server availability, network access, TLS and the Atlas IP access list.");
  }
};

export default connectDB;
