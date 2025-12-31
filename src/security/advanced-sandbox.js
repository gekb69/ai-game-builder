import { VM } from 'vm2';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { EventEmitter } from 'events';

class AdvancedSandbox extends EventEmitter {
    constructor() {
        super();

        this.activeVMs = new Map();
        this.resourceUsage = new Map();
        this.maxMemoryPerVM = 64 * 1024 * 1024; // 64MB
        this.maxCPUTime = 30000; // 30 ثانية
        this.maxFileDescriptors = 10;

        // نظام تحديد الصلاحيات
        this.permissionLevels = {
            NONE: { fs: false, net: false, proc: false, env: false },
            LOW: { fs: ['read'], net: false, proc: false, env: false },
            MEDIUM: { fs: ['read', 'write'], net: ['http'], proc: false, env: ['read'] },
            HIGH: { fs: ['read', 'write', 'delete'], net: ['http', 'https'], proc: ['spawn'], env: ['read', 'write'] }
        };

        this.setupResourceMonitors();
    }

    setupResourceMonitors() {
        // مراقبة استخدام الموارد
        setInterval(() => {
            this.checkResourceUsage();
        }, 5000);
    }

    async executeCode(code, options = {}) {
        const vmId = crypto.randomBytes(16).toString('hex');
        const startTime = Date.now();

        try {
            // 1. فحص الكود المقدم
            this.validateCode(code);

            // 2. تحديد مستوى الصلاحيات
            const permissions = this.determinePermissions(options);

            // 3. إنشاء بيئة معزولة
            const vm = this.createIsolatedVM(permissions, vmId);

            // 4. تسجيل VM للمراقبة
            this.activeVMs.set(vmId, {
                vm,
                startTime,
                permissions,
                resourceUsage: {
                    memory: 0,
                    cpu: 0,
                    filesOpened: 0,
                    networkConnections: 0
                }
            });

            // 5. تنفيذ الكود مع Timeout
            const result = await this.executeWithTimeout(vm, code, options);

            // 6. التحقق من عدم تلويث النطاق العام
            this.checkGlobalScope(vm);

            // 7. تسجيل الاستخدام
            this.recordExecution(vmId, {
                success: true,
                executionTime: Date.now() - startTime,
                resultSize: JSON.stringify(result).length
            });

            return {
                success: true,
                result,
                vmId,
                executionTime: Date.now() - startTime
            };

        } catch (error) {
            this.recordExecution(vmId, {
                success: false,
                executionTime: Date.now() - startTime,
                error: error.message
            });

            throw new SandboxExecutionError(error.message, {
                vmId,
                errorType: error.constructor.name,
                executionTime: Date.now() - startTime
            });
        } finally {
            // تنظيف VM
            this.cleanupVM(vmId);
        }
    }

    validateCode(code) {
        // 1. منع eval و Function
        const dangerousPatterns = [
            /\beval\s*\(/,
            /\bnew\s+Function\s*\(/,
            /\bprocess\.exit\s*\(/,
            /\bprocess\.kill\s*\(/,
            /\brequire\s*\(/,
            /\b__dirname\b/,
            /\b__filename\b/,
            /\bmodule\.exports/,
            /\bexports\./,
            /child_process/,
            /fs\./,
            /net\./,
            /socket\./
        ];

        for (const pattern of dangerousPatterns) {
            if (pattern.test(code)) {
                throw new SecurityError(`كود خطير مكتشف: ${pattern.toString()}`);
            }
        }

        // 2. منع الحلقات اللانهائية المحتملة
        const infiniteLoopPatterns = [
            /while\s*\(\s*true\s*\)/,
            /for\s*\(\s*;\s*;\s*\)/,
            /setInterval\s*\([^,]+,\s*0\)/,
            /setTimeout\s*\([^,]+,\s*0\)/
        ];

        for (const pattern of infiniteLoopPatterns) {
            if (pattern.test(code)) {
                throw new SecurityError('حلقة لا نهائية محتملة');
            }
        }

        // 3. فحص حجم الكود
        if (code.length > 100 * 1024) { // 100KB
            throw new SecurityError('حجم الكود يتجاوز الحد المسموح');
        }
    }

    determinePermissions(options) {
        const level = options.permissionLevel || 'LOW';
        const permissions = this.permissionLevels[level.toUpperCase()];

        if (!permissions) {
            throw new SecurityError(`مستوى صلاحيات غير معروف: ${level}`);
        }

        // صلاحيات إضافية مخصصة
        if (options.customPermissions) {
            return {
                ...permissions,
                ...options.customPermissions
            };
        }

        return permissions;
    }

    createIsolatedVM(permissions, vmId) {
        const sandbox = {
            console: this.createSafeConsole(vmId),
            JSON,
            Math,
            Date,
            Array,
            Object,
            String,
            Number,
            Boolean,
            RegExp,
            Error,
            TypeError,
            RangeError,
            SyntaxError,
            ReferenceError
        };

        // إضافة setTimeout و setInterval مع قيود
        if (permissions.timers !== false) {
            sandbox.setTimeout = (fn, delay) => {
                if (delay > 5000) delay = 5000; // أقصى تأخير 5 ثوان
                return setTimeout(fn, delay);
            };
            sandbox.setInterval = (fn, interval) => {
                if (interval < 1000) interval = 1000; // أقصى فاصل ثانية
                return setInterval(fn, interval);
            };
            sandbox.clearTimeout = clearTimeout;
            sandbox.clearInterval = clearInterval;
        }

        // إضافة وحدات بناءً على الصلاحيات
        if (permissions.fs && permissions.fs.includes('read')) {
            sandbox.fs = this.createSafeFS(vmId, permissions.fs);
        }

        if (permissions.net && permissions.net.includes('http')) {
            sandbox.fetch = this.createSafeFetch(vmId);
        }

        if (permissions.env && permissions.env.includes('read')) {
            sandbox.process = {
                env: this.createSafeEnv(),
                platform: process.platform,
                arch: process.arch,
                version: process.version,
                uptime: () => process.uptime()
            };
        }

        const vm = new VM({
            timeout: this.maxCPUTime,
            sandbox,
            eval: false,
            wasm: false,
            fixAsync: true,
            allowAsync: true,
            sandbox: sandbox
        });

        return vm;
    }

    createSafeConsole(vmId) {
        return {
            log: (...args) => this.safeLog('log', vmId, args),
            error: (...args) => this.safeLog('error', vmId, args),
            warn: (...args) => this.safeLog('warn', vmId, args),
            info: (...args) => this.safeLog('info', vmId, args),
            debug: (...args) => this.safeLog('debug', vmId, args)
        };
    }

    safeLog(level, vmId, args) {
        // تنقية البيانات الحساسة
        const safeArgs = args.map(arg => {
            if (typeof arg === 'string') {
                return arg
                    .replace(/(password|sec|ret|key|token)=[^&\s]+/gi, '$1=***')
                    .replace(/\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g, '[PHONE]')
                    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, '[EMAIL]');
            }
            return arg;
        });

        console[level](`[Sandbox:${vmId.substring(0, 8)}]`, ...safeArgs);

        this.emit('log', {
            vmId,
            level,
            args: safeArgs,
            timestamp: new Date()
        });
    }

    createSafeFS(vmId, permissions) {
        const fsMethods = {};

        if (permissions.includes('read')) {
            fsMethods.readFile = async (filePath, encoding = 'utf8') => {
                const { AdvancedPathProtector } = await import('./advanced-path-protector.js');
                const protector = new AdvancedPathProtector();
                const validated = await protector.validateAndResolve(filePath);
                return fs.readFile(validated.resolved, encoding);
            };

            fsMethods.stat = async (filePath) => {
                const { AdvancedPathProtector } = await import('./advanced-path-protector.js');
                const protector = new AdvancedPathProtector();
                const validated = await protector.validateAndResolve(filePath);
                return fs.stat(validated.resolved);
            };
        }

        if (permissions.includes('write')) {
            fsMethods.writeFile = async (filePath, data) => {
                 const { AdvancedPathProtector } = await import('./advanced-path-protector.js');
                const protector = new AdvancedPathProtector();
                const validated = await protector.validateAndResolve(filePath);

                // منع الكتابة في ملفات النظام
                if (validated.resolved.includes('node_modules') ||
                    validated.resolved.includes('.git')) {
                    throw new SecurityError('محاولة الكتابة في ملفات النظام');
                }

                await fs.writeFile(validated.resolved, data);
            };
        }

        return fsMethods;
    }

    createSafeFetch(vmId) {
        return async (url, options = {}) => {
            const parsedUrl = new URL(url);

            // منع الوصول إلى عناوين داخلية
            const blockedHosts = [
                'localhost',
                '127.0.0.1',
                '::1',
                '0.0.0.0',
                '169.254.169.254', // AWS Metadata
                '192.168.',
                '10.',
                '172.16.',
                '172.31.'
            ];

            for (const host of blockedHosts) {
                if (parsedUrl.hostname.startsWith(host)) {
                    throw new SecurityError(`محاولة الوصول إلى عنوان محظور: ${parsedUrl.hostname}`);
                }
            }

            // قيود حجم الاستجابة
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000);

            try {
                const response = await fetch(url, {
                    ...options,
                    signal: controller.signal,
                    headers: {
                        ...options.headers,
                        'User-Agent': 'Atlas-Sandbox/1.0'
                    }
                });

                clearTimeout(timeoutId);

                // تحديد حجم الاستجابة
                const contentLength = response.headers.get('content-length');
                if (contentLength && parseInt(contentLength) > 5 * 1024 * 1024) { // 5MB
                    throw new SecurityError('حجم الاستجابة يتجاوز 5MB');
                }

                return response;
            } catch (error) {
                clearTimeout(timeoutId);
                throw error;
            }
        };
    }

    createSafeEnv() {
        // إرجاع متغيرات بيئة آمنة فقط
        const safeEnv = {};
        const allowedVars = [
            'NODE_ENV',
            'LANG',
            'TZ',
            'PATH',
            'HOME',
            'USER',
            'SHELL'
        ];

        for (const key of allowedVars) {
            if (process.env[key]) {
                safeEnv[key] = process.env[key];
            }
        }

        return safeEnv;
    }

    async executeWithTimeout(vm, code, options) {
        return new Promise((resolve, reject) => {
            const timeoutId = setTimeout(() => {
                reject(new SecurityError('انتهى وقت تنفيذ الكود'));
            }, this.maxCPUTime);

            try {
                // تنفيذ الكود
                const result = vm.run(code);

                // معالجة الوعود
                if (result && typeof result.then === 'function') {
                    result
                        .then(res => {
                            clearTimeout(timeoutId);
                            resolve(res);
                        })
                        .catch(err => {
                            clearTimeout(timeoutId);
                            reject(err);
                        });
                } else {
                    clearTimeout(timeoutId);
                    resolve(result);
                }
            } catch (error) {
                clearTimeout(timeoutId);
                reject(error);
            }
        });
    }

    checkGlobalScope(vm) {
        // التحقق من عدم تلويث النطاق العام
        try {
            // محاولة الوصول إلى كائنات النظام
            vm.run(`
                if (typeof global !== 'undefined' && global !== null) {
                    if (global.process || global.require || global.__dirname) {
                        throw new Error('تلويث النطاق العام');
                    }
                }
            `);
        } catch (error) {
            throw new SecurityError('محاولة تلويث النطاق العام');
        }
    }

    checkResourceUsage() {
        for (const [vmId, vmInfo] of this.activeVMs.entries()) {
            const runtime = Date.now() - vmInfo.startTime;

            // إنهاء VM إذا تجاوز الحدود
            if (runtime > this.maxCPUTime * 2) { // ضعف الوقت المسموح
                this.terminateVM(vmId, 'تجاوز الحد الزمني');
            }

            if (vmInfo.resourceUsage.filesOpened > this.maxFileDescriptors) {
                this.terminateVM(vmId, 'تجاوز عدد الملفات المفتوحة');
            }
        }
    }

    terminateVM(vmId, reason) {
        const vmInfo = this.activeVMs.get(vmId);
        if (vmInfo) {
            try {
                // محاولة إيقاف الـ VM
            } catch (error) {
                // تجاهل أخطاء الإيقاف
            }

            this.activeVMs.delete(vmId);

            this.emit('vmTerminated', {
                vmId,
                reason,
                runtime: Date.now() - vmInfo.startTime
            });
        }
    }

    recordExecution(vmId, stats) {
        if (!this.resourceUsage.has(vmId)) {
            this.resourceUsage.set(vmId, []);
        }

        const history = this.resourceUsage.get(vmId);
        history.push({
            ...stats,
            timestamp: new Date()
        });

        // الاحتفاظ بآخر 100 تسجيل فقط
        if (history.length > 100) {
            history.shift();
        }
    }

    cleanupVM(vmId) {
        this.activeVMs.delete(vmId);

        // تنظيف سجلات الموارد القديمة
        const oneHourAgo = Date.now() - (60 * 60 * 1000);
        for (const [id, history] of this.resourceUsage.entries()) {
            const recent = history.filter(record =>
                record.timestamp.getTime() > oneHourAgo
            );

            if (recent.length === 0) {
                this.resourceUsage.delete(id);
            } else {
                this.resourceUsage.set(id, recent);
            }
        }
    }

    getSandboxStats() {
        return {
            activeVMs: this.activeVMs.size,
            resourceUsage: Array.from(this.resourceUsage.entries()).map(([vmId, history]) => ({
                vmId: vmId.substring(0, 8),
                executions: history.length,
                successRate: history.filter(h => h.success).length / history.length * 100,
                avgExecutionTime: history.reduce((sum, h) => sum + (h.executionTime || 0), 0) / history.length
            }))
        };
    }
}

class SandboxExecutionError extends Error {
    constructor(message, metadata = {}) {
        super(message);
        this.name = 'SandboxExecutionError';
        this.metadata = metadata;
        this.timestamp = new Date();
    }
}

class SecurityError extends Error {
    constructor(message) {
        super(message);
        this.name = 'SecurityError';
    }
}

export { AdvancedSandbox, SandboxExecutionError };
