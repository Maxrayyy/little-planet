// 内容配置：名字、纪念日、回忆、惊喜、贴纸，都在这里改。
// 改完重新生成 sw.js（npm start 会自动做；部署前 npm run sw）。
//
// 标了 placeholder: true 的是占位文案，游戏里会带一个「占位文案」小标签，记得换成你们自己的。
//
// herName / myName / togetherSince / memories / surprises / notes 这几项是「私密内容」：
// 正式发布时用 npm run lock 加密进 content.private.enc，解开后由私密包里的内容覆盖，
// 这里的只当开发时的占位。

export const content = {
  title: '两个人的小星球',
  tagline: '只属于我们两个人的手帐',
  version: 'v1 · 主线玩法',

  herName: '宝宝', // 你平时怎么叫她
  myName: '咚咚', // 信的落款

  // 在一起的日子 'YYYY-MM-DD'。留 null 则在游戏「设置 → 纪念日」里选。
  togetherSince: null,

  // 锁着的时候给她的提示。暗号本身不在这里。
  lockHint: '（占位）比如：我们在一起的那天，8 位数字',

  economy: {
    checkIn: [10, 15, 20, 25, 30, 35, 40], // 连续签到第 1~7 天的奖励，之后一直是 40
    matchPair: 5, // 翻牌每配成一对
    matchPerfect: 20, // 步数不超过 matchPerfectMoves 的额外奖励
    matchPerfectMoves: 12,
    matchDailyCap: 100, // 翻牌每天最多赚多少
    gachaCost: 50,
    gooseWin: 40, // 抓大鹅每过一关
    gooseDailyCap: 80, // 抓大鹅每天最多赚多少
  },

  // 星球上的地块。levels[0] 是升到 Lv1 要花的钱，依次类推。
  plots: [
    {
      id: 'house',
      name: '小屋',
      emoji: '🏠',
      desc: '信箱就在门口。小屋每升一级，信箱里会多一封回忆。',
      levels: [
        { cost: 150, text: '搭起一顶小帐篷' },
        { cost: 500, text: '盖成一间小屋' },
        { cost: 1500, text: '屋顶开始冒爱心' },
      ],
    },
    {
      id: 'garden',
      name: '花园',
      emoji: '🌷',
      desc: '每天可以收一次花蜜，换成金币。',
      levels: [
        { cost: 150, harvest: 10, text: '开出第一朵花，每天可收 10 金币' },
        { cost: 500, harvest: 20, text: '每天可收 20 金币' },
        { cost: 1500, harvest: 30, text: '每天可收 30 金币' },
      ],
    },
    {
      id: 'scope',
      name: '观星台',
      emoji: '🔭',
      desc: '看下一个纪念日还有几天，每天还有一句星语。',
      levels: [
        { cost: 150, notes: 1, text: '能看到纪念日倒数和每天一句星语' },
        { cost: 500, notes: 2, text: '每天两句星语' },
        { cost: 1500, notes: 3, text: '每天三句星语' },
      ],
    },
    {
      id: 'gacha',
      name: '扭蛋机',
      emoji: '🪆',
      desc: '花金币扭一次，攒贴纸。',
      levels: [
        { cost: 150, stickerRate: 0.6, text: '六成抽到贴纸' },
        { cost: 500, stickerRate: 0.8, text: '八成抽到贴纸' },
        { cost: 1500, stickerRate: 1, text: '每次必得贴纸' },
      ],
    },
  ],

  // 回忆：解锁条件写在 need 里。
  //   need: { plot: 'house', level: 2 }  → 小屋 Lv2
  //   need: { planet: 4 }                → 星球总等级 4（所有地块等级加起来）
  //   不写 need 就是一开始就在信箱里
  // photo 可以填图片路径（放在项目里一起部署），不填就画一张小涂鸦。
  memories: [
    {
      id: 'welcome',
      title: '欢迎来到我们的小星球',
      placeholder: true,
      text: '这是只属于我们两个人的小地方。\n每天来签个到、玩一局翻牌，赚到的金币可以把这里一点点建起来。\n信箱里会陆续收到我写给你的信，纪念日那天还有惊喜。\n先从第一顶帐篷开始吧。',
    },
    {
      id: 'tent',
      need: { plot: 'house', level: 1 },
      title: '第一顶帐篷',
      placeholder: true,
      text: '小星球上终于有了一个能住的地方。\n虽是帐篷，但只要你在，哪里都算家。',
    },
    {
      id: 'flower',
      need: { plot: 'garden', level: 1 },
      title: '第一朵花',
      placeholder: true,
      text: '花园里冒出了第一朵花。\n以后每天来收一次花蜜，算是我给你送花。',
    },
    {
      id: 'stars',
      need: { plot: 'scope', level: 1 },
      title: '看见星星了',
      placeholder: true,
      text: '观星台搭好了。\n以后每个纪念日我都会提前准备好惊喜，你也可以在这里倒数。',
    },
    {
      id: 'cabin',
      need: { plot: 'house', level: 2 },
      title: '小屋落成',
      placeholder: true,
      text: '帐篷换成了小屋，信箱就挂在门口。\n想我了就来拆一封。',
    },
    {
      id: 'gacha',
      need: { plot: 'gacha', level: 1 },
      title: '扭蛋机开张',
      placeholder: true,
      text: '扭蛋机装好了。\n攒够金币就扭一次，看看今天能抽到什么。',
    },
    {
      id: 'p4',
      need: { planet: 4 },
      title: '小星球热闹起来了',
      placeholder: true,
      text: '才建了四样东西，已经有点家的样子了。\n慢慢来，我们有一整段时间。',
    },
    {
      id: 'hearts',
      need: { plot: 'house', level: 3 },
      title: '屋顶的爱心',
      placeholder: true,
      text: '小屋升到了最高级，屋顶开始冒爱心。\n这是我们一起攒出来的。',
    },
    {
      id: 'p8',
      need: { planet: 8 },
      title: '过半了',
      placeholder: true,
      text: '小星球建到一半了。\n回头看看，从一片空地到现在，都是你每天来打卡的功劳。',
    },
    {
      id: 'p10',
      need: { planet: 10 },
      title: '快建成了',
      placeholder: true,
      text: '只差最后一点点。\n等全部建好的那天，我还有话对你说。',
    },
    {
      id: 'p12',
      need: { planet: 12 },
      title: '小星球建成了',
      placeholder: true,
      text: '全部建好了。\n这颗小星球，和我，都归你。',
    },
  ],

  // 惊喜：到了日子自动出现在信箱里。四种触发方式：
  //   playDays: 7        → 第一次打开游戏后的第 7 天
  //   days: 1000         → 在一起第 1000 天（要设了纪念日才算）
  //   yearly: true       → 每年在一起的那一天（当天起 3 天内可拆）
  //   date: '02-14'      → 每年这个日期（当天起 3 天内可拆）
  surprises: [
    {
      id: 'play7',
      playDays: 7,
      title: '一起养小星球的第 7 天',
      placeholder: true,
      text: '连续来了一周，辛苦啦。\n往后每个纪念日，我都会在这里给你留一份惊喜。',
    },
    {
      id: 'play30',
      playDays: 30,
      title: '第 30 天',
      placeholder: true,
      text: '一个月了。\n你每天来打卡的这些天，我都记着。',
    },
    {
      id: 'play100',
      playDays: 100,
      title: '第 100 天',
      placeholder: true,
      text: '一百天。\n这颗小星球能走到今天，全靠你。',
    },
    {
      id: 'yearly',
      yearly: true,
      title: '周年快乐',
      placeholder: true,
      text: '又一年了。\n去年的今天我们在做什么，你还记得吗？\n今年也请多多指教。',
    },
    {
      id: 'valentine',
      date: '02-14',
      title: '情人节快乐',
      placeholder: true,
      text: '今天是情人节。\n不管今天有没有见面，都记得我喜欢你。',
    },
    {
      id: 'xmas',
      date: '12-25',
      title: '圣诞快乐',
      placeholder: true,
      text: '圣诞快乐。\n今年的愿望，我许的是我们。',
    },
  ],

  // 观星台的每日星语，轮流显示
  notes: [
    '今天也要好好吃饭。',
    '想我了就来看看小星球。',
    '你笑起来比星星好看。',
    '今天降温了，多穿一点。',
    '喝水了吗？',
    '不管今天顺不顺，回家都有我。',
    '你上次说的那件事，我记着呢。',
    '今天也辛苦啦。',
    '看到这里，就当我抱了你一下。',
    '周末想和你一起发呆。',
    '别熬夜。',
    '谢谢你一直都在。',
    '我今天也在想你。',
    '有什么不开心的，来信箱跟我说。',
    '明天见。',
  ],

  // 扭蛋机的贴纸
  stickers: [
    { id: 'sakura', emoji: '🌸', name: '小樱花' },
    { id: 'cat', emoji: '🐱', name: '小猫咪' },
    { id: 'berry', emoji: '🍓', name: '草莓' },
    { id: 'moon', emoji: '🌙', name: '月亮' },
    { id: 'star', emoji: '⭐', name: '星星' },
    { id: 'bow', emoji: '🎀', name: '蝴蝶结' },
    { id: 'cake', emoji: '🍰', name: '蛋糕' },
    { id: 'bear', emoji: '🧸', name: '小熊' },
    { id: 'cloud', emoji: '☁️', name: '云朵' },
    { id: 'clover', emoji: '🍀', name: '四叶草' },
    { id: 'shell', emoji: '🐚', name: '贝壳' },
    { id: 'balloon', emoji: '🎈', name: '气球' },
  ],

  // 翻牌配对的牌面，每局随机抽 8 个
  matchFaces: [
    '🌸', '🐱', '🍓', '🌙', '⭐', '🎀', '🍰', '🧸', '☁️', '🍀', '🐚', '🎈',
    '🍑', '🍋', '🐰', '🦋', '🌈', '🍩', '🧁', '🎵', '💌', '🕯️', '🌻', '🐳',
  ],
};
