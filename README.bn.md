# হিমরেখা (Himrekha)

ব্রাউজারে চলা একটা 3D আলপাইন স্কি গেম। পাহাড়, বাহন আর দিনের আলো বেছে নাও, তারপর পাঁচজনের সাথে গেট পেরিয়ে জমাট হ্রদ পর্যন্ত রেস।

[Read in English](README.md) · [লাইভ মাল্টিপ্লেয়ার সংস্করণ](https://claude.ai/artifact/PPZDuVLKQYBh8CUxNe9iBk) · [অ্যান্ড্রয়েড অ্যাপ](download)

![ফুজির চূড়ায় স্কিয়ার, স্নোমোবাইল আর হাস্কি](docs/home.jpg)

## GitHub-এ তোলা

যেকোনো একটা পথ বেছে নাও। GitHub Desktop সবচেয়ে সহজ।

**GitHub Desktop দিয়ে**
1. File > Add local repository থেকে এই ফোল্ডারটা বাছো। "create a repository" লেখা এলে সেটাতে চাপ দাও।
2. নিচে বাঁয়ে একটা নাম লিখে Commit to main চাপো।
3. ওপরে Publish repository চাপো।

**git দিয়ে**

```bash
cd himrekha
git init -b main
git add .
git commit -m "Himrekha alpine skiing game"
git remote add origin https://github.com/তোমার-নাম/himrekha.git
git push -u origin main
```

**ব্রাউজার দিয়ে**

GitHub-এর ওয়েবসাইট একবারে ১০০টা পর্যন্ত ফাইল নেয়, তাই দুইবারে তোলো।
1. github.com-এ `himrekha` নামে নতুন Public রেপো বানাও, তারপর "uploading an existing file" চাপো।
2. `game` ফোল্ডারটা বাদে বাকি সব টেনে এনে ছেড়ে দাও, শেষ হলে Commit changes চাপো। `.github` ফোল্ডারটাও যেন ওঠে, ওটা ছাড়া ওয়েবসাইট নিজে থেকে চালু হবে না।
3. Add file > Upload files চেপে এবার শুধু `game` ফোল্ডারটা টেনে দাও, আবার Commit changes চাপো।

## ওয়েবসাইট চালু করা

1. রেপোতে **Settings > Pages** খুলে **Source**-এ **GitHub Actions** দাও।
2. **Actions** ট্যাবে **Website** বেছে **Run workflow** চাপো।
3. শেষ হলে ওই পাতাতেই সাইটের ঠিকানা দেখাবে। ঠিকানাটা কম্পিউটার, Android আর iPhone সবখানে খুলবে।

ফ্রি GitHub অ্যাকাউন্টে Pages চালাতে রেপোটা Public হতে হয়।

এরপর `game/` ফোল্ডারে কিছু বদলে push করলেই সাইট নিজে থেকে আপডেট হবে।

**ফোনে অ্যাপের মতো বসানো**
- iPhone: Safari-তে ঠিকানা খুলে Share > Add to Home Screen। iOS 16.4 বা পরের সংস্করণ লাগবে।
- Android: গেমের Settings-এ Install, অথবা Chrome-এর মেনু থেকে।

বসানোর পর পুরো পর্দায় খোলে, ইন্টারনেট ছাড়াও চলে।

## নিজের কম্পিউটারে চালানো

Python 3 লাগবে। Windows-এ `start.bat`-এ ডাবল ক্লিক, Mac বা Linux-এ `./start.sh`। তারপর ব্রাউজারে <http://localhost:8000> খোলো।

## অ্যান্ড্রয়েড অ্যাপ

`Himrekha.apk` Android 7 বা পরের ফোনে বসে। ফাইলটা আলাদা দেওয়া আছে, রেপোর [`download`](download) ফোল্ডারে তুলে দাও। নতুন করে বানানোর নিয়ম [ইংরেজি README](README.md#the-android-app)-তে আছে।

**সাবধান:** অ্যাপ সই করার চাবি (`signing.pem`) এই রেপোতে নেই, ইচ্ছা করেই রাখা হয়নি। ওটা কাউকে দিও না, GitHub-এ তুলো না। হারিয়ে গেলে আগের অ্যাপের ওপর আর আপডেট দেওয়া যাবে না।

## কোন ফোল্ডারে কী

| ফোল্ডার | কী আছে |
|---|---|
| `game/` | পুরো গেম। এই ফোল্ডারটাই ওয়েবসাইট |
| `website/` | EWU Innovators সাইটের Game Zone পাতা (Next.js) আর বসানোর নিয়ম |
| `android/` | অ্যান্ড্রয়েড অ্যাপের কোড আর বানানোর স্ক্রিপ্ট |
| `tools/` | পাহাড়, টেক্সচার, গান আর ছোট ছবি যে স্ক্রিপ্টে তৈরি |
| `tests/` | গেম ঠিকমতো চলে কি না দেখার পরীক্ষা |
| `licenses/` | অন্যদের বানানো অংশের লাইসেন্স |
| `docs/` | README-র ছবি |
| `download/` | APK রাখার জায়গা |

যা যা ব্যবহার হয়েছে তার পুরো তালিকা [CREDITS.md](CREDITS.md)-তে।

## যা জেনে রাখা ভালো

- বন্ধুদের সাথে লাইভ রেস, চ্যাট আর সবার র‍্যাঙ্কিং শুধু claude.ai-এর সংস্করণে চলে। এগুলোর জন্য সার্ভার লাগে, GitHub Pages-এ সার্ভার নেই।
- গেমের নিজের কোডের জন্য এখনো কোনো লাইসেন্স বাছা হয়নি। অন্যদের ব্যবহার করতে দিতে চাইলে রেপোতে একটা `LICENSE` ফাইল যোগ করো।
