#!/bin/sh
set -eu
cat > payload.json
jq -j '.stdin // ""' payload.json > input.txt
# Read all scalar options in one jq call instead of five forks on a small CPU share.
# Non-empty sentinels keep POSIX sh IFS splitting exact; never eval anything from payload.json.
meta=$(jq -r '[
  (.standard // "gnu++17" | tostring | gsub("[\t\r\n]"; "")),
  (.language // "cpp" | tostring | gsub("[\t\r\n]"; "")),
  ((if (.build // "") == "" then "none" else .build end) | tostring | gsub("[\t\r\n]"; "")),
  (if .debugTrace == true then "true" else "false" end),
  (((.timeoutMs // 5000) / 1000 | ceil) | if . < 1 then 1 elif . > 20 then 20 else . end | tostring)
] | join("\t")' payload.json)
IFS=$(printf '\t') read -r standard language build debug_trace seconds <<EOF
$meta
EOF
case "$standard" in
  gnu++17|gnu++20) ;;
  *) echo 'Unsupported C++ standard' >&2; exit 64 ;;
esac
# cpp, c and java build one runnable file named "code" (binary or jar) that can be handed back and
# reused; python and javascript only get a syntax check and run their source. Never interpolate
# anything from the payload into these commands. Keep the runtime flags in step with
# backend/src/runner/languages.ts.
java_flags='-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xms16m -Xmx192m -Xss32m -XX:ReservedCodeCacheSize=32m -XX:MaxMetaspaceSize=96m -XX:CompressedClassSpaceSize=48m'
jvm_tool='-J-XX:+UseSerialGC -J-XX:TieredStopAtLevel=1 -J-Xmx256m -J-XX:ReservedCodeCacheSize=32m -J-XX:MaxMetaspaceSize=96m -J-XX:CompressedClassSpaceSize=48m'
case "$language" in
  cpp) source=code.cpp
    if [ "$debug_trace" = "true" ]; then
      compile="g++ -std=$standard -O0 -g -o code code.cpp"
    else
      compile="g++ -std=$standard -O2 -fno-finite-loops -o code code.cpp"
    fi
    run='./code' ;;
  c) source=code.c; compile='gcc -std=gnu17 -O2 -o code code.c -lm'; run='./code' ;;
  python) source=code.py; compile='python3 -m py_compile code.py'; run='python3 code.py' ;;
  javascript) source=code.js; compile='node --check code.js'; run='node --max-old-space-size=192 --stack-size=7000 code.js' ;;
  java) source=Main.java
    compile="mkdir -p classes && javac $jvm_tool -encoding UTF-8 -d classes Main.java && jar $jvm_tool --create --file code -C classes ."
    run="java $java_flags -cp code Main" ;;
  *) echo 'Unsupported language' >&2; exit 64 ;;
esac
jq -j '.code' payload.json > "$source"
# build: "reuse" runs the ./code the caller placed here, compiled earlier from the same source,
# language, standard and optimization mode. "emit" compiles and, before the program runs, writes the
# build at the start of stdout ("CODELENS-BUILD <length>", base64, newline) so the caller can keep
# it: nothing the program does later can change what was already written. Absent compiles and runs.
# Bound compilation separately from execution.
if [ "$build" != reuse ]; then
  comp_status=0
  timeout -k 1 25 sh -c "$compile" > compile_out.txt 2> compile_err.txt || comp_status=$?
  if [ "$comp_status" != 0 ]; then
    # javac reports errors on stdout.
    cat compile_out.txt >> compile_err.txt
    if [ "$comp_status" = 124 ] || [ "$comp_status" = 137 ]; then
      printf '\nBiên dịch quá thời gian (25s). Tránh đặt #define trước #include <bits/stdc++.h> hoặc dùng header gọn hơn (ví dụ <iostream>, <vector>).\n' >> compile_err.txt
    fi
    jq -n --rawfile err compile_err.txt '{compilationError: $err}'
    exit 65
  fi
  if [ "$build" = emit ] && [ -f code ] && [ "$(wc -c < code)" -le 8388608 ]; then
    base64 -w0 code > code.b64
    printf 'CODELENS-BUILD %s\n' "$(wc -c < code.b64)"
    cat code.b64
    printf '\n'
    rm -f code.b64
  fi
fi
if [ "$language" = cpp ] && [ "$debug_trace" = "true" ]; then
  status=0
  timeout -k 1 "$seconds" gdb -q -nx -batch -x /usr/local/lib/codelens/gdb_trace.py > gdb.log 2>&1 || status=$?
  # gdb_trace.py writes debug.out itself when GDB finishes normally (including soft timeouts).
  if [ "$status" = 0 ] && [ -s debug.out ]; then
    cat debug.out
  else
    python3 /usr/local/lib/codelens/debug_result.py "$status"
  fi
else
  # $run is one of the fixed commands above; word splitting is intended.
  # shellcheck disable=SC2086
  timeout -k 1 "$seconds" $run < input.txt
fi
