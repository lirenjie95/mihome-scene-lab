import { renderRuleSvg, cardLabel } from '../src/render.js';
import { layoutGraph } from '../src/layout.js';

const node = (id, type, extra = {}) => ({
  id,
  type,
  cfg: { pos: { width: 220, height: 110 }, urn: extra.urn },
  inputs: { input: null },
  outputs: extra.outputs ?? {},
  props: extra.props ?? {},
});

const rule = {
  cfg: { userData: { name: '测试场景' } },
  nodes: [
    node('s', 'deviceInput', { props: { eiid: 1 }, outputs: { output: ['d.input'] } }),
    node('d', 'deviceOutput', {
      urn: 'urn:miot-spec-v2:device:camera:0000A01C:chuangmi-039c01:2',
      props: { did: '1', siid: 2, piid: 1, value: false },
    }),
  ],
};

export const tests = [
  {
    name: 'SVG 包含节点与边,无 NaN',
    fn() {
      const svg = renderRuleSvg(rule, layoutGraph(rule));
      if (!svg.startsWith('<svg')) throw new Error('应以 <svg 开头');
      if (!svg.includes('data-id="s"') || !svg.includes('data-id="d"')) throw new Error('缺节点');
      if (!svg.includes('class="edge')) throw new Error('缺边');
      if (svg.includes('NaN')) throw new Error('出现 NaN');
    },
  },
  {
    name: 'event 边着色为 edge-event',
    fn() {
      const svg = renderRuleSvg(rule, layoutGraph(rule));
      if (!svg.includes('edge-event')) throw new Error('deviceInput→deviceOutput 应为 event 边');
    },
  },
  {
    name: 'cardLabel 设备卡使用中文名',
    fn() {
      const label = cardLabel(rule.nodes[1]);
      if (!label.includes('小米智能摄像机2 云台版')) throw new Error(`标签: ${label}`);
    },
  },
  {
    name: 'cardLabel 控制卡带参数摘要',
    fn() {
      const d = node('x', 'delay', { props: { timeout: 30000 } });
      const label = cardLabel(d);
      if (!label.includes('延时') || !label.includes('30')) throw new Error(`标签: ${label}`);
    },
  },
  {
    name: 'cardLabel alarmClock 固定时刻显示每天 HH:MM',
    fn() {
      const d = node('x', 'alarmClock', { props: { type: 'periodicAlarm', isSunset: false, hour: 7, minute: 30, second: 0, filter: {} } });
      const label = cardLabel(d);
      if (!label.includes('每天 07:30')) throw new Error(`标签: ${label}`);
    },
  },
  {
    name: 'cardLabel alarmClock 日落前/后按 offset 正负显示',
    fn() {
      const before = cardLabel(node('x', 'alarmClock', { props: { type: 'sunset', isSunset: true, offset: -15, latitude: 31.2, longitude: 121.4, filter: {} } }));
      if (!before.includes('日落前 15 分钟')) throw new Error(`标签: ${before}`);
      const after = cardLabel(node('x', 'alarmClock', { props: { type: 'sunset', isSunset: true, offset: 15, latitude: 31.2, longitude: 121.4, filter: {} } }));
      if (!after.includes('日落后 15 分钟')) throw new Error(`标签: ${after}`);
      const sunrise = cardLabel(node('x', 'alarmClock', { props: { type: 'sunset', isSunset: false, offset: -30, latitude: 31.2, longitude: 121.4, filter: {} } }));
      if (!sunrise.includes('日出前 30 分钟')) throw new Error(`标签: ${sunrise}`);
    },
  },
  {
    name: 'cardLabel alarmClock offset 为 0 只显示日出/日落',
    fn() {
      const d = node('x', 'alarmClock', { props: { type: 'sunset', isSunset: true, offset: 0, latitude: 31.2, longitude: 121.4, filter: {} } });
      const label = cardLabel(d);
      if (!label.includes('日落') || label.includes('分钟')) throw new Error(`标签: ${label}`);
    },
  },
  {
    name: 'cardLabel alarmClock 自定义星期不再称每天',
    fn() {
      const d = node('x', 'alarmClock', { props: { type: 'periodicAlarm', isSunset: false, hour: 7, minute: 30, second: 0, filter: { day: [1, 2, 3, 4, 5] } } });
      const label = cardLabel(d);
      if (!label.includes('07:30') || !label.includes('周一') || label.includes('每天')) throw new Error(`标签: ${label}`);
    },
  },
  {
    name: 'cardLabel alarmClock inHoliday 显示法定工作日/节假日',
    fn() {
      const work = cardLabel(node('x', 'alarmClock', { props: { type: 'periodicAlarm', isSunset: false, hour: 8, minute: 0, second: 0, filter: { inHoliday: false } } }));
      if (!work.includes('法定工作日')) throw new Error(`标签: ${work}`);
      const holiday = cardLabel(node('x', 'alarmClock', { props: { type: 'sunset', isSunset: true, offset: -15, latitude: 31.2, longitude: 121.4, filter: { inHoliday: true } } }));
      if (!holiday.includes('法定节假日') || !holiday.includes('日落前 15 分钟')) throw new Error(`标签: ${holiday}`);
    },
  },
  {
    name: '节点头部分类着色 class(供深色主题覆盖)',
    fn() {
      const svg = renderRuleSvg(rule, layoutGraph(rule));
      if (!svg.includes('node-head-src')) throw new Error('触发源节点头部应带 node-head-src');
      if (!svg.includes('node-head-sink')) throw new Error('动作节点头部应带 node-head-sink');
      if (/<path class="node-head[^"]*"[^>]*fill=/.test(svg)) throw new Error('节点头部路径不应写死 fill 属性');
    },
  },
];
