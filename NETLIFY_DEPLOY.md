# Netlify Deploy Guide — বাংলাদেশের ক্রাইম ম্যাপ

এই প্রোজেক্টটি **Netlify**-তে সরাসরি ডেপ্লয় করার জন্য প্রস্তুত (`netlify.toml`, `netlify/functions/crawl.ts`, `public/_redirects`, `firebase-applet-config.json` সহ)।

## ১. Netlify Build Settings (অটো-ডিটেক্ট হবে)
- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **Functions directory:** `netlify/functions`

## ২. Map API Key (ঐচ্ছিক — না দিলেও ম্যাপ চলবে!)
কোনো API Key ছাড়াই **OpenStreetMap / CARTO ফ্রি ম্যাপ** Netlify-তে সরাসরি চালু থাকবে (ডার্ক/লাইট মোড, পিন ও হটস্পট সার্কেলসহ)।  
Google Maps ব্যবহার করতে চাইলে শুধু নিচের variable-টি যোগ করুন:
- `VITE_GOOGLE_MAPS_API_KEY` = আপনার Google Maps JavaScript API Key

*(Firebase config ইতিমধ্যেই `firebase-applet-config.json`-এ যুক্ত আছে এবং `firestore.rules` ডিপ্লয় করা আছে, তাই আলাদা Firebase env var দরকার নেই।)*

## ৩. Firebase Authentication (লগইন চালু রাখতে জরুরি)
Firebase Console → **Authentication** → **Settings** → **Authorized domains** → **Add domain**:
- আপনার Netlify ডোমেইন যোগ করুন (যেমন: `your-site.netlify.app` এবং কাস্টম ডোমেইন থাকলে সেটিও)।

এটি না করলে Google Sign-In-এ `auth/unauthorized-domain` দেখাবে।

## ৪. Google Maps API Key Restriction
Google Cloud Console → **APIs & Services** → **Credentials** → আপনার Maps API Key → **HTTP referrers**:
- `https://your-site.netlify.app/*` যোগ করুন।

## ৫. যা স্বয়ংক্রিয়ভাবে কাজ করবে
- **Google Maps**: জেলা হটস্পট সার্কেল, মার্কার ও ডার্ক/লাইট মোড।
- **Firebase Firestore**: নাগরিক রিপোর্ট লাইভ সেভ/সিঙ্ক ও ব্যক্তিগত বুকমার্ক।
- **Live News Crawler (`/api/crawl/*`)**: Netlify Serverless Function (`netlify/functions/crawl.ts`) ১৫২টি অনুমোদিত গণমাধ্যমের তালিকা থেকে রিয়েল-টাইম নিউজ ক্রল করে CDN ক্যাশসহ দেখাবে।
- **SPA Routing & Google Popup Headers**: `netlify.toml`-এ কনফিগার করা আছে।
