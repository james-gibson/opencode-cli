#!/bin/bash
# List all running MCP processes

PROCESSES=()

# Find MCP-related processes
for pid in $(pgrep -f "mcp|echo-server|control-mcp" 2>/dev/null); do
  ARGS=$(ps -p $pid -o args= 2>/dev/null)
  
  # Determine service name
  SERVICE="unknown"
  if echo "$ARGS" | grep -q "echo-server"; then
    SERVICE="echo"
  elif echo "$ARGS" | grep -q "control-mcp"; then
    SERVICE="control"
  fi
  
  # Get port if HTTP
  PORT=$(echo "$ARGS" | grep -oP '\-\-port\s+\K\d+' || echo "")
  
  # Get command
  CMD=$(echo "$ARGS" | cut -d' ' -f2- | head -c 50)
  
  PROCESSES+=("{\"pid\": $pid, \"service\": \"$SERVICE\", \"port\": $([ -n "$PORT" ] && echo "$PORT" || echo "null"), \"cmd\": \"$CMD\"}")
done

COUNT=${#PROCESSES[@]}

if [[ $COUNT -eq 0 ]]; then
  echo "{
    \"command\": \"list\",
    \"services\": [],
    \"count\": 0
  }"
else
  # Join array elements
  JOINED=$(IFS=,; echo "${PROCESSES[*]}")
  
  echo "{
    \"command\": \"list\",
    \"services\": [$JOINED],
    \"count\": $COUNT
  }"
fi
