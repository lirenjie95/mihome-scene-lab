import { validateNode, validateRule } from '../src/simulate/validate.js';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeBackup } from '../src/parse.js';

const here = dirname(fileURLToPath(import.meta.url));

const node = (type, props = {}, extra = {}) => ({
  id: 'n1',
  type,
  cfg: { pos: {} },
  inputs: extra.inputs ?? { input: null },
  outputs: extra.outputs ?? {},
  props,
});

export const tests = [
  {
    name: 'between 缺少 v2 报错',
    fn() {
      const issues = validateNode(node('deviceGet', { did: 'd1', siid: 3, piid: 1, dtype: 'float', operator: 'between', v1: 24 }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('v2'))) throw new Error(`缺 v2 报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'float 使用 eq 报错(仅允许 > < between)',
    fn() {
      const issues = validateNode(node('deviceGet', { did: 'd1', siid: 3, piid: 1, dtype: 'float', operator: '=', v1: 24 }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('不允许运算符'))) throw new Error(`缺运算符报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'dtype 为 bool 报错(应使用 boolean)',
    fn() {
      const issues = validateNode(node('deviceGet', { did: 'd1', siid: 3, piid: 1, dtype: 'bool', operator: '=', v1: true }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('boolean'))) throw new Error(`缺 bool 报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'include 的 v1 非数组报错',
    fn() {
      const issues = validateNode(node('deviceGet', { did: 'd1', siid: 3, piid: 1, dtype: 'int', operator: 'include', v1: 3 }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('数组'))) throw new Error(`缺 include 数组报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'deviceOutput 缺 value 且缺 scope+id 报错',
    fn() {
      const issues = validateNode(node('deviceOutput', { did: 'd1', siid: 2, piid: 1 }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('value'))) throw new Error(`缺 value 报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'deviceOutput 动作模式缺 aiid 报错',
    fn() {
      const issues = validateNode(node('deviceOutput', { did: 'd1', siid: 7, ins: [{ piid: 1, value: 'x' }] }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('aiid'))) throw new Error(`缺 aiid 报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'counter 的 n 小于 1 报错',
    fn() {
      const issues = validateNode(node('counter', { n: 0 }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('n'))) throw new Error(`缺 n 报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'delay 缺 timeout 报错',
    fn() {
      const issues = validateNode(node('delay', {}));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('timeout'))) throw new Error(`缺 timeout 报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'statusLast 的 timeout 为 0 报错',
    fn() {
      const issues = validateNode(node('statusLast', { timeout: 0 }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('大于 0'))) throw new Error(`缺 timeout>0 报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: '合法节点零 issue',
    fn() {
      const cases = [
        node('deviceGet', { did: 'd1', siid: 3, piid: 1, dtype: 'float', operator: '>', v1: 24 }),
        node('deviceOutput', { did: 'd1', siid: 2, piid: 1, value: true }),
        node('delay', { timeout: 5000 }),
        node('varGet', { scope: 'R1', id: 'V1', varType: 'number', operator: '=', v1: 0 }),
        node('deviceInput', { did: 'd1', siid: 2, eiid: 1, arguments: [] }),
      ];
      for (const n of cases) {
        const issues = validateNode(n);
        if (issues.length !== 0) throw new Error(`${n.type} 应有 0 issue: ${JSON.stringify(issues)}`);
      }
    },
  },
  {
    name: 'validateRule 汇总所有节点问题',
    fn() {
      const issues = validateRule({
        nodes: [
          { ...node('delay', {}), id: 'a' },
          { ...node('counter', { n: 0 }), id: 'b' },
        ],
      });
      const ids = new Set(issues.map((i) => i.nodeId));
      if (!ids.has('a') || !ids.has('b')) throw new Error(`应覆盖全部节点: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: '脱敏回家场景校验零 error',
    async fn() {
      const bytes = new Uint8Array(readFileSync(join(here, 'fixtures', 'home-sanitized.bak')));
      const decoded = await decodeBackup(bytes);
      for (const rule of decoded.value.rules) {
        const issues = validateRule(rule).filter((i) => i.level === 'error');
        if (issues.length !== 0) throw new Error(`回家场景应有 0 error: ${JSON.stringify(issues)}`);
      }
    },
  },
  {
    name: 'alarmClock periodicAlarm 合法零 issue',
    fn() {
      const issues = validateNode(node('alarmClock', { type: 'periodicAlarm', isSunset: false, hour: 7, minute: 30, second: 0, filter: {} }));
      if (issues.length !== 0) throw new Error(`应有 0 issue: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'alarmClock periodicAlarm 缺 hour 报错',
    fn() {
      const issues = validateNode(node('alarmClock', { type: 'periodicAlarm', isSunset: false, minute: 30, second: 0, filter: {} }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('hour'))) throw new Error(`缺 hour 报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'alarmClock periodicAlarm hour 越界报错',
    fn() {
      const issues = validateNode(node('alarmClock', { type: 'periodicAlarm', isSunset: false, hour: 25, minute: 30, second: 0, filter: {} }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('0..23'))) throw new Error(`hour 越界报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'alarmClock sunset 缺经纬度报错(固定时刻无需坐标)',
    fn() {
      const issues = validateNode(node('alarmClock', { type: 'sunset', isSunset: true, offset: -15, filter: {} }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('经纬度'))) throw new Error(`缺经纬度报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'alarmClock sunset 合法零 issue',
    fn() {
      const issues = validateNode(node('alarmClock', { type: 'sunset', isSunset: false, offset: -30, latitude: 31.2, longitude: 121.4, filter: { day: [1, 2, 3, 4, 5] } }));
      if (issues.length !== 0) throw new Error(`应有 0 issue: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'alarmClock sunset offset 非整数报错',
    fn() {
      const issues = validateNode(node('alarmClock', { type: 'sunset', isSunset: true, offset: 1.5, latitude: 31.2, longitude: 121.4, filter: {} }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('整数分钟'))) throw new Error(`offset 非整数报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'alarmClock filter.day 越界报错',
    fn() {
      const issues = validateNode(node('alarmClock', { type: 'sunset', isSunset: true, offset: 0, latitude: 31.2, longitude: 121.4, filter: { day: [7] } }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('0..6'))) throw new Error(`day 越界报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'alarmClock filter 非法键报错',
    fn() {
      const issues = validateNode(node('alarmClock', { type: 'sunset', isSunset: true, offset: 0, latitude: 31.2, longitude: 121.4, filter: { days: [1] } }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('days'))) throw new Error(`非法键报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'alarmClock filter inHoliday 两种形态合法零 issue',
    fn() {
      for (const filter of [{ inHoliday: false }, { inHoliday: true }]) {
        const issues = validateNode(node('alarmClock', { type: 'sunset', isSunset: true, offset: 0, latitude: 31.2, longitude: 121.4, filter }));
        if (issues.length !== 0) throw new Error(`filter=${JSON.stringify(filter)} 应有 0 issue: ${JSON.stringify(issues)}`);
      }
    },
  },
  {
    name: 'deviceInput 事件过滤非对象条目报错',
    fn() {
      const issues = validateNode(node('deviceInput', { did: 'd1', siid: 2, eiid: 1, arguments: [null] }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('arguments[0]') && i.text.includes('对象'))) throw new Error(`非对象报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'deviceOutput ins 非对象条目报错',
    fn() {
      const issues = validateNode(node('deviceOutput', { did: 'd1', siid: 7, aiid: 4, ins: [42] }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('ins[0]') && i.text.includes('对象'))) throw new Error(`非对象报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'alarmClock filter inHoliday 与 day 同时给出报错',
    fn() {
      const issues = validateNode(node('alarmClock', { type: 'sunset', isSunset: true, offset: 0, latitude: 31.2, longitude: 121.4, filter: { inHoliday: true, day: [1] } }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('二选一'))) throw new Error(`互斥报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'alarmClock filter.day 为空数组报错',
    fn() {
      const issues = validateNode(node('alarmClock', { type: 'sunset', isSunset: true, offset: 0, latitude: 31.2, longitude: 121.4, filter: { day: [] } }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('至少选一天'))) throw new Error(`空数组报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'alarmClock props.type 未知报错',
    fn() {
      const issues = validateNode(node('alarmClock', { type: 'timer', filter: {} }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('periodicAlarm 或 sunset'))) throw new Error(`type 报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'deviceInput 事件过滤 include 非数组报错',
    fn() {
      const issues = validateNode(node('deviceInput', { did: 'd1', siid: 2, eiid: 1, arguments: [{ piid: 3, dtype: 'int', operator: 'include', v1: 1 }] }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('arguments[0]') && i.text.includes('数组'))) throw new Error(`过滤报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'deviceInput 事件过滤 between 缺 v2 报错',
    fn() {
      const issues = validateNode(node('deviceInput', { did: 'd1', siid: 2, eiid: 1, arguments: [{ piid: 3, dtype: 'float', operator: 'between', v1: 18.5 }] }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('between'))) throw new Error(`between 报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'deviceInput 事件过滤 float 用 = 报错',
    fn() {
      const issues = validateNode(node('deviceInput', { did: 'd1', siid: 2, eiid: 1, arguments: [{ piid: 3, dtype: 'float', operator: '=', v1: 1 }] }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('不允许运算符'))) throw new Error(`运算符报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'deviceInput 事件过滤合法零 issue',
    fn() {
      const issues = validateNode(node('deviceInput', { did: 'd1', siid: 2, eiid: 1, arguments: [{ piid: 3, dtype: 'float', operator: 'between', v1: 18.5, v2: 26.5 }, { piid: 4, dtype: 'int', operator: 'include', v1: [1, 2, 3] }] }));
      if (issues.length !== 0) throw new Error(`应有 0 issue: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'deviceInputSetVar 事件绑定缺 scope/id 报错',
    fn() {
      const issues = validateNode(node('deviceInputSetVar', { did: 'd1', siid: 2, eiid: 1, arguments: [{ piid: 3, dtype: 'int' }], scope: 'global', id: 'v1' }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('arguments[0]') && i.text.includes('scope/id'))) throw new Error(`绑定报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'deviceOutput ins 条目缺 piid 报错',
    fn() {
      const issues = validateNode(node('deviceOutput', { did: 'd1', siid: 7, aiid: 4, ins: [{ value: '打开空调' }] }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('ins[0]') && i.text.includes('piid'))) throw new Error(`piid 报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'deviceOutput ins 条目缺 value 与变量引用报错',
    fn() {
      const issues = validateNode(node('deviceOutput', { did: 'd1', siid: 7, aiid: 4, ins: [{ piid: 1 }] }));
      if (!issues.some((i) => i.level === 'error' && i.text.includes('ins[0]') && i.text.includes('value'))) throw new Error(`入参报错: ${JSON.stringify(issues)}`);
    },
  },
  {
    name: 'deviceOutput ins 变量引用合法零 issue',
    fn() {
      const issues = validateNode(node('deviceOutput', { did: 'd1', siid: 7, aiid: 4, ins: [{ piid: 1, value: 4 }, { piid: 2, scope: 'global', id: 'v1', dtype: 'int' }] }));
      if (issues.length !== 0) throw new Error(`应有 0 issue: ${JSON.stringify(issues)}`);
    },
  },
];
