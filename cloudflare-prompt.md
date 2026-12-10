# কোডেক্স / এআই কোডিং এজেন্টের জন্য প্রম্পট (Prompt for Codebase Completion & Custom Domain)

নিচের সম্পূর্ণ প্রম্পটটি কপি করে যেকোনো এআই কোডিং এজেন্ট বা কোডেক্সে দিয়ে আপনি পুরো অ্যাপ্লিকেশনটি এক ক্লিকে প্রোডাকশনে ডিপ্লয় ও কনফিগার করতে পারবেন:

```markdown
Role & Scope:
You are a senior full-stack architect and brand designer. Complete and optimize the production setup for "Rashid Tiles & Flooring Solutions" (রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস), Ambikapur, Faridpur, Bangladesh.

Key Features & Specifications to Ensure:
1. Brand Identity & Visuals:
   - Bengali Name: রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস
   - English Name: Rashid Tiles & Flooring Solutions
   - Tagline: ডিজাইন • নির্মাণ • স্থায়িত্ব
   - Official uploaded owner portrait & corporate logo properly integrated across all profile cards and header.
2. Real-Time Instant Digital Business Card Download:
   - In the Owner Profile page (/rashid), add an instant "ভিজিটিং কার্ড ডাউনলোড" (Download Business Card) button.
   - Generates and downloads a high-resolution, standalone, printable HTML business card (`rashid-tiles-digital-business-card.html`) featuring the official logo, owner photo, full contact info, office address in Ambikapur Faridpur, and a live scannable QR code linking directly to the owner profile.
3. Production Domain & Routing Configuration:
   - APP_BASE_URL=https://www.rashid-tails.com
   - CANONICAL_HOST=www.rashid-tails.com
   - Apex domain `rashid-tails.com` redirects 301 to `https://www.rashid-tails.com` preserving path and query parameters.
   - Strict CORS allowing only `https://www.rashid-tails.com` and `https://www.rashid-tiles.ai.studio`.
   - Unauthenticated passthrough for `/.well-known/acme-challenge/*`, `/google*.html`, and `/__/auth/handler`.
   - Health check endpoint `GET /healthz` returning {"status":"ok"}.
```
