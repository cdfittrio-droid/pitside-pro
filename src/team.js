// Team logins: the company's people and roles, set on the server. Platform screens for us, in the subscription edition.
export const EDITION=import.meta.env.VITE_EDITION||"subscription",SUB=EDITION==="subscription";
const tg=(c,t)=>`<span class="tag ${c}">${t}</span>`;
export const ROLE_NAMES={owner:"Owner",manager:"Manager",technician:"Technician",storeman:"Storeman",client:"Client"};
export const MODULES=[["safety","Safety"],["tools","Tools and PPE"],["planner","Planner"],["orders","Parts orders"],["stock","Stock"],["customers","Customers"],["quotes","Quotes"],["field","Field service"],["admin","Admin, HR and invoices"]];
export const PLANS={Basic:["safety","tools"],Standard:["safety","tools","planner","orders","stock","customers","quotes"],Pro:MODULES.map(m=>m[0])};
const TAB_MOD={customers:"customers",safety:"safety",tools:"tools",planner:"planner",field:"field",orders:"orders",admin:"admin"};
export function tabsFor(tabs,org,platform){let L=tabs;if(org){if(org.role==="client")L=["diagnose","library"];else L=L.filter(t=>!TAB_MOD[t]||org.modules.includes(TAB_MOD[t]))}else if(SUB)L=[];if(SUB&&platform)L=[...L,"platform"];return L}
export const roleOf=org=>ROLE_NAMES[org?.role]||"Owner";

// ---------- sign-in gate for the subscription edition ----------
export function gateHTML(c){const{esc,store}=c,a=store.account(),M=store.me();if(!store.cloud)return`<div class="gate"><h2>Pitside is being set up</h2><p>Sign-in opens soon. Contact Pitside Field Services for access.</p></div>`;
  if(!a||a.expired)return`<div class="gate"><h2>Sign in to Pitside</h2><p>Use the email your company added you with. The first time, tap "Create login", confirm the email we send, then sign in.</p><div class="stk"><label>Email<input id="f-email" type="email" autocomplete="username"></label><label>Password<input id="f-pass" type="password" minlength="8" autocomplete="current-password"></label><div class="row"><button type="button" data-a="signin">Sign in</button><button type="button" class="b2" data-a="signup">Create login</button><button type="button" class="bx" data-a="forgot">Forgot password</button></div><p id="ee" class="stop" hidden></p></div></div>`;
  if(!M)return`<div class="gate"><h2>Checking your account</h2><p>Pitside needs signal once to check your company and role.</p></div>`;
  return`<div class="gate"><h2>Not linked to a company yet</h2><p>You are signed in as <b>${esc(a.email)}</b>, but no company has added this email. Ask your company's Pitside owner to add you, then tap Check again.</p><div class="row"><button data-a="mecheck">Check again</button><button class="b2" data-a="signout">Sign out</button></div></div>`}

// ---------- team: owner manages people ----------
export function teamHTML(c){const{esc,store,T}=c,o=store.org(),own=o?.role==="owner";
  if(!T)return`<h2>Team</h2><p>Loading the team list...</p>`;if(T.err)return`<h2>Team</h2><p class="stop">${esc(T.err)}</p>`;
  const used=T.members.filter(m=>m.active&&m.role!=="client").length+T.invites.filter(i=>i.role!=="client").length,roles=Object.entries(ROLE_NAMES).filter(([k])=>k!=="owner");
  return`<h2>Team, ${esc(o.name)}</h2><p>${used} of ${o.seats} user places used${SUB?` on the ${esc(o.plan)} plan`:""}. Clients for the portal do not use a place.</p>
  ${T.members.map((m,i)=>`<div class="item tm"><span class="row sp"><b>${esc(m.name||m.email)}</b>${m.active?tg("",ROLE_NAMES[m.role]):tg("r","Switched off")}</span><span class="mute">${esc(m.email||"")}</span>
    ${own&&m.role!=="owner"&&(m.email||"").toLowerCase()!==T.self?`<div class="row" style="margin-top:8px"><select aria-label="Role for ${esc(m.email)}" id="tr-${i}">${roles.map(([k,v])=>`<option value="${k}"${k===m.role?" selected":""}>${v}</option>`).join("")}</select><label class="ck" style="margin:0"><input type="checkbox" id="ta-${i}"${m.active?" checked":""}>Can sign in</label><button type="button" class="b2" data-a="tmset" data-i="${i}">Save</button></div>`:""}</div>`).join("")}
  ${T.invites.length?`<h3>Waiting to sign up</h3>${T.invites.map(i=>`<div class="item"><span class="row sp"><b>${esc(i.name||i.email)}</b>${tg("y",ROLE_NAMES[i.role])}</span><span class="mute">${esc(i.email)}. They join when they create a login with this email.</span>${own?`<div class="row" style="margin-top:6px"><button type="button" class="bx" data-a="tmcancel" data-e="${esc(i.email)}">Cancel</button></div>`:""}</div>`).join("")}`:""}
  ${own?`<h3>Add a person</h3><div class="stk"><div class="g2"><label>Email<input id="tm-em" type="email" autocomplete="off"></label><label>Name<input id="tm-nm" autocomplete="off"></label></div><label>Role<select id="tm-r">${roles.map(([k,v])=>`<option value="${k}"${k==="technician"?" selected":""}>${v}</option>`).join("")}</select></label><button type="button" data-a="tmadd">Add person</button><p class="sm mute">Manager: everything except Admin. Technician: diagnosis, machines, safety, tools and jobs, without prices. Storeman: adds parts orders and stock. ${SUB?"Only Pitside can add or change an owner.":""}</p></div>`:`<p class="sm mute">Only the company owner can add or change people.</p>`}`}

// ---------- platform: us, in the subscription edition ----------
export function platformHTML(c){const{esc,P,t}=c;
  if(!P)return`<h2>Platform</h2><p>Loading companies...</p>`;if(P.err)return`<h2>Platform</h2><p class="stop">${esc(P.err)}</p>`;
  const L=P.list,st=g=>{const late=g.paid_until&&g.paid_until<t,ro=g.paid_until&&addD(g.paid_until,g.grace_days)<t;return g.status==="suspended"?tg("r","Suspended"):g.status==="cancelled"?tg("r","Cancelled"):ro?tg("r","Unpaid, read only"):late?tg("y","Payment late"):g.status==="trial"?tg("y","Trial"):tg("","Active")};
  const due=L.filter(g=>g.status!=="cancelled"&&g.paid_until&&g.paid_until<=addD(t,7));
  return`<div class="row sp"><h2>Platform</h2><span class="row"><button data-a="orgnew">New customer company</button><button class="b2" data-a="plreload">Refresh</button></span></div>
  <div class="kp"><div><b>${L.filter(g=>["active","trial"].includes(g.status)).length}</b>Active companies</div><div><b>${L.reduce((s,g)=>s+(["active","trial"].includes(g.status)?g.used:0),0)}</b>Users</div><div><b>${due.length}</b>Payment due within 7 days</div></div>
  ${L.map(g=>`<button class="item" data-a="orgedit" data-id="${esc(g.id)}"><span class="row sp"><b>${esc(g.name)}</b>${st(g)}</span><span class="mute">${esc([g.plan,g.used+" of "+g.seats+" users",g.paid_until?"paid until "+g.paid_until:"no end date",(g.owners||[]).join(", ")||((g.invited||[]).length?"owner invited: "+g.invited.join(", "):"no owner yet"),g.records+" records",g.last?"last used "+String(g.last).slice(0,10):""].filter(Boolean).join(", "))}</span></button>`).join("")||`<div class="empty"><h3>No customer companies yet</h3><p>Add a company, choose its plan and user places, and invite its owner by email.</p></div>`}
  <p class="sm mute">Pitside cannot read customers' records. You see only the company, plan, users and how much it is used.</p>`}
export const addD=(d,n)=>{const x=new Date(d+"T12:00:00");x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
export function orgDialog(x,id,U){const{esc,F,A,Q}=U,N='inputmode="numeric"';x.modules??=[];
  return`<h2>${id?esc(x.name):"New customer company"}</h2><div class="stk">${F("Company name","name","required")}<div class="g2">${Q("Plan","plan",Object.keys(PLANS))}${F("User places","seats",N+" required")}</div>
  <div><b>Modules</b><p class="sm mute">Machines, jobs, diagnosis and manuals are in every plan. Choosing a plan ticks its modules, and you can change them.</p>${MODULES.map(([k,v])=>`<label class="ck"><input type="checkbox" id="f-mod-${k}" name="mod.${k}"${x.modules.includes(k)||x.mod?.[k]?" checked":""}>${v}</label>`).join("")}</div>
  <div class="g2">${F("Paid until","paid_until",'type="date"')}${F("Days of grace after that","grace_days",N)}</div>${id?Q("Status","status",["active","trial","suspended","cancelled"]):""}
  ${id?`<div class="row"><button type="button" class="b2" data-a="orgmonth">Add one month</button></div>`:`<div class="g2">${F("Owner's email","owner_email",'type="email" required')}${F("Owner's name","owner_name")}</div>`}
  <div class="g2">${F("Contact person","contact")}${F("Phone","phone",'type="tel"')}</div>${A("Notes","notes",'placeholder="Price agreed, invoice details"')}
  ${id?`<p class="sm mute">When the paid-until date plus the grace days has passed, the company can still see its records but cannot change them, until you add a month.</p>`:""}</div>`}
export function orgCheck(x){x.name=String(x.name||"").trim();if(!x.name)return"Enter the company name.";const s=parseInt(x.seats,10);if(!(s>=1&&s<=1000))return"Enter the number of user places.";x.seats=s;x.grace_days=parseInt(x.grace_days,10);if(!(x.grace_days>=0&&x.grace_days<=60))x.grace_days=7;
  x.modules=MODULES.map(m=>m[0]).filter(k=>x.mod?x.mod[k]:x.modules.includes(k));return""}
