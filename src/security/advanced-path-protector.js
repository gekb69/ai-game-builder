import path from 'path';
import fs from 'fs/promises';
import crypto from 'crypto';

class AdvancedPathProtector {
    constructor() {
        this.allowedRoots = new Set([
            path.resolve(process.cwd(), 'src'),
            path.resolve(process.cwd(), 'resources'),
            path.resolve(process.cwd(), 'config'),
            path.resolve(process.cwd(), 'logs'),
            path.resolve(process.cwd(), 'data'),
            path.resolve(process.cwd(), 'temp')
        ]);

        this.blockedPatterns = [
            /\.\./, // المسارات النسبية
            /\/etc\//,
            /\/proc\//,
            /\/sys\//,
            /\/root\//,
            /\/home\/[^/]+\/\.ssh/,
            /\/var\/log/,
            /\.env/,
            /\.git/,
            /node_modules/
        ];

        this.symbolicLinkCache = new Map();
        this.fileDescriptorRegistry = new Map();
        this.maxSymlinkDepth = 5;
    }

    async validateAndResolve(userPath, baseDir = process.cwd()) {
        if (typeof userPath !== 'string') {
            throw new SecurityError('مسار غير صالح: يجب أن يكون نصاً');
        }

        if (userPath.includes('\0')) {
            throw new SecurityError('تحذير أمني: محاولة حقن Null Byte');
        }

        let normalized = path.normalize(userPath);

        if (path.isAbsolute(normalized)) {
            let allowed = false;
            for (const root of this.allowedRoots) {
                if (normalized.startsWith(root)) {
                    allowed = true;
                    break;
                }
            }
            if (!allowed) {
                throw new SecurityError('الوصول إلى مسار مطلق غير مسموح');
            }
        } else {
            normalized = path.resolve(baseDir, normalized);
        }

        for (const pattern of this.blockedPatterns) {
            if (pattern.test(normalized)) {
                throw new SecurityError(`مسار محظور: ${normalized}`);
            }
        }

        const realPath = await this.resolveSymlinksSafely(normalized);
        this.ensureWithinAllowedRoots(realPath);

        await this.checkFileState(realPath).catch(() => {});

        return {
            resolved: realPath,
            original: userPath,
            normalized: normalized,
            hash: this.generatePathHash(realPath)
        };
    }

    async resolveSymlinksSafely(filePath, depth = 0) {
        if (depth > this.maxSymlinkDepth) {
            throw new SecurityError('عمق الروابط الرمزية يتجاوز الحد المسموح');
        }

        if (this.symbolicLinkCache.has(filePath)) {
            return this.symbolicLinkCache.get(filePath);
        }

        try {
            const stats = await fs.lstat(filePath);

            if (stats.isSymbolicLink()) {
                const linkTarget = await fs.readlink(filePath);
                const resolved = path.resolve(path.dirname(filePath), linkTarget);

                if (resolved === filePath) {
                    throw new SecurityError('رابط رمزي دائري');
                }

                const finalPath = await this.resolveSymlinksSafely(resolved, depth + 1);
                this.symbolicLinkCache.set(filePath, finalPath);
                return finalPath;
            }

            this.symbolicLinkCache.set(filePath, filePath);
            return filePath;
        } catch (error) {
            if (error.code === 'ENOENT') {
                 return filePath;
            }
            throw error;
        }
    }

    ensureWithinAllowedRoots(filePath) {
        let allowed = false;
        const resolvedPath = path.resolve(filePath);

        for (const root of this.allowedRoots) {
            if (resolvedPath.startsWith(root)) {
                allowed = true;
                const relative = path.relative(root, resolvedPath);
                if (relative.startsWith('..') || path.isAbsolute(relative)) {
                    throw new SecurityError('محاولة للخروج من النطاق المسموح');
                }
                break;
            }
        }

        if (!allowed) {
            throw new SecurityError(`المسار خارج النطاق المسموح: ${resolvedPath}`);
        }
    }

    async checkFileState(filePath) {
        const lockPath = `${filePath}.atlaslock`;
        const lockId = crypto.randomBytes(16).toString('hex');

        try {
            await fs.writeFile(lockPath, lockId, { flag: 'wx' });

            const statsBefore = await fs.stat(filePath);
            await new Promise(resolve => setTimeout(resolve, 10));
            const statsAfter = await fs.stat(filePath);

            if (statsBefore.ino !== statsAfter.ino ||
                statsBefore.size !== statsAfter.size ||
                statsBefore.mtimeMs !== statsAfter.mtimeMs) {
                throw new SecurityError('تغير الملف أثناء العملية (TOCTOU)');
            }

            return true;
        } catch (err) {
             if (err.code === 'ENOENT') return true;
             throw err;
        } finally {
            try {
                const currentLock = await fs.readFile(lockPath, 'utf8');
                if (currentLock === lockId) {
                    await fs.unlink(lockPath);
                }
            } catch {
            }
        }
    }

    generatePathHash(filePath) {
        return crypto
            .createHash('sha256')
            .update(filePath)
            .digest('hex')
            .substring(0, 16);
    }

    async openFileSafely(filePath, flags = 'r') {
        const resolved = await this.validateAndResolve(filePath);

        try {
            const fd = await fs.open(resolved.resolved, flags);
            const fdId = crypto.randomBytes(8).toString('hex');

            this.fileDescriptorRegistry.set(fdId, {
                fd,
                path: resolved.resolved,
                openedAt: new Date(),
                flags
            });

            if (this.fileDescriptorRegistry.size > 1000) {
                await this.cleanupOldFileDescriptors();
            }

            return {
                fdId,
                fd,
                info: resolved
            };
        } catch (error) {
            throw new SecurityError(`فشل فتح الملف: ${error.message}`);
        }
    }

    async cleanupOldFileDescriptors() {
        const now = Date.now();
        const maxAge = 5 * 60 * 1000;

        for (const [fdId, info] of this.fileDescriptorRegistry.entries()) {
            if (now - info.openedAt.getTime() > maxAge) {
                try {
                    await info.fd.close();
                    this.fileDescriptorRegistry.delete(fdId);
                } catch (error) {
                    console.warn(`فشل إغلاق واصف الملف: ${fdId}`);
                }
            }
        }
    }

    async validateArchive(filePath, maxSize = 100 * 1024 * 1024) {
        const stats = await fs.stat(filePath);

        if (stats.size > maxSize) {
            throw new SecurityError(`حجم الأرشيف ${stats.size} يتجاوز الحد المسموح ${maxSize}`);
        }

        if (path.extname(filePath).toLowerCase() === '.zip') {
            await this.validateZipFile(filePath);
        }
    }

    async validateZipFile(filePath) {
        const fd = await fs.open(filePath, 'r');
        const buffer = Buffer.alloc(4);

        try {
            await fd.read(buffer, 0, 4, 0);
            const signature = buffer.toString('hex');

            if (signature !== '504b0304' && signature !== '504b0506' && signature !== '504b0708') {
                throw new SecurityError('ملف ZIP غير صالح');
            }
        } finally {
            await fd.close();
        }
    }

    async generateUniqueFilename(desiredPath) {
        const resolved = await this.validateAndResolve(desiredPath);
        const dir = path.dirname(resolved.resolved);
        const ext = path.extname(resolved.resolved);
        const base = path.basename(resolved.resolved, ext);

        let counter = 1;
        let candidate = resolved.resolved;

        while (true) {
            try {
                await fs.access(candidate);
                candidate = path.join(dir, `${base}_${counter}${ext}`);
                counter++;

                if (counter > 1000) {
                    throw new SecurityError('فشل في إنشاء اسم ملف فريد');
                }
            } catch (error) {
                if (error.code === 'ENOENT') {
                    return candidate;
                }
                throw error;
            }
        }
    }

    async setSecurePermissions(filePath) {
        try {
            await fs.chmod(filePath, 0o600);
        } catch (error) {
            console.warn(`فشل تعيين صلاحيات آمنة للملف: ${filePath}`);
        }
    }
}

class SecurityError extends Error {
    constructor(message) {
        super(message);
        this.name = 'SecurityError';
        this.timestamp = new Date();
        this.code = 'PATH_VALIDATION_FAILED';
    }
}

export { AdvancedPathProtector, SecurityError };
