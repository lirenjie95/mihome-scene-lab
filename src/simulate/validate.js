// 节点级 props 校验:依据 catalog.js 的 canonical 键位与 device-semantics.md 的运算符-数据类型词汇表。
const OP_BY_DTYPE = {
  boolean: ['='],
  string: ['='],
  float: ['>', '<', 'between'],
  int: ['=', '!=', '>', '<', '>=', '<=', 'between', 'include'],
  number: ['=', '!=', '>', '<', '>=', '<=', 'between', 'include'],
};

export function validateNode(node) {
  const issues = [];
  const t = node.type;
  const p = node.props ?? {};
  const push = (level, text) => issues.push({ nodeId: node.id, level, text });
  switch (t) {
    case 'deviceInput': {
      if (p.eiid !== undefined) {
        if (p.did === undefined) push('error', 'deviceInput 事件模式缺少 did');
        if (!Array.isArray(p.arguments)) push('error', 'deviceInput 事件模式缺少 arguments 数组(无过滤写 [])');
        else checkArgFilters(node, p.arguments, push);
      } else {
        checkCompare(node, p, push);
      }
      break;
    }
    case 'deviceGet': {
      checkCompare(node, p, push);
      break;
    }
    case 'deviceInputSetVar': {
      if (p.eiid === undefined) checkCompare(node, p, push);
      else if (!Array.isArray(p.arguments)) push('error', 'deviceInputSetVar 事件模式缺少 arguments 数组');
      else checkArgBindings(node, p.arguments, push);
      if (p.scope === undefined || p.id === undefined) push('error', 'deviceInputSetVar 缺少 scope/id');
      break;
    }
    case 'deviceGetSetVar': {
      checkCompare(node, p, push);
      if (p.scope === undefined || p.id === undefined) push('error', 'deviceGetSetVar 缺少 scope/id');
      break;
    }
    case 'deviceOutput': {
      if (Array.isArray(p.ins) && p.ins.length > 0) {
        if (p.aiid === undefined) push('error', 'deviceOutput 动作模式缺少 aiid');
        checkInsEntries(node, p.ins, push);
      } else {
        if (p.did === undefined || p.siid === undefined || p.piid === undefined) {
          push('error', 'deviceOutput 缺少 did/siid/piid');
        }
        const hasValue = p.value !== undefined;
        const hasVar = p.scope !== undefined && p.id !== undefined;
        if (!hasValue && !hasVar) push('error', 'deviceOutput 需要 value 字面量或 scope+id 变量引用');
      }
      break;
    }
    case 'alarmClock': {
      checkAlarmClock(node, p, push);
      break;
    }
    case 'delay':
    case 'statusLast':
    case 'eventSequence': {
      if (typeof p.timeout !== 'number') push('error', `${t} 缺少数值型 timeout(毫秒)`);
      else if (t !== 'delay' && p.timeout <= 0) push('error', `${t} 的 timeout 必须大于 0`);
      break;
    }
    case 'loop': {
      if (typeof p.interval !== 'number') push('error', 'loop 缺少数值型 interval(毫秒)');
      break;
    }
    case 'onlyNTimes':
    case 'counter': {
      if (typeof p.n !== 'number' || !Number.isInteger(p.n) || p.n < 1) push('error', `${t} 的 n 必须是 ≥1 的整数`);
      break;
    }
    case 'varChange':
    case 'varGet': {
      checkVarCompare(node, p, push);
      break;
    }
    case 'varSetNumber':
    case 'varSetString': {
      if (p.scope === undefined || p.id === undefined) push('error', `${t} 缺少 scope/id`);
      if (!Array.isArray(p.elements)) push('error', `${t} 缺少 elements 数组`);
      break;
    }
    default:
      break;
  }
  return issues;
}

function checkCompare(node, p, push) {
  if (p.did === undefined || p.siid === undefined || p.piid === undefined) {
    push('error', `${node.type} 缺少 did/siid/piid`);
  }
  checkOperator(node, p, push);
}

function checkVarCompare(node, p, push) {
  if (p.scope === undefined || p.id === undefined) push('error', `${node.type} 缺少 scope/id`);
  checkOperator(node, p, push);
}

function checkOperator(node, p, push) {
  const dtype = p.dtype ?? p.varType;
  if (dtype === 'bool') {
    push('error', 'dtype 应为 "boolean",不能是 "bool"');
    return;
  }
  if (!p.operator) return;
  const allowed = OP_BY_DTYPE[dtype];
  if (allowed && !allowed.includes(p.operator)) {
    push('error', `${node.type} dtype=${dtype} 不允许运算符 ${p.operator}(允许:${allowed.join(',')})`);
  }
  if (p.operator === 'between' && p.v2 === undefined) push('error', 'between 必须同时给出 v1 与 v2');
  if (p.operator === 'include' && !Array.isArray(p.v1)) push('error', 'include 的 v1 必须是数组');
}

// 事件过滤逐参数校验:arguments[] 条目 {piid,dtype,operator,v1[,v2]},运算符规则与属性比较一致。
// 依据 device-semantics.md「按设备规格填写过滤条件与动作输入」。
function checkArgFilters(node, args, push) {
  args.forEach((a, i) => {
    const at = `arguments[${i}]`;
    if (a === null || typeof a !== 'object' || Array.isArray(a)) {
      push('error', `${node.type} ${at} 必须是对象`);
      return;
    }
    if (typeof a.piid !== 'number') push('error', `${node.type} ${at} 缺少数值型 piid`);
    checkEntryOperator(node, a, at, push);
  });
}

// deviceInputSetVar 事件模式绑定:arguments[] 条目 {piid,dtype,scope,id}。
function checkArgBindings(node, args, push) {
  args.forEach((a, i) => {
    const at = `arguments[${i}]`;
    if (a === null || typeof a !== 'object' || Array.isArray(a)) {
      push('error', `${node.type} ${at} 必须是对象`);
      return;
    }
    if (typeof a.piid !== 'number') push('error', `${node.type} ${at} 缺少数值型 piid`);
    if (a.dtype === 'bool') push('error', `${node.type} ${at} dtype 应为 "boolean",不能是 "bool"`);
    if (a.scope === undefined || a.id === undefined) push('error', `${node.type} ${at} 缺少 scope/id`);
  });
}

// 动作入参校验:ins[] 条目 {piid,value} 或 {piid,scope,id,dtype,...}(变量引用)。
function checkInsEntries(node, ins, push) {
  ins.forEach((e, i) => {
    const at = `ins[${i}]`;
    if (e === null || typeof e !== 'object' || Array.isArray(e)) {
      push('error', `${node.type} ${at} 必须是对象`);
      return;
    }
    if (typeof e.piid !== 'number') push('error', `${node.type} ${at} 缺少数值型 piid`);
    const hasValue = e.value !== undefined;
    const hasVar = e.scope !== undefined && e.id !== undefined;
    if (!hasValue && !hasVar) push('error', `${node.type} ${at} 需要 value 字面量或 scope+id 变量引用`);
  });
}

function checkEntryOperator(node, a, at, push) {
  const dtype = a.dtype;
  if (dtype === 'bool') {
    push('error', `${node.type} ${at} dtype 应为 "boolean",不能是 "bool"`);
    return;
  }
  if (!a.operator) return;
  const allowed = OP_BY_DTYPE[dtype];
  if (allowed && !allowed.includes(a.operator)) {
    push('error', `${node.type} ${at} dtype=${dtype} 不允许运算符 ${a.operator}(允许:${allowed.join(',')})`);
  }
  if (a.operator === 'between' && a.v2 === undefined) push('error', `${node.type} ${at} between 必须同时给出 v1 与 v2`);
  if (a.operator === 'include' && !Array.isArray(a.v1)) push('error', `${node.type} ${at} include 的 v1 必须是数组`);
}

// 日出日落卡校验:node-catalog.md「时间日期的 canonical 编码」。
// periodicAlarm(固定时刻)无需坐标;sunset 型(isSunset 区分日出/日落)必须有经纬度与有符号整数分钟 offset。
function checkAlarmClock(node, p, push) {
  if (p.type === 'periodicAlarm') {
    for (const k of ['hour', 'minute', 'second']) {
      if (typeof p[k] !== 'number') push('error', `alarmClock periodicAlarm 缺少数值型 ${k}`);
    }
    if (typeof p.hour === 'number' && (!Number.isInteger(p.hour) || p.hour < 0 || p.hour > 23)) push('error', 'alarmClock hour 必须是 0..23 的整数');
    if (typeof p.minute === 'number' && (!Number.isInteger(p.minute) || p.minute < 0 || p.minute > 59)) push('error', 'alarmClock minute 必须是 0..59 的整数');
    if (typeof p.second === 'number' && (!Number.isInteger(p.second) || p.second < 0 || p.second > 59)) push('error', 'alarmClock second 必须是 0..59 的整数');
  } else if (p.type === 'sunset') {
    if (typeof p.isSunset !== 'boolean') push('error', 'alarmClock sunset 缺少布尔 isSunset(true=日落,false=日出)');
    if (typeof p.latitude !== 'number' || typeof p.longitude !== 'number') {
      push('error', 'alarmClock 日出日落缺少经纬度(固定时刻请用 periodicAlarm,无需坐标)');
    }
    if (typeof p.offset !== 'number') push('error', 'alarmClock sunset 缺少数值型 offset(有符号整数分钟,负=前,正=后)');
    else if (!Number.isInteger(p.offset)) push('error', 'alarmClock offset 必须是有符号整数分钟');
  } else {
    push('error', 'alarmClock props.type 必须是 periodicAlarm 或 sunset');
  }
  checkDayFilter(node, p, push);
}

// 日期过滤仅 {} / {inHoliday:boolean} / {day:[0..6]}(0=周日)。
function checkDayFilter(node, p, push) {
  if (p.filter === undefined) return;
  const f = p.filter;
  if (f === null || typeof f !== 'object' || Array.isArray(f)) {
    push('error', `${node.type} filter 必须是对象`);
    return;
  }
  const keys = Object.keys(f);
  for (const k of keys) {
    if (k !== 'inHoliday' && k !== 'day') push('error', `${node.type} filter 只允许 inHoliday/day 键,出现 ${k}`);
  }
  if (f.inHoliday !== undefined && typeof f.inHoliday !== 'boolean') push('error', `${node.type} filter.inHoliday 必须是布尔`);
  if (f.day !== undefined && (!Array.isArray(f.day) || f.day.some((d) => !Number.isInteger(d) || d < 0 || d > 6))) {
    push('error', `${node.type} filter.day 必须是 0..6 的整数数组(0=周日)`);
  }
  if (f.inHoliday !== undefined && f.day !== undefined) push('error', `${node.type} filter 的 inHoliday 与 day 只能二选一`);
  if (Array.isArray(f.day) && f.day.length === 0) push('error', `${node.type} filter.day 至少选一天`);
}

export function validateRule(rule) {
  return (rule.nodes ?? []).flatMap((n) => validateNode(n));
}
