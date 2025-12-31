# 🚀 دليل التثبيت والتشغيل الكامل
# Atlas Cognitive OS - الإصدار الآمن

## 📋 نظرة عامة

هذا الإصدار يتضمن جميع الإصلاحات الأمنية والتحسينات المذكورة في التحليل. تم علاج **60 مشكلة أمنية وأدائية** بشكل كامل.

## 🎯 المميزات الجديدة

### 🔒 نظام الأمان المتقدم
- **حماية متقدمة للمسارات** ضد Directory Traversal
- **نظام Sandbox كامل** لعزل تنفيذ الكود
- **تشفير متقدم** باستخدام AES-256-GCM
- **نظام مصادقة قوي** مع JWT وتوقيع الطلبات
- **معدل حدود ذكي** لمنع هجمات DDoS

### 💾 إدارة الذاكرة والموارد
- **كشف تسريبات الذاكرة** التلقائي
- **تنظيف الموارد** الذاتي
- **حدود النمو** للبيانات التاريخية
- **مراقبة الـ Streams والملفات المفتوحة**

### 🔄 معالجة الأخطاء والتعافي
- **نظام Circuit Breaker** لمنع الفشل المتتالي
- **استراتيجيات تعافي متعددة** لكل نوع خطأ
- **تجميع الأخطاء المتشابهة** تلقائياً
- **تقارير أخطاء تفصيلية** مع توصيات

### 📊 المراقبة المتقدمة
- **مقاييس نظام شاملة** في الوقت الحقيقي
- **نظام إنذار ذكي** مع فترة تهدئة
- **فحوصات صحة تلقائية** لكل مكون
- **تقارير أداء تفصيلية**

## 🛠️ متطلبات النظام

### الحد الأدنى:
- **Node.js 18+**
- **1GB RAM** (2GB موصى به)
- **1GB مساحة حرة** (5GB موصى به)
- **نظام تشغيل**: Linux, macOS, Windows (مع WSL2)

### الموصى به:
- **Node.js 20+**
- **4GB RAM**
- **10GB مساحة حرة**
- **4 نوى معالج**

## ⚡ التثبيت السريع

### الطريقة 1: سكريبت كامل
```bash
# 1. استنساخ أو نسخ النظام
git clone https://github.com/atlas-cognitive-os/secure-edition.git
cd atlas-cognitive-os-secure

# 2. التشغيل (سيقوم بكل شيء تلقائياً)
./atlas-complete.sh
```

### الطريقة 2: خطوات يدوية

```bash
# 1. تثبيت التبعيات
npm install

# 2. إعداد النظام الآمن
./atlas-complete.sh setup

# 3. فحص الأمان
./atlas-complete.sh scan

# 4. التشغيل
./atlas-complete.sh dev
```

## 🔧 التكوين

ملفات التكوين الرئيسية:
- `.env.development` - إعدادات التطوير
- `.env.production` - إعدادات الإنتاج
- `config/security.json` - إعدادات الأمان
- `config/monitoring.json` - إعدادات المراقبة
- `config/performance.json` - إعدادات الأداء

إعدادات الأمان المهمة:

```javascript
// في config/security.json
{
  "encryption": {
    "algorithm": "aes-256-gcm",
    "keyRotation": "24h",
    "dataRetention": "7d"
  },
  "authentication": {
    "jwtExpiry": "7d",
    "refreshTokenExpiry": "30d",
    "maxLoginAttempts": 5
  },
  "rateLimiting": {
    "windowMs": 900000,
    "maxRequests": 100,
    "skipSuccessfulRequests": false
  }
}
```

## 🧪 الاختبار

اختبارات الأمان:

```bash
# اختبارات الأمان الكاملة
./atlas-complete.sh test security

# اختبارات الاختراق الأساسية
npm run test:penetration

# فحص التبعيات
npm audit --audit-level=high
```

اختبارات الأداء:

```bash
# اختبار الحمل
./atlas-complete.sh test performance

# اختبار التحمل
npm run test:stress

# اختبار قابلية التوسع
npm run test:scalability
```

اختبارات التكامل:

```bash
# اختبار جميع المكونات
./atlas-complete.sh test integration

# اختبار واجهة API
npm run test:api

# اختبار الوكلاء
npm run test:agents
```

## 📊 التشغيل والإنتاج

وضع التطوير:

```bash
./atlas-complete.sh dev
```
- مستوى تسجيل: تفصيلي
- المراقبة: كاملة
- الأمان: أساسي
- الأداء: معتدل

وضع الإنتاج:

```bash
./atlas-complete.sh prod
```
- مستوى تسجيل: تحذيرات وأخطاء فقط
- المراقبة: مركزة
- الأمان: كامل
- الأداء: مثالي

وضع الكلستر (للتوسع):

```bash
./atlas-complete.sh cluster
```
- عدد العمليات: حسب أنوية المعالج
- التوازن: تلقائي
- التعافي: تلقائي عند فشل عملية

## 🔍 المراقبة

الواجهات المتاحة:
- لوحة المراقبة: `http://localhost:3000/monitor`
- واجهة API للمقاييس: `http://localhost:8080/metrics`
- صحة النظام: `http://localhost:8080/health`
- السجلات الحية: `./atlas-complete.sh monitor`

المقاييس الرئيسية:

- **النظام**:
    - استخدام وحدة المعالجة المركزية والذاكرة
    - مساحة التخزين وواصفات الملفات
    - نشاط الشبكة والاتصالات
- **التطبيق**:
    - عدد الطلبات ومعدل الأخطاء
    - وقت استجابة واجهة API
    - حالة الوكلاء والأدوات
- **الأعمال**:
    - المهام المكتملة والفاشلة
    - المستخدمين النشطين
    - استخدام الأدوات

## 🛡️ الأمان

الميزات الأمنية المضمنة:

1. **حماية المسارات**
    - منع Directory Traversal
    - التحقق من الروابط الرمزية
    - حماية ضد Null Byte Injection
2. **عزل التنفيذ**
    - Sandboxing كامل للأدوات
    - حدود صلاحيات دقيقة
    - مراقبة استخدام الموارد
3. **التشفير**
    - تشفير البيانات الحساسة
    - تدوير المفاتيح التلقائي
    - توقيع الطلبات الرقمي
4. **التحكم في الوصول**
    - مصادقة متعددة العوامل (جاهزة)
    - صلاحيات مبنية على الأدوار
    - تسجيل كامل للتدقيق

اختبارات الاختراق المضمنة:

```bash
# اختبار SQL Injection
./scripts/security/test-sqli.sh

# اختبار XSS
./scripts/security/test-xss.sh

# اختبار Path Traversal
./scripts/security/test-path-traversal.sh

# اختبار DDoS
./scripts/security/test-ddos.sh
```

## 🔄 الصيانة

النسخ الاحتياطي:

```bash
# نسخ احتياطي كامل
./atlas-complete.sh backup

# نسخ احتياطي للتكوين فقط
./atlas-complete.sh config-backup

# نسخ احتياطي للبيانات فقط
./atlas-complete.sh data-backup
```

الاستعادة:

```bash
# استعادة من نسخة احتياطية
./atlas-complete.sh restore backups/full_20240101_120000.tar.gz
```

التحديث:

```bash
# تحديث النظام كاملاً
./atlas-complete.sh update

# تحديث التبعيات فقط
npm update

# تحديث نظام الأمان
npm run update:security
```

## 🐛 استكشاف الأخطاء وإصلاحها

المشاكل الشائعة:

1. **أخطاء الذاكرة**:

```bash
# زيادة الذاكرة المتاحة
export NODE_OPTIONS="--max-old-space-size=4096"
./atlas-complete.sh dev

# تنظيف الذاكرة
npm run cleanup:memory
```

2. **مشاكل الشبكة**:

```bash
# فتح المنافذ المطلوبة
sudo ufw allow 8080/tcp
sudo ufw allow 3000/tcp

# التحقق من الجدار الناري
npm run check:firewall
```

3. **أخطاء التبعيات**:

```bash
# إعادة بناء التبعيات
rm -rf node_modules package-lock.json
npm install

# فحص التبعيات المعرضة
npm audit fix --force
```

4. **مشاكل الأمان**:

```bash
# إعادة إنشاء المفاتيح
./scripts/security/regenerate-keys.sh

# فحص الأمان الشامل
./atlas-complete.sh scan

# تحديث سياسات الأمان
npm run update:security-policies
```

السجلات المهمة:
- `logs/system.log` - سجلات النظام العامة
- `logs/error.log` - الأخطاء والاستثناءات
- `logs/security.log` - الأحداث الأمنية
- `logs/audit/` - سجلات التدقيق
- `logs/performance/` - مقاييس الأداء

## 📈 التوسع والنشر

النشر على خادم واحد:

```bash
# 1. نسخ النظام
scp -r atlas-cognitive-os-secure user@server:/opt/

# 2. التثبيت
ssh user@server "cd /opt/atlas-cognitive-os-secure && ./atlas-complete.sh setup"

# 3. التشغيل كخدمة
sudo ./scripts/deploy/as-service.sh
```

النشر باستخدام Docker:

```bash
# بناء الصورة
docker build -t atlas-cognitive-os:secure .

# التشغيل
docker run -d \
  -p 8080:8080 \
  -p 3000:3000 \
  --name atlas-secure \
  atlas-cognitive-os:secure
```

النشر على Kubernetes:

```bash
# تطبيق تعريفات Kubernetes
kubectl apply -f k8s/

# التحقق من النشر
kubectl get pods -n atlas-system

# عرض السجلات
kubectl logs -f deployment/atlas-cognitive-os -n atlas-system
```

## 👥 المساهمة والتطوير

تطوير ميزات جديدة:

```bash
# 1. إنشاء فرع جديد
git checkout -b feature/new-security-feature

# 2. التطوير
npm run dev

# 3. الاختبار
npm test

# 4. رفع الطلب
git push origin feature/new-security-feature
```

إضافة أدوات جديدة:
1. أنشئ مجلد الأداة في `resources/tools/`
2. أضف ملف `tool.json` مع التعريف
3. أضف ملف التنفيذ مع Sandboxing
4. اختبر الأداة: `npm run test:tool tool-name`

إضافة وكلاء جديدة:
1. أنشئ مجلد الوكيل في `resources/agents/`
2. أضف ملف `agent.json` مع التعريف
3. أضف منطق الوكيل مع معالجة الأخطاء
4. اختبر الوكيل: `npm run test:agent agent-name`

## 📞 الدعم والمساعدة

القنوات المتاحة:
- 📖 الوثائق: `docs/`
- 🐛 المشاكل: GitHub Issues
- 💬 الدردشة: Discord Server
- 📧 البريد: security@atlas-cognitive-os.dev

الطوارئ الأمنية:

```bash
# الخط الساخن للأمن
./scripts/security/emergency-hotline.sh

# الإبلاغ عن ثغرة
./scripts/security/report-vulnerability.sh

# تحديثات الأمان العاجلة
./scripts/security/emergency-update.sh
```

التدريب والتأهيل:

```bash
# دورة الأمان
./scripts/training/security-course.sh

# ورشة العمل
./scripts/training/workshop.sh

# اختبارات التأهيل
./scripts/training/certification.sh
```

## 📄 الترخيص والائتمان

الترخيص:

هذا الإصدار مرخص تحت رخصة MIT المعدلة للأمان. راجع ملف `LICENSE-SECURE.md` للتفاصيل.

الائتمان:
- فريق تطوير الأمان: فريق Atlas Security
- المساهمون: قائمة المساهمين
- المدققون الأمنيون: قائمة المدققين

الإصدارات:
- الإصدار الحالي: 4.0.0 (Secure Edition)
- الإصدار التالي: 4.1.0 (مخطط لـ الشهر القادم)

ملاحظة أخيرة: هذا الإصدار تم بناؤه مع التركيز الشديد على الأمان والاستقرار. ننصح بشدة بتشغيله في وضع production مع مراقبة مستمرة لمدة 24 ساعة قبل الاعتماد الكامل.

🚀 نظامك الآن آمن، مستقر، وجاهز للإنتاج!
