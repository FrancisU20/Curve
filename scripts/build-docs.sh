#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source_file="$project_root/docs/resumen_tecnico_curve.adoc"

# Fija metadatos de PDF para que regenerar una fuente idéntica sea idempotente.
export SOURCE_DATE_EPOCH="${SOURCE_DATE_EPOCH:-0}"

ruby -rasciidoctor -e \
  "Asciidoctor.convert_file ARGV[0], safe: :safe, backend: 'html5', to_file: ARGV[1]" \
  "$source_file" "$project_root/docs/resumen_tecnico_curve.html"

ruby -rasciidoctor-pdf -e \
  "Asciidoctor.convert_file ARGV[0], safe: :safe, backend: 'pdf', to_file: ARGV[1]" \
  "$source_file" "$project_root/docs/resumen_tecnico_curve.pdf"

echo "Documentación generada: docs/resumen_tecnico_curve.{html,pdf}"
