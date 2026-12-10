# রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস (Rashid Tiles & Flooring Solutions)

**অম্বিকাপুর, ফরিদপুর, বাংলাদেশ** | *ডিজাইন • নির্মাণ • স্থায়িত্ব*

---

## ১. প্রোডাকশন কাস্টম ডোমেইন ও প্রিভিউ ইউআরএল

- **Production Base URL:** `https://www.rashid-tails.com` (`CANONICAL_HOST=www.rashid-tails.com`)
- **Apex Redirect:** `https://rashid-tails.com/*` → `301` → `https://www.rashid-tails.com/*` (path ও query অক্ষুণ্ণ রেখে)
- **AI Studio Preview URL:** `https://rashid-tiles.ai.studio`
- **Origin Cloudflare Worker:** `rashid-tails-com` (`cloudflare-worker/rashid-tails-com.js`)
- **CORS Allowlist:** `https://www.rashid-tails.com` ও `https://rashid-tiles.ai.studio` (শুধুমাত্র এই ২টি)

### পাবলিক ও প্রাইভেট রুটসমূহ
- **হোম পেজ:** `/`
- **হাই-রেজুলেশন ডিজাইন ক্যাটালগ:** `/catalog`
- **সেবা ও ইন্টারেক্টিভ খরচ ক্যালকুলেটর (PDF এক্সপোর্টসহ):** `/services`
- **প্রজেক্ট গ্যালারি ও বিবরণ:** `/projects`
- **প্রজেক্ট কোটেশন অনুরোধ:** `/quote`
- **যোগাযোগ ও ঠিকানা:** `/contact`
- **মালিকের ডিজিটাল প্রোফাইল ও QR কোড কার্ড:** `/rashid` এবং `/owner.html`
- **প্রাইভেট অ্যাডমিন ERP ও CMS ড্যাশবোর্ড:** `/rt-admin` বা `/erp`
- **OAuth Handler:** `https://www.rashid-tails.com/__/auth/handler` (Authorized domain: `rashid-tails.com`, `www.rashid-tails.com`)
- **ভেরিফিকেশন ও SEO এন্ডপয়েন্ট (Unauthenticated):** `/.well-known/acme-challenge/*`, `/google*.html`, `/robots.txt`, `/sitemap.xml`, `/api/health`

---

## ২. এনভায়রনমেন্ট ভেরিয়েবল কনফিগারেশন (Environment Variables)

```env
NODE_ENV="production"
APP_BASE_URL="https://www.rashid-tails.com"
CANONICAL_HOST="www.rashid-tails.com"
APP_URL="https://www.rashid-tails.com"
OAUTH_REDIRECT_URI="https://www.rashid-tails.com/__/auth/handler"
AUTHORIZED_DOMAINS="www.rashid-tails.com,rashid-tails.com,rashid-tiles.ai.studio"
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
AUTH_SECRET="YOUR_RANDOM_32_PLUS_CHAR_SECRET"
INITIAL_ADMIN_PASSWORD="YOUR_SECURE_ADMIN_PASSWORD"
GOOGLE_SITE_VERIFICATION_FILE="googleXXXXXXXXXXXXXXXX.html"
ACME_CHALLENGE_TOKEN=""
ACME_CHALLENGE_CONTENT=""
```

---

## ৩. প্রোডাকশন বিল্ড, Cloud Run ও Cloudflare Worker ডিপ্লয়

```bash
# ১. Cloud Run ব্যাকএন্ড ডিপ্লয়
gcloud run deploy rashid-tiles-platform \
  --source . \
  --region asia-south1 \
  --platform managed \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,APP_BASE_URL=https://www.rashid-tails.com,CANONICAL_HOST=www.rashid-tails.com,APP_URL=https://www.rashid-tails.com" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest,AUTH_SECRET=AUTH_SECRET:latest,INITIAL_ADMIN_PASSWORD=INITIAL_ADMIN_PASSWORD:latest"

# ২. Cloudflare Worker (rashid-tails-com) ডিপ্লয়
npx wrangler deploy --config cloudflare-worker/wrangler.toml
```

---

## ৪. Google Search Console, OAuth ও ডোমেইন ভেরিফিকেশন

1. **ACME SSL ভেরিফিকেশন:** `/.well-known/acme-challenge/*` রুটটি সরাসরি `public/.well-known/acme-challenge/` অথবা `ACME_CHALLENGE_TOKEN` ও `ACME_CHALLENGE_CONTENT` থেকে unauthenticated হিসেবে পরিবেশন করা হয়।
2. **Google Search Console HTML ভেরিফিকেশন:** `GOOGLE_SITE_VERIFICATION_FILE="googleXXXXXXXXXXXXXXXX.html"` সেট করুন অথবা ফাইলটি `public/`-এ রাখুন — সার্ভার `/google*.html` লগইন ছাড়াই পরিবেশন করবে। এরপর Search Console-এ `https://www.rashid-tails.com/sitemap.xml` সাবমিট করুন।
3. **OAuth / Firebase Console (যদি Google/Firebase Auth ব্যবহার করেন):** Google Cloud OAuth Client-এ Authorized Redirect URI হিসেবে `https://www.rashid-tails.com/__/auth/handler` এবং Authorized Domain হিসেবে `rashid-tails.com` ও `www.rashid-tails.com` যুক্ত করুন।
