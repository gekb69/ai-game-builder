import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { RateLimiterMemory } from 'rate-limiter-flexible';

class AdvancedSecuritySystem {
    constructor() {
        this.encryptionKeys = new Map();
        this.sessions = new Map();
        this.failedAttempts = new Map();
        this.requestSignatures = new Map();

        this.securityConfig = {
            jwtSecret: process.env.JWT_SECRET || this.generateSecret(64),
            encryptionKey: process.env.ENCRYPTION_KEY || this.generateSecret(32),
            bcryptRounds: 12,
            tokenExpiry: '7d',
            refreshTokenExpiry: '30d',
            maxLoginAttempts: 5,
            lockoutTime: 15 * 60 * 1000, // 15 دقيقة
            rateLimitWindow: 15 * 60 * 1000, // 15 دقيقة
            rateLimitMax: 100,
            csrfTokenExpiry: 30 * 60 * 1000 // 30 دقيقة
        };

        this.setupEncryptionKeys();
        this.setupRateLimiters();
    }

    setupEncryptionKeys() {
        // مفاتيح التشفير للمقاييس الحساسة
        this.encryptionKeys.set('metrics', this.generateSecret(32));
        this.encryptionKeys.set('logs', this.generateSecret(32));
        this.encryptionKeys.set('sessions', this.generateSecret(32));

        // تدوير المفاتيح تلقائياً كل 24 ساعة
        setInterval(() => {
            this.rotateEncryptionKeys();
        }, 24 * 60 * 60 * 1000);
    }

    setupRateLimiters() {
        // معدل الحدود لمختلف العمليات
        this.rateLimiters = {
            login: new RateLimiterMemory({
                points: 5, // 5 محاولات
                duration: 15 * 60, // 15 دقيقة
                blockDuration: 60 * 60 // حظر لمدة ساعة
            }),

            api: new RateLimiterMemory({
                points: 100, // 100 طلب
                duration: 15 * 60, // 15 دقيقة
                blockDuration: 30 * 60 // حظر لمدة 30 دقيقة
            }),

            toolExecution: new RateLimiterMemory({
                points: 50, // 50 تنفيذ
                duration: 60, // دقيقة واحدة
                blockDuration: 5 * 60 // حظر لمدة 5 دقائق
            }),

            fileUpload: new RateLimiterMemory({
                points: 10, // 10 ملفات
                duration: 60, // دقيقة واحدة
                blockDuration: 10 * 60 // حظر لمدة 10 دقائق
            })
        };
    }

    generateSecret(length) {
        return crypto.randomBytes(length).toString('hex');
    }

    // نظام التشفير المتقدم
    encryptSensitiveData(data, keyType = 'default') {
        const key = this.encryptionKeys.get(keyType) || this.securityConfig.encryptionKey;
        const iv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(key, 'hex'), iv);

        const encrypted = Buffer.concat([
            cipher.update(JSON.stringify(data), 'utf8'),
            cipher.final()
        ]);

        const authTag = cipher.getAuthTag();

        return {
            encrypted: encrypted.toString('hex'),
            iv: iv.toString('hex'),
            authTag: authTag.toString('hex'),
            algorithm: 'aes-256-gcm',
            keyVersion: this.getKeyVersion(keyType),
            timestamp: new Date().toISOString()
        };
    }

    decryptSensitiveData(encryptedData, keyType = 'default') {
        try {
            const key = this.encryptionKeys.get(keyType) || this.securityConfig.encryptionKey;

            const decipher = crypto.createDecipheriv(
                'aes-256-gcm',
                Buffer.from(key, 'hex'),
                Buffer.from(encryptedData.iv, 'hex')
            );

            decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));

            const decrypted = Buffer.concat([
                decipher.update(Buffer.from(encryptedData.encrypted, 'hex')),
                decipher.final()
            ]);

            return JSON.parse(decrypted.toString('utf8'));
        } catch (error) {
            throw new SecurityError('فشل فك تشفير البيانات', {
                error: error.message,
                keyType,
                timestamp: new Date()
            });
        }
    }

    getKeyVersion(keyType) {
        return `v1-${keyType}-${this.encryptionKeys.get(keyType)?.substring(0, 8)}`;
    }

    rotateEncryptionKeys() {
        console.log('🔄 تدوير مفاتيح التشفير...');

        // إنشاء مفاتيح جديدة
        const newMetricsKey = this.generateSecret(32);
        const newLogsKey = this.generateSecret(32);
        const newSessionsKey = this.generateSecret(32);

        // تسجيل المفاتيح القديمة للبيانات المشفرة سابقاً
        this.encryptionKeys.set('metrics_old', this.encryptionKeys.get('metrics'));
        this.encryptionKeys.set('logs_old', this.encryptionKeys.get('logs'));
        this.encryptionKeys.set('sessions_old', this.encryptionKeys.get('sessions'));

        // تحديث المفاتيح الجديدة
        this.encryptionKeys.set('metrics', newMetricsKey);
        this.encryptionKeys.set('logs', newLogsKey);
        this.encryptionKeys.set('sessions', newSessionsKey);

        // تنظيف المفاتيح القديمة بعد فترة
        setTimeout(() => {
            this.encryptionKeys.delete('metrics_old');
            this.encryptionKeys.delete('logs_old');
            this.encryptionKeys.delete('sessions_old');
        }, 7 * 24 * 60 * 60 * 1000); // أسبوع
    }

    // نظام المصادقة المتقدم
    async createSession(userId, userAgent, ip) {
        const sessionId = crypto.randomBytes(32).toString('hex');
        const refreshToken = crypto.randomBytes(64).toString('hex');

        // توقيع JWT
        const token = jwt.sign(
            {
                userId,
                sessionId,
                type: 'access',
                iat: Math.floor(Date.now() / 1000)
            },
            this.securityConfig.jwtSecret,
            { expiresIn: this.securityConfig.tokenExpiry }
        );

        // تخزين معلومات الجلسة (مشفرة)
        const sessionData = {
            userId,
            userAgent,
            ip,
            createdAt: new Date(),
            lastActivity: new Date(),
            refreshToken: await this.hashData(refreshToken),
            active: true
        };

        this.sessions.set(sessionId, this.encryptSensitiveData(sessionData, 'sessions'));

        return {
            token,
            refreshToken,
            sessionId,
            expiresIn: this.securityConfig.tokenExpiry
        };
    }

    async verifyToken(token) {
        try {
            const decoded = jwt.verify(token, this.securityConfig.jwtSecret);

            // التحقق من وجود الجلسة
            const encryptedSession = this.sessions.get(decoded.sessionId);
            if (!encryptedSession) {
                throw new SecurityError('الجلسة غير موجودة');
            }

            const session = this.decryptSensitiveData(encryptedSession, 'sessions');

            // التحقق من نشاط الجلسة
            if (!session.active) {
                throw new SecurityError('الجلسة معطلة');
            }

            // تحديث وقت النشاط الأخير
            session.lastActivity = new Date();
            this.sessions.set(decoded.sessionId,
                this.encryptSensitiveData(session, 'sessions'));

            return {
                valid: true,
                decoded,
                session
            };
        } catch (error) {
            if (error.name === 'TokenExpiredError') {
                throw new SecurityError('انتهت صلاحية التوكن', { expiredAt: error.expiredAt });
            }
            throw new SecurityError('توكن غير صالح', { error: error.message });
        }
    }

    async hashData(data) {
        const salt = await bcrypt.genSalt(this.securityConfig.bcryptRounds);
        return bcrypt.hash(data, salt);
    }

    async verifyHash(data, hash) {
        return bcrypt.compare(data, hash);
    }

    // نظام منع الهجمات
    async checkRateLimit(key, type = 'api') {
        const limiter = this.rateLimiters[type];

        if (!limiter) {
            throw new SecurityError(`نوع معدل الحد غير معروف: ${type}`);
        }

        try {
            await limiter.consume(key);
            return { allowed: true };
        } catch (rateLimitError) {
            return {
                allowed: false,
                retryAfter: Math.ceil(rateLimitError.msBeforeNext / 1000),
                remainingPoints: 0
            };
        }
    }

    async recordFailedAttempt(identifier, type = 'login') {
        const key = `${type}:${identifier}`;
        const now = Date.now();

        if (!this.failedAttempts.has(key)) {
            this.failedAttempts.set(key, {
                count: 0,
                firstAttempt: now,
                lastAttempt: now,
                lockedUntil: 0
            });
        }

        const record = this.failedAttempts.get(key);
        record.count++;
        record.lastAttempt = now;

        // إذا تجاوز الحد، قفل المؤقت
        if (record.count >= this.securityConfig.maxLoginAttempts) {
            record.lockedUntil = now + this.securityConfig.lockoutTime;
            this.failedAttempts.set(key, record);

            throw new SecurityError('تم تجاوز عدد المحاولات المسموحة', {
                lockedUntil: new Date(record.lockedUntil),
                retryAfter: Math.ceil((record.lockedUntil - now) / 1000)
            });
        }

        this.failedAttempts.set(key, record);

        return {
            attempts: record.count,
            remaining: this.securityConfig.maxLoginAttempts - record.count,
            willLockIn: this.securityConfig.maxLoginAttempts - record.count
        };
    }

    async resetFailedAttempts(identifier, type = 'login') {
        const key = `${type}:${identifier}`;
        this.failedAttempts.delete(key);
    }

    isLocked(identifier, type = 'login') {
        const key = `${type}:${identifier}`;
        const record = this.failedAttempts.get(key);

        if (!record) return false;

        if (record.lockedUntil > Date.now()) {
            return {
                locked: true,
                lockedUntil: new Date(record.lockedUntil),
                retryAfter: Math.ceil((record.lockedUntil - Date.now()) / 1000)
            };
        }

        return { locked: false };
    }

    // نظام توقيع الطلبات
    generateRequestSignature(requestData) {
        const timestamp = Date.now();
        const nonce = crypto.randomBytes(16).toString('hex');

        const dataToSign = {
            ...requestData,
            timestamp,
            nonce
        };

        const signature = crypto
            .createHmac('sha256', this.securityConfig.encryptionKey)
            .update(JSON.stringify(dataToSign))
            .digest('hex');

        const signatureId = crypto.randomBytes(8).toString('hex');
        this.requestSignatures.set(signatureId, {
            signature,
            timestamp,
            nonce,
            dataHash: crypto.createHash('sha256').update(JSON.stringify(requestData)).digest('hex')
        });

        // تنظيف التوقيعات القديمة
        setTimeout(() => {
            this.requestSignatures.delete(signatureId);
        }, 5 * 60 * 1000); // 5 دقائق

        return {
            signatureId,
            signature,
            timestamp,
            nonce
        };
    }

    verifyRequestSignature(signatureId, signature, requestData) {
        const stored = this.requestSignatures.get(signatureId);

        if (!stored) {
            throw new SecurityError('توقيع الطلب غير موجود أو منتهي الصلاحية');
        }

        // التحقق من التوقيع
        const expected = crypto
            .createHmac('sha256', this.securityConfig.encryptionKey)
            .update(JSON.stringify({
                ...requestData,
                timestamp: stored.timestamp,
                nonce: stored.nonce
            }))
            .digest('hex');

        if (signature !== expected) {
            throw new SecurityError('توقيع الطلب غير صالح');
        }

        // التحقق من الوقت (منع إعادة الاستخدام)
        const now = Date.now();
        if (now - stored.timestamp > 5 * 60 * 1000) { // 5 دقائق
            throw new SecurityError('توقيع الطلب منتهي الصلاحية');
        }

        // حذف التوقيع بعد استخدامه (One-Time Use)
        this.requestSignatures.delete(signatureId);

        return true;
    }

    // نظام CSRF Protection
    generateCSRFToken(sessionId) {
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = Date.now() + this.securityConfig.csrfTokenExpiry;

        const tokenData = {
            token,
            sessionId,
            expiresAt,
            createdAt: new Date()
        };

        // تخزين التوكن (مشفر)
        const encryptedToken = this.encryptSensitiveData(tokenData, 'sessions');
        this.sessions.set(`csrf:${sessionId}`, encryptedToken);

        return token;
    }

    verifyCSRFToken(sessionId, token) {
        const encryptedToken = this.sessions.get(`csrf:${sessionId}`);

        if (!encryptedToken) {
            throw new SecurityError('توكن CSRF غير موجود');
        }

        const tokenData = this.decryptSensitiveData(encryptedToken, 'sessions');

        // التحقق من التوكن
        if (tokenData.token !== token) {
            throw new SecurityError('توكن CSRF غير صالح');
        }

        // التحقق من انتهاء الصلاحية
        if (Date.now() > tokenData.expiresAt) {
            this.sessions.delete(`csrf:${sessionId}`);
            throw new SecurityError('توكن CSRF منتهي الصلاحية');
        }

        return true;
    }

    // نظام Security Headers
    getSecurityHeaders() {
        return {
            'Content-Security-Policy': [
                "default-src 'self'",
                "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
                "style-src 'self' 'unsafe-inline'",
                "img-src 'self' data: https:",
                "font-src 'self'",
                "connect-src 'self'",
                "frame-ancestors 'none'",
                "base-uri 'self'",
                "form-action 'self'"
            ].join('; '),

            'X-Frame-Options': 'DENY',
            'X-Content-Type-Options': 'nosniff',
            'X-XSS-Protection': '1; mode=block',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
            'Permissions-Policy': [
                'camera=()',
                'microphone=()',
                'geolocation=()',
                'payment=()'
            ].join(', '),

            'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
            'X-Permitted-Cross-Domain-Policies': 'none'
        };
    }

    // نظام التدقيق الأمني
    async auditSecurityEvent(eventType, data, severity = 'medium') {
        const eventId = crypto.randomBytes(16).toString('hex');
        const timestamp = new Date();

        const auditEvent = {
            eventId,
            eventType,
            timestamp,
            severity,
            data: this.encryptSensitiveData(data, 'logs'),
            ip: data.ip || 'unknown',
            userAgent: data.userAgent || 'unknown',
            userId: data.userId || 'anonymous'
        };

        // تخزين في سجل التدقيق (مشفر)
        // const auditLogPath = `logs/audit_${timestamp.toISOString().split('T')[0]}.encrypted.log`;
        // const encryptedLog = this.encryptSensitiveData(auditEvent, 'logs');

        // في الإصدار الحقيقي، يتم الكتابة إلى ملف
        console.log(`🔐 [AUDIT:${severity.toUpperCase()}] ${eventType}: ${eventId}`);

        // إرسال تنبيه للشدة العالية
        if (severity === 'high' || severity === 'critical') {
            this.emitSecurityAlert(auditEvent);
        }

        return eventId;
    }

    emitSecurityAlert(auditEvent) {
        // يمكن إضافة نظام إشعارات هنا (Email, Slack, etc.)
        console.warn(`🚨 تنبيه أمني: ${auditEvent.eventType}`, {
            eventId: auditEvent.eventId,
            severity: auditEvent.severity,
            timestamp: auditEvent.timestamp
        });
    }

    // نظام Health Check الأمني
    async securityHealthCheck() {
        const checks = [];

        // 1. التحقق من مفاتيح التشفير
        checks.push({
            name: 'مفاتيح التشفير',
            status: this.encryptionKeys.size > 0 ? 'healthy' : 'unhealthy',
            details: {
                count: this.encryptionKeys.size,
                types: Array.from(this.encryptionKeys.keys())
            }
        });

        // 2. التحقق من الجلسات النشطة
        checks.push({
            name: 'الجلسات النشطة',
            status: this.sessions.size < 1000 ? 'healthy' : 'warning',
            details: {
                activeSessions: this.sessions.size,
                oldestSession: this.getOldestSessionAge()
            }
        });

        // 3. التحقق من معدلات الحدود
        checks.push({
            name: 'نظام معدل الحدود',
            status: 'healthy',
            details: {
                limiters: Object.keys(this.rateLimiters)
            }
        });

        // 4. التحقق من المحاولات الفاشلة
        const failedCount = this.failedAttempts.size;
        checks.push({
            name: 'المحاولات الفاشلة',
            status: failedCount < 100 ? 'healthy' : 'warning',
            details: {
                failedAttempts: failedCount,
                lockedAccounts: Array.from(this.failedAttempts.values())
                    .filter(r => r.lockedUntil > Date.now()).length
            }
        });

        // 5. التحقق من تواقيع الطلبات
        checks.push({
            name: 'توقيعات الطلبات',
            status: 'healthy',
            details: {
                activeSignatures: this.requestSignatures.size
            }
        });

        return {
            timestamp: new Date(),
            overallStatus: checks.every(c => c.status === 'healthy') ? 'healthy' : 'degraded',
            checks,
            recommendations: this.generateSecurityRecommendations(checks)
        };
    }

    getOldestSessionAge() {
        let oldest = Date.now();

        for (const encryptedSession of this.sessions.values()) {
            try {
                const session = this.decryptSensitiveData(encryptedSession, 'sessions');
                if (session.createdAt && session.createdAt.getTime() < oldest) {
                    oldest = session.createdAt.getTime();
                }
            } catch {
                // تجاهل الجلسات التي لا يمكن فك تشفيرها
            }
        }

        return oldest === Date.now() ? 0 : Date.now() - oldest;
    }

    generateSecurityRecommendations(checks) {
        const recommendations = [];

        checks.forEach(check => {
            if (check.status !== 'healthy') {
                recommendations.push({
                    issue: check.name,
                    status: check.status,
                    suggestion: this.getSuggestionForCheck(check)
                });
            }
        });

        return recommendations;
    }

    getSuggestionForCheck(check) {
        const suggestions = {
            'مفاتيح التشفير': 'تدوير مفاتيح التشفير تلقائياً كل 24 ساعة',
            'الجلسات النشطة': 'تنظيف الجلسات القديمة غير النشطة',
            'المحاولات الفاشلة': 'مراجعة سجلات الهجمات وزيادة الحدود إذا لزم الأمر'
        };

        return suggestions[check.name] || 'فحص إضافي مطلوب';
    }
}

class SecurityError extends Error {
    constructor(message, metadata = {}) {
        super(message);
        this.name = 'SecurityError';
        this.metadata = metadata;
        this.timestamp = new Date();
        this.code = 'SECURITY_VIOLATION';
    }
}

export { AdvancedSecuritySystem, SecurityError };
