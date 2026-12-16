import "dotenv/config";                    
import { MongoClient } from "mongodb";
import dns from "node:dns";

dns.setServers(["8.8.8.8", "1.1.1.1"]);  

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI missing");  

export const client = new MongoClient(uri);  
export const db = client.db("pixelmart");    