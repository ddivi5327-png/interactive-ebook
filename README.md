# Alphabet Bunny: book + server in one project

public/index.html  = the book (kids and parents)
server.js          = login, paid check, progress, letters D to Z
admin/             = your owner page (/admin)
letters.json       = letters D to Z (sent only to paid accounts)

## A. Run on your computer (VS Code)
1. Install Node.js (LTS, version 20 or newer) from nodejs.org.
2. VS Code: File > Open Folder > choose this folder.
3. Open the terminal (Ctrl + `) and run:  npm install
4. Database: on Render create a FREE Postgres (New > Postgres). Write down today + 30 days: it expires then.
   Copy its **External Database URL** (the external one is for your computer).
5. Copy `.env.example` to a new file named `.env` and fill the 3 lines:
   - DATABASE_URL = the External Database URL
   - JWT_SECRET   = node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   - ADMIN_KEY    = run the same command again, use the new text
6. Run:  npm run dev
7. Open http://localhost:3000  (the book) and http://localhost:3000/admin  (owner page).
8. Edit CHAT and PRICE near the top of the script in public/index.html, then refresh.

## B. Test this order
create account > play A, B, C > lock screen > /admin: type ADMIN_KEY + the parent's email > Mark PAID >
in the book press "I have paid: check again" > D to Z open.

## C. Host it on Render (free to start)
1. Push this folder to your GitHub (.env is ignored, never upload it).
2. Render: New > Web Service > your repository.
   Build command: npm install     Start command: npm start     Instance: Free
   Region: the SAME as your database.
3. Environment variables on Render:
   - DATABASE_URL = the **Internal Database URL**
   - JWT_SECRET, ADMIN_KEY = long random texts (you may use new ones)
4. Open your Render address: the book is there. /admin is your owner page. /health says ok.
5. Free plan: the first open after 15 minutes idle takes about a minute. Upgrade the database
   (and the web service, from about $7 a month) before your first real payment.
