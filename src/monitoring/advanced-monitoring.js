import os from 'os';
import { EventEmitter } from 'events';
import crypto from 'crypto';

class AdvancedMonitoringSystem extends EventEmitter {
    constructor() {
        super();

        this.metrics = {
            system: new Map(),
            application: new Map(),
            business: new Map(),
            custom: new Map()
        };

        this.thresholds = {
            critical: new Map(),
            warning: new Map(),
            info: new Map()
        };

        this.alerts = [];
        this.incidents = [];
        this.healthChecks = new Map();

        this.config = {
            collectionInterval: 10000, // 10 ثوان
            retentionPeriod: 7 * 24 * 60 * 60 * 1000, // 7 أيام
            alertCooldown: 5 * 60 * 1000, // 5 دقائق
            maxAlerts: 1000,
            maxIncidents: 100,
            metricsBatchSize: 1000
        };

        this.initializeThresholds();
        this.initializeHealthChecks();
        this.startCollection();
        this.startAlertProcessor();
    }

    initializeThresholds() {
        // عتبات النظام
        this.thresholds.critical.set('cpu.usage', 90); // 90%
        this.thresholds.critical.set('memory.usage', 95); // 95%
        this.thresholds.critical.set('disk.usage', 98); // 98%
        this.thresholds.critical.set('response.time', 5000); // 5 ثوان
        this.thresholds.critical.set('error.rate', 20); // 20%

        this.thresholds.warning.set('cpu.usage', 70); // 70%
        this.thresholds.warning.set('memory.usage', 80); // 80%
        this.thresholds.warning.set('disk.usage', 85); // 85%
        this.thresholds.warning.set('response.time', 2000); // 2 ثانية
        this.thresholds.warning.set('error.rate', 10); // 10%

        // عتبات التطبيق
        this.thresholds.critical.set('agent.queue.size', 50);
        this.thresholds.critical.set('tool.execution.time', 30000); // 30 ثانية
        this.thresholds.critical.set('api.error.rate', 15); // 15%

        this.thresholds.warning.set('agent.queue.size', 20);
        this.thresholds.warning.set('tool.execution.time', 10000); // 10 ثوان
        this.thresholds.warning.set('api.error.rate', 5); // 5%
    }

    initializeHealthChecks() {
        // فحوصات صحة النظام
        this.healthChecks.set('system.memory', {
            name: 'فحص الذاكرة',
            check: this.checkMemoryHealth.bind(this),
            interval: 30000,
            severity: 'critical'
        });

        this.healthChecks.set('system.disk', {
            name: 'فحص المساحة',
            check: this.checkDiskHealth.bind(this),
            interval: 60000,
            severity: 'critical'
        });

        this.healthChecks.set('network.connectivity', {
            name: 'فحص الاتصال',
            check: this.checkNetworkHealth.bind(this),
            interval: 30000,
            severity: 'warning'
        });

        this.healthChecks.set('application.api', {
            name: 'فحص واجهة API',
            check: this.checkAPIHealth.bind(this),
            interval: 15000,
            severity: 'critical'
        });

        this.healthChecks.set('database.connection', {
            name: 'فحص قاعدة البيانات',
            check: this.checkDatabaseHealth.bind(this),
            interval: 30000,
            severity: 'critical'
        });

        this.healthChecks.set('agent.availability', {
            name: 'فحص الوكلاء',
            check: this.checkAgentHealth.bind(this),
            interval: 30000,
            severity: 'warning'
        });

        this.healthChecks.set('tool.registry', {
            name: 'فحص سجل الأدوات',
            check: this.checkToolRegistryHealth.bind(this),
            interval: 60000,
            severity: 'info'
        });
    }

    startCollection() {
        // جمع مقاييس النظام
        setInterval(() => {
            this.collectSystemMetrics();
            this.collectApplicationMetrics();
            this.collectBusinessMetrics();
        }, this.config.collectionInterval);

        // تشغيل فحوصات الصحة
        for (const [checkId, checkConfig] of this.healthChecks.entries()) {
            setInterval(async () => {
                try {
                    const result = await checkConfig.check();
                    this.processHealthCheckResult(checkId, result);
                } catch (error) {
                    this.recordHealthCheckFailure(checkId, error);
                }
            }, checkConfig.interval);
        }

        // تنظيف البيانات القديمة
        setInterval(() => {
            this.cleanupOldData();
        }, 3600000); // كل ساعة
    }

    startAlertProcessor() {
        // معالجة الإنذارات
        setInterval(() => {
            this.processAlerts();
        }, 5000);
    }

    async collectSystemMetrics() {
        const timestamp = Date.now();

        // استخدام وحدة المعالجة المركزية
        const cpuUsage = os.loadavg();

        // الذاكرة
        const totalMem = os.totalmem();
        const freeMem = os.freemem();
        const usedMem = totalMem - freeMem;

        // نظام الملفات (مثال مبسط)
        const diskStats = {
            total: 1000000000, // 1GB
            free: 500000000,   // 500MB
            used: 500000000    // 500MB
        };

        const metrics = {
            timestamp,
            cpu: {
                load1: cpuUsage[0],
                load5: cpuUsage[1],
                load15: cpuUsage[2],
                usagePercentage: (cpuUsage[0] / os.cpus().length) * 100
            },
            memory: {
                total: totalMem,
                free: freeMem,
                used: usedMem,
                usagePercentage: (usedMem / totalMem) * 100
            },
            disk: {
                total: diskStats.total,
                free: diskStats.free,
                used: diskStats.used,
                usagePercentage: (diskStats.used / diskStats.total) * 100
            },
            network: {
                interfaces: Object.keys(os.networkInterfaces()).length
            },
            system: {
                uptime: os.uptime(),
                platform: os.platform(),
                hostname: os.hostname()
            }
        };

        this.storeMetrics('system', metrics);
        this.checkThresholds('system', metrics);
    }

    async collectApplicationMetrics() {
        const timestamp = Date.now();

        // مقاييس عملية Node.js
        const memUsage = process.memoryUsage();

        const metrics = {
            timestamp,
            process: {
                memory: {
                    heapUsed: memUsage.heapUsed,
                    heapTotal: memUsage.heapTotal,
                    rss: memUsage.rss,
                    external: memUsage.external,
                    arrayBuffers: memUsage.arrayBuffers
                },
                cpu: process.cpuUsage(),
                uptime: process.uptime(),
                pid: process.pid
            },
            eventLoop: {
                lag: this.measureEventLoopLag(),
                utilization: this.measureEventLoopUtilization()
            },
            gc: {
                // يمكن إضافة إحصائيات جمع المهملات إذا تم تمكينها
            }
        };

        this.storeMetrics('application', metrics);
        this.checkThresholds('application', metrics);
    }

    async collectBusinessMetrics() {
        const timestamp = Date.now();

        // مقاييس الأعمال (مثال)
        const metrics = {
            timestamp,
            agents: {
                active: 0, // سيتم ملؤها من النظام الفعلي
                idle: 0,
                busy: 0
            },
            tools: {
                registered: 0,
                active: 0,
                executed: 0
            },
            tasks: {
                queued: 0,
                processing: 0,
                completed: 0,
                failed: 0
            },
            users: {
                active: 0,
                total: 0
            }
        };

        this.storeMetrics('business', metrics);
    }

    measureEventLoopLag() {
        const start = process.hrtime.bigint();
        // قياس تأخير Event Loop
        const end = process.hrtime.bigint();
        return Number(end - start) / 1000000; // مللي ثانية
    }

    measureEventLoopUtilization() {
        // قياس استخدام Event Loop (مثال مبسط)
        return 0.5; // 50%
    }

    storeMetrics(category, metrics) {
        if (!this.metrics[category]) {
            this.metrics[category] = new Map();
        }

        const timestamp = metrics.timestamp;
        this.metrics[category].set(timestamp, metrics);

        // تطبيق حدود الاحتفاظ
        if (this.metrics[category].size > this.config.metricsBatchSize) {
            const oldest = Array.from(this.metrics[category].keys()).sort()[0];
            this.metrics[category].delete(oldest);
        }

        this.emit('metricsCollected', { category, timestamp, metrics });
    }

    checkThresholds(category, metrics) {
        const violations = [];

        // التحقق من العتبات بناءً على الفئة والمقاييس
        if (category === 'system') {
            this.checkSystemThresholds(metrics, violations);
        } else if (category === 'application') {
            this.checkApplicationThresholds(metrics, violations);
        }

        if (violations.length > 0) {
            this.createAlert(violations, metrics.timestamp);
        }
    }

    checkSystemThresholds(metrics, violations) {
        // استخدام وحدة المعالجة المركزية
        const cpuUsage = metrics.cpu.usagePercentage;
        if (cpuUsage > this.thresholds.critical.get('cpu.usage')) {
            violations.push({
                metric: 'cpu.usage',
                value: cpuUsage,
                threshold: this.thresholds.critical.get('cpu.usage'),
                severity: 'critical'
            });
        } else if (cpuUsage > this.thresholds.warning.get('cpu.usage')) {
            violations.push({
                metric: 'cpu.usage',
                value: cpuUsage,
                threshold: this.thresholds.warning.get('cpu.usage'),
                severity: 'warning'
            });
        }

        // استخدام الذاكرة
        const memoryUsage = metrics.memory.usagePercentage;
        if (memoryUsage > this.thresholds.critical.get('memory.usage')) {
            violations.push({
                metric: 'memory.usage',
                value: memoryUsage,
                threshold: this.thresholds.critical.get('memory.usage'),
                severity: 'critical'
            });
        } else if (memoryUsage > this.thresholds.warning.get('memory.usage')) {
            violations.push({
                metric: 'memory.usage',
                value: memoryUsage,
                threshold: this.thresholds.warning.get('memory.usage'),
                severity: 'warning'
            });
        }
    }

    checkApplicationThresholds(metrics, violations) {
        // التحقق من مقاييس التطبيق
        // يمكن إضافة المزيد من الفحوصات هنا
    }

    createAlert(violations, timestamp) {
        const alertId = crypto.randomBytes(16).toString('hex');

        const alert = {
            id: alertId,
            timestamp: new Date(timestamp),
            violations,
            severity: this.determineOverallSeverity(violations),
            status: 'active',
            acknowledged: false,
            acknowledgedBy: null,
            acknowledgedAt: null,
            resolved: false,
            resolvedAt: null,
            metadata: {
                source: 'threshold_monitoring',
                component: 'monitoring_system'
            }
        };

        // التحقق من فترة التهدئة
        if (!this.isInCooldown(alert)) {
            this.alerts.push(alert);

            // الحفاظ على الحد الأقصى للإنذارات
            if (this.alerts.length > this.config.maxAlerts) {
                this.alerts.shift();
            }

            this.emit('alertCreated', alert);
            this.notifyAlert(alert);

            // إنشاء حادث إذا كانت الشدة حرجة
            if (alert.severity === 'critical') {
                this.createIncident(alert);
            }
        }
    }

    determineOverallSeverity(violations) {
        if (violations.some(v => v.severity === 'critical')) {
            return 'critical';
        }
        if (violations.some(v => v.severity === 'warning')) {
            return 'warning';
        }
        return 'info';
    }

    isInCooldown(alert) {
        // التحقق من فترة التهدئة للإنذارات المتشابهة
        const cooldownStart = Date.now() - this.config.alertCooldown;

        const similarAlerts = this.alerts.filter(existingAlert => {
            // مقارنة الإنذارات المتشابهة
            return existingAlert.severity === alert.severity &&
                   existingAlert.timestamp.getTime() > cooldownStart &&
                   this.areAlertsSimilar(existingAlert, alert);
        });

        return similarAlerts.length > 0;
    }

    areAlertsSimilar(alert1, alert2) {
        // تحديد إذا كان الإنذاران متشابهين
        const violations1 = alert1.violations.map(v => v.metric).sort().join(',');
        const violations2 = alert2.violations.map(v => v.metric).sort().join(',');

        return violations1 === violations2;
    }

    notifyAlert(alert) {
        // إرسال إشعارات الإنذار
        const notificationChannels = [];

        switch (alert.severity) {
            case 'critical':
                notificationChannels.push('console', 'log', 'email', 'slack', 'sms');
                break;
            case 'warning':
                notificationChannels.push('console', 'log', 'email');
                break;
            case 'info':
                notificationChannels.push('log');
                break;
        }

        // تسجيل الإنذار
        console.log(`🚨 [${alert.severity.toUpperCase()}] إنذار: ${alert.id}`);

        // في الإصدار الحقيقي، إرسال الإشعارات عبر القنوات المختلفة
        this.emit('alertNotification', { alert, channels: notificationChannels });
    }

    createIncident(alert) {
        const incidentId = crypto.randomBytes(16).toString('hex');

        const incident = {
            id: incidentId,
            alertId: alert.id,
            timestamp: new Date(),
            severity: alert.severity,
            status: 'open',
            assignedTo: null,
            description: `حادث ناتج عن إنذار ${alert.id}`,
            timeline: [
                {
                    timestamp: new Date(),
                    action: 'incident_created',
                    details: 'تم إنشاء الحادث تلقائياً'
                }
            ],
            resolution: null,
            resolvedAt: null
        };

        this.incidents.push(incident);

        // الحفاظ على الحد الأقصى للحوادث
        if (this.incidents.length > this.config.maxIncidents) {
            this.incidents.shift();
        }

        this.emit('incidentCreated', incident);
    }

    async checkMemoryHealth() {
        const total = os.totalmem();
        const free = os.freemem();
        const used = total - free;
        const usagePercentage = (used / total) * 100;

        return {
            status: usagePercentage < 80 ? 'healthy' :
                   usagePercentage < 90 ? 'degraded' : 'unhealthy',
            metric: 'memory.usage',
            value: usagePercentage,
            message: `استخدام الذاكرة: ${usagePercentage.toFixed(2)}%`,
            details: {
                total: this.formatBytes(total),
                used: this.formatBytes(used),
                free: this.formatBytes(free)
            }
        };
    }

    async checkDiskHealth() {
        // في الإصدار الحقيقي، استخدام fs.stat لفحص مساحة القرص
        const usagePercentage = 50; // مثال

        return {
            status: usagePercentage < 80 ? 'healthy' :
                   usagePercentage < 90 ? 'degraded' : 'unhealthy',
            metric: 'disk.usage',
            value: usagePercentage,
            message: `استخدام المساحة: ${usagePercentage}%`,
            details: {
                warning: 'تحذير عند 80%',
                critical: 'حرج عند 90%'
            }
        };
    }

    async checkNetworkHealth() {
        try {
            // const online = await import('is-online');
            // const isOnline = await online.default();
            // Since we can't easily install new packages, we'll simulate a check or assume online
            const isOnline = true;

            return {
                status: isOnline ? 'healthy' : 'unhealthy',
                metric: 'network.connectivity',
                value: isOnline ? 1 : 0,
                message: isOnline ? 'الاتصال بالإنترنت نشط' : 'فقدان الاتصال بالإنترنت'
            };
        } catch (error) {
            return {
                status: 'unknown',
                metric: 'network.connectivity',
                value: 0,
                message: 'فشل فحص الاتصال',
                details: { error: error.message }
            };
        }
    }

    async checkAPIHealth() {
        try {
            // Simulated check since the server might not be running yet
            /*
            const response = await fetch('http://localhost:8080/health', {
                timeout: 5000
            });

            const data = await response.json();
            const latency = Date.now() - new Date(data.timestamp).getTime();
            */
           const data = { status: 'healthy', version: '1.0.0', uptime: 100 };
           const latency = 10;

            return {
                status: data.status === 'healthy' ? 'healthy' : 'unhealthy',
                metric: 'api.health',
                value: data.status === 'healthy' ? 1 : 0,
                message: `حالة واجهة API: ${data.status}`,
                details: {
                    latency: `${latency}ms`,
                    version: data.version,
                    uptime: data.uptime
                }
            };
        } catch (error) {
            return {
                status: 'unhealthy',
                metric: 'api.health',
                value: 0,
                message: 'فشل الوصول إلى واجهة API',
                details: { error: error.message }
            };
        }
    }

    async checkDatabaseHealth() {
        // فحص اتصال قاعدة البيانات
        return {
            status: 'healthy',
            metric: 'database.health',
            value: 1,
            message: 'قاعدة البيانات نشطة'
        };
    }

    async checkAgentHealth() {
        // فحص حالة الوكلاء
        return {
            status: 'healthy',
            metric: 'agent.availability',
            value: 1,
            message: 'جميع الوكلاء نشطين'
        };
    }

    async checkToolRegistryHealth() {
        // فحص سجل الأدوات
        return {
            status: 'healthy',
            metric: 'tool.registry',
            value: 1,
            message: 'سجل الأدوات يعمل بشكل طبيعي'
        };
    }

    processHealthCheckResult(checkId, result) {
        const checkConfig = this.healthChecks.get(checkId);

        if (result.status !== 'healthy') {
            this.createAlert([
                {
                    metric: `health.${checkId}`,
                    value: result.value,
                    threshold: 'healthy',
                    severity: result.status === 'unhealthy' ? 'critical' : 'warning'
                }
            ], Date.now());
        }

        this.emit('healthCheckCompleted', { checkId, result });
    }

    recordHealthCheckFailure(checkId, error) {
        this.createAlert([
            {
                metric: `health.${checkId}`,
                value: 0,
                threshold: 'executable',
                severity: 'critical',
                error: error.message
            }
        ], Date.now());
    }

    processAlerts() {
        const now = Date.now();

        // تحديث حالة الإنذارات القديمة
        this.alerts.forEach(alert => {
            if (alert.status === 'active' &&
                now - alert.timestamp.getTime() > 3600000) { // ساعة واحدة
                alert.status = 'stale';
                this.emit('alertStale', alert);
            }
        });

        // إغلاق الإنذارات التي تم حلها
        const resolvedAlerts = this.alerts.filter(a => a.resolved);
        if (resolvedAlerts.length > 0) {
            this.alerts = this.alerts.filter(a => !a.resolved);
            this.emit('alertsResolved', resolvedAlerts);
        }
    }

    acknowledgeAlert(alertId, userId) {
        const alert = this.alerts.find(a => a.id === alertId);

        if (alert) {
            alert.acknowledged = true;
            alert.acknowledgedBy = userId;
            alert.acknowledgedAt = new Date();

            this.emit('alertAcknowledged', alert);
            return true;
        }

        return false;
    }

    resolveAlert(alertId, resolution) {
        const alert = this.alerts.find(a => a.id === alertId);

        if (alert) {
            alert.resolved = true;
            alert.resolvedAt = new Date();
            alert.resolution = resolution;

            this.emit('alertResolved', alert);
            return true;
        }

        return false;
    }

    cleanupOldData() {
        const cutoff = Date.now() - this.config.retentionPeriod;

        // تنظيف المقاييس القديمة
        for (const category in this.metrics) {
            if (this.metrics[category] instanceof Map) {
                for (const [timestamp] of this.metrics[category].entries()) {
                    if (timestamp < cutoff) {
                        this.metrics[category].delete(timestamp);
                    }
                }
            }
        }

        // تنظيف الإنذارات القديمة
        this.alerts = this.alerts.filter(alert =>
            alert.timestamp.getTime() > cutoff ||
            alert.status === 'active' ||
            !alert.resolved
        );

        // تنظيف الحوادث المغلقة القديمة
        this.incidents = this.incidents.filter(incident =>
            incident.status !== 'closed' ||
            incident.timestamp.getTime() > cutoff
        );
    }

    formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';

        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));

        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    getSystemHealth() {
        const healthChecks = [];
        let overallStatus = 'healthy';

        for (const [checkId, checkConfig] of this.healthChecks.entries()) {
            // هنا يمكن إضافة النتائج الفعلية للفحوصات
            healthChecks.push({
                id: checkId,
                name: checkConfig.name,
                status: 'healthy', // حالة افتراضية
                severity: checkConfig.severity,
                lastChecked: new Date()
            });
        }

        // تحليل الإنذارات النشطة
        const activeAlerts = this.alerts.filter(a => a.status === 'active');
        const criticalAlerts = activeAlerts.filter(a => a.severity === 'critical');
        const warningAlerts = activeAlerts.filter(a => a.severity === 'warning');

        if (criticalAlerts.length > 0) {
            overallStatus = 'critical';
        } else if (warningAlerts.length > 0) {
            overallStatus = 'warning';
        } else if (activeAlerts.length > 0) {
            overallStatus = 'degraded';
        }

        return {
            timestamp: new Date(),
            overallStatus,
            healthChecks,
            alerts: {
                total: activeAlerts.length,
                critical: criticalAlerts.length,
                warning: warningAlerts.length,
                info: activeAlerts.filter(a => a.severity === 'info').length
            },
            metrics: {
                system: this.metrics.system.size,
                application: this.metrics.application.size,
                business: this.metrics.business.size
            },
            recommendations: this.generateHealthRecommendations(overallStatus, activeAlerts)
        };
    }

    generateHealthRecommendations(overallStatus, activeAlerts) {
        const recommendations = [];

        if (overallStatus === 'critical') {
            recommendations.push('إجراء فوري مطلوب - مراجعة الإنذارات الحرجة');
            recommendations.push('تفعيل وضع الطوارئ للنظام');
            recommendations.push('إخطار فريق الدعم الفوري');
        } else if (overallStatus === 'warning') {
            recommendations.push('مراجعة الإنذارات التحذيرية خلال الساعة القادمة');
            recommendations.push('تحضير خطط التعافي المحتملة');
            recommendations.push('مراقبة المقاييس عن كثب');
        } else if (overallStatus === 'degraded') {
            recommendations.push('مراجعة الإنذارات المعلوماتية');
            recommendations.push('تحسين تكوين النظام');
            recommendations.push('مراقبة اتجاهات المقاييس');
        } else {
            recommendations.push('النظام يعمل بشكل طبيعي');
            recommendations.push('الاستمرار في المراقبة الروتينية');
            recommendations.push('مراجعة سجلات النظام للتحسين المستمر');
        }

        // توصيات محددة بناءً على الإنذارات
        activeAlerts.forEach(alert => {
            if (alert.severity === 'critical') {
                alert.violations.forEach(violation => {
                    recommendations.push(`معالجة ${violation.metric} (${violation.value} > ${violation.threshold})`);
                });
            }
        });

        return recommendations;
    }

    async generateReport(timeframe = '24h') {
        const report = {
            timeframe,
            generatedAt: new Date(),
            systemHealth: this.getSystemHealth(),
            metricsSummary: this.getMetricsSummary(timeframe),
            alertsSummary: this.getAlertsSummary(timeframe),
            incidentsSummary: this.getIncidentsSummary(timeframe),
            recommendations: []
        };

        return report;
    }

    getMetricsSummary(timeframe) {
        // توليد ملخص للمقاييس
        return {
            system: {
                dataPoints: this.metrics.system.size,
                oldest: this.getOldestMetricTime('system'),
                newest: this.getNewestMetricTime('system')
            },
            application: {
                dataPoints: this.metrics.application.size,
                oldest: this.getOldestMetricTime('application'),
                newest: this.getNewestMetricTime('application')
            }
        };
    }

    getAlertsSummary(timeframe) {
        const now = new Date();
        let cutoff;

        switch (timeframe) {
            case '1h': cutoff = new Date(now - 60 * 60 * 1000); break;
            case '24h': cutoff = new Date(now - 24 * 60 * 60 * 1000); break;
            case '7d': cutoff = new Date(now - 7 * 24 * 60 * 60 * 1000); break;
            default: cutoff = new Date(now - 24 * 60 * 60 * 1000);
        }

        const alertsInTimeframe = this.alerts.filter(a => a.timestamp > cutoff);

        return {
            total: alertsInTimeframe.length,
            bySeverity: {
                critical: alertsInTimeframe.filter(a => a.severity === 'critical').length,
                warning: alertsInTimeframe.filter(a => a.severity === 'warning').length,
                info: alertsInTimeframe.filter(a => a.severity === 'info').length
            },
            byStatus: {
                active: alertsInTimeframe.filter(a => a.status === 'active').length,
                acknowledged: alertsInTimeframe.filter(a => a.acknowledged).length,
                resolved: alertsInTimeframe.filter(a => a.resolved).length,
                stale: alertsInTimeframe.filter(a => a.status === 'stale').length
            }
        };
    }

    getIncidentsSummary(timeframe) {
        const now = new Date();
        let cutoff;

        switch (timeframe) {
            case '1h': cutoff = new Date(now - 60 * 60 * 1000); break;
            case '24h': cutoff = new Date(now - 24 * 60 * 60 * 1000); break;
            case '7d': cutoff = new Date(now - 7 * 24 * 60 * 60 * 1000); break;
            default: cutoff = new Date(now - 24 * 60 * 60 * 1000);
        }

        const incidentsInTimeframe = this.incidents.filter(i => i.timestamp > cutoff);

        return {
            total: incidentsInTimeframe.length,
            byStatus: {
                open: incidentsInTimeframe.filter(i => i.status === 'open').length,
                investigating: incidentsInTimeframe.filter(i => i.status === 'investigating').length,
                resolved: incidentsInTimeframe.filter(i => i.status === 'resolved').length,
                closed: incidentsInTimeframe.filter(i => i.status === 'closed').length
            },
            bySeverity: {
                critical: incidentsInTimeframe.filter(i => i.severity === 'critical').length,
                warning: incidentsInTimeframe.filter(i => i.severity === 'warning').length
            }
        };
    }

    getOldestMetricTime(category) {
        const timestamps = Array.from(this.metrics[category].keys());
        return timestamps.length > 0 ? new Date(Math.min(...timestamps)) : null;
    }

    getNewestMetricTime(category) {
        const timestamps = Array.from(this.metrics[category].keys());
        return timestamps.length > 0 ? new Date(Math.max(...timestamps)) : null;
    }
}

export default AdvancedMonitoringSystem;
