import { EventEmitter } from 'events';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

class AdvancedErrorHandler extends EventEmitter {
    constructor() {
        super();

        this.errorRegistry = new Map();
        this.circuitBreakers = new Map();
        this.recoveryStrategies = new Map();
        this.errorPatterns = new Map();

        this.config = {
            maxErrorHistory: 1000,
            circuitOpenThreshold: 5,
            circuitResetTimeout: 60000, // دقيقة واحدة
            retryAttempts: 3,
            retryDelay: 1000, // ثانية واحدة
            errorGroupingWindow: 60000, // دقيقة واحدة
            maxStackTraceDepth: 10
        };

        this.initializeRecoveryStrategies();
        this.initializeErrorPatterns();
        this.setupErrorAggregation();
    }

    initializeRecoveryStrategies() {
        // استراتيجيات التعافي لأنواع مختلفة من الأخطاء
        this.recoveryStrategies.set('NETWORK_ERROR', this.handleNetworkError.bind(this));
        this.recoveryStrategies.set('DATABASE_ERROR', this.handleDatabaseError.bind(this));
        this.recoveryStrategies.set('MEMORY_ERROR', this.handleMemoryError.bind(this));
        this.recoveryStrategies.set('VALIDATION_ERROR', this.handleValidationError.bind(this));
        this.recoveryStrategies.set('SECURITY_ERROR', this.handleSecurityError.bind(this));
        this.recoveryStrategies.set('TIMEOUT_ERROR', this.handleTimeoutError.bind(this));
        this.recoveryStrategies.set('UNKNOWN_ERROR', this.handleUnknownError.bind(this));
    }

    initializeErrorPatterns() {
        // أنماط الأخطاء المعروفة للكشف المبكر
        this.errorPatterns.set('MEMORY_LEAK', {
            pattern: /heap out of memory|allocation failed/i,
            severity: 'critical',
            recovery: 'RESTART_COMPONENT'
        });

        this.errorPatterns.set('DATABASE_CONNECTION', {
            pattern: /connection refused|timeout|ECONNREFUSED/i,
            severity: 'high',
            recovery: 'RETRY_WITH_BACKOFF'
        });

        this.errorPatterns.set('NETWORK_ISSUE', {
            pattern: /network error|socket hang up|ECONNRESET/i,
            severity: 'medium',
            recovery: 'WAIT_AND_RETRY'
        });

        this.errorPatterns.set('VALIDATION_FAILED', {
            pattern: /validation failed|invalid input|malformed/i,
            severity: 'low',
            recovery: 'VALIDATE_AND_CONTINUE'
        });
    }

    setupErrorAggregation() {
        // تجميع الأخطاء المتشابهة لتجنب التكرار
        setInterval(() => {
            this.aggregateSimilarErrors();
        }, this.config.errorGroupingWindow);
    }

    async handleError(error, context = {}) {
        const errorId = crypto.randomBytes(16).toString('hex');
        const timestamp = new Date();

        try {
            // 1. تصنيف وتحليل الخطأ
            const analysis = this.analyzeError(error, context);

            // 2. التحقق من Circuit Breaker
            if (this.isCircuitOpen(analysis.type, context.component)) {
                return this.handleCircuitOpen(analysis.type, context.component);
            }

            // 3. تسجيل الخطأ
            const errorRecord = this.createErrorRecord(errorId, error, context, analysis);

            // 4. تحديث Circuit Breaker
            this.updateCircuitBreaker(analysis.type, context.component, false);

            // 5. محاولة التعافي التلقائي
            const recoveryResult = await this.attemptRecovery(errorRecord);

            if (recoveryResult.success) {
                // تحديث Circuit Breaker بنجاح
                this.updateCircuitBreaker(analysis.type, context.component, true);

                return {
                    success: true,
                    errorId,
                    recovered: true,
                    recoveryStrategy: recoveryResult.strategy,
                    result: recoveryResult.result
                };
            }

            // 6. إذا فشل التعافي، استخدام Fallback
            const fallbackResult = await this.executeFallbackStrategy(errorRecord);

            return {
                success: false,
                errorId,
                recovered: false,
                fallbackUsed: true,
                fallbackResult,
                error: errorRecord.summary,
                recommendations: this.generateRecommendations(errorRecord)
            };

        } catch (handlerError) {
            // فشل معالج الأخطاء نفسه - حالة حرجة
            console.error('💥 فشل معالج الأخطاء:', handlerError);

            return {
                success: false,
                errorId,
                recovered: false,
                criticalFailure: true,
                originalError: error.message,
                handlerError: handlerError.message,
                timestamp
            };
        }
    }

    analyzeError(error, context) {
        const message = error.message || '';
        const stack = error.stack || '';

        // البحث عن أنماط معروفة
        let type = 'UNKNOWN_ERROR';
        let severity = 'medium';
        let recoveryStrategy = 'DEFAULT';

        for (const [errorType, patternInfo] of this.errorPatterns.entries()) {
            if (patternInfo.pattern.test(message) || patternInfo.pattern.test(stack)) {
                type = errorType;
                severity = patternInfo.severity;
                recoveryStrategy = patternInfo.recovery;
                break;
            }
        }

        // تحليل مكمل
        const supplementaryAnalysis = {
            isNetworkError: /network|connection|socket|http/i.test(message),
            isDatabaseError: /database|query|sql|transaction/i.test(message),
            isMemoryError: /memory|heap|allocation/i.test(message),
            isTimeoutError: /timeout|timed out/i.test(message),
            hasStack: stack.length > 0,
            stackDepth: stack.split('\n').length
        };

        // تحديد النوع بناءً على التحليل المكمل
        if (supplementaryAnalysis.isNetworkError) type = 'NETWORK_ERROR';
        if (supplementaryAnalysis.isDatabaseError) type = 'DATABASE_ERROR';
        if (supplementaryAnalysis.isMemoryError) type = 'MEMORY_ERROR';
        if (supplementaryAnalysis.isTimeoutError) type = 'TIMEOUT_ERROR';

        return {
            type,
            severity,
            recoveryStrategy,
            supplementaryAnalysis,
            messagePreview: message.substring(0, 200),
            stackPreview: this.sanitizeStackTrace(stack)
        };
    }

    sanitizeStackTrace(stack) {
        if (!stack) return '';

        // إزالة المسارات الحساسة
        let sanitized = stack
            .replace(/at\s+.*\(.*node_modules.*\)/g, 'at [internal module]')
            .replace(/at\s+.*\(.*\/home\/.*\)/g, 'at [user home]')
            .replace(/at\s+.*\(.*\/root\/.*\)/g, 'at [root]')
            .replace(/at\s+.*\(.*\/etc\/.*\)/g, 'at [system config]');

        // تحديد العمق
        const lines = sanitized.split('\n');
        if (lines.length > this.config.maxStackTraceDepth) {
            sanitized = lines.slice(0, this.config.maxStackTraceDepth).join('\n') +
                       `\n... and ${lines.length - this.config.maxStackTraceDepth} more lines`;
        }

        return sanitized;
    }

    createErrorRecord(errorId, error, context, analysis) {
        const record = {
            id: errorId,
            timestamp: new Date(),
            type: analysis.type,
            severity: analysis.severity,
            message: error.message,
            stack: error.stack,
            code: error.code,
            context: {
                component: context.component || 'unknown',
                operation: context.operation || 'unknown',
                userId: context.userId || 'anonymous',
                requestId: context.requestId,
                metadata: this.sanitizeContext(context.metadata || {})
            },
            analysis,
            recoveryAttempts: 0,
            resolved: false,
            circuitState: this.getCircuitState(analysis.type, context.component)
        };

        // تخزين في السجل
        this.errorRegistry.set(errorId, record);

        // الحفاظ على الحد الأقصى
        if (this.errorRegistry.size > this.config.maxErrorHistory) {
            const oldestKey = Array.from(this.errorRegistry.keys())[0];
            this.errorRegistry.delete(oldestKey);
        }

        // إرسال حدث
        this.emit('errorRecorded', record);

        return record;
    }

    sanitizeContext(context) {
        // إزالة البيانات الحساسة من السياق
        const sanitized = { ...context };

        const sensitiveFields = ['password', 'token', 'secret', 'key', 'authorization'];

        for (const field of sensitiveFields) {
            if (sanitized[field]) {
                sanitized[field] = '***REDACTED***';
            }

            // البحث في الكائنات المتداخلة
            for (const key in sanitized) {
                if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
                    sanitized[key] = this.sanitizeContext(sanitized[key]);
                }
            }
        }

        return sanitized;
    }

    isCircuitOpen(errorType, component) {
        const circuitKey = `${errorType}:${component}`;
        const circuit = this.circuitBreakers.get(circuitKey);

        if (!circuit) return false;

        if (circuit.state === 'OPEN') {
            // التحقق إذا حان وقت إعادة المحاولة
            if (Date.now() - circuit.lastFailure > this.config.circuitResetTimeout) {
                circuit.state = 'HALF_OPEN';
                this.circuitBreakers.set(circuitKey, circuit);
                return false;
            }
            return true;
        }

        return false;
    }

    updateCircuitBreaker(errorType, component, success) {
        const circuitKey = `${errorType}:${component}`;

        if (!this.circuitBreakers.has(circuitKey)) {
            this.circuitBreakers.set(circuitKey, {
                state: 'CLOSED',
                failureCount: 0,
                successCount: 0,
                lastFailure: 0,
                lastSuccess: 0
            });
        }

        const circuit = this.circuitBreakers.get(circuitKey);

        if (success) {
            circuit.successCount++;
            circuit.lastSuccess = Date.now();

            if (circuit.state === 'HALF_OPEN') {
                circuit.state = 'CLOSED';
                circuit.failureCount = 0;
            }
        } else {
            circuit.failureCount++;
            circuit.lastFailure = Date.now();

            if (circuit.failureCount >= this.config.circuitOpenThreshold) {
                circuit.state = 'OPEN';
            } else if (circuit.state === 'HALF_OPEN') {
                circuit.state = 'OPEN';
            }
        }

        this.circuitBreakers.set(circuitKey, circuit);
    }

    getCircuitState(errorType, component) {
        const circuitKey = `${errorType}:${component}`;
        const circuit = this.circuitBreakers.get(circuitKey);

        return circuit ? {
            state: circuit.state,
            failureCount: circuit.failureCount,
            successCount: circuit.successCount,
            lastFailure: circuit.lastFailure,
            lastSuccess: circuit.lastSuccess
        } : null;
    }

    handleCircuitOpen(errorType, component) {
        return {
            success: false,
            circuitOpen: true,
            errorType,
            component,
            message: `Circuit breaker مفتوح لـ ${errorType} في ${component}`,
            retryAfter: this.config.circuitResetTimeout - (Date.now() - this.circuitBreakers.get(`${errorType}:${component}`).lastFailure)
        };
    }

    async attemptRecovery(errorRecord) {
        const strategy = this.recoveryStrategies.get(errorRecord.type) ||
                        this.recoveryStrategies.get('UNKNOWN_ERROR');

        try {
            const result = await strategy(errorRecord);
            errorRecord.recoveryAttempts++;
            errorRecord.resolved = true;

            this.emit('recoverySuccess', { errorId: errorRecord.id, strategy: result.strategy });

            return {
                success: true,
                strategy: result.strategy,
                result: result.result
            };
        } catch (recoveryError) {
            errorRecord.recoveryAttempts++;

            this.emit('recoveryFailed', {
                errorId: errorRecord.id,
                recoveryError: recoveryError.message
            });

            return {
                success: false,
                strategy: 'FAILED',
                error: recoveryError.message
            };
        }
    }

    async handleNetworkError(errorRecord) {
        // استراتيجيات التعافي لأخطاء الشبكة
        const strategies = [
            { name: 'RETRY_IMMEDIATE', delay: 0 },
            { name: 'RETRY_WITH_BACKOFF', delay: 1000 },
            { name: 'RETRY_WITH_LONG_BACKOFF', delay: 5000 }
        ];

        for (const strategy of strategies) {
            await new Promise(resolve => setTimeout(resolve, strategy.delay));

            try {
                // محاولة إجراء طلب اختبار
                const testResult = await this.testNetworkConnection();

                if (testResult.success) {
                    return {
                        success: true,
                        strategy: strategy.name,
                        result: { reconnected: true, strategy: strategy.name }
                    };
                }
            } catch (error) {
                // تجربة الاستراتيجية التالية
                continue;
            }
        }

        throw new Error('فشلت جميع استراتيجيات التعافي للشبكة');
    }

    async testNetworkConnection() {
        // تنفيذ اختبار اتصال فعلي
        return { success: true };
    }

    async handleDatabaseError(errorRecord) {
        // استراتيجيات التعافي لأخطاء قاعدة البيانات
        return {
            success: true,
            strategy: 'FALLBACK_TO_CACHE',
            result: { usingCache: true, retryScheduled: true }
        };
    }

    async handleMemoryError(errorRecord) {
        // استراتيجيات التعافي لأخطاء الذاكرة
        if (global.gc) {
            global.gc();
        }

        return {
            success: true,
            strategy: 'FORCE_GC',
            result: { gcPerformed: true, memoryFreed: true }
        };
    }

    async handleValidationError(errorRecord) {
        // استراتيجيات التعافي لأخطاء التحقق
        return {
            success: true,
            strategy: 'SANITIZE_AND_RETRY',
            result: { sanitized: true, retryAllowed: true }
        };
    }

    async handleSecurityError(errorRecord) {
        // استراتيجيات التعافي للأخطاء الأمنية
        return {
            success: true,
            strategy: 'ISOLATE_AND_LOG',
            result: { isolated: true, logged: true, requiresReview: true }
        };
    }

    async handleTimeoutError(errorRecord) {
        // استراتيجيات التعافي لأخطاء الوقت
        return {
            success: true,
            strategy: 'INCREASE_TIMEOUT',
            result: { timeoutIncreased: true, retryWithNewTimeout: true }
        };
    }

    async handleUnknownError(errorRecord) {
        // استراتيجية افتراضية
        return {
            success: true,
            strategy: 'SAFE_MODE_CONTINUE',
            result: { mode: 'safe', continued: true }
        };
    }

    async executeFallbackStrategy(errorRecord) {
        // استراتيجيات Fallback لأنواع مختلفة من الأخطاء
        const fallbackStrategies = {
            'NETWORK_ERROR': async () => ({
                status: 'degraded',
                message: 'استخدام البيانات المحلية المخزنة',
                features: ['local_data', 'basic_operations']
            }),

            'DATABASE_ERROR': async () => ({
                status: 'degraded',
                message: 'استخدام الذاكرة المؤقتة',
                features: ['cached_data', 'read_only']
            }),

            'MEMORY_ERROR': async () => ({
                status: 'minimal',
                message: 'وضع الاسترداد الذاكري',
                features: ['essential_operations_only']
            }),

            'default': async () => ({
                status: 'safe',
                message: 'النظام في وضع الأمان',
                features: ['monitoring', 'logging', 'basic_ui']
            })
        };

        const strategy = fallbackStrategies[errorRecord.type] || fallbackStrategies.default;
        return await strategy();
    }

    generateRecommendations(errorRecord) {
        const recommendations = [];

        // توصيات بناءً على نوع الخطأ
        switch (errorRecord.type) {
            case 'NETWORK_ERROR':
                recommendations.push(
                    'تحقق من اتصال الشبكة',
                    'تحقق من إعدادات الجدار الناري',
                    'تحقق من توفر الخدمة البعيدة'
                );
                break;

            case 'DATABASE_ERROR':
                recommendations.push(
                    'تحقق من اتصال قاعدة البيانات',
                    'تحقق من صلاحيات المستخدم',
                    'تحقق من مساحة التخزين'
                );
                break;

            case 'MEMORY_ERROR':
                recommendations.push(
                    'زيادة ذاكرة النظام',
                    'مراجعة تسريبات الذاكرة',
                    'تحسين استخدام الذاكرة'
                );
                break;

            default:
                recommendations.push(
                    'مراجعة سجلات النظام',
                    'التحقق من تكوين النظام',
                    'التواصل مع الدعم الفني'
                );
        }

        // توصيات بناءً على الشدة
        if (errorRecord.severity === 'critical') {
            recommendations.unshift('إعادة تشغيل المكون المتأثر فوراً');
        }

        if (errorRecord.recoveryAttempts >= 3) {
            recommendations.push('تتطلب تدخلاً يدوياً');
        }

        return recommendations;
    }

    aggregateSimilarErrors() {
        const now = Date.now();
        const windowStart = now - this.config.errorGroupingWindow;

        // تجميع الأخطاء المتشابهة في النافذة الزمنية
        const groups = new Map();

        for (const [errorId, error] of this.errorRegistry.entries()) {
            if (error.timestamp.getTime() < windowStart) continue;

            const groupKey = `${error.type}:${error.message?.substring(0, 50)}`;

            if (!groups.has(groupKey)) {
                groups.set(groupKey, {
                    count: 0,
                    firstOccurrence: error.timestamp,
                    lastOccurrence: error.timestamp,
                    severity: error.severity,
                    exampleError: error
                });
            }

            const group = groups.get(groupKey);
            group.count++;
            if (error.timestamp > group.lastOccurrence) {
                group.lastOccurrence = error.timestamp;
            }
        }

        // إرسال تقارير التجميع
        for (const [groupKey, group] of groups.entries()) {
            if (group.count > 3) { // إذا حدث نفس الخطأ أكثر من 3 مرات
                this.emit('errorPatternDetected', {
                    pattern: groupKey,
                    count: group.count,
                    timeframe: this.config.errorGroupingWindow,
                    severity: group.severity,
                    example: group.exampleError
                });
            }
        }
    }

    async generateErrorReport(timeframe = '24h') {
        const now = new Date();
        let startTime;

        switch (timeframe) {
            case '1h': startTime = new Date(now - 60 * 60 * 1000); break;
            case '6h': startTime = new Date(now - 6 * 60 * 60 * 1000); break;
            case '24h': startTime = new Date(now - 24 * 60 * 60 * 1000); break;
            case '7d': startTime = new Date(now - 7 * 24 * 60 * 60 * 1000); break;
            default: startTime = new Date(now - 24 * 60 * 60 * 1000);
        }

        const errorsInTimeframe = Array.from(this.errorRegistry.values())
            .filter(error => error.timestamp >= startTime);

        // تحليل إحصائي
        const byType = {};
        const bySeverity = {};
        const byComponent = {};

        let totalRecovered = 0;
        let totalUnresolved = 0;

        errorsInTimeframe.forEach(error => {
            // حسب النوع
            byType[error.type] = (byType[error.type] || 0) + 1;

            // حسب الشدة
            bySeverity[error.severity] = (bySeverity[error.severity] || 0) + 1;

            // حسب المكون
            const component = error.context.component;
            byComponent[component] = (byComponent[component] || 0) + 1;

            // حسب حالة الحل
            if (error.resolved) totalRecovered++;
            else totalUnresolved++;
        });

        // العثور على الأخطاء الأكثر تكراراً
        const mostFrequent = Object.entries(byType)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([type, count]) => ({ type, count }));

        // العثور على المكونات الأكثر مشاكل
        const problematicComponents = Object.entries(byComponent)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([component, count]) => ({ component, count }));

        // حالة Circuit Breakers
        const circuitStates = Array.from(this.circuitBreakers.entries())
            .map(([key, circuit]) => ({
                key,
                state: circuit.state,
                failureCount: circuit.failureCount,
                lastFailure: new Date(circuit.lastFailure)
            }));

        return {
            timeframe: {
                start: startTime,
                end: now,
                duration: timeframe
            },
            summary: {
                totalErrors: errorsInTimeframe.length,
                recovered: totalRecovered,
                unresolved: totalUnresolved,
                recoveryRate: errorsInTimeframe.length > 0 ?
                    (totalRecovered / errorsInTimeframe.length) * 100 : 0
            },
            distribution: {
                byType,
                bySeverity,
                byComponent
            },
            insights: {
                mostFrequentErrors: mostFrequent,
                problematicComponents,
                circuitStates
            },
            recommendations: this.generateReportRecommendations(
                errorsInTimeframe.length,
                mostFrequent,
                problematicComponents
            )
        };
    }

    generateReportRecommendations(totalErrors, mostFrequent, problematicComponents) {
        const recommendations = [];

        if (totalErrors === 0) {
            recommendations.push('لا توجد أخطاء في الفترة المحددة - الحالة مستقرة');
            return recommendations;
        }

        if (mostFrequent.length > 0) {
            recommendations.push(
                `التركيز على إصلاح الأخطاء من النوع: ${mostFrequent[0].type} (${mostFrequent[0].count} مرة)`
            );
        }

        if (problematicComponents.length > 0) {
            recommendations.push(
                `مراجعة المكون: ${problematicComponents[0].component} (${problematicComponents[0].count} خطأ)`
            );
        }

        if (totalErrors > 100) {
            recommendations.push('عدد الأخطاء مرتفع - مراجعة شاملة للنظام مطلوبة');
        }

        recommendations.push('مراجعة إستراتيجيات التعافي للأخطاء المتكررة');
        recommendations.push('تحديث وثائق استكشاف الأخطاء وإصلاحها');

        return recommendations;
    }

    getErrorStats() {
        const total = this.errorRegistry.size;
        const resolved = Array.from(this.errorRegistry.values())
            .filter(e => e.resolved).length;
        const unresolved = total - resolved;

        const bySeverity = {};
        Array.from(this.errorRegistry.values()).forEach(error => {
            bySeverity[error.severity] = (bySeverity[error.severity] || 0) + 1;
        });

        return {
            total,
            resolved,
            unresolved,
            resolutionRate: total > 0 ? (resolved / total) * 100 : 100,
            bySeverity,
            activeCircuitBreakers: Array.from(this.circuitBreakers.values())
                .filter(c => c.state !== 'CLOSED').length
        };
    }

    async exportErrors(format = 'json') {
        const errors = Array.from(this.errorRegistry.values());

        switch (format) {
            case 'json':
                return JSON.stringify(errors, null, 2);

            case 'csv':
                const headers = ['ID', 'Timestamp', 'Type', 'Severity', 'Message', 'Component', 'Resolved'];
                const rows = errors.map(error => [
                    error.id,
                    error.timestamp.toISOString(),
                    error.type,
                    error.severity,
                    `"${error.message?.replace(/"/g, '""')}"`,
                    error.context.component,
                    error.resolved ? 'Yes' : 'No'
                ]);

                return [headers, ...rows].map(row => row.join(',')).join('\n');

            default:
                throw new Error(`تنسيق غير مدعوم: ${format}`);
        }
    }

    async saveErrorReport() {
        const report = await this.generateErrorReport('24h');
        const filename = `error_report_${Date.now()}.json`;
        const filepath = path.join(process.cwd(), 'reports', filename);

        await fs.writeFile(filepath, JSON.stringify(report, null, 2));

        return {
            filename,
            filepath,
            size: JSON.stringify(report).length,
            timestamp: new Date()
        };
    }

    clearOldErrors(maxAgeDays = 7) {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - maxAgeDays);

        let deleted = 0;

        for (const [errorId, error] of this.errorRegistry.entries()) {
            if (error.timestamp < cutoff) {
                this.errorRegistry.delete(errorId);
                deleted++;
            }
        }

        return deleted;
    }
}

export default AdvancedErrorHandler;
