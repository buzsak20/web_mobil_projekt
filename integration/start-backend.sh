#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
base="$root/GDE_MeetingNotes_OmegaAI"
api="$base/MeetingNotesAPI_NET10/MeetingNotesAPI"
export OFFLINEAI_HOME="$RUNNER_TEMP/meetingnotes-omega"
export MeetingNotes__SqliteDatabaseFile="$RUNNER_TEMP/meetingnotes-test.sqlite"
export MeetingNotes__OmegaAi__BaseUrl=http://127.0.0.1:8768
export MeetingNotes__OmegaAi__ApiKey="$(python -c 'import secrets; print(secrets.token_hex(32))')"
export ASPNETCORE_URLS=http://127.0.0.1:5200
export ASPNETCORE_ENVIRONMENT=Production
mkdir -p "$OFFLINEAI_HOME/config"
printf '%s' "$MeetingNotes__OmegaAi__ApiKey" > "$OFFLINEAI_HOME/config/api-key.txt"
python -m pip install -r "$base/OmegaAI_Install_API/app/requirements-api.txt" numpy
PYTHONPATH="$base/OmegaAI_Install_API/app" python -m offlineai > "$RUNNER_TEMP/omega.log" 2>&1 &
omega_pid=$!
wait_http() {
  local url="$1" log="$2"
  for i in $(seq 1 60); do
    if curl --silent --fail "$url" >/dev/null; then return 0; fi
    sleep 1
  done
  cat "$log"
  return 1
}
wait_http http://127.0.0.1:8768/health/live "$RUNNER_TEMP/omega.log"
cd "$api"
dotnet build --configuration Release
dll="$api/bin/Release/net10.0/MeetingNotesAPI.dll"
# Local disposable accounts, no production credentials.
for account in one two; do
  MEETINGNOTES_NEW_USER_EMAIL="$account@example.test" MEETINGNOTES_NEW_USER_PASSWORD='IntegrationTest-2026!' dotnet "$dll" --create-user
done
dotnet "$dll" > "$RUNNER_TEMP/dotnet.log" 2>&1 &
api_pid=$!
wait_http http://127.0.0.1:5200/api/health/live "$RUNNER_TEMP/dotnet.log"
echo "Real .NET and OmegaAI HTTP services started; models are not installed in CI."
