// const express = require('express'), cors = require('cors'), helmet = require('helmet');
// const bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken'), crypto = require('crypto');
// const { Pool } = require('pg'), path = require('path');
// const LET = require('./letters.json');
// const { DATABASE_URL, JWT_SECRET, ADMIN_KEY, ALLOWED_ORIGIN } = process.env;
// if (!DATABASE_URL || !JWT_SECRET || !ADMIN_KEY) { console.error('Set DATABASE_URL, JWT_SECRET and ADMIN_KEY'); process.exit(1); }

// const db = new Pool({ connectionString: DATABASE_URL, ssl: /localhost|127\.0\.0\.1/.test(DATABASE_URL) ? false : { rejectUnauthorized: false } });
// const app = express();
// app.set('trust proxy', 1);
// app.use(helmet({ contentSecurityPolicy: false }));
// app.use(cors({ origin: ALLOWED_ORIGIN ? ALLOWED_ORIGIN.split(',').map(s => s.trim()) : false }));
// app.use(express.json({ limit: '10kb' }));

// // very small brute-force guard (per IP + path)
// const hits = new Map();
// const limit = (max, ms) => (req, res, next) => {
//   const k = req.ip + req.path, n = Date.now(), a = (hits.get(k) || []).filter(t => n - t < ms);
//   if (a.length >= max) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
//   a.push(n); hits.set(k, a); next();
// };
// setInterval(() => hits.clear(), 3600e3).unref();

// const wrap = f => (req, res) => f(req, res).catch(e => { console.error(e); res.status(500).json({ error: 'Something went wrong.' }); });
// const tok = id => jwt.sign({ id }, JWT_SECRET, { expiresIn: '30d' });
// const okEmail = e => e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

// // "paid" is always read from the database, so changing it works at once
// const auth = async (req, res, next) => {
//   try {
//     const t = (req.headers.authorization || '').replace('Bearer ', '');
//     const { id } = jwt.verify(t, JWT_SECRET);
//     const r = await db.query('select id,email,paid from users where id=$1', [id]);
//     if (!r.rows[0]) throw new Error('no user');
//     req.user = r.rows[0]; next();
//   } catch (e) { res.status(401).json({ error: 'Please log in again.' }); }
// };

// app.get('/health', (q, r) => r.send('ok'));

// app.post('/api/signup', limit(10, 15 * 60e3), wrap(async (req, res) => {
//   const email = String(req.body.email || '').trim().toLowerCase(), pw = String(req.body.password || '');
//   if (!okEmail(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
//   if (pw.length < 8 || pw.length > 100) return res.status(400).json({ error: 'Password must be 8 to 100 characters.' });
//   const h = await bcrypt.hash(pw, 10);
//   try {
//     const r = await db.query('insert into users(email,pass_hash) values($1,$2) returning id', [email, h]);
//     res.json({ token: tok(r.rows[0].id) });
//   } catch (e) {
//     if (e.code === '23505') return res.status(409).json({ error: 'This email already has an account. Please log in.' });
//     throw e;
//   }
// }));

// app.post('/api/login', limit(10, 15 * 60e3), wrap(async (req, res) => {
//   const email = String(req.body.email || '').trim().toLowerCase(), pw = String(req.body.password || '');
//   const u = (await db.query('select id,pass_hash from users where email=$1', [email])).rows[0];
//   if (!u || !(await bcrypt.compare(pw, u.pass_hash))) return res.status(401).json({ error: 'Wrong email or password.' });
//   res.json({ token: tok(u.id) });
// }));

// app.get('/api/me', auth, wrap(async (req, res) => {
//   const [p, d] = await Promise.all([
//     db.query('select letter from progress where user_id=$1 order by letter', [req.user.id]),
//     db.query("select day::text, seconds from plays where user_id=$1 and day > current_date - 7 order by day", [req.user.id])
//   ]);
//   res.json({ email: req.user.email, paid: req.user.paid, done: p.rows.map(r => r.letter), days: d.rows });
// }));

// app.post('/api/progress', auth, wrap(async (req, res) => {
//   const n = Number(req.body.letter);
//   if (!Number.isInteger(n) || n < 0 || n > 25) return res.status(400).json({ error: 'Bad letter.' });
//   if (n > 2 && !req.user.paid) return res.status(403).json({ error: 'Please unlock the book first.' });
//   await db.query('insert into progress(user_id,letter) values($1,$2) on conflict do nothing', [req.user.id, n]);
//   res.json({ ok: 1 });
// }));

// app.post('/api/ping', auth, wrap(async (req, res) => {
//   const s = Math.min(60, Math.max(1, parseInt(req.body.seconds) || 0));
//   await db.query('insert into plays(user_id,seconds) values($1,$2) on conflict(user_id,day) do update set seconds=plays.seconds+$2', [req.user.id, s]);
//   res.json({ ok: 1 });
// }));

// // letters D to Z are sent only to paid accounts
// app.get('/api/letters', auth, (req, res) =>
//   req.user.paid ? res.json(LET) : res.status(403).json({ error: 'Please unlock the book first.' }));

// // ---- owner tools ----
// const adm = (req, res, next) => {
//   const a = Buffer.from(String(req.headers['x-admin-key'] || '')), b = Buffer.from(ADMIN_KEY);
//   if (a.length === b.length && crypto.timingSafeEqual(a, b)) return next();
//   res.status(401).json({ error: 'Wrong admin key.' });
// };
// app.use('/api/admin', limit(30, 60e3));
// app.get('/api/admin/users', adm, wrap(async (req, res) => {
//   const r = await db.query('select u.email,u.paid,u.paid_at::date::text as paid_on,u.created_at::date::text as joined,count(p.letter)::int as done from users u left join progress p on p.user_id=u.id group by u.id order by u.id desc limit 500');
//   res.json(r.rows);
// }));
// app.post('/api/admin/paid', adm, wrap(async (req, res) => {
//   const email = String(req.body.email || '').trim().toLowerCase();
//   const r = await db.query('update users set paid=$2::boolean, paid_at=case when $2::boolean then coalesce(paid_at,now()) else null end where email=$1 returning email,paid', [email, !!req.body.paid]);
//   r.rows[0] ? res.json(r.rows[0]) : res.status(404).json({ error: 'No account with this email.' });
// }));
// app.use('/admin', express.static(path.join(__dirname, 'admin')));
// app.use(express.static(path.join(__dirname, 'public')));  // the book itself

// const init = () => db.query(`
//   create table if not exists users(id serial primary key, email text unique not null, pass_hash text not null, paid boolean not null default false, created_at timestamptz not null default now());
//   create table if not exists progress(user_id int references users(id) on delete cascade, letter int not null, done_at timestamptz not null default now(), primary key(user_id,letter));
//   create table if not exists plays(user_id int references users(id) on delete cascade, day date not null default current_date, seconds int not null default 0, primary key(user_id,day));
//   alter table users add column if not exists paid_at timestamptz;`);
// init().then(() => app.listen(process.env.PORT || 3000, () => console.log('Server running')))
//   .catch(e => { console.error('Database error:', e.message); process.exit(1); });







// const express = require('express');
// const cors = require('cors');
// const helmet = require('helmet');
// const bcrypt = require('bcryptjs');
// const jwt = require('jsonwebtoken');
// const crypto = require('crypto');
// const mongoose = require('mongoose');
// const path = require('path');

// const LET = require('./letters.json');

// const {
//   DATABASE_URL,
//   JWT_SECRET,
//   ADMIN_KEY,
//   ALLOWED_ORIGIN
// } = process.env;

// // --------------------------------------------------
// // 1. CHECK ENVIRONMENT VARIABLES
// // --------------------------------------------------

// if (!DATABASE_URL || !JWT_SECRET || !ADMIN_KEY) {
//   console.error('Set DATABASE_URL, JWT_SECRET and ADMIN_KEY in .env');
//   process.exit(1);
// }

// // --------------------------------------------------
// // 2. MONGODB MODELS
// // --------------------------------------------------

// const userSchema = new mongoose.Schema({
//   email: {
//     type: String,
//     required: true,
//     unique: true,
//     lowercase: true,
//     trim: true
//   },
//   pass_hash: {
//     type: String,
//     required: true
//   },
//   paid: {
//     type: Boolean,
//     default: false
//   },
//   paid_at: {
//     type: Date,
//     default: null
//   },
//   created_at: {
//     type: Date,
//     default: Date.now
//   }
// });

// const progressSchema = new mongoose.Schema({
//   user_id: {
//     type: mongoose.Schema.Types.ObjectId,
//     ref: 'User',
//     required: true
//   },
//   letter: {
//     type: Number,
//     required: true,
//     min: 0,
//     max: 25
//   },
//   done_at: {
//     type: Date,
//     default: Date.now
//   }
// });

// progressSchema.index(
//   { user_id: 1, letter: 1 },
//   { unique: true }
// );

// const playSchema = new mongoose.Schema({
//   user_id: {
//     type: mongoose.Schema.Types.ObjectId,
//     ref: 'User',
//     required: true
//   },
//   day: {
//     type: String,
//     required: true
//   },
//   seconds: {
//     type: Number,
//     default: 0
//   }
// });

// playSchema.index(
//   { user_id: 1, day: 1 },
//   { unique: true }
// );

// const User = mongoose.model('User', userSchema);
// const Progress = mongoose.model('Progress', progressSchema);
// const Play = mongoose.model('Play', playSchema);

// // --------------------------------------------------
// // 3. DATABASE CONNECTION
// // --------------------------------------------------

// const connectDB = async () => {
//   await mongoose.connect(DATABASE_URL);

//   console.log('MongoDB connected successfully');

//   await Promise.all([
//     User.init(),
//     Progress.init(),
//     Play.init()
//   ]);

//   console.log('MongoDB indexes ready');
// };

// // --------------------------------------------------
// // 4. EXPRESS APP
// // --------------------------------------------------

// const app = express();

// app.set('trust proxy', 1);

// app.use(helmet({
//   contentSecurityPolicy: false
// }));

// app.use(cors({
//   origin: ALLOWED_ORIGIN
//     ? ALLOWED_ORIGIN.split(',').map(s => s.trim())
//     : false
// }));

// app.use(express.json({
//   limit: '10kb'
// }));

// // --------------------------------------------------
// // 5. RATE LIMITING
// // --------------------------------------------------

// const hits = new Map();

// const limit = (max, ms) => (req, res, next) => {
//   const key = req.ip + req.path;
//   const now = Date.now();

//   const attempts = (hits.get(key) || [])
//     .filter(time => now - time < ms);

//   if (attempts.length >= max) {
//     return res.status(429).json({
//       error: 'Too many tries. Please wait a few minutes.'
//     });
//   }

//   attempts.push(now);
//   hits.set(key, attempts);

//   next();
// };

// setInterval(() => {
//   hits.clear();
// }, 3600e3).unref();

// // --------------------------------------------------
// // 6. COMMON HELPERS
// // --------------------------------------------------

// const wrap = fn => (req, res) =>
//   Promise.resolve(fn(req, res)).catch(error => {
//     console.error(error);
//     res.status(500).json({
//       error: 'Something went wrong.'
//     });
//   });

// const tok = id => jwt.sign(
//   { id: String(id) },
//   JWT_SECRET,
//   { expiresIn: '30d' }
// );

// const okEmail = email =>
//   email.length <= 200 &&
//   /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// const getToday = () => {
//   const now = new Date();

//   const year = now.getFullYear();
//   const month = String(now.getMonth() + 1).padStart(2, '0');
//   const day = String(now.getDate()).padStart(2, '0');

//   return `${year}-${month}-${day}`;
// };

// const formatDate = date => {
//   if (!date) return null;

//   return new Date(date).toISOString().slice(0, 10);
// };

// // --------------------------------------------------
// // 7. JWT AUTHENTICATION
// // --------------------------------------------------

// const auth = async (req, res, next) => {
//   try {
//     const token = (req.headers.authorization || '')
//       .replace(/^Bearer\s+/i, '');

//     const decoded = jwt.verify(token, JWT_SECRET);

//     if (!mongoose.isValidObjectId(decoded.id)) {
//       throw new Error('Invalid user ID');
//     }

//     const user = await User.findById(decoded.id)
//       .select('email paid');

//     if (!user) {
//       throw new Error('User not found');
//     }

//     req.user = user;

//     next();
//   } catch (error) {
//     return res.status(401).json({
//       error: 'Please log in again.'
//     });
//   }
// };

// // --------------------------------------------------
// // 8. HEALTH CHECK
// // --------------------------------------------------

// app.get('/health', (req, res) => {
//   res.send('ok');
// });

// // --------------------------------------------------
// // 9. SIGNUP
// // --------------------------------------------------

// app.post(
//   '/api/signup',
//   limit(10, 15 * 60e3),
//   wrap(async (req, res) => {
//     const email = String(req.body.email || '')
//       .trim()
//       .toLowerCase();

//     const password = String(req.body.password || '');

//     if (!okEmail(email)) {
//       return res.status(400).json({
//         error: 'Please enter a valid email.'
//       });
//     }

//     if (password.length < 8 || password.length > 100) {
//       return res.status(400).json({
//         error: 'Password must be 8 to 100 characters.'
//       });
//     }

//     const passwordHash = await bcrypt.hash(password, 10);

//     try {
//       const user = await User.create({
//         email,
//         pass_hash: passwordHash
//       });

//       res.json({
//         token: tok(user._id)
//       });
//     } catch (error) {
//       if (error.code === 11000) {
//         return res.status(409).json({
//           error: 'This email already has an account. Please log in.'
//         });
//       }

//       throw error;
//     }
//   })
// );

// // --------------------------------------------------
// // 10. LOGIN
// // --------------------------------------------------

// app.post(
//   '/api/login',
//   limit(10, 15 * 60e3),
//   wrap(async (req, res) => {
//     const email = String(req.body.email || '')
//       .trim()
//       .toLowerCase();

//     const password = String(req.body.password || '');

//     const user = await User.findOne({ email })
//       .select('pass_hash');

//     if (
//       !user ||
//       !(await bcrypt.compare(password, user.pass_hash))
//     ) {
//       return res.status(401).json({
//         error: 'Wrong email or password.'
//       });
//     }

//     res.json({
//       token: tok(user._id)
//     });
//   })
// );

// // --------------------------------------------------
// // 11. GET PARENT ACCOUNT AND PROGRESS
// // --------------------------------------------------

// app.get(
//   '/api/me',
//   auth,
//   wrap(async (req, res) => {
//     const sevenDaysAgo = new Date();
//     sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

//     const cutoff = formatDate(sevenDaysAgo);

//     const [progress, plays] = await Promise.all([
//       Progress.find({
//         user_id: req.user._id
//       })
//         .sort({ letter: 1 })
//         .select('letter -_id')
//         .lean(),

//       Play.find({
//         user_id: req.user._id,
//         day: { $gt: cutoff }
//       })
//         .sort({ day: 1 })
//         .select('day seconds -_id')
//         .lean()
//     ]);

//     res.json({
//       email: req.user.email,
//       paid: req.user.paid,
//       done: progress.map(item => item.letter),
//       days: plays.map(item => ({
//         day: item.day,
//         seconds: item.seconds
//       }))
//     });
//   })
// );

// // --------------------------------------------------
// // 12. SAVE COMPLETED LETTER
// // --------------------------------------------------

// app.post(
//   '/api/progress',
//   auth,
//   wrap(async (req, res) => {
//     const letter = Number(req.body.letter);

//     if (
//       !Number.isInteger(letter) ||
//       letter < 0 ||
//       letter > 25
//     ) {
//       return res.status(400).json({
//         error: 'Bad letter.'
//       });
//     }

//     if (letter > 2 && !req.user.paid) {
//       return res.status(403).json({
//         error: 'Please unlock the book first.'
//       });
//     }

//     await Progress.updateOne(
//       {
//         user_id: req.user._id,
//         letter
//       },
//       {
//         $setOnInsert: {
//           user_id: req.user._id,
//           letter,
//           done_at: new Date()
//         }
//       },
//       {
//         upsert: true
//       }
//     );

//     res.json({
//       ok: 1
//     });
//   })
// );

// // --------------------------------------------------
// // 13. SAVE PLAYTIME
// // --------------------------------------------------

// app.post(
//   '/api/ping',
//   auth,
//   wrap(async (req, res) => {
//     const seconds = Math.min(
//       60,
//       Math.max(1, parseInt(req.body.seconds, 10) || 0)
//     );

//     const today = getToday();

//     await Play.updateOne(
//       {
//         user_id: req.user._id,
//         day: today
//       },
//       {
//         $inc: {
//           seconds
//         },
//         $setOnInsert: {
//           user_id: req.user._id,
//           day: today
//         }
//       },
//       {
//         upsert: true
//       }
//     );

//     res.json({
//       ok: 1
//     });
//   })
// );

// // --------------------------------------------------
// // 14. GET LETTERS D TO Z
// // --------------------------------------------------

// app.get('/api/letters', auth, (req, res) => {
//   if (!req.user.paid) {
//     return res.status(403).json({
//       error: 'Please unlock the book first.'
//     });
//   }

//   res.json(LET);
// });

// // --------------------------------------------------
// // 15. OWNER ADMIN AUTHENTICATION
// // --------------------------------------------------

// const adm = (req, res, next) => {
//   const providedKey = Buffer.from(
//     String(req.headers['x-admin-key'] || '')
//   );

//   const actualKey = Buffer.from(ADMIN_KEY);

//   if (
//     providedKey.length === actualKey.length &&
//     crypto.timingSafeEqual(providedKey, actualKey)
//   ) {
//     return next();
//   }

//   res.status(401).json({
//     error: 'Wrong admin key.'
//   });
// };

// app.use('/api/admin', limit(30, 60e3));

// // --------------------------------------------------
// // 16. OWNER: GET ALL ACCOUNTS
// // --------------------------------------------------

// app.get(
//   '/api/admin/users',
//   adm,
//   wrap(async (req, res) => {
//     const users = await User.find()
//       .sort({ _id: -1 })
//       .limit(500)
//       .select('email paid paid_at created_at')
//       .lean();

//     const userIds = users.map(user => user._id);

//     const progressCounts = await Progress.aggregate([
//       {
//         $match: {
//           user_id: { $in: userIds }
//         }
//       },
//       {
//         $group: {
//           _id: '$user_id',
//           done: { $sum: 1 }
//         }
//       }
//     ]);

//     const countMap = new Map(
//       progressCounts.map(item => [
//         String(item._id),
//         item.done
//       ])
//     );

//     res.json(
//       users.map(user => ({
//         email: user.email,
//         paid: user.paid,
//         paid_on: formatDate(user.paid_at),
//         joined: formatDate(user.created_at),
//         done: countMap.get(String(user._id)) || 0
//       }))
//     );
//   })
// );

// // --------------------------------------------------
// // 17. OWNER: MARK PAID OR UNPAID
// // --------------------------------------------------

// app.post(
//   '/api/admin/paid',
//   adm,
//   wrap(async (req, res) => {
//     const email = String(req.body.email || '')
//       .trim()
//       .toLowerCase();

//     if (!okEmail(email)) {
//       return res.status(400).json({
//         error: 'Please enter a valid email.'
//       });
//     }

//     const paid = req.body.paid === true;

//     const user = await User.findOneAndUpdate(
//       { email },
//       {
//         $set: {
//           paid,
//           paid_at: paid ? new Date() : null
//         }
//       },
//       {
//         new: true
//       }
//     ).select('email paid');

//     if (!user) {
//       return res.status(404).json({
//         error: 'No account with this email.'
//       });
//     }

//     res.json({
//       email: user.email,
//       paid: user.paid
//     });
//   })
// );

// // --------------------------------------------------
// // 18. STATIC FILES
// // --------------------------------------------------

// app.use(
//   '/admin',
//   express.static(path.join(__dirname, 'admin'))
// );

// app.use(
//   express.static(path.join(__dirname, 'public'))
// );

// // --------------------------------------------------
// // 19. START SERVER AFTER DATABASE CONNECTION
// // --------------------------------------------------

// const startServer = async () => {
//   try {
//     await connectDB();

//     const PORT = process.env.PORT || 3000;

//     app.listen(PORT, () => {
//       console.log(`Server running on port ${PORT}`);
//     });
//   } catch (error) {
//     console.error('Database error:', error.message);
//     process.exit(1);
//   }
// };

// startServer();





const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const mongoose = require('mongoose');
const path = require('path');

const LET = require('./letters.json');

const {
  DATABASE_URL,
  JWT_SECRET,
  ADMIN_KEY,
  ALLOWED_ORIGIN
} = process.env;

// ==================================================
// 1. ENVIRONMENT VARIABLES
// ==================================================

if (!DATABASE_URL || !JWT_SECRET || !ADMIN_KEY) {
  console.error(
    'Set DATABASE_URL, JWT_SECRET and ADMIN_KEY.'
  );
  process.exit(1);
}

// ==================================================
// 2. DATABASE MODELS
// ==================================================

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },

  pass_hash: {
    type: String,
    required: true
  },

  paid: {
    type: Boolean,
    default: false
  },

  paid_at: {
    type: Date,
    default: null
  },

  created_at: {
    type: Date,
    default: Date.now
  }
});

const progressSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  letter: {
    type: Number,
    required: true,
    min: 0,
    max: 25
  },

  done_at: {
    type: Date,
    default: Date.now
  }
});

progressSchema.index(
  { user_id: 1, letter: 1 },
  { unique: true }
);

const playSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  day: {
    type: String,
    required: true
  },

  seconds: {
    type: Number,
    default: 0
  }
});

playSchema.index(
  { user_id: 1, day: 1 },
  { unique: true }
);

const User = mongoose.model('User', userSchema);
const Progress = mongoose.model('Progress', progressSchema);
const Play = mongoose.model('Play', playSchema);

// ==================================================
// 3. DATABASE CONNECTION
// ==================================================

async function connectDB() {
  await mongoose.connect(DATABASE_URL);

  console.log('MongoDB connected');

  await Promise.all([
    User.init(),
    Progress.init(),
    Play.init()
  ]);

  console.log('Database indexes ready');
}

// ==================================================
// 4. EXPRESS CONFIGURATION
// ==================================================

const app = express();

app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: false
}));

app.use(cors({
  origin: ALLOWED_ORIGIN
    ? ALLOWED_ORIGIN.split(',').map(x => x.trim())
    : false
}));

app.use(express.json({
  limit: '10kb'
}));

// ==================================================
// 5. RATE LIMITING
// ==================================================

const hits = new Map();

const limit = (max, ms) => (req, res, next) => {
  const key = req.ip + req.path;
  const now = Date.now();

  const attempts = (hits.get(key) || [])
    .filter(time => now - time < ms);

  if (attempts.length >= max) {
    return res.status(429).json({
      error: 'Too many requests. Please try again later.'
    });
  }

  attempts.push(now);
  hits.set(key, attempts);

  next();
};

setInterval(() => {
  hits.clear();
}, 3600e3).unref();

// ==================================================
// 6. COMMON HELPERS
// ==================================================

const wrap = fn => (req, res) =>
  Promise.resolve(fn(req, res)).catch(error => {
    console.error(error);

    res.status(500).json({
      error: 'Something went wrong.'
    });
  });

const tok = id => jwt.sign(
  { id: String(id) },
  JWT_SECRET,
  { expiresIn: '30d' }
);

const okEmail = email =>
  typeof email === 'string' &&
  email.length <= 200 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const getToday = () => {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-');
};

const formatDate = date => {
  if (!date) return null;

  return new Date(date).toISOString().slice(0, 10);
};

// ==================================================
// 7. USER AUTHENTICATION
// ==================================================

const auth = async (req, res, next) => {
  try {
    const token = (req.headers.authorization || '')
      .replace(/^Bearer\s+/i, '');

    if (!token) {
      throw new Error('Missing token');
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    if (!mongoose.isValidObjectId(decoded.id)) {
      throw new Error('Invalid user ID');
    }

    const user = await User.findById(decoded.id)
      .select('email paid');

    if (!user) {
      throw new Error('User not found');
    }

    req.user = user;

    next();
  } catch (error) {
    return res.status(401).json({
      error: 'Please log in again.'
    });
  }
};

// ==================================================
// 8. HEALTH CHECK
// ==================================================

app.get('/health', (req, res) => {
  res.send('ok');
});

// ==================================================
// 9. SIGNUP
// ==================================================

app.post(
  '/api/signup',
  limit(10, 15 * 60e3),
  wrap(async (req, res) => {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();

    const password = String(req.body.password || '');

    if (!okEmail(email)) {
      return res.status(400).json({
        error: 'Please enter a valid email.'
      });
    }

    if (password.length < 8 || password.length > 100) {
      return res.status(400).json({
        error: 'Password must be 8 to 100 characters.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    try {
      const user = await User.create({
        email,
        pass_hash: passwordHash
      });

      res.json({
        token: tok(user._id)
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          error: 'This email already has an account.'
        });
      }

      throw error;
    }
  })
);

// ==================================================
// 10. LOGIN
// ==================================================

app.post(
  '/api/login',
  limit(10, 15 * 60e3),
  wrap(async (req, res) => {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();

    const password = String(req.body.password || '');

    const user = await User.findOne({ email })
      .select('pass_hash');

    if (
      !user ||
      !(await bcrypt.compare(password, user.pass_hash))
    ) {
      return res.status(401).json({
        error: 'Wrong email or password.'
      });
    }

    res.json({
      token: tok(user._id)
    });
  })
);

// ==================================================
// 11. GET USER ACCOUNT AND PROGRESS
// ==================================================

app.get(
  '/api/me',
  auth,
  wrap(async (req, res) => {
    const sevenDaysAgo = new Date();

    sevenDaysAgo.setDate(
      sevenDaysAgo.getDate() - 7
    );

    const cutoff = formatDate(sevenDaysAgo);

    const [progress, plays] = await Promise.all([
      Progress.find({
        user_id: req.user._id
      })
        .sort({ letter: 1 })
        .select('letter -_id')
        .lean(),

      Play.find({
        user_id: req.user._id,
        day: { $gt: cutoff }
      })
        .sort({ day: 1 })
        .select('day seconds -_id')
        .lean()
    ]);

    res.json({
      email: req.user.email,
      paid: req.user.paid,

      done: progress.map(item => item.letter),

      days: plays.map(item => ({
        day: item.day,
        seconds: item.seconds
      }))
    });
  })
);

// ==================================================
// 12. SAVE COMPLETED LETTER
// ==================================================

app.post(
  '/api/progress',
  auth,
  wrap(async (req, res) => {
    const letter = Number(req.body.letter);

    if (
      !Number.isInteger(letter) ||
      letter < 0 ||
      letter > 25
    ) {
      return res.status(400).json({
        error: 'Invalid letter.'
      });
    }

    // A-C are free.
    // D-Z require paid access.

    if (letter > 2 && !req.user.paid) {
      return res.status(403).json({
        error: 'Please unlock the book first.'
      });
    }

    // Save completion only once.
    // Replaying an existing letter is allowed.

    await Progress.updateOne(
      {
        user_id: req.user._id,
        letter
      },
      {
        $setOnInsert: {
          user_id: req.user._id,
          letter,
          done_at: new Date()
        }
      },
      {
        upsert: true
      }
    );

    res.json({
      ok: true,
      message: 'Progress saved. You can play again.'
    });
  })
);

// ==================================================
// 13. SAVE PLAYTIME
// ==================================================

app.post(
  '/api/ping',
  auth,
  wrap(async (req, res) => {
    const seconds = Math.min(
      60,
      Math.max(
        1,
        parseInt(req.body.seconds, 10) || 0
      )
    );

    const today = getToday();

    await Play.updateOne(
      {
        user_id: req.user._id,
        day: today
      },
      {
        $inc: {
          seconds
        },

        $setOnInsert: {
          user_id: req.user._id,
          day: today
        }
      },
      {
        upsert: true
      }
    );

    res.json({
      ok: true
    });
  })
);

// ==================================================
// 14. GET LETTERS D TO Z
// ==================================================

app.get(
  '/api/letters',
  auth,
  (req, res) => {
    if (!req.user.paid) {
      return res.status(403).json({
        error: 'Please unlock the book first.'
      });
    }

    res.json(LET);
  }
);

// ==================================================
// 15. ADMIN AUTHENTICATION
// ==================================================

const adm = (req, res, next) => {
  const providedKey = Buffer.from(
    String(req.headers['x-admin-key'] || '')
  );

  const actualKey = Buffer.from(ADMIN_KEY);

  if (
    providedKey.length === actualKey.length &&
    crypto.timingSafeEqual(providedKey, actualKey)
  ) {
    return next();
  }

  return res.status(401).json({
    error: 'Wrong admin key.'
  });
};

app.use(
  '/api/admin',
  limit(30, 60e3)
);

// ==================================================
// 16. ADMIN: GET ALL ACCOUNTS
// ==================================================

app.get(
  '/api/admin/users',
  adm,
  wrap(async (req, res) => {
    const users = await User.find()
      .sort({ _id: -1 })
      .limit(500)
      .select('email paid paid_at created_at')
      .lean();

    const userIds = users.map(user => user._id);

    const progressCounts = await Progress.aggregate([
      {
        $match: {
          user_id: { $in: userIds }
        }
      },
      {
        $group: {
          _id: '$user_id',
          done: { $sum: 1 }
        }
      }
    ]);

    const countMap = new Map(
      progressCounts.map(item => [
        String(item._id),
        item.done
      ])
    );

    res.json(
      users.map(user => ({
        email: user.email,
        paid: user.paid,
        paid_on: formatDate(user.paid_at),
        joined: formatDate(user.created_at),

        done: countMap.get(
          String(user._id)
        ) || 0
      }))
    );
  })
);

// ==================================================
// 17. ADMIN: MARK PAID OR NOT PAID
// ==================================================

app.post(
  '/api/admin/paid',
  adm,
  wrap(async (req, res) => {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();

    if (!okEmail(email)) {
      return res.status(400).json({
        error: 'Please enter a valid email.'
      });
    }

    if (typeof req.body.paid !== 'boolean') {
      return res.status(400).json({
        error: 'Paid status must be true or false.'
      });
    }

    const paid = req.body.paid;

    const user = await User.findOneAndUpdate(
      { email },
      {
        $set: {
          paid,
          paid_at: paid ? new Date() : null
        }
      },
      {
        new: true
      }
    ).select('email paid');

    if (!user) {
      return res.status(404).json({
        error: 'No account with this email.'
      });
    }

    res.json({
      email: user.email,
      paid: user.paid,
      message: paid
        ? 'Account marked PAID.'
        : 'Account marked NOT PAID.'
    });
  })
);

// ==================================================
// 18. ADMIN: DELETE ACCOUNT
// ==================================================

app.post(
  '/api/admin/delete',
  adm,
  wrap(async (req, res) => {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();

    if (!okEmail(email)) {
      return res.status(400).json({
        error: 'Please enter a valid email.'
      });
    }

    const user = await User.findOne({ email })
      .select('_id email');

    if (!user) {
      return res.status(404).json({
        error: 'Account not found.'
      });
    }

    // Delete the user's saved progress.

    await Progress.deleteMany({
      user_id: user._id
    });

    // Delete the user's playtime.

    await Play.deleteMany({
      user_id: user._id
    });

    // Delete the parent account.

    await User.deleteOne({
      _id: user._id
    });

    res.json({
      ok: true,
      email: user.email,
      message: 'Account and associated data deleted.'
    });
  })
);

// ==================================================
// 19. STATIC FILES
// ==================================================

app.use(
  '/admin',
  express.static(
    path.join(__dirname, 'admin')
  )
);

app.use(
  express.static(
    path.join(__dirname, 'public')
  )
);

// ==================================================
// 20. 404 HANDLER
// ==================================================

app.use((req, res) => {
  res.status(404).json({
    error: 'Page or API endpoint not found.'
  });
});

// ==================================================
// 21. START SERVER
// ==================================================

async function startServer() {
  try {
    await connectDB();

    const PORT = process.env.PORT || 3000;

    app.listen(PORT, () => {
      console.log(
        `Server running on port ${PORT}`
      );
    });

  } catch (error) {
    console.error(
      'Server startup failed:',
      error.message
    );

    process.exit(1);
  }
}

startServer();
