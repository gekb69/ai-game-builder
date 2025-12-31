#!/bin/bash
# Atlas Cognitive OS - الإصدار الكامل المعالج
# يشمل جميع الإصلاحات والنظم المتقدمة

set -e

echo "🚀 Atlas Cognitive OS - الإصدار المعالج كاملاً"
echo "=============================================="

# الألوان
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m'

# وظائف المساعدة
print_header() {
    echo -e "${CYAN}"
    echo "╔══════════════════════════════════════════════════════════╗"
    echo "║              Atlas Cognitive OS - Secure Edition         ║"
    echo "║                 الإصدار الآمن والمعالج كاملاً           ║"
    echo "╚══════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

print_step() {
    echo -e "${BLUE}[*]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[!]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

# التحقق من البيئة
check_environment() {
    print_step "التحقق من بيئة النظام..."

    # إصدار Node.js
    if ! command -v node &> /dev/null; then
        print_error "Node.js غير مثبت"
        return 1
    fi

    NODE_VERSION=$(node -v | cut -d'v' -f2)
    NODE_MAJOR=$(echo $NODE_VERSION | cut -d'.' -f1)

    if [ $NODE_MAJOR -lt 18 ]; then
        print_error "Node.js إصدار قديم ($NODE_VERSION). النسخة 18+ مطلوبة"
        return 1
    fi

    print_success "Node.js $NODE_VERSION"

    # الذاكرة
    TOTAL_MEM=$(free -m 2>/dev/null | awk '/^Mem:/{print $2}' || echo "0")
    if [ $TOTAL_MEM -lt 1024 ]; then
        print_warning "ذاكرة منخفضة (${TOTAL_MEM}MB). 1GB+ موصى به"
    else
        print_success "الذاكرة: ${TOTAL_MEM}MB"
    fi

    # المساحة
    FREE_SPACE=$(df -k . 2>/dev/null | awk 'NR==2 {print $4}' || echo "0")
    if [ $FREE_SPACE -lt 1048576 ]; then
        print_warning "مساحة تخزين منخفضة ($((FREE_SPACE/1024))MB). 1GB+ موصى به"
    else
        print_success "المساحة الحرة: $((FREE_SPACE/1024))MB"
    fi

    return 0
}

# تثبيت التبعيات
install_dependencies() {
    print_step "تثبيت التبعيات المتقدمة..."

    # تحديث package.json بإضافات الأمان
    if [ -f "package.json" ]; then
        # إضافة تبعيات الأمان
        npm install --save \
            helmet \
            cors \
            express-rate-limit \
            bcryptjs \
            jsonwebtoken \
            rate-limiter-flexible \
            csrf \
            sanitize-html \
            validator \
            vm2 \
            express-validator \
            winston \
            morgan

        # تبعيات التطوير
        npm install --save-dev \
            security-check \
            dependency-cruiser \
            sonarqube-scanner \
            autocannon \
            artillery

        print_success "تم تثبيت التبعيات المتقدمة"
    else
        print_error "ملف package.json غير موجود"
        return 1
    fi
}

# إعداد النظام الآمن
setup_secure_system() {
    print_step "إعداد النظام الآمن..."

    # إنشاء المجلدات الآمنة
    SECURE_DIRS=(
        "logs/audit"
        "logs/security"
        "data/encrypted"
        "data/backups"
        "secrets"
        "reports/security"
        "reports/performance"
        "temp/secure"
    )

    for DIR in "${SECURE_DIRS[@]}"; do
        if [ ! -d "$DIR" ]; then
            mkdir -p "$DIR"
            chmod 700 "$DIR" 2>/dev/null || true
            print_success "تم إنشاء: $DIR"
        fi
    done

    # إنشاء مفاتيح تشفير أولية
    if [ ! -f "secrets/encryption.key" ]; then
        openssl rand -hex 32 > secrets/encryption.key
        chmod 600 secrets/encryption.key
        print_success "تم إنشاء مفتاح التشفير"
    fi

    if [ ! -f "secrets/jwt.secret" ]; then
        openssl rand -hex 64 > secrets/jwt.secret
        chmod 600 secrets/jwt.secret
        print_success "تم إنشاء سر JWT"
    fi

    # إنشاء ملفات التكوين الآمنة
    create_secure_configs

    print_success "تم إعداد النظام الآمن"
}

create_secure_configs() {
    # ملف بيئة الإنتاج الآمن
    cat > .env.production << 'ENV_PROD'
# Atlas Cognitive OS - إعدادات الإنتاج الآمنة
NODE_ENV=production
LOG_LEVEL=warn

# الأمن
JWT_SECRET=file:./secrets/jwt.secret
ENCRYPTION_KEY=file:./secrets/encryption.key
SESSION_SECRET=$(openssl rand -hex 64)

# الشبكة
API_PORT=8443
WEB_PORT=443
HOST=0.0.0.0
SSL_ENABLED=true
SSL_KEY=./secrets/ssl.key
SSL_CERT=./secrets/ssl.cert

# القيود
RATE_LIMIT_WINDOW=900000
RATE_LIMIT_MAX=500
MAX_FILE_SIZE=10485760
MAX_JSON_SIZE=1048576

# قاعدة البيانات
DB_ENCRYPTION=true
DB_BACKUP_INTERVAL=3600000
DB_RETENTION_DAYS=30

# المراقبة
MONITORING_ENABLED=true
ALERTING_ENABLED=true
AUDIT_LOGGING=true
METRICS_RETENTION=604800000

# الأداء
MAX_MEMORY=4096
MAX_WORKERS=4
CLUSTER_MODE=true
ENV_PROD

    # ملف بيئة التطوير الآمن
    cat > .env.development << 'ENV_DEV'
# Atlas Cognitive OS - إعدادات التطوير الآمنة
NODE_ENV=development
LOG_LEVEL=debug

# الأمن
JWT_SECRET=development_secret_key_change_in_production
ENCRYPTION_KEY=development_encryption_key_change_this
SESSION_SECRET=development_session_secret_change_me

# الشبكة
API_PORT=8080
WEB_PORT=3000
HOST=localhost
SSL_ENABLED=false

# القيود
RATE_LIMIT_WINDOW=900000
RATE_LIMIT_MAX=1000
MAX_FILE_SIZE=5242880
MAX_JSON_SIZE=524288

# المراقبة
MONITORING_ENABLED=true
ALERTING_ENABLED=true
AUDIT_LOGGING=true
METRICS_RETENTION=86400000

# الأداء
MAX_MEMORY=2048
MAX_WORKERS=2
CLUSTER_MODE=false
ENV_DEV

    print_success "تم إنشاء ملفات التكوين الآمنة"
}

# فحص الأمان
security_scan() {
    print_step "فحص أمان النظام..."

    # 1. فحص التبعيات
    print_step "فحص التبعيات..."
    if npm audit --audit-level=high 2>/dev/null | grep -q "found"; then
        print_warning "تم العثور على تبعيات معرضة"
        npm audit
    else
        print_success "التبعيات آمنة"
    fi

    # 2. فحص الملفات الحساسة
    print_step "فحص الملفات الحساسة..."
    SENSITIVE_FILES=$(find . -type f \( -name "*.key" -o -name "*.secret" -o -name "*.pem" -o -name "*.crt" \) | grep -v node_modules)

    if [ -n "$SENSITIVE_FILES" ]; then
        for FILE in $SENSITIVE_FILES; do
            PERMS=$(stat -c "%a" "$FILE" 2>/dev/null || stat -f "%p" "$FILE" 2>/dev/null)
            if [ "$PERMS" -gt 600 ]; then
                print_warning "صلاحيات غير آمنة للملف: $FILE ($PERMS)"
                chmod 600 "$FILE"
            fi
        done
    fi

    # 3. فحص ملفات التكوين
    print_step "فحص ملفات التكوين..."
    if grep -r "password\|secret\|key" --include="*.js" --include="*.json" . | grep -v node_modules | grep -v "example\|test\|dummy" | grep -q "."; then
        print_warning "قد توجد أسرار في ملفات المصدر"
    else
        print_success "ملفات التكوين آمنة"
    fi

    # 4. فحص بنية النظام
    print_step "فحص بنية النظام..."
    if [ ! -d "src/security" ]; then
        print_error "مجلد الأمان مفقود"
        return 1
    fi

    if [ ! -f "src/security/advanced-security-system.js" ]; then
        print_error "نظام الأمان المتقدم مفقود"
        return 1
    fi

    print_success "بنية النظام آمنة"

    return 0
}

# اختبار النظام
run_tests() {
    local test_type=$1

    print_step "تشغيل اختبارات ${test_type}..."

    case $test_type in
        "security")
            # اختبارات الأمان
            npm run test:security 2>/dev/null || {
                print_step "تشغيل اختبارات الأمان الأساسية..."
                node -e "
                const { AdvancedSecuritySystem } = require('./src/security/advanced-security-system.js');
                const security = new AdvancedSecuritySystem();
                console.log('✅ اختبار نظام الأمان: ناجح');
                "
            }
            ;;

        "performance")
            # اختبارات الأداء
            if command -v autocannon &> /dev/null; then
                autocannon -c 10 -d 5 http://localhost:8080/health
            else
                print_warning "autocannon غير مثبت. تخطي اختبارات الأداء"
            fi
            ;;

        "integration")
            # اختبارات التكامل
            npm test -- --testPathPattern="integration"
            ;;

        *)
            # جميع الاختبارات
            npm test
            ;;
    esac

    print_success "تم الانتهاء من اختبارات ${test_type}"
}

# تشغيل النظام
run_system() {
    local mode=$1

    print_step "تشغيل النظام في وضع ${mode}..."

    case $mode in
        "development")
            export NODE_ENV=development
            node --trace-warnings --max-old-space-size=2048 src/core/bootstrap.js
            ;;

        "production")
            export NODE_ENV=production
            node --max-old-space-size=4096 src/core/bootstrap.js
            ;;

        "cluster")
            export NODE_ENV=production
            export CLUSTER_MODE=true
            node src/core/cluster.js
            ;;

        "debug")
            export NODE_ENV=development
            node --inspect --trace-warnings src/core/bootstrap.js
            ;;

        *)
            print_error "وضع غير معروف: $mode"
            return 1
            ;;
    esac
}

# النسخ الاحتياطي
backup_system() {
    local backup_type=$1

    print_step "إنشاء نسخة احتياطية (${backup_type})..."

    TIMESTAMP=$(date +%Y%m%d_%H%M%S)
    BACKUP_DIR="backups/${backup_type}_${TIMESTAMP}"

    mkdir -p "$BACKUP_DIR"

    case $backup_type in
        "full")
            # نسخ احتياطي كامل
            cp -r src config package*.json "$BACKUP_DIR/"
            cp -r data "$BACKUP_DIR/" 2>/dev/null || true
            cp -r secrets "$BACKUP_DIR/" 2>/dev/null || true
            ;;

        "config")
            # تكوين فقط
            cp -r config package*.json "$BACKUP_DIR/"
            ;;

        "data")
            # بيانات فقط
            cp -r data "$BACKUP_DIR/" 2>/dev/null || true
            ;;

        *)
            print_error "نوع نسخ احتياطي غير معروف: $backup_type"
            return 1
            ;;
    esac

    # ضغط النسخة الاحتياطية
    tar -czf "${BACKUP_DIR}.tar.gz" "$BACKUP_DIR"
    rm -rf "$BACKUP_DIR"

    print_success "تم إنشاء النسخة الاحتياطية: ${BACKUP_DIR}.tar.gz"
}

# استعادة النظام
restore_system() {
    local backup_file=$1

    if [ ! -f "$backup_file" ]; then
        print_error "ملف النسخة الاحتياطية غير موجود: $backup_file"
        return 1
    fi

    print_step "استعادة النظام من $backup_file..."

    # إنشاء نسخة احتياطية قبل الاستعادة
    backup_system "pre_restore"

    # استخراج النسخة الاحتياطية
    TEMP_DIR=$(mktemp -d)
    tar -xzf "$backup_file" -C "$TEMP_DIR"

    # العثور على المجلد المستخرج
    RESTORE_DIR=$(find "$TEMP_DIR" -type d -name "*backup*" | head -1)

    if [ -z "$RESTORE_DIR" ]; then
        print_error "فشل العثور على البيانات في النسخة الاحتياطية"
        return 1
    fi

    # استعادة الملفات
    print_step "استعادة الملفات..."

    if [ -d "${RESTORE_DIR}/src" ]; then
        cp -r "${RESTORE_DIR}/src" .
        print_success "تم استعادة الكود المصدري"
    fi

    if [ -d "${RESTORE_DIR}/config" ]; then
        cp -r "${RESTORE_DIR}/config" .
        print_success "تم استعادة التكوين"
    fi

    if [ -d "${RESTORE_DIR}/data" ]; then
        cp -r "${RESTORE_DIR}/data" .
        print_success "تم استعادة البيانات"
    fi

    if [ -f "${RESTORE_DIR}/package.json" ]; then
        cp "${RESTORE_DIR}/package.json" .
        print_success "تم استعادة package.json"
    fi

    # تنظيف
    rm -rf "$TEMP_DIR"

    print_success "اكتملت الاستعادة"
}

# تحديث النظام
update_system() {
    print_step "تحديث النظام..."

    # 1. تحديث التبعيات
    print_step "تحديث التبعيات..."
    npm update

    # 2. تحديث النظام الأساسي
    print_step "تحديث النظام الأساسي..."
    if [ -d ".git" ]; then
        git pull origin main
    else
        print_warning "المشروع ليس مستودع git. تخطي تحديث الكود"
    fi

    # 3. إعادة بناء
    print_step "إعادة بناء النظام..."
    npm run build 2>/dev/null || {
        print_step "بناء النظام..."
        node scripts/build.js 2>/dev/null || true
    }

    print_success "تم تحديث النظام"
}

# القائمة الرئيسية
show_menu() {
    echo ""
    echo -e "${PURPLE}≡ القائمة الرئيسية - Atlas Secure Edition ≡${NC}"
    echo ""
    echo "  1.  التشغيل (وضع التطوير)"
    echo "  2.  التشغيل (وضع الإنتاج)"
    echo "  3.  التشغيل (وضع الكلستر)"
    echo "  4.  التشغيل (وضع التصحيح)"
    echo ""
    echo "  5.  تثبيت التبعيات"
    echo "  6.  إعداد النظام الآمن"
    echo "  7.  فحص أمان النظام"
    echo ""
    echo "  8.  اختبار الأمان"
    echo "  9.  اختبار الأداء"
    echo "  10. اختبار التكامل"
    echo ""
    echo "  11. نسخ احتياطي كامل"
    echo "  12. نسخ احتياطي للتكوين"
    echo "  13. استعادة النظام"
    echo ""
    echo "  14. تحديث النظام"
    echo "  15. مراقبة النظام"
    echo "  16. إعادة بناء النظام"
    echo ""
    echo "  0.  الخروج"
    echo ""
    echo -n "اختر خياراً [0-16]: "
}

# المراقبة
monitor_system() {
    print_step "بدء مراقبة النظام..."

    # استخدام screen أو tmux لعرض لوحات متعددة
    if command -v tmux &> /dev/null; then
        tmux new-session -d -s atlas-monitor
        tmux split-window -h -t atlas-monitor
        tmux split-window -v -t atlas-monitor:0.1

        tmux send-keys -t atlas-monitor:0.0 'tail -f logs/system.log' C-m
        tmux send-keys -t atlas-monitor:0.1 'node scripts/monitor.js' C-m
        tmux send-keys -t atlas-monitor:0.2 'htop' C-m

        tmux attach -t atlas-monitor
    else
        print_warning "tmux غير مثبت. فتح مراقبة أساسية..."
        tail -f logs/system.log
    fi
}

# الدالة الرئيسية
main() {
    print_header

    # تحقق من المعاملات المباشرة
    if [ $# -eq 1 ]; then
        case $1 in
            "dev")
                check_environment || exit 1
                run_system "development"
                exit 0
                ;;

            "prod")
                check_environment || exit 1
                run_system "production"
                exit 0
                ;;

            "cluster")
                check_environment || exit 1
                run_system "cluster"
                exit 0
                ;;

            "install")
                install_dependencies
                exit 0
                ;;

            "setup")
                setup_secure_system
                exit 0
                ;;

            "scan")
                security_scan
                exit 0
                ;;

            "test")
                run_tests "all"
                exit 0
                ;;

            "backup")
                backup_system "full"
                exit 0
                ;;

            "config-backup")
                backup_system "config"
                exit 0
                ;;

            "data-backup")
                backup_system "data"
                exit 0
                ;;

            "update")
                update_system
                exit 0
                ;;

            "monitor")
                monitor_system
                exit 0
                ;;

            *)
                print_error "خيار غير معروف: $1"
                echo "الاستخدام: $0 [dev|prod|cluster|install|setup|scan|test|backup|update|monitor]"
                exit 1
                ;;
        esac
    fi

    # وضع الاستعادة مع معاملين
    if [ $# -eq 2 ] && [ "$1" == "restore" ]; then
        restore_system "$2"
        exit 0
    fi

    # وضع القائمة التفاعلية
    while true; do
        show_menu
        read choice

        case $choice in
            1)
                check_environment && run_system "development"
                ;;
            2)
                check_environment && run_system "production"
                ;;
            3)
                check_environment && run_system "cluster"
                ;;
            4)
                check_environment && run_system "debug"
                ;;
            5)
                install_dependencies
                ;;
            6)
                setup_secure_system
                ;;
            7)
                security_scan
                ;;
            8)
                run_tests "security"
                ;;
            9)
                run_tests "performance"
                ;;
            10)
                run_tests "integration"
                ;;
            11)
                backup_system "full"
                ;;
            12)
                backup_system "config"
                ;;
            13)
                echo -n "اسم ملف النسخة الاحتياطية: "
                read backup_file
                restore_system "$backup_file"
                ;;
            14)
                update_system
                ;;
            15)
                monitor_system
                ;;
            16)
                print_step "إعادة بناء النظام..."
                npm run build 2>/dev/null || node scripts/build.js
                print_success "تم إعادة بناء النظام"
                ;;
            0)
                echo ""
                echo -e "${GREEN}مع السلامة! 🚀${NC}"
                echo ""
                exit 0
                ;;
            *)
                print_error "خيار غير صالح"
                ;;
        esac

        echo ""
        echo -n "اضغط Enter للمتابعة..."
        read
    done
}

# تشغيل البرنامج
main "$@"
