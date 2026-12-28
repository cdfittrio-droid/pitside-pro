// Optional assistant. Works only when ANTHROPIC_API_KEY and the Supabase settings are in Vercel.
// Without them Pitside offers "Copy question for Claude" instead, which costs nothing.
import{buildPrompt}from"../src/prompt.js";
export const config={maxDuration:60};
export default async function handler(req,res){
  const key=process.env.ANTHROPIC_API_KEY,su=(process.env.VITE_SUPABASE_URL||"").replace(/\/$/,""),sk=process.env.VITE_SUPABASE_ANON_KEY;
  const ready=!!(key&&su&&sk);res.setHeader("Cache-Control","no-store");
  if(req.method==="GET")return res.status(200).json({ready});
  if(req.method!=="POST")return res.status(405).json({error:"POST only"});
  if(!ready)return res.status(501).json({error:"Assistant is not set up"});
  const auth=String(req.headers.authorization||"");if(!/^Bearer .+/.test(auth))return res.status(401).json({error:"Sign in first"});
  const{data,image}=req.body||{};
  if(!data||typeof data!=="object"||JSON.stringify(data).length>60000)return res.status(400).json({error:"Bad request"});
  if(image!=null&&(typeof image!=="string"||image.length>3e6||!/^[A-Za-z0-9+/=]+$/.test(image)))return res.status(400).json({error:"Bad image"});
  try{
    // Counts the question against this user's daily limit. Supabase rejects an invalid sign-in here.
    const q=await fetch(su+"/rest/v1/rpc/pitside_use_ask",{method:"POST",headers:{apikey:sk,Authorization:auth,"Content-Type":"application/json"},body:"{}"});
    if(q.status===401||q.status===403)return res.status(401).json({error:"Sign in again"});if(!q.ok)return res.status(502).json({error:"Limit check failed"});
    if(await q.json()!==true)return res.status(429).json({error:"Daily limit reached"});
    const content=[...(image?[{type:"image",source:{type:"base64",media_type:"image/jpeg",data:image}}]:[]),{type:"text",text:buildPrompt(data,true,!!image)}];
    const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"x-api-key":key,"anthropic-version":"2023-06-01","content-type":"application/json"},body:JSON.stringify({model:process.env.ANTHROPIC_MODEL||"claude-sonnet-5-5",max_tokens:4000,messages:[{role:"user",content}]}),signal:AbortSignal.timeout(55000)});
    if(!r.ok)return res.status(r.status===429?429:502).json({error:"Assistant error"});
    const t=((await r.json()).content||[]).filter(b=>b.type==="text").map(b=>b.text).join("");
    return res.status(200).json({answer:JSON.parse(t.slice(t.indexOf("{"),t.lastIndexOf("}")+1))});
  }catch{return res.status(502).json({error:"Assistant did not answer"})}
}
