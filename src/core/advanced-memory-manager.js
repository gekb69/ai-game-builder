import os from 'os';
import { EventEmitter } from 'events';
import fs from 'fs/promises';
import path from 'path';

class AdvancedMemoryManager extends EventEmitter {
    constructor() {
        super();

        this.memoryStats = {
            heapUsed: 0,
            heapTotal: 0,
            external: 0,
            arrayBuffers: 0,
            rss: 0
        };

        this.resourceThresholds = {
            maxHeapUsage: 0.8, // 80%
            maxFileDescriptors: 1000,
            maxEventListeners: 10000,
            maxStreams: 100,
            maxCacheSize: 100 * 1024 * 1024 // 100MB
        };

        this.leakDetectors = new Map();
        this.streamRegistry = new Set();
        this.fileDescriptorRegistry = new Set();
        this.eventListenerRegistry = new Map();

        this.setupMonitors();
        this.setupCleanupIntervals();
    }

    setupMonitors() {
        // مراقبة الذاكرة كل ثانية
        setInterval(() => {
            this.collectMemoryStats();
            this.checkThresholds();
            this.detectMemoryLeaks();
        }, 1000);

        // مراقبة واصفات الملفات
        setInterval(() => {
            this.checkFileDescriptors();
        }, 5000);

        // مراقبة Streams
        setInterval(() => {
            this.checkStreams();
        }, 3000);
    }

    setupCleanupIntervals() {
        // تنظيف دوري
        setInterval(() => {
            this.cleanupOldResources();
        }, 30000); // كل 30 ثانية

        // تدوير السجلات
        setInterval(() => {
            this.rotateLogs();
        }, 3600000); // كل ساعة
    }

    checkFileDescriptors() {
        // Placeholder for missing method in original script
        if (this.fileDescriptorRegistry.size > this.resourceThresholds.maxFileDescriptors) {
             // Already handled in checkThresholds, but we can emit a specific event here if needed
        }
    }

    collectMemoryStats() {
        const memUsage = process.memoryUsage();
        const oldStats = { ...this.memoryStats };

        this.memoryStats = {
            heapUsed: memUsage.heapUsed,
            heapTotal: memUsage.heapTotal,
            external: memUsage.external,
            arrayBuffers: memUsage.arrayBuffers,
            rss: memUsage.rss,
            heapUsagePercentage: (memUsage.heapUsed / memUsage.heapTotal) * 100,
            timestamp: new Date()
        };

        // اكتشاف الزيادات المفاجئة
        const heapIncrease = this.memoryStats.heapUsed - oldStats.heapUsed;
        if (heapIncrease > 10 * 1024 * 1024) { // زيادة 10MB في ثانية
            this.emit('memorySpike', {
                increase: heapIncrease,
                current: this.memoryStats,
                previous: oldStats
            });
        }

        return this.memoryStats;
    }

    checkThresholds() {
        const violations = [];

        // التحقق من استخدام الذاكرة
        if (this.memoryStats.heapUsagePercentage > this.resourceThresholds.maxHeapUsage * 100) {
            violations.push({
                type: 'HEAP_USAGE',
                value: this.memoryStats.heapUsagePercentage,
                threshold: this.resourceThresholds.maxHeapUsage * 100
            });

             // تشغيل GC إذا كان ممكناً
            if (global.gc) {
                global.gc();
            }
        }

        // التحقق من عدد واصفات الملفات
        if (this.fileDescriptorRegistry.size > this.resourceThresholds.maxFileDescriptors) {
            violations.push({
                type: 'FILE_DESCRIPTORS',
                value: this.fileDescriptorRegistry.size,
                threshold: this.resourceThresholds.maxFileDescriptors
            });
        }

        // التحقق من عدد Event Listeners
        const totalListeners = Array.from(this.eventListenerRegistry.values())
            .reduce((sum, count) => sum + count, 0);

        if (totalListeners > this.resourceThresholds.maxEventListeners) {
            violations.push({
                type: 'EVENT_LISTENERS',
                value: totalListeners,
                threshold: this.resourceThresholds.maxEventListeners
            });
        }

        if (violations.length > 0) {
            this.emit('thresholdViolation', violations);
            this.takeCorrectiveAction(violations);
        }
    }

    takeCorrectiveAction(violations) {
        for (const violation of violations) {
            switch (violation.type) {
                case 'HEAP_USAGE':
                    this.reduceMemoryUsage();
                    break;

                case 'FILE_DESCRIPTORS':
                    this.cleanupFileDescriptors();
                    break;

                case 'EVENT_LISTENERS':
                    this.cleanupEventListeners();
                    break;

                case 'STREAMS':
                    this.cleanupStreams();
                    break;
            }
        }
    }

    reduceMemoryUsage() {
        // إفراغ الذاكرة المؤقتة
        if (global.caches) {
            global.caches.forEach(cache => {
                if (cache.clear) cache.clear();
            });
        }

        // حث Node.js على تشغيل GC
        if (global.gc) {
            global.gc();
        }

        // إطلاق الذاكرة غير المستخدمة
        this.emit('memoryCleanupRequested');
    }

    registerFileDescriptor(fd, source) {
        const fdId = `${source}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        this.fileDescriptorRegistry.add({
            id: fdId,
            fd,
            source,
            openedAt: new Date()
        });

        return fdId;
    }

    unregisterFileDescriptor(fdId) {
        for (const entry of this.fileDescriptorRegistry) {
            if (entry.id === fdId) {
                this.fileDescriptorRegistry.delete(entry);
                break;
            }
        }
    }

    cleanupFileDescriptors() {
        const now = Date.now();
        const maxAge = 5 * 60 * 1000; // 5 دقائق

        for (const entry of this.fileDescriptorRegistry) {
            if (now - entry.openedAt.getTime() > maxAge) {
                try {
                    if (entry.fd.close) entry.fd.close();
                } catch (error) {
                    // تجاهل أخطاء الإغلاق
                }
                this.fileDescriptorRegistry.delete(entry);
            }
        }
    }

    registerStream(stream, type) {
        const streamId = `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

        this.streamRegistry.add({
            id: streamId,
            stream,
            type,
            createdAt: new Date(),
            bytesProcessed: 0
        });

        // مراقبة تدفق البيانات
        stream.on('data', (chunk) => {
            const entry = this.findStreamEntry(streamId);
            if (entry) {
                entry.bytesProcessed += chunk.length;

                // التحقق من حجم التدفق
                if (entry.bytesProcessed > 100 * 1024 * 1024) { // 100MB
                    this.emit('largeStream', { streamId, bytes: entry.bytesProcessed });
                }
            }
        });

        // تنظيف عند الانتهاء
        stream.on('end', () => {
            this.unregisterStream(streamId);
        });

        stream.on('error', () => {
            this.unregisterStream(streamId);
        });

        return streamId;
    }

    findStreamEntry(streamId) {
        for (const entry of this.streamRegistry) {
            if (entry.id === streamId) return entry;
        }
        return null;
    }

    unregisterStream(streamId) {
        for (const entry of this.streamRegistry) {
            if (entry.id === streamId) {
                this.streamRegistry.delete(entry);
                break;
            }
        }
    }

    cleanupStreams() {
        const now = Date.now();
        const maxAge = 10 * 60 * 1000; // 10 دقائق

        for (const entry of this.streamRegistry) {
            if (now - entry.createdAt.getTime() > maxAge) {
                try {
                    if (entry.stream.destroy) {
                        entry.stream.destroy();
                    }
                } catch (error) {
                    // تجاهل أخطاء التدمير
                }
                this.streamRegistry.delete(entry);
            }
        }
    }

    registerEventListener(emitter, event, listener, source) {
        const key = `${emitter.constructor.name}_${event}_${source}`;
        const count = this.eventListenerRegistry.get(key) || 0;
        this.eventListenerRegistry.set(key, count + 1);

        // تسجيل Listener الأصلي للتنظيف لاحقاً
        if (!emitter._atlasRegisteredListeners) {
            emitter._atlasRegisteredListeners = new Map();
        }

        const listeners = emitter._atlasRegisteredListeners.get(event) || [];
        listeners.push({ listener, source, registeredAt: new Date() });
        emitter._atlasRegisteredListeners.set(event, listeners);

        // إضافة Listener للتنظيف التلقائي
        const originalListener = listener;
        const self = this;

        const wrappedListener = function(...args) {
            try {
                return originalListener.apply(this, args);
            } catch (error) {
                self.emit('listenerError', { emitter, event, error, source });
                throw error;
            }
        };

        emitter.on(event, wrappedListener);

        return () => {
            emitter.removeListener(event, wrappedListener);
            self.unregisterEventListener(emitter, event, source);
        };
    }

    unregisterEventListener(emitter, event, source) {
        const key = `${emitter.constructor.name}_${event}_${source}`;
        const count = this.eventListenerRegistry.get(key) || 1;
        this.eventListenerRegistry.set(key, Math.max(0, count - 1));

        // تنظيف السجلات الداخلية
        if (emitter._atlasRegisteredListeners) {
            const listeners = emitter._atlasRegisteredListeners.get(event);
            if (listeners) {
                const filtered = listeners.filter(l => l.source !== source);
                if (filtered.length === 0) {
                    emitter._atlasRegisteredListeners.delete(event);
                } else {
                    emitter._atlasRegisteredListeners.set(event, filtered);
                }
            }
        }
    }

    cleanupEventListeners() {
        const now = Date.now();
        const maxAge = 30 * 60 * 1000; // 30 دقيقة

        // البحث عن Listeners قديمة
        // هذا مثال مبسط - في التطبيق الحقيقي ستحتاج لتتبع جميع الـ Emitters
        this.emit('eventListenerCleanupRequested', { maxAge });
    }

    detectMemoryLeaks() {
        // تتبع نمو الذاكرة مع الوقت
        const snapshot = {
            timestamp: new Date(),
            heapUsed: this.memoryStats.heapUsed,
            heapTotal: this.memoryStats.heapTotal,
            external: this.memoryStats.external,
            rss: this.memoryStats.rss
        };

        const detectorId = 'heap_growth';
        if (!this.leakDetectors.has(detectorId)) {
            this.leakDetectors.set(detectorId, []);
        }

        const history = this.leakDetectors.get(detectorId);
        history.push(snapshot);

        // الاحتفاظ بآخر 60 نقطة (دقيقة واحدة)
        if (history.length > 60) {
            history.shift();
        }

        // تحليل النمو
        if (history.length >= 10) {
            const first = history[0];
            const last = history[history.length - 1];
            const timeDiff = last.timestamp - first.timestamp;
            const heapGrowth = last.heapUsed - first.heapUsed;

            if (timeDiff > 0 && heapGrowth > 0) {
                const growthRate = heapGrowth / (timeDiff / 1000); // بايت/ثانية

                if (growthRate > 1024 * 1024) { // نمو بأكثر من 1MB/ثانية
                    this.emit('potentialMemoryLeak', {
                        growthRate,
                        duration: timeDiff,
                        heapGrowth,
                        history: history.slice(-10)
                    });
                }
            }
        }
    }

    async rotateLogs() {
        const logDir = path.join(process.cwd(), 'logs');

        try {
            const files = await fs.readdir(logDir);
            const logFiles = files.filter(f => f.endsWith('.log'));

            for (const file of logFiles) {
                const filePath = path.join(logDir, file);
                const stats = await fs.stat(filePath);

                // إذا كان الملف أكبر من 10MB أو عمره أكثر من 7 أيام
                if (stats.size > 10 * 1024 * 1024 ||
                    (Date.now() - stats.mtimeMs) > 7 * 24 * 60 * 60 * 1000) {

                    // إنشاء نسخة مؤرشفة
                    const archiveName = `${file}.${Date.now()}.gz`;
                    const archivePath = path.join(logDir, 'archived', archiveName);

                    // في الإصدار الحقيقي، استخدم zlib للضغط
                    await fs.copyFile(filePath, archivePath);
                    await fs.writeFile(filePath, ''); // إفراغ الملف

                    this.emit('logRotated', { file, size: stats.size, archivedTo: archiveName });
                }
            }
        } catch (error) {
            this.emit('logRotationError', { error: error.message });
        }
    }

    cleanupOldResources() {
        // تنظيف الملفات المؤقتة القديمة
        const tempDir = path.join(process.cwd(), 'temp');

        fs.readdir(tempDir).then(files => {
            files.forEach(async file => {
                const filePath = path.join(tempDir, file);
                try {
                    const stats = await fs.stat(filePath);
                    const age = Date.now() - stats.mtimeMs;

                    if (age > 24 * 60 * 60 * 1000) { // 24 ساعة
                        await fs.unlink(filePath);
                        this.emit('tempFileCleaned', { file, age });
                    }
                } catch (error) {
                    // تجاهل الملفات التي لا يمكن قراءتها
                }
            });
        }).catch(() => {
            // تجاهل إذا لم يكن المجلد موجوداً
        });
    }

    checkStreams() {
        const now = Date.now();

        for (const entry of this.streamRegistry) {
            const age = now - entry.createdAt.getTime();

            // إذا كان Stream عالق لأكثر من دقيقة بدون بيانات
            if (age > 60000 && entry.bytesProcessed === 0) {
                this.emit('stalledStream', { streamId: entry.id, age, type: entry.type });
            }

            // إذا كان Stream كبير جداً
            if (entry.bytesProcessed > 500 * 1024 * 1024) { // 500MB
                this.emit('oversizedStream', {
                    streamId: entry.id,
                    bytes: entry.bytesProcessed,
                    type: entry.type
                });
            }
        }
    }

    getResourceReport() {
        return {
            memory: {
                heapUsed: this.memoryStats.heapUsed,
                heapTotal: this.memoryStats.heapTotal,
                heapUsagePercentage: this.memoryStats.heapUsagePercentage,
                rss: this.memoryStats.rss
            },
            resources: {
                fileDescriptors: this.fileDescriptorRegistry.size,
                streams: this.streamRegistry.size,
                eventListeners: Array.from(this.eventListenerRegistry.values())
                    .reduce((sum, count) => sum + count, 0)
            },
            thresholds: this.resourceThresholds,
            timestamp: new Date()
        };
    }

    async emergencyCleanup() {
        console.warn('🚨 بدء تنظيف طوارئ الموارد...');

        // 1. إغلاق جميع الملفات المفتوحة
        for (const entry of this.fileDescriptorRegistry) {
            try {
                if (entry.fd.close) entry.fd.close();
            } catch (error) {
                // تجاهل الأخطاء
            }
        }
        this.fileDescriptorRegistry.clear();

        // 2. تدمير جميع الـ Streams
        for (const entry of this.streamRegistry) {
            try {
                if (entry.stream.destroy) entry.stream.destroy();
            } catch (error) {
                // تجاهل الأخطاء
            }
        }
        this.streamRegistry.clear();

        // 3. تشغيل GC إذا كان ممكناً
        if (global.gc) {
            global.gc();
            global.gc();
        }

        // 4. إفراغ الذاكرة المؤقتة
        this.emit('forceCleanup');

        console.warn('✅ اكتمل تنظيف الطوارئ');

        return this.getResourceReport();
    }
}

export default AdvancedMemoryManager;
