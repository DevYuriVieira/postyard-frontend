#!/usr/bin/env bash
set -euo pipefail

MAX_LINES="${MAX_LINES:-500}"
VIOLATIONS=0

while IFS= read -r -d '' file; do
  lines=$(wc -l < "$file")
  if (( lines > MAX_LINES )); then
    printf "LOC_VIOLATION: %4d lines (> %d) %s\n" "$lines" "$MAX_LINES" "$file" >&2
    VIOLATIONS=$((VIOLATIONS + 1))
  fi
done < <(
  find src e2e nginx scripts .github -type f \
    \( -name '*.ts' -o -name '*.html' -o -name '*.conf' -o -name '*.yaml' -o -name '*.yml' -o -name '*.sh' \) \
    -print0
)

for root_file in Dockerfile compose.yaml playwright.config.ts; do
  if [[ -f "$root_file" ]]; then
    lines=$(wc -l < "$root_file")
    if (( lines > MAX_LINES )); then
      printf "LOC_VIOLATION: %4d lines (> %d) %s\n" "$lines" "$MAX_LINES" "$root_file" >&2
      VIOLATIONS=$((VIOLATIONS + 1))
    fi
  fi
done

while IFS= read -r -d '' forbidden; do
  if [[ "$forbidden" == "./src/index.html" ]]; then
    continue
  fi
  printf "SPLIT_FILE_VIOLATION: forbidden file %s\n" "$forbidden" >&2
  VIOLATIONS=$((VIOLATIONS + 1))
done < <(
  find . \
    \( -path './node_modules' -o -path './dist' -o -path './.angular' -o -path './coverage' -o -path './playwright-report' -o -path './test-results' -o -path './.git' \) -prune \
    -o -type f \( -name '*.html' -o -name '*.css' -o -name '*.scss' -o -name '*.sass' -o -name '*.less' -o -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) \
    -print0
)

check_forbidden_import() {
  local dir="$1"
  local pattern="$2"
  local reason="$3"

  if [[ ! -d "$dir" ]]; then
    return
  fi

  local matches
  matches=$(grep -rnE "$pattern" "$dir" --include='*.ts' --exclude='*.spec.ts' || true)
  if [[ -n "$matches" ]]; then
    printf "ARCH_VIOLATION (%s):\n%s\n" "$reason" "$matches" >&2
    VIOLATIONS=$((VIOLATIONS + 1))
  fi
}

check_forbidden_import \
  "src/app/domain" \
  "from ['\"](@angular/|rxjs|@application/|@infrastructure/|@presentation/)" \
  "domain must remain pure TypeScript"

check_forbidden_import \
  "src/app/application" \
  "from ['\"](@infrastructure/|@presentation/|@angular/common/http)" \
  "application must not depend on infrastructure, presentation, or HttpClient"

check_forbidden_import \
  "src/app/presentation/console/components" \
  "from ['\"](@application/|@infrastructure/)" \
  "presentational widgets must stay decoupled from store and adapters"

if (( VIOLATIONS > 0 )); then
  echo "Code hygiene gate failed with ${VIOLATIONS} violation(s)." >&2
  exit 1
fi

echo "Code hygiene gate passed: <= ${MAX_LINES} LOC/file, 0 split SFC/JS files, Clean Architecture boundaries verified."
