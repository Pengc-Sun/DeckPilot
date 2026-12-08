import type { Presentation } from '../schemas/presentation';

export const SAMPLE_ZH_6: Presentation = {
  schemaVersion: 1,
  title: '新能源汽车市场季度复盘',
  language: 'zh-CN',
  theme: 'business',
  slides: [
    {
      id: 's1',
      title: '新能源汽车市场季度复盘',
      layout: 'cover',
      subtitle: '面向管理层 · 6 页',
      bullets: [],
      notes: '开场说明本次复盘的范围与时间窗口。',
    },
    {
      id: 's2',
      title: '背景与现状',
      layout: 'bullets',
      bullets: ['季度销量结构变化', '主要厂商份额变动', '政策与补贴影响'],
      notes: '强调数据来源为公司内部统计口径。',
    },
    {
      id: 's3',
      title: '核心问题',
      layout: 'two-column',
      bullets: ['增速放缓的细分市场', '渠道库存压力', '价格竞争加剧', '售后能力不足'],
      notes: '左右两栏分别是需求侧与供给侧问题。',
    },
    {
      id: 's4',
      title: '解决方案',
      layout: 'bullets',
      bullets: ['聚焦高增长细分市场', '优化渠道库存周转', '差异化配置与定价'],
      notes: '每条方案对应上一页的一个问题。',
    },
    {
      id: 's5',
      title: '实施路径',
      layout: 'bullets',
      bullets: ['第一个月完成渠道盘点', '第二个月上线新配置', '第三个月评估效果'],
      notes: '明确负责人与时间节点。',
    },
    {
      id: 's6',
      title: '总结与下一步',
      layout: 'summary',
      bullets: ['聚焦增长细分市场', '加快库存周转', '下季度复盘指标'],
      notes: '结尾提出需要管理层决策的两项资源。',
    },
  ],
};

export const SAMPLE_EN_4: Presentation = {
  schemaVersion: 1,
  title: 'Quarterly Review of the EV Market',
  language: 'en',
  theme: 'minimal',
  slides: [
    {
      id: 's1',
      title: 'Quarterly Review of the EV Market',
      layout: 'cover',
      subtitle: 'For the leadership team · 4 slides',
      bullets: [],
      notes: 'Open with the scope and time window of this review.',
    },
    {
      id: 's2',
      title: 'Background',
      layout: 'bullets',
      bullets: ['Sales mix shifted toward SUVs', 'Two new entrants gained share', 'Subsidy rules changed mid-quarter'],
      notes: 'All figures come from internal reporting.',
    },
    {
      id: 's3',
      title: 'Core Problem',
      layout: 'two-column',
      bullets: ['Growth slowed in the mass segment', 'Channel inventory is rising', 'Price competition intensified', 'Service capacity is short'],
      notes: 'Left column is demand side, right column is supply side.',
    },
    {
      id: 's4',
      title: 'Summary & Next Steps',
      layout: 'summary',
      bullets: ['Focus on the growing segments', 'Speed up inventory turns', 'Agree the metrics for next quarter'],
      notes: 'Close with the two decisions needed today.',
    },
  ],
};
