"""Run inside GDB. Observe inferior memory; never evaluate user expressions/functions."""
import gdb
import glob
import json
import math
import os
import re
import sys
import time

MAX_ITEMS = 100
MAX_DEPTH = 4
MAX_NODES = 64
MAX_NODE_BYTES = 4096
MAX_TRACE_BYTES = 1024 * 1024
LIBRARY_TYPES = ('std::', '__gnu', '__cxx', '_IO_', '__')
pointers = []
node_cache = {}
previous_heap = {}
block_vars_cache = {}
block_params_cache = {}
block_ptrs_cache = {}
const_global_cache = {}
pc_loc_cache = {}
starting = False
resumed = set()
rounds = set()
checks = set()
ONE_LINE_LOOP = re.compile(r'\b(?:for|while)\s*\(.*\)\s*[^\s{/].*;')
# The program is always one file compiled as `g++ code.cpp`. Match it by that recorded name, not
# by absolute path: a binary reused from the cache was compiled in another run's directory.
SOURCE = 'code.cpp'
# GCC's hidden locals for range-based for loops: not in the learner's source, and garbage once out of scope.
HIDDEN = re.compile(r'__for_(?:range|begin|end)\d*$')
trace = []
previous = {}
exit_code = None
signal = None
timed_out = False
trace_bytes = 0
trace_overflow = False
trace_stream = None
stdout_size = -1
stdout_text = ''
stdout_bytes = b''
started_at = time.monotonic()
payload = json.load(open('payload.json'))
limit = max(1, min(2000, int(payload.get('maxSteps', 1000))))
timeout_s = max(1, min(20, math.ceil(int(payload.get('timeoutMs', 5000)) / 1000.0)))
# Stop cleanly just before `timeout` kills GDB, so debug.result and debug.out are written in-process.
soft_deadline = started_at + max(0.8, timeout_s - 1.5)

def with_printer(v, depth):
    """Container contents through libstdc++'s printers, or None to read the raw fields instead.
    A printer that fails on some value must not lose the whole trace."""
    try:
        printer = gdb.default_visualizer(v)
        if not printer:
            return None
        hint = printer.display_hint() if hasattr(printer, 'display_hint') else None
        if hint == 'string':
            return str(printer.to_string())[:4096]
        if not hasattr(printer, 'children'):
            return None
        children = []
        for key, child in printer.children():
            children.append((str(key), encode(child, depth + 1)))
            if len(children) >= 2 * MAX_ITEMS:
                break
        # Map printers yield key, value, key, value...; sequences name their items [0], [1]...
        if hint == 'map':
            return {str(k[1]): val[1] for k, val in zip(children[0::2], children[1::2])}
        if hint == 'array' or (children and all(re.fullmatch(r'\[\d+\]', k) for k, _ in children)):
            return [val for _, val in children[:MAX_ITEMS]]
        return dict(children[:MAX_ITEMS])
    except Exception:
        return None

def encode(v, depth=0):
    if depth > MAX_DEPTH:
        return '<depth limit>'
    try:
        t = v.type.strip_typedefs()
        if v.is_optimized_out:
            return '<optimized out>'
        if t.code == gdb.TYPE_CODE_REF:
            return encode(v.referenced_value(), depth + 1)
        if t.code == gdb.TYPE_CODE_BOOL:
            return bool(v)
        if t.code in (gdb.TYPE_CODE_INT, gdb.TYPE_CODE_ENUM):
            n = int(v)
            if str(t) in ('char', 'signed char', 'unsigned char'):
                return chr(n) if 0 <= n < 256 else str(n)
            return n if abs(n) <= 9007199254740991 else str(n)
        if t.code == gdb.TYPE_CODE_FLT:
            n = float(v)
            return n if math.isfinite(n) else None
        if t.code == gdb.TYPE_CODE_PTR:
            # Never call into the inferior; pointers to the program's own structs are followed by
            # follow_pointers, which only reads memory.
            target = t.target().strip_typedefs()
            if target.code == gdb.TYPE_CODE_STRUCT and not str(target.unqualified()).startswith(LIBRARY_TYPES):
                pointers.append(v)
            return str(v)
        if t.code == gdb.TYPE_CODE_ARRAY:
            lo, hi = t.range()
            count = min(hi - lo + 1, MAX_ITEMS)
            return [encode(v[lo + i], depth + 1) for i in range(max(0, count))]
        # Only the outermost type: map<string, int> also has basic_string in its name.
        name = str(t.unqualified())
        if name.startswith(('std::__cxx11::basic_string<', 'std::basic_string<')):
            return v['_M_dataplus']['_M_p'].string(length=min(int(v['_M_string_length']), 4096))
        if name.startswith('std::vector<') and 'bool' not in str(t.template_argument(0)):
            start = v['_M_impl']['_M_start']
            end = v['_M_impl']['_M_finish']
            size = max(0, min(int(end - start), MAX_ITEMS))
            return [encode((start + i).dereference(), depth + 1) for i in range(size)]
        printed = with_printer(v, depth)
        if printed is not None:
            return printed
        if t.code in (gdb.TYPE_CODE_STRUCT, gdb.TYPE_CODE_UNION):
            fields = {}
            for f in t.fields()[:MAX_ITEMS]:
                if f.name and not f.is_base_class:
                    fields[f.name] = encode(v[f.name], depth + 1)
            return fields or str(v)[:4096]
        return str(v)[:4096]
    except (gdb.error, RuntimeError, ValueError, OverflowError, TypeError):
        return '<unavailable>'

def function_name(frame):
    # GDB may give the whole signature: countParts[abi:cxx11](int, int), or a lambda's operator()(int) const.
    name = re.sub(r'\[abi:\w+\]', '', frame.name() or '<anonymous>')
    match = re.match(r'(.*?(?:operator\(\))?)\(.*\)(?: const)?$', name)
    return match.group(1) if match and match.group(1) else name

def user_location(frame):
    # GCC attributes generated iostream initialization to code.cpp too. These
    # frames are compiler scaffolding, not source statements written by the user.
    name = frame.name() or ''
    if name.startswith(('_GLOBAL__sub_I_', '__static_initialization_and_destruction_0')):
        return None
    sal = frame.find_sal()
    return sal if sal.symtab and sal.symtab.filename == SOURCE and sal.line > 0 else None

def block_chain(frame):
    """All enclosing blocks from innermost to outermost, paired with a collision-free cache key."""
    blocks = []
    block = frame.block()
    while block:
        blocks.append(block)
        block = block.superblock
    total = len(blocks)
    return [(b, (b.start, b.end, b.is_global, b.is_static, total - 1 - i)) for i, b in enumerate(blocks)]

def block_vars(block, key):
    cached = block_vars_cache.get(key)
    if cached is not None:
        return cached
    is_top = block.is_global or block.is_static
    result = []
    for sym in block:
        if not sym.name or not (sym.is_variable or sym.is_argument) or HIDDEN.match(sym.name):
            continue
        # Static and global blocks include thousands of <bits/stdc++.h> symbols; keep only the learner's file.
        if is_top and (not sym.symtab or sym.symtab.filename != SOURCE):
            continue
        result.append(sym)
    block_vars_cache[key] = result
    return result

def is_const_scalar(sym):
    try:
        t = sym.type
        if t != t.const():
            return False
        u = t.strip_typedefs()
        return u.code in (gdb.TYPE_CODE_INT, gdb.TYPE_CODE_BOOL, gdb.TYPE_CODE_FLT, gdb.TYPE_CODE_ENUM)
    except (gdb.error, RuntimeError):
        return False

def frame_info(frame):
    pc = frame.pc()
    cached = pc_loc_cache.get(pc)
    if cached is not None:
        return cached
    sal = user_location(frame)
    info = (sal, function_name(frame)) if sal else (None, None)
    pc_loc_cache[pc] = info
    return info

def snapshot(frame, line):
    variables = {}
    # Coming back to a line (a loop's increment, or the next round of a one-line loop) means what
    # it declares has been declared; on the first arrival it has not.
    declared_after = line if frame.pc() in resumed else line - 1
    for block, key in block_chain(frame):
        is_top = block.is_global or block.is_static
        for sym in block_vars(block, key):
            if sym.name in variables:
                continue
            try:
                if is_top and (key, sym.name) in const_global_cache:
                    variables[sym.name] = const_global_cache[(key, sym.name)]
                # Locals whose declaration has not executed should not show random storage.
                elif sym.is_variable and not is_top and sym.line > declared_after:
                    variables[sym.name] = None
                else:
                    val = encode(frame.read_var(sym))
                    variables[sym.name] = val
                    if is_top and is_const_scalar(sym):
                        const_global_cache[(key, sym.name)] = val
            except (gdb.error, RuntimeError):
                variables[sym.name] = '<unavailable>'
            if len(variables) >= 200:
                return variables
    return variables

def block_pointer_syms(block, key):
    cached = block_ptrs_cache.get(key)
    if cached is not None:
        return cached
    result = []
    for sym in block:
        if not sym.name or not sym.is_variable or HIDDEN.match(sym.name):
            continue
        t = sym.type.strip_typedefs()
        elements = t.target().strip_typedefs() if t.code == gdb.TYPE_CODE_ARRAY else None
        own_struct = t.code == gdb.TYPE_CODE_STRUCT and not str(t.unqualified()).startswith(LIBRARY_TYPES)
        if t.code == gdb.TYPE_CODE_PTR or own_struct or (elements is not None and elements.code == gdb.TYPE_CODE_PTR):
            result.append(sym)
    block_ptrs_cache[key] = result
    return result

def note_frame_pointers(frame, line):
    # Locals of the calling frames keep their structures visible while a callee runs, e.g. the
    # whole tree during a recursive insert. Only pointers matter here, so skip everything else.
    for block, key in block_chain(frame):
        if block.is_global or block.is_static:
            break
        for sym in block_pointer_syms(block, key):
            if sym.line >= line:
                continue
            try:
                encode(frame.read_var(sym))
            except (gdb.error, RuntimeError):
                pass

def read_node(pointer, address):
    target = pointer.type.strip_typedefs().target()
    size = target.sizeof
    # A misaligned or tiny address can only be an uninitialised pointer.
    if address < 4096 or not 0 < size <= MAX_NODE_BYTES or address % max(target.alignof, 1):
        return None
    data = bytes(gdb.selected_inferior().read_memory(address, size))
    key = (address, str(target))
    known = node_cache.get(key)
    if known and known[0] == data:
        pointers.extend(known[2])
        return known[1]
    start = len(pointers)
    fields = encode(pointer.dereference())
    if not isinstance(fields, dict):
        return None
    node = {'type': str(target.unqualified()), 'fields': fields}
    # Identical bytes prove identical contents only when nothing is stored behind a further pointer.
    if all(v is None or isinstance(v, (bool, int, float)) or (isinstance(v, str) and v.startswith('0x')) for v in fields.values()):
        node_cache[key] = (data, node, pointers[start:])
    return node

def follow_pointers():
    """Everything reachable from this step's pointers, by address. Reading memory cannot run or
    disturb the program; the limits keep a corrupt or cyclic structure from stalling the trace."""
    heap = {}
    seen = set()
    index = 0
    while index < len(pointers) and len(heap) < MAX_NODES:
        pointer = pointers[index]
        index += 1
        try:
            address = int(pointer)
            if address in seen:
                continue
            seen.add(address)
            node = read_node(pointer, address)
        except (gdb.error, RuntimeError, ValueError, OverflowError, TypeError):
            continue
        if node:
            heap[hex(address)] = node
    return heap

def block_param_syms(block, key):
    cached = block_params_cache.get(key)
    if cached is not None:
        return cached
    result = [sym for sym in block if sym.is_argument and sym.name]
    block_params_cache[key] = result
    return result

def frame_parameters(frame):
    # Read each frame's own arguments. Never borrow the newest frame's locals
    # or call functions in the inferior to format them.
    params = {}
    try:
        for block, key in block_chain(frame):
            if block.is_global or block.is_static:
                break
            for sym in block_param_syms(block, key):
                if sym.name not in params:
                    try:
                        params[sym.name] = encode(frame.read_var(sym))
                    except (gdb.error, RuntimeError):
                        params[sym.name] = '<unavailable>'
                    if len(params) >= 16:
                        return params
    except (gdb.error, RuntimeError):
        pass
    return params

def read_stdout():
    global stdout_size, stdout_text, stdout_bytes
    try:
        size = os.stat('program.stdout').st_size
    except OSError:
        return ''
    if size == stdout_size:
        return stdout_text
    try:
        if size < stdout_size or stdout_size < 0:
            with open('program.stdout', 'rb') as stream:
                stdout_bytes = stream.read(1024 * 1024)
        elif len(stdout_bytes) < 1024 * 1024:
            with open('program.stdout', 'rb') as stream:
                stream.seek(len(stdout_bytes))
                stdout_bytes += stream.read(1024 * 1024 - len(stdout_bytes))
    except OSError:
        return stdout_text
    stdout_size = size
    stdout_text = stdout_bytes.decode('utf-8', errors='replace')
    return stdout_text

def emit(frame, sal):
    global previous, previous_heap, trace_bytes, trace_overflow
    pointers.clear()
    variables = snapshot(frame, sal.line)
    stack = []
    f = frame
    while f and len(stack) < 64:
        loc, fname = frame_info(f)
        if loc:
            stack.append({'func': fname, 'line': loc.line,
                          'params': frame_parameters(f)})
            if f != frame:
                note_frame_pointers(f, loc.line)
        f = f.older()
    stack.reverse()
    heap = follow_pointers()
    out = read_stdout()
    # A jump to the condition stops once on the jump and once on the condition, with nothing between.
    last = trace[-1] if trace else None
    at_check = frame.pc() in checks
    # A round and the check before it can look identical, yet each is a step of its own.
    if last and not at_check and frame.pc() not in rounds and last['line'] == sal.line and last['variables'] == variables and last['stdout'] == out and last['callStack'] == stack:
        return
    event = {'step': len(trace), 'line': sal.line, 'event': 'line',
             'callStack': stack, 'variables': variables,
             'changed': [k for k in variables if k not in previous or variables[k] != previous[k]],
             'stdout': out, 'detail': 'GCC/GDB: trạng thái trước khi thực thi dòng này.'}
    if at_check:
        event['loopCheck'] = True
    # Recorded only when it changes: long runs over a tree would otherwise repeat it at every step.
    if heap != previous_heap:
        event['heap'] = heap
        previous_heap = heap
    trace.append(event)
    previous = variables
    serialized = json.dumps(event, ensure_ascii=True) + '\n'
    trace_stream.write(serialized)
    trace_bytes += len(serialized)
    if trace_bytes > MAX_TRACE_BYTES:
        trace_overflow = True

def exited(event):
    global exit_code
    exit_code = getattr(event, 'exit_code', 1)

def later_line_addresses(symtab):
    """Where a line's code resumes after other lines' code: the second and later runs of a line."""
    seen = set()
    addresses = []
    current = None
    for pc, line in sorted((entry.pc, entry.line) for entry in symtab.linetable()):
        if line == current:
            continue
        current = line
        if line > 0:
            if line in seen:
                addresses.append(pc)
            seen.add(line)
    return addresses

def one_line_loop_bodies(symtab):
    """Where each round of a loop written on one line starts, and where its condition is checked.
    All of its code is one line, so line numbers cannot split it. The machine code can: the backward
    jump that closes the loop lands on the body, and the jump that enters it lands on the condition."""
    source = open(SOURCE, errors='replace').read().split('\n')
    entries = sorted((entry.pc, entry.line) for entry in symtab.linetable())
    architecture = gdb.selected_frame().architecture()
    bodies = []
    groups = []
    for (start, line), (end, _) in zip(entries, entries[1:]):
        if groups and groups[-1][2] == line and groups[-1][1] == start:
            groups[-1][1] = end
        else:
            groups.append([start, end, line])
    for start, end, line in groups:
        text = source[line - 1] if 0 < line <= len(source) else ''
        if end <= start or not ONE_LINE_LOOP.search(text):
            continue
        jumps = []
        for instruction in architecture.disassemble(start, end - 1):
            jump = re.match(r'(j\w+)\s+0x([0-9a-f]+)', instruction['asm'])
            if jump:
                jumps.append((instruction['addr'], jump.group(1), int(jump.group(2), 16)))
        for address, _, body in [j for j in jumps if j[2] < j[0]]:
            bodies.append(body)
            entered = [target for at, name, target in jumps if name == 'jmp' and at < body <= target <= address]
            if entered:
                # A range-for compares iterators in code inlined from a header; the program's own
                # code resumes at the part holding the jump.
                check = gdb.find_pc_line(entered[-1])
                inlined = not check.symtab or check.symtab.filename != SOURCE
                checks.add(gdb.find_pc_line(address).pc if inlined else entered[-1])
    return sorted(set(bodies))

def stopped(event):
    global signal
    if not starting and isinstance(event, gdb.SignalEvent):
        signal = event.stop_signal

def register_std_printers():
    # libstdc++'s printers normally auto-load with libstdc++.so's symbols, which are not loaded
    # (see below). They only read the program's own debug info, so register them directly.
    for path in glob.glob('/usr/share/gcc-*/python'):
        sys.path.insert(0, path)
        try:
            from libstdcxx.v6.printers import register_libstdcxx_printers
            register_libstdcxx_printers(None)
            return
        except Exception:
            sys.path.remove(path)

gdb.events.exited.connect(exited)
gdb.events.stop.connect(stopped)
try:
    # Every breakpoint and variable read is in code.cpp, so the symbols of libc and libstdc++ are
    # never needed. Loading them made GDB re-set every line breakpoint on each library load,
    # which was most of the tracing time on a small CPU share (3.3s of 3.8s at 0.1 CPU).
    for command in ('set pagination off', 'set confirm off', 'set print elements 100',
                    'set print frame-arguments none', 'set print address off', 'set print symbol-filename off',
                    'set disable-randomization off', 'set auto-load local-gdbinit off',
                    'set auto-load safe-path /usr/share/gdb:/usr/lib', 'set startup-with-shell on',
                    'set auto-solib-add off'):
        gdb.execute(command, to_string=True)
    register_std_printers()
    gdb.execute('file code', to_string=True)
    # Use debug line information instead of asking GDB to resolve every blank,
    # comment and declaration line to the next executable line. This avoids
    # thousands of redundant breakpoints for a short program with many comments.
    main = gdb.lookup_global_symbol('main')
    if main is None or main.symtab is None:
        raise gdb.GdbError('Cannot locate main debug information')
    executable_lines = sorted({entry.line for entry in main.symtab.linetable() if entry.line > 0})
    for line in executable_lines:
        try:
            bp = gdb.Breakpoint('code.cpp:%d' % line, internal=True)
            bp.silent = True
        except gdb.error:
            pass
    # A line breakpoint only covers a line's first address, which skips the increment and condition
    # a loop runs at the bottom. Their addresses are final once the program is loaded (it is
    # position independent), so stop at its first instruction and add them before anything runs.
    starting = True
    gdb.execute('starti < input.txt > program.stdout 2> program.stderr', to_string=True)
    starting = False
    rounds.update(one_line_loop_bodies(main.symtab))
    resumed.update(later_line_addresses(main.symtab), rounds, checks)
    for address in resumed:
        try:
            bp = gdb.Breakpoint('*%d' % address, internal=True)
            bp.silent = True
        except gdb.error:
            pass
    trace_stream = open('debug.trace', 'w', buffering=1)
    gdb.execute('continue', to_string=True)
    while exit_code is None and not signal:
        frame = gdb.newest_frame()
        sal, _ = frame_info(frame)
        if sal:
            emit(frame, sal)
            if len(trace) >= limit or trace_overflow:
                break
        if time.monotonic() >= soft_deadline:
            timed_out = True
            break
        gdb.execute('continue', to_string=True)
    if exit_code is not None and trace:
        # Process is gone: retain no invented final variables. Capture flushed output.
        terminal = {'step': len(trace), 'line': trace[-1]['line'], 'event': 'stdout',
                    'callStack': [], 'variables': {}, 'changed': [],
                    'stdout': read_stdout()}
        trace_stream.write(json.dumps(terminal) + '\n')
    limited = exit_code is None and not signal and not timed_out and not trace_overflow and len(trace) >= limit
    result = {'exitCode': exit_code if exit_code is not None else 1,
              'stepLimitExceeded': limited, 'timeLimitExceeded': timed_out,
              'runtimeError': ('Program stopped with ' + signal) if signal else None}
except (gdb.error, RuntimeError) as error:
    result = {'exitCode': 1, 'runtimeError': 'GDB tracing failed: ' + str(error)}
finally:
    if trace_stream is not None:
        try:
            trace_stream.close()
        except OSError:
            pass
with open('debug.result', 'w') as stream:
    json.dump(result, stream)
try:
    if exit_code is None:
        gdb.execute('kill', to_string=True)
except gdb.error:
    pass

# Assemble the final JSON here, with the Python already running inside GDB: starting a separate
# interpreter for debug_result.py costs about half a second on a small CPU share. run.sh still
# runs debug_result.py itself whenever GDB did not finish normally (timeout, crash).
try:
    import contextlib
    import io
    import runpy
    sys.argv = ['debug_result.py', '0']
    output = io.StringIO()
    with contextlib.redirect_stdout(output):
        runpy.run_path('/usr/local/lib/codelens/debug_result.py', run_name='__main__')
    with open('debug.out', 'w') as stream:
        stream.write(output.getvalue())
except Exception:
    pass
