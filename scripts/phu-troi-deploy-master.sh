#!/usr/bin/env bash
# Build và deploy dieuxe.web.app từ code ĐÃ COMMIT trên origin/Master (không lấy file chưa commit trong thư mục làm việc).
# Dùng cho lịch đối chiếu phụ trội hằng ngày: chỉ chạy sau khi đối chiếu khớp 5/5 và PR đã merge.
#   bash scripts/phu-troi-deploy-master.sh            # build + test + kiểm tra + deploy
#   bash scripts/phu-troi-deploy-master.sh --dry-run  # như trên nhưng không deploy
# Biến môi trường: FIREBASE_ACCOUNT (tài khoản firebase CLI), BUILD_DIR (mặc định thư mục tạm).
# Dừng ngay khi một bước lỗi; không deploy nếu test hỏng, build hỏng hoặc thấy khoá Gemini trong bản build.
set -euo pipefail

DRY_RUN=0
[ "${1:-}" = "--dry-run" ] && DRY_RUN=1
REPO="$(cd "$(dirname "$0")/.." && pwd)"
BUILD_DIR="${BUILD_DIR:-$(mktemp -d)/dieuxe-build}"

cd "$REPO"
git fetch -q origin Master
COMMIT="$(git rev-parse --short origin/Master)"
echo "== Build từ origin/Master $COMMIT vào $BUILD_DIR"
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR"
git archive origin/Master | tar -x -C "$BUILD_DIR"

cd "$BUILD_DIR"
npm ci --no-audit --no-fund --loglevel=error
echo "== Test xếp xe phụ trội"
npx ng test --watch=false --browsers=ChromeHeadless --include="src/app/services/phu-troi*.spec.ts"
echo "== Build"
npx ng build

echo "== Kiểm tra khoá API trong bản build"
OUT="dist/dieuxe-fe/browser"
[ -f "$OUT/index.html" ] || { echo "Không thấy $OUT/index.html"; exit 1; }
ALLOWED="$(grep -ohE 'AIza[0-9A-Za-z_-]{35}' src/firebase.config.ts | sort -u || true)"
FOUND="$(grep -rohE 'AIza[0-9A-Za-z_-]{35}' "$OUT" | sort -u || true)"
for key in $FOUND; do
  if ! printf '%s\n' "$ALLOWED" | grep -qxF "$key"; then
    echo "Bản build có khoá API lạ (không phải khoá web Firebase) -> KHÔNG deploy."
    exit 1
  fi
done
# Khoá Gemini nằm ở file chưa commit của thư mục làm việc: không được có trong bản build.
if [ -f "$REPO/src/app/config/ai.config.ts" ]; then
  for key in $(grep -ohE 'AIza[0-9A-Za-z_-]{35}' "$REPO/src/app/config/ai.config.ts" | sort -u); do
    if grep -rqF "$key" "$OUT"; then echo "Bản build chứa khoá Gemini -> KHÔNG deploy."; exit 1; fi
  done
fi

MAIN="$(ls "$OUT" | grep -E '^main-.*\.js$' | head -1)"
if [ "$DRY_RUN" = 1 ]; then
  echo "== Chạy khô: build $COMMIT đạt ($MAIN), không deploy."
  exit 0
fi

echo "== Deploy hosting:dieuxe"
ACCOUNT_ARGS=()
[ -n "${FIREBASE_ACCOUNT:-}" ] && ACCOUNT_ARGS=(--account "$FIREBASE_ACCOUNT")
npx firebase deploy --only hosting:dieuxe --project skyjoyweb-da255 "${ACCOUNT_ARGS[@]}"

echo "== Kiểm tra trang live"
LIVE="$(curl -s https://dieuxe.web.app/ | grep -oE 'main-[A-Z0-9]+\.js' | head -1 || true)"
if [ "$LIVE" != "$MAIN" ]; then
  echo "Trang live đang chạy $LIVE, khác bản vừa build $MAIN."
  exit 1
fi
echo "== Đã deploy $COMMIT, trang live chạy $MAIN."
