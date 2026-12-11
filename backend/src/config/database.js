import dns from 'node:dns';
import mongoose from 'mongoose';

let connectionPromise;

export function connectDatabase() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');

  if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose.connection);
  if (connectionPromise) return connectionPromise;

  const dnsServersSetting = process.env.MONGODB_DNS_SERVERS?.trim();
  if (dnsServersSetting) {
    const dnsServers = dnsServersSetting.split(',').map((server) => server.trim());
    if (dnsServers.some((server) => !server)) {
      throw new Error('MONGODB_DNS_SERVERS must be a comma-separated list of DNS server addresses');
    }
    dns.setServers(dnsServers);
  }

  connectionPromise = mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
      console.log('Connected to MongoDB');
      return mongoose.connection;
    })
    .catch((error) => {
      connectionPromise = undefined;
      throw error;
    });

  return connectionPromise;
}
