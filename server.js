require("dotenv").config();
const express = require("express");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const DATA = path.join(__dirname, "data.sqlite");
const uploadDir = path.join(__dirname, "uploads", "receipts");
fs.mkdirSync(uploadDir, { recursive: true });

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.includes("change-this")) {
  console.warn("WARNING: Set a unique SESSION_SECRET in .env before public deployment.");
}
const db = new Database(DATA);
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'user',
 plan TEXT NOT NULL DEFAULT 'free',
 premium_until TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS payments (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 reference TEXT NOT NULL UNIQUE,
 user_id INTEGER NOT NULL,
 plan TEXT NOT NULL,
 amount INTEGER NOT NULL,
 currency TEXT NOT NULL DEFAULT 'TMT',
 receipt_path TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending',
 admin_note TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 reviewed_at TEXT,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS settings (
 key TEXT PRIMARY KEY,
 value TEXT NOT NULL
);
`);
const defaults = {
  "price_premium": "19",
  "price_plus": "39",
  "payment_phone": process.env.PAYMENT_PHONE || "+99364093883",
  "app_name": process.env.APP_NAME || "TÜRKMEN KÖMEKÇI"
};
for (const [k,v] of Object.entries(defaults)) {
  db.prepare("INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)").run(k,v);
}

const adminEmail = (process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || "ChangeThisPassword123!";
if (!db.prepare("SELECT id FROM users WHERE email=?").get(adminEmail)) {
  const hash = bcrypt.hashSync(adminPassword, 12);
  db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?, 'admin')")
    .run("Administrator", adminEmail, hash);
  console.log(`Admin account created: ${adminEmail}. Change its password immediately.`);
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  store: new SQLiteStore({ db: "sessions.sqlite", dir: __dirname }),
  secret: process.env.SESSION_SECRET || crypto.randomBytes(48).toString("hex"),
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 7*24*60*60*1000 }
}));
app.use("/api", rateLimit({ windowMs: 15*60*1000, limit: 180, standardHeaders: "draft-7", legacyHeaders: false }));

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, uploadDir),
  filename: (_, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${path.extname(file.originalname).toLowerCase()}`)
});
const receiptUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    const ok = ["image/jpeg","image/png","image/webp","application/pdf"].includes(file.mimetype);
    cb(ok ? null : new Error("Diňe JPG, PNG, WEBP ýa-da PDF kabul edilýär."), ok);
  }
});

const getSettings = () => Object.fromEntries(db.prepare("SELECT key,value FROM settings").all().map(x => [x.key,x.value]));
const safeUser = u => ({ id:u.id, name:u.name, email:u.email, role:u.role, plan:u.plan, premium_until:u.premium_until });
const requireAuth = (req,res,next) => req.session.userId ? next() : res.status(401).json({error:"Ilki ulgama giriň."});
const requireAdmin = (req,res,next) => {
  const u = req.session.userId && db.prepare("SELECT * FROM users WHERE id=?").get(req.session.userId);
  if (!u || u.role !== "admin") return res.status(403).json({error:"Diňe administrator üçin."});
  req.admin = u; next();
};

app.get("/api/health", (_,res) => res.json({ok:true, aiEnabled:false, message:"Töleg we admin ulgamy işleýär. AI soňundan birikdiriler."}));
app.get("/api/config", (_,res) => {
  const s=getSettings();
  res.json({appName:s.app_name, paymentPhone:s.payment_phone, prices:{premium:Number(s.price_premium),plus:Number(s.price_plus)}, aiEnabled:false});
});
app.post("/api/register", rateLimit({windowMs:3600000,limit:15}), async (req,res) => {
  const {name,email,password}=req.body||{};
  if (!name || !email || !password || password.length<8) return res.status(400).json({error:"Adyňyzy, e-poçtaňyzy we azyndan 8 belgili paroly giriziň."});
  try {
    const hash=await bcrypt.hash(password,12);
    const info=db.prepare("INSERT INTO users(name,email,password_hash) VALUES(?,?,?)").run(name.trim(),email.trim().toLowerCase(),hash);
    req.session.userId=info.lastInsertRowid;
    res.json({user:safeUser(db.prepare("SELECT * FROM users WHERE id=?").get(info.lastInsertRowid))});
  } catch { res.status(409).json({error:"Bu e-poçta eýýäm hasaba alnan bolmagy mümkin."}); }
});
app.post("/api/login", rateLimit({windowMs:900000,limit:20}), async (req,res) => {
  const {email,password}=req.body||{};
  const u=db.prepare("SELECT * FROM users WHERE email=?").get(String(email||"").toLowerCase().trim());
  if (!u || !await bcrypt.compare(password||"",u.password_hash)) return res.status(401).json({error:"E-poçta ýa-da parol nädogry."});
  req.session.userId=u.id; res.json({user:safeUser(u)});
});
app.post("/api/logout", (req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get("/api/me", (req,res)=>{
  if(!req.session.userId) return res.json({user:null});
  const u=db.prepare("SELECT * FROM users WHERE id=?").get(req.session.userId);
  res.json({user:u?safeUser(u):null});
});

app.post("/api/payments", requireAuth, receiptUpload.single("receipt"), (req,res)=>{
  if(!req.file) return res.status(400).json({error:"Töleg çekini ýüklemegiňiz zerur."});
  const plan=String(req.body.plan||"");
  const s=getSettings();
  const amount=plan==="premium"?Number(s.price_premium):plan==="plus"?Number(s.price_plus):0;
  if(!amount || !Number.isInteger(amount) || amount<1) {
    fs.unlinkSync(req.file.path); return res.status(400).json({error:"Paket nädogry ýa-da bahasy sazlanmadyk."});
  }
  const reference="TK-"+Date.now().toString(36).toUpperCase()+"-"+crypto.randomBytes(3).toString("hex").toUpperCase();
  db.prepare("INSERT INTO payments(reference,user_id,plan,amount,receipt_path) VALUES(?,?,?,?,?)")
    .run(reference,req.session.userId,plan,amount,req.file.filename);
  res.json({ok:true,reference,message:"Töleg talaby ugradyldy. Admin tölegi SMS maglumatlary bilen deňeşdirip barlar."});
});
app.get("/api/my-payments",requireAuth,(req,res)=>{
  const rows=db.prepare("SELECT reference,plan,amount,currency,status,admin_note,created_at,reviewed_at FROM payments WHERE user_id=? ORDER BY id DESC").all(req.session.userId);
  res.json({payments:rows});
});

app.get("/api/admin/summary",requireAdmin,(req,res)=>{
  const counts=db.prepare("SELECT status,COUNT(*) count FROM payments GROUP BY status").all();
  const revenue=db.prepare("SELECT COALESCE(SUM(amount),0) total FROM payments WHERE status='approved'").get().total;
  const users=db.prepare("SELECT COUNT(*) count FROM users WHERE role='user'").get().count;
  res.json({counts,revenue,users,settings:getSettings()});
});
app.get("/api/admin/payments",requireAdmin,(req,res)=>{
  const rows=db.prepare(`SELECT p.*,u.name,u.email FROM payments p JOIN users u ON u.id=p.user_id ORDER BY p.id DESC`).all();
  res.json({payments:rows.map(p=>({...p,receipt_url:"/api/admin/receipt/"+p.id}))});
});
app.get("/api/admin/receipt/:id",requireAdmin,(req,res)=>{
  const p=db.prepare("SELECT receipt_path FROM payments WHERE id=?").get(req.params.id);
  if(!p) return res.sendStatus(404);
  const full=path.join(uploadDir,path.basename(p.receipt_path));
  if(!fs.existsSync(full)) return res.sendStatus(404);
  res.sendFile(full);
});
app.post("/api/admin/payments/:id/review",requireAdmin,(req,res)=>{
  const p=db.prepare("SELECT * FROM payments WHERE id=?").get(req.params.id);
  if(!p) return res.sendStatus(404);
  const {decision,note}=req.body||{};
  if(!["approved","rejected"].includes(decision)) return res.status(400).json({error:"Karar nädogry."});
  const update=db.transaction(()=>{
    db.prepare("UPDATE payments SET status=?,admin_note=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=?").run(decision,String(note||"").slice(0,500),p.id);
    if(decision==="approved"){
      const days=30;
      db.prepare(`UPDATE users SET plan=?,premium_until= date(
        CASE WHEN premium_until IS NOT NULL AND premium_until > date('now') THEN premium_until ELSE date('now') END,
        '+' || ? || ' days') WHERE id=?`).run(p.plan,days,p.user_id);
    }
  });
  update(); res.json({ok:true});
});
app.post("/api/admin/settings",requireAdmin,(req,res)=>{
  const {premium,plus,paymentPhone}=req.body||{};
  for(const [key,value] of [["price_premium",premium],["price_plus",plus],["payment_phone",paymentPhone]]){
    if(value===undefined) continue;
    const v=String(value).trim();
    if(key.startsWith("price_") && (!/^\d+$/.test(v)||Number(v)<1||Number(v)>1000000)) return res.status(400).json({error:"Bahany dogry giriziň."});
    if(key==="payment_phone" && !/^\+?[0-9]{8,16}$/.test(v)) return res.status(400).json({error:"Telefon belgisi nädogry."});
    db.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(key,v);
  }
  res.json({ok:true,settings:getSettings()});
});
app.get("/api/admin/users",requireAdmin,(req,res)=>{
  res.json({users:db.prepare("SELECT id,name,email,plan,premium_until,created_at FROM users WHERE role='user' ORDER BY id DESC").all()});
});
app.post("/api/admin/users/:id/plan",requireAdmin,(req,res)=>{
  const {plan,days}=req.body||{};
  if(!["free","premium","plus"].includes(plan)) return res.status(400).json({error:"Paket nädogry."});
  if(plan==="free") db.prepare("UPDATE users SET plan='free',premium_until=NULL WHERE id=?").run(req.params.id);
  else {
    const d=Math.max(1,Math.min(3650,Number(days)||30));
    db.prepare("UPDATE users SET plan=?,premium_until=date('now','+' || ? || ' days') WHERE id=?").run(plan,d,req.params.id);
  }
  res.json({ok:true});
});

app.use(express.static(path.join(__dirname,"public")));
app.get("*",(_,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.use((err,req,res,next)=>{
  console.error(err);
  res.status(400).json({error:err.message||"Ýalňyşlyk ýüze çykdy."});
});
app.listen(PORT,()=>console.log(`TÜRKMEN KÖMEKÇI running at http://localhost:${PORT}`));
