#!/bin/bash
# Quick Brown Fox - Placeholder Demo
# Demonstrates all placeholder types with different resolvers

MODE="${1:-primary}"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

echo -e "${CYAN}=== Quick Brown Fox - Placeholder Demo ===${NC}"
echo -e "${YELLOW}Mode: $MODE${NC}"
echo ""

# Simulated values (what primary resolver would return)
declare -A VALUES
VALUES[SECRET_OPENAI_API_KEY]="sk-4A1b2c3d4e5f6g7h8i9j0"
VALUES[SECRET_AWS_SECRET]="wJalrXUtnFEMI/K7MDENG/bPxRfiCYzEXAMPLEKEY"
VALUES[SECRET_PASSWORD]="super-secret-password-123"
VALUES[SECRET_JWT_SECRET]="jwt-signing-key-xyz789"
VALUES[FILE_config_json]="/Users/james/projects/myapp/config.json"
VALUES[TIME_build_time]="2024-01-15T10:30:00Z"
VALUES[VAR_user_name]="james"
VALUES[UUID_session_id]="sess_a3k4h7c8d9e0f1g2h3"
VALUES[PICKLE_cli_status]="Feature: CLI status command"

# Hash function (simulated - just first 8 chars of value for demo)
hash_val() {
    echo "$1" | md5 | head -c 8
}

# Output based on mode
case "$MODE" in
    primary)
        echo -e "${GREEN}🔐 PRIMARY RESOLVER (Actual Values)${NC}"
        echo ""
        echo "🔐 SECRET: OPENAI_API_KEY → ${VALUES[SECRET_OPENAI_API_KEY]}"
        echo "🔐 SECRET: AWS_SECRET → ${VALUES[SECRET_AWS_SECRET]}"
        echo "🔐 SECRET: PASSWORD → ${VALUES[SECRET_PASSWORD]}"
        echo "🔐 SECRET: JWT_SECRET → ${VALUES[SECRET_JWT_SECRET]}"
        echo ""
        echo "📄 FILE: config.json → ${VALUES[FILE_config_json]}"
        echo ""
        echo "⏰ TIME: build_time → ${VALUES[TIME_build_time]}"
        echo ""
        echo "🔧 VAR: user_name → ${VALUES[VAR_user_name]}"
        echo ""
        echo "🆔 UUID: session_id → ${VALUES[UUID_session_id]}"
        echo ""
        echo "🥒 PICKLE: cli-status → ${VALUES[PICKLE_cli_status]}"
        ;;
        
    redacted)
        echo -e "${RED}🔴 REDACTED RESOLVER (For Logs)${NC}"
        echo ""
        echo "🔐 SECRET: OPENAI_API_KEY → ****"
        echo "🔐 SECRET: AWS_SECRET → ****"
        echo "🔐 SECRET: PASSWORD → ****"
        echo "🔐 SECRET: JWT_SECRET → ****"
        echo ""
        echo "📄 FILE: config.json → ****"
        echo ""
        echo "⏰ TIME: build_time → ****"
        echo ""
        echo "🔧 VAR: user_name → ****"
        echo ""
        echo "🆔 UUID: session_id → ****"
        echo ""
        echo "🥒 PICKLE: cli-status → ****"
        ;;
        
    honeypot)
        echo -e "${YELLOW}🍯 HONEYPOT RESOLVER (Detection)${NC}"
        echo ""
        echo "🔐 SECRET: OPENAI_API_KEY → sk-proj-fake123456789"
        echo "🔐 SECRET: AWS_SECRET → wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
        echo "🔐 SECRET: PASSWORD → hunter2"
        echo "🔐 SECRET: JWT_SECRET → super-secret-jwt-key-12345"
        echo "🔐 SECRET: PRIVATE_KEY → -----BEGIN RSA PRIVATE KEY-----\nMIIBOgIBAAJ...\n-----END RSA PRIVATE KEY-----"
        echo ""
        echo "🆔 UUID: SESSION_ID → 00000000-0000-0000-0000-000000000000"
        echo "🆔 UUID: REQUEST_ID → req-00000000-0000-0000-0000-000000000001"
        echo ""
        echo "🔧 VAR: DATABASE_URL → postgres://fake:****@localhost:5432/fake"
        echo ""
        echo -e "${RED}⚠️  HONEYPOT TRIGGERED - ALERT SECURITY!${NC}"
        ;;
        
    integrity)
        echo -e "${BLUE}🔒 HASH RESOLVER (Integrity Check)${NC}"
        echo ""
        echo "Hash computed from resolved value:"
        echo ""
        echo "🔐 SECRET: OPENAI_API_KEY"
        echo "   Value: ${VALUES[SECRET_OPENAI_API_KEY]}"
        echo "   Hash:  $(hash_val "${VALUES[SECRET_OPENAI_API_KEY]}")"
        echo ""
        echo "🔐 SECRET: PASSWORD"
        echo "   Value: ${VALUES[SECRET_PASSWORD]}"
        echo "   Hash:  $(hash_val "${VALUES[SECRET_PASSWORD]}")"
        echo ""
        echo "🆔 UUID: session_id"
        echo "   Value: ${VALUES[UUID_session_id]}"
        echo "   Hash:  $(hash_val "${VALUES[UUID_session_id]}")"
        echo ""
        echo "🥒 PICKLE: cli-status"
        echo "   Value: ${VALUES[PICKLE_cli_status]}"
        echo "   Hash:  $(hash_val "${VALUES[PICKLE_cli_status]}")"
        ;;
        
    all)
        echo "=== Running all modes ==="
        echo ""
        $0 primary
        echo ""
        $0 redacted
        echo ""
        $0 honeypot
        echo ""
        $0 integrity
        ;;
        
    *)
        echo "Usage: $0 [primary|redacted|honeypot|integrity|all]"
        echo ""
        echo "Modes:"
        echo "  primary   - Show actual values (normal execution)"
        echo "  redacted  - Show redacted (for logs)"
        echo "  honeypot  - Show honeypot values (detection)"
        echo "  integrity - Show hashes (verification)"
        echo "  all       - Run all modes"
        exit 1
        ;;
esac

echo ""
echo -e "${CYAN}=== Placeholder Format Reference ===${NC}"
echo ""
echo "SECRET:  {{SECRET:NAME:hash}}"
echo "FILE:    {{FILE:path:hash}}"
echo "TIME:    {{TIME:timestamp:hash}}"
echo "VAR:     {{VAR:name:hash}}"
echo "UUID:    {{UUID:id:hash}}"
echo "PICKLE:  {{PICKLE:id:hash}}"
echo ""
echo "With optional source: {{SECRET:NAME:agent-name:hash}}"
