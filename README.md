# Kiné Béchar

أبليكاسيون دروس la kinésithérapie (1re، 2e، 3e année)، تخدم بلا نت.

- **الموقع (iPhone وأي تلفون):** https://fareslairedj2014-ai.github.io/kine-bechar/
- **أبليكاسيون Android:** https://github.com/fareslairedj2014-ai/kine-bechar/releases/download/apk/kine-bechar.apk

## كيفاش تزيد درس

1. في GitHub، روح لـ `web/cours/<العام>/<Semestre>/<Module>/` (ولا الـ chapitre إذا كاين).
2. **Add file ← Upload files**، وسمّي الملف هكا: `NN - Titre du cours.pdf` (مثلا `13 - Fracture du coude.pdf`).
   - ملف schémas تاع نفس الدرس: `13 - Fracture du coude (schémas).pdf`
   - جزء ثاني تاع نفس الدرس: `13 - Fracture du coude (2).pdf`
   - module جديد = دوسي جديد في نفس البلاصة.
3. **Commit changes**.

في 2 حتى 3 دقايق الموقع يتحدّث وحدو، والطلبة يشوفو الدرس "جديد" كي يحلو الأبليكاسيون بالنت.

حد الملف في GitHub من المتصفح هو 25 MB. إذا الملف أكبر، صغّرو قبل.

## كيفاش تزيد كتاب

حطو في `web/livres/<Matière>/<Titre>.pdf`. يبان في تبويب المكتبة.

## الـ fiches، الـ QCM والـ flashcards

راهم في `web/content/fiches.json`. اطلب من Claude يحضّر fiche لدرس ويزيدها.

## التحديثات

- **دروس، كتب، fiches:** يوصلو وحدهم، بلا ما الطلبة يعاودو يسطبو.
- **التصميم والميزات** (`web/index.html`، `web/app.js`، `web/styles.css`): الموقع يوري "كاين نسخة جديدة"، والأبليكاسيون تاع Android تحمّل التحديث وحدها وتطبقو كي تتعاود تتحل.
- **APK جديد** يلزم غير كي يتبدل اسم الأبليكاسيون، الأيقونة، ولا دوسي `android/`.

## مفتاح Android

الـ APK موقّع بمفتاح (`kine-bechar-release.jks`) مخبي في secrets تاع الـ repo. **خبي نسخة منو عندك**: إذا ضاع، ما تقدرش تبعث تحديث APK للناس اللي سطبوها.

## المصادر

الدروس: kinésithérapie، promotion 2021/2024 Alger. الـ fiches: دروس INFSPM بشار.
الخط: Readex Pro (SIL Open Font License). قارئ PDF: pdf.js (Apache 2.0).
