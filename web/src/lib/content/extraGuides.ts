export interface ExtraGuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface ExtraGuideItem {
  slug: string;
  title: string;
  shortTitle: string;
  intent: string;
  description: string;
  keywords: string[];
  tldr: string;
  sections: ExtraGuideSection[];
  faqs: { q: string; a: string }[];
  relatedLinks: { href: string; label: string }[];
  ctaTitle: string;
  ctaHref: string;
  ctaLabel: string;
}

export const EXTRA_GUIDE_LAST_MODIFIED = "2026-12-14";

/**
 * 10 篇高频长尾求职痛点指南（经 /guides/[slug] 静态预渲染，与现有 7 篇静态指南共存）。
 * 重点覆盖考研转春招、PDF vs Word、免费无水印、空窗期、暑期实习、证件照、自我评价、英文简历、国企网申与打招呼文案。
 */
export const EXTRA_GUIDES: ExtraGuideItem[] = [
  {
    slug: "postgrad-to-spring-recruitment",
    title: "考研后转春招简历怎么写：3 周补经历与高效投递策略",
    shortTitle: "考研后转春招简历怎么写？",
    intent: "考研转春招",
    description:
      "考研初试结束或成绩公布后转战春招，没有企业实习怎么写简历？本文提供 3 周补齐可演示项目、重构毕业设计与课程经历，以及春招网申防卡屏的完整方案。",
    keywords: ["考研转春招简历", "考研失利找工作简历", "无实习春招简历", "春招简历怎么写"],
    tldr:
      "考研转春招切忌在简历里反复解释备考经过或用消极语气致歉。应立即锁定 1–2 个目标岗位，用 2–3 周把毕业设计或课程项目做成可演示、有数据的实战作品，把教育背景、高分专业课与「可即刻到岗」放在醒目位置，配合经典单栏模板通过春招网申。",
    sections: [
      {
        heading: "1. 先消解筛选顾虑：不要写「备考空窗」，突出立刻到岗与扎实基础",
        paragraphs: [
          "春招企业大多急需在毕业前就能入职或提前实习的新人。考研备考本身并不需要写进工作经历里，也不用解释为什么没去读研。HR 真正关注的是你现在能不能干活、什么时候能到岗。",
        ],
        bullets: [
          "在基本信息或自我评价末尾明确标注：2026 届应届生 · 可即刻到岗实习或全职",
          "把专业排名、高分专业课、奖学金与英语六级成绩放在教育背景前两行，快速建立学习能力背书",
          "删去与目标岗位无关的零散志愿服务或高中荣誉，腾出篇幅给实战项目",
        ],
      },
      {
        heading: "2. 3 周补齐硬核经历的实用路径",
        paragraphs: [
          "距离春招投递高峰通常只有几周窗口，完全可以围绕目标岗位的招聘要求（JD）定向补一个完整作品，直接拉平与普通实习生的简历差距。",
        ],
        bullets: [
          "研发与技术岗：将毕业设计或高频面试业务做成线上可访问的 Demo，补上接口压测耗时、数据库索引优化与 GitHub 源码说明",
          "产品与运营岗：选 1 款目标行业产品撰写结构化竞品拆解或增长诊断报告，或用 2 周独立运营一个小垂类账号拿到真实曝光与互动数据",
          "职能与金融岗：整理课程实证调研课题、Excel 自动化分析模型或考证成绩，用具体样本量与交付文档收尾",
        ],
      },
      {
        heading: "3. 春招批量投递的 ATS 避坑步骤",
        paragraphs: [
          "春招简历量大，大中型企业普遍先过网申自动解析系统。投递前务必把简历和目标 JD 跑一次本地关键词核对，并使用自上而下单栏模板导出真实文字层 PDF。",
        ],
      },
    ],
    faqs: [
      {
        q: "面试官追问去年下半年为什么没有实习怎么办？",
        a: "如实简短说明当时集中备考研究生，随后迅速把话题转回你已经完成的目标岗位项目准备、专业技能积累以及目前能够立刻稳定入职的优势，无需过度自责。",
      },
      {
        q: "考研转春招简历应该写一页还是两页？",
        a: "应届生一律控制在一页纸以内。信息精炼、重点突出的单页简历在春招海筛中阅读效率最高。",
      },
    ],
    relatedLinks: [
      { href: "/resume-examples/postgrad-spring-job", label: "考研转春招完整简历范文（支持一键载入）" },
      { href: "/guides/fresh-graduate-resume", label: "应届生没实习简历怎么写" },
      { href: "/tools/jd-keyword-match", label: "免费简历与岗位 JD 关键词匹配工具" },
      { href: "/tools/resume-score", label: "免费在线简历体检与打分" },
    ],
    ctaTitle: "直接载入考研转春招范文，快速改出投递版",
    ctaHref: "/dashboard?example=postgrad-spring-job",
    ctaLabel: "套用考研转春招范文",
  },
  {
    slug: "resume-pdf-or-word",
    title: "投简历发 PDF 还是 Word？网申、邮箱与国企场景选择标准",
    shortTitle: "投简历发 PDF 还是 Word？",
    intent: "格式选择",
    description:
      "求职投递简历该发 PDF 还是 Word（.docx）？本文按官网网申、邮箱直投、招聘软件沟通、猎头推荐与国企事业单位五种真实场景给出明确选择依据与命名规范。",
    keywords: ["简历发 PDF 还是 Word", "简历导出什么格式好", "PDF 简历文字层", "国企简历 Word"],
    tldr:
      "招聘方未强制指定格式时，一律优先投递带可复制文字层的标准 PDF（防止不同电脑缺字体错页）；仅当国企、事业单位、外包平台或猎头明确要求提交 Word（.docx）附件以便二次编辑或统一套版时，再发送无水印标准 Word 文档。",
    sections: [
      {
        heading: "1. 五种常见求职场景的格式选择对照",
        paragraphs: [
          "不同接收端打开简历的软件环境差异极大，选错格式会导致排版错乱甚至无法入库。",
        ],
        bullets: [
          "招聘软件在线发附件 / 邮箱直投 HR：优先 PDF，确保对方手机、Mac 或 Windows 打开时页边距、换行与一页纸效果完全一致",
          "互联网与外企官网网申（ATS）：优先标准单栏文字层 PDF；投递前用本地 ATS 检测确认不是图片扫描件",
          "国企 / 银行 / 事业单位 / 猎头明确要求 Word：导出标准 .docx（无只读密码、无水印），方便对方按内部格式录入或隐藏联系方式推荐",
        ],
      },
      {
        heading: "2. 警惕「假 PDF」：图片导出与截屏转 PDF 的隐患",
        paragraphs: [
          "许多免费设计工具或网页截图导出的 PDF 本质是一张位图，虽然看起来清晰，但鼠标无法选中文字，网申系统提取结果为空白。使用 Easy Resume 导出的 PDF 均内嵌真实中文字体文字层，且导出前可一键预览系统实际读取顺序。",
        ],
      },
      {
        heading: "3. 简历附件的规范命名方式",
        paragraphs: [
          "避免使用「新建简历(2).pdf」「最终版最终版.docx」等文件名，建议统一采用以下模板：",
        ],
        bullets: [
          "社招推荐：姓名-应聘岗位-工作年限.pdf（例：林某-Java后端-3年.pdf）",
          "校招推荐：姓名-应聘岗位-学校-专业-2026届.pdf",
        ],
      },
    ],
    faqs: [
      {
        q: "同一份简历可以同时保留 PDF 和 Word 两个版本吗？",
        a: "可以。在 Easy Resume 在线编辑完成后，可免费无水印一键分别导出 PDF 与 Word（.docx），无需维护两套不同内容的文件。",
      },
      {
        q: "PDF 简历文件大小应该控制在多少以内？",
        a: "多数网申系统限制单个附件在 2MB–5MB 以内。避免在简历中插入未经压缩的十几兆原图，建议控制在 1MB 左右。",
      },
    ],
    relatedLinks: [
      { href: "/tools/word-resume", label: "免费无水印 Word（DOCX）简历模板与导出" },
      { href: "/tools/ats-pdf-checker", label: "免费查验简历 PDF 文字层与 ATS 解析" },
      { href: "/compare/free-resume-builders", label: "真正免费的在线简历工具怎么选" },
      { href: "/resume-templates", label: "12 套免费单双栏简历模板" },
    ],
    ctaTitle: "一次编辑，免费无水印导出 PDF 与 Word 双版本",
    ctaHref: "/tools/word-resume",
    ctaLabel: "查看免费 Word 简历模板",
  },
  {
    slug: "free-resume-without-watermark",
    title: "真正免费无水印的简历怎么制作：避开导出收费与自动续费",
    shortTitle: "免费无水印简历制作避坑指南",
    intent: "免费避坑",
    description:
      "花两小时做好简历却在导出时被要求开会员或默认勾选自动续费？本文总结 4 步开写前验证法，教你挑选真正永久免费、免注册且无水印导出 PDF 与 Word 的简历制作方式。",
    keywords: ["免费无水印简历制作", "简历导出收费避雷", "免费简历网站", "免注册在线做简历"],
    tldr:
      "避免做到最后被迫付费的方法很简单：在任何在线简历网站正式填写前，先用 3 行测试文字试导一次 PDF 与 Word，验证无需充值会员、不带角落水印、不默认勾选自动续费且文字可选中复制后再开始精排。Easy Resume 全部 12 套模板与四格式导出均永久免费无水印。",
    sections: [
      {
        heading: "1. 商业简历工具常见的四类隐性收费点",
        paragraphs: [
          "许多工具在搜索结果里标注「免费制作」，但收费门槛往往藏在最后一步：",
        ],
        bullets: [
          "编辑与预览免费，点击导出高清 PDF 或去水印时弹出会员付费墙",
          "导出 Word（.docx）或单页自动压缩需要单独开通连续包月",
          "看似免费的体验会员默认勾选自动续费，次月扣费维权困难",
          "强制绑定手机号登录并将个人完整经历留存在云端数据库",
        ],
      },
      {
        heading: "2. 零花费做出高水准专业简历的完整流程",
        paragraphs: [
          "借助纯本地运行的开源架构，求职者完全不需要为排版和导出花钱：",
        ],
        bullets: [
          "第 1 步：打开 Easy Resume 工作台（免注册，数据仅存当前浏览器），挑选一套 ATS 低风险单栏模板",
          "第 2 步：若已有旧简历，直接拖入旧 PDF 文本提取或粘贴纯文本导入",
          "第 3 步：使用内置免费本地七维体检与 JD 关键词匹配改掉流水账和空话",
          "第 4 步：一键免费无水印导出 PDF、Word（.docx）、Markdown 或 JSON 备份",
        ],
      },
    ],
    faqs: [
      {
        q: "免注册把简历存在浏览器里，清理缓存会不会丢？",
        a: "浏览器数据确实可能因重装系统或手动清空网站数据而丢失，因此建议每次修改完顺手点击免费导出 JSON 备份文件保存在网盘或电脑文件夹，随时导入即可完整还原。",
      },
      {
        q: "Easy Resume 后续会对 PDF 或 Word 导出收费吗？",
        a: "在线编辑、12 套模板、本地体检、JD 匹配与 PDF/Word/JSON/Markdown 全格式导出全部在用户本机浏览器完成，服务器成本极低，承诺永久免费无水印。",
      },
    ],
    relatedLinks: [
      { href: "/compare/free-resume-builders", label: "免费在线简历制作工具选型对比表" },
      { href: "/tools/word-resume", label: "免费无水印 Word 简历模板与导出" },
      { href: "/resume-builder", label: "免注册免费在线简历制作入口" },
      { href: "/privacy", label: "隐私与本地保存边界说明" },
    ],
    ctaTitle: "现在就试导一次无水印 PDF 与 Word，零套路",
    ctaHref: "/dashboard?template=classic",
    ctaLabel: "免注册免费开始制作",
  },
  {
    slug: "resume-gap-explanation",
    title: "简历空窗期怎么写：离职待业、备考与自由职业的如实表达法",
    shortTitle: "简历空窗期怎么写？",
    intent: "空窗期处理",
    description:
      "简历存在半年或一年以上工作空窗期怎么写才不踩雷？本文拆解离职休整、考研考公、居家照顾与自由接单四类空窗期的如实标注方法与背景调查红线。",
    keywords: ["简历空窗期怎么写", "离职半年简历怎么写", "简历时间线断层", "空窗期面试回答"],
    tldr:
      "面对 3 个月以上的工作空窗期，严禁拉长上一段离职月份造假（背景调查一查即穿）。正确做法是如实标注起止年月，对 6 个月以上的空窗用一句话补充期间有价值的自学、考证、开源/个人项目或自由接单产出，并在面试前准备好简洁一致的口头说明。",
    sections: [
      {
        heading: "1. 必须守住的底线：切勿篡改在职起止月份",
        paragraphs: [
          "中大型企业在发正式录用通知前普遍委托第三方核对社保缴费记录与离职证明。将 2025.03 离职改成 2025.10 离职，哪怕面试全过也会在背调环节直接取消录用资格。",
        ],
      },
      {
        heading: "2. 不同类型空窗期的稳妥写法",
        paragraphs: [
          "短于 3 个月的求职间隔无需任何解释；超过 6 个月时，可在项目经历或时间线中客观呈现这段时间你没有脱离专业能力：",
        ],
        bullets: [
          "自由接单 / 独立开发：单列一段「独立开发 / 自由顾问（起止年月）」，写清交付项目数、服务客户数与核心技术/业务产出",
          "全职考证 / 进修：如通过 CPA、法考、PMP、雅思或系统课程，直接写进教育/证书与近期实战项目里",
          "个人休整 / 家庭事务：简历上保持时间线如实留白即可，在项目经历补充近 1 个月复健完成的贴合岗位作品，证明当前状态随时可全情投入",
        ],
      },
    ],
    faqs: [
      {
        q: "只写年份不写月份（如 2023 – 2025）可以掩盖空窗期吗？",
        a: "多数网申系统强制精确到「YYYY.MM」，而且省略月份反而会让 HR 怀疑候选人刻意隐瞒短期离职，不如坦诚写出精确年月并靠高质量项目证明能力。",
      },
      {
        q: "空窗期间做了开源项目或自媒体，能放进简历吗？",
        a: "非常建议放入「项目经历」模块。只要有公开链接、代码仓库、文章合集或可核对的真实数据，就能有效打消 HR 对技能生疏的顾虑。",
      },
    ],
    relatedLinks: [
      { href: "/tools/resume-score", label: "用本地七维体检检测时间线断层与扣分" },
      { href: "/guides/career-change-resume", label: "转行与跨岗简历怎么写" },
      { href: "/resume-examples/career-switch", label: "转行与空窗重构参考范文" },
      { href: "/guides/work-experience", label: "简历工作经历怎么写" },
    ],
    ctaTitle: "在线检查你的简历时间线与表达可信度",
    ctaHref: "/tools/resume-score",
    ctaLabel: "立即免费体检",
  },
  {
    slug: "internship-resume-guide",
    title: "大学生暑期实习简历怎么写：大二大三零实习起步模板",
    shortTitle: "大学生暑期实习简历怎么写？",
    intent: "暑期实习",
    description:
      "大二大三没有企业实习经历，怎么写出高回复率的暑期实习与日常实习简历？本文拆解到岗时间标注、社团竞赛职场化改写与 1 周自造岗位作品的实操步骤。",
    keywords: ["大学生实习简历", "暑期实习简历怎么写", "零实习简历模板", "大二大三找实习"],
    tldr:
      "申请第一份实习时，企业招的是「能稳定干活、教得快」的助手。简历首屏务必标明「每周可出勤天数 + 可持续月数 + 最快到岗时间」，正文把课程大作业、竞赛与社团运营改写成带具体数据的动作句，并尽量附上 1 份针对目标岗位自做的作品或拆解文档。",
    sections: [
      {
        heading: "1. 实习 HR 筛选最先看的三条硬条件",
        paragraphs: [
          "相比全职社招，日常与暑期实习简历筛选有三个独特权重：",
        ],
        bullets: [
          "时间稳定性：直接写「每周可出勤 4–5 天，可持续实习 4 个月，随时到岗」，比空泛的自我夸奖管用得多",
          "工具上手成本：明确写出熟练使用的岗位基础工具（如 SQL、Excel 透视表、Figma、Git、剪映、小红书后台等）",
          "学习与执行自驱力：用 GPA 排名、高分专业课或独立完成的个人小作品佐证",
        ],
      },
      {
        heading: "2. 把社团与学生会经历改写成「职场语言」",
        paragraphs: [
          "不要只写「担任外联部干事，积极参与活动筹备」。把你拉到的赞助金额、对接商家数量、发出的推文阅读量与活动现场参与人数具体写出来，让招聘方一眼对应到运营、市场或项目管理能力。",
        ],
      },
    ],
    faqs: [
      {
        q: "大学成绩一般（GPA 不高）简历上要不要写？",
        a: "若总体 GPA 不占优势，可以不写总绩点，改为列出与目标岗位高度相关的 3–4 门高分核心专业课及成绩，把视觉重心放到实践项目与技能工具上。",
      },
      {
        q: "投递暑期实习需要放证件照吗？",
        a: "国企、银行与偏传统行业建议放干净的一寸蓝/白底证件照；互联网研发岗可不放，如想放建议使用免费证件照工具处理成白底或浅灰底自然职业照。",
      },
    ],
    relatedLinks: [
      { href: "/resume-examples/summer-intern", label: "大学生暑期实习完整范文（可一键载入）" },
      { href: "/guides/fresh-graduate-resume", label: "应届生没实习简历怎么写" },
      { href: "/tools/resume-photo", label: "免费在线简历证件照裁剪与换底" },
      { href: "/resume-templates/classic", label: "经典单栏模板（校招与实习首选）" },
    ],
    ctaTitle: "一键载入暑期实习范文，30 分钟改出第一份实习简历",
    ctaHref: "/dashboard?example=summer-intern",
    ctaLabel: "套用暑期实习范文",
  },
  {
    slug: "resume-photo-guide",
    title: "简历证件照尺寸与底色要求：一寸二寸规范与是否需要放照片",
    shortTitle: "简历证件照尺寸与底色规范",
    intent: "证件照规范",
    description:
      "求职简历必须放照片吗？一寸和二寸尺寸是多少？白底、蓝底、红底和浅灰底分别适合什么企业？本文给出按行业分类的实用规范与免费本地换底方法。",
    keywords: ["简历证件照尺寸", "简历照片底色要求", "简历要不要放照片", "一寸证件照像素"],
    tldr:
      "投递国企、银行、事业单位、高校及偏传统企业建议放端正的一寸蓝底或白底证件照（295×413 像素）；互联网、科技与外企岗位若未强制要求，可放白底/浅灰底自然职业照或不放照片。使用纯前端本地证件照工具即可免费无水印完成裁剪换底。",
    sections: [
      {
        heading: "1. 哪些岗位建议放照片，哪些岗位可以不放？",
        paragraphs: [
          "照片在简历里只起辅助印象作用，放得不规范反而不如不放。",
        ],
        bullets: [
          "建议放置：国企/央企、商业银行、事业单位、教育培训、商务接待、大客户销售及明确要求附照的网申表",
          "可选不放：欧美外企（部分欧美企业出于反歧视合规建议不附照片）、纯技术研发与算法岗位",
          "绝对避免：自拍大头照、旅游剪影、过度磨皮美颜照、模糊截图或背景杂乱的生活照",
        ],
      },
      {
        heading: "2. 尺寸、底色与排版细节标准",
        paragraphs: [
          "一寸标准尺寸为 25mm×35mm（300 DPI 下为 295×413 像素），二寸为 35mm×49mm（413×579 像素）。底色选择优先与简历整体配色协调：黑白或浅色单栏简历搭浅灰底或白底最自然，国企网申则以蓝底、白底最稳妥。",
        ],
      },
    ],
    faqs: [
      {
        q: "换底色时不想把人脸照片传到陌生服务器怎么办？",
        a: "可使用 Easy Resume 提供的纯浏览器本地证件照工具，所有裁切与换底色均在本机浏览器画布中运行，照片绝不上传服务器，且导出免费无水印。",
      },
      {
        q: "Easy Resume 模板是否支持一键隐藏照片？",
        a: "支持。在编辑器基本信息栏中可一键开启或隐藏头像，并调节圆角、比例与居左/中/右位置。",
      },
    ],
    relatedLinks: [
      { href: "/tools/resume-photo", label: "免费在线简历证件照裁剪与一键换底工具" },
      { href: "/guides/state-owned-enterprise-resume", label: "国企与事业单位网申简历怎么写" },
      { href: "/resume-templates/elegant", label: "典雅宋体模板（国企银行适用）" },
      { href: "/tools/word-resume", label: "免费无水印 Word 简历模板" },
    ],
    ctaTitle: "现在就免费给简历照片裁剪并换白底/蓝底",
    ctaHref: "/tools/resume-photo",
    ctaLabel: "打开免费证件照工具",
  },
  {
    slug: "resume-self-evaluation",
    title: "简历自我评价怎么写：告别空泛形容词的三句实证结构",
    shortTitle: "简历自我评价怎么写？",
    intent: "自我评价",
    description:
      "简历自我评价还在写「抗压能力强、善于沟通、学习能力强」？本文提供三句实证公式（定位年限 + 代表量化产出 + 核心技能与求职状态）及多岗位可直接改写的范例。",
    keywords: ["简历自我评价怎么写", "个人优势怎么写", "简历个人总结范文", "自我评价避坑"],
    tldr:
      "HR 扫读简历前 6 秒常最先看顶部自我评价（个人优势）。删掉「认真负责、团队意识强」等无法证伪的形容词，改用「第 1 句岗位年限与领域 + 第 2 句最硬核的量化成绩 + 第 3 句核心工具/资质或到岗状态」三句结构，控制在 80–120 字。",
    sections: [
      {
        heading: "1. 为什么「性格形容词」型自我评价几乎无效？",
        paragraphs: [
          "「性格开朗、吃苦耐劳、抗压能力强、具备良好的沟通协作能力」出现在八成以上的求职简历里，缺乏区分度，既不会帮你在网申系统里命中任何岗位关键词，也浪费了简历最宝贵的首屏空间。",
        ],
      },
      {
        heading: "2. 三句实证公式（直接套用）",
        paragraphs: [
          "把自我评价当成整份简历的「内容摘要」，只放最值得对方继续往下读的硬信息：",
        ],
        bullets: [
          "第 1 句（身份与领域）：X 年 [目标岗位] 经验 / 2026 届 [专业] 应届生，深耕 [细分业务或行业]",
          "第 2 句（最高光量化产出）：曾主导 [代表项目]，将 [核心指标] 提升/缩短 [具体数值]",
          "第 3 句（技能与匹配度）：熟练使用 [3–4 个 JD 高频工具或证书]，可匹配 [目标业务场景]",
        ],
      },
    ],
    faqs: [
      {
        q: "如果简历一页已经排得很满，自我评价模块可以删掉吗？",
        a: "可以。若你的工作与项目经历非常扎实、篇幅紧张，与其硬塞两句空泛形容词，不如直接省略自我评价模块，把空间留给经历要点。",
      },
      {
        q: "BOSS 直聘上的「个人优势」可以和简历自我评价复用吗？",
        a: "完全可以。按上述三句实证公式写出的个人优势信息密度高，放在招聘平台首屏能显著缩短 HR 判断匹配度的时间。",
      },
    ],
    relatedLinks: [
      { href: "/tools/resume-score", label: "免费检测自我评价里的空泛形容词" },
      { href: "/guides/work-experience", label: "简历工作经历怎么写：告别流水账" },
      { href: "/guides/boss-greeting-and-email", label: "BOSS 打招呼与投递邮件正文写法" },
      { href: "/resume-examples", label: "查看 30 个岗位范文的自我评价写法" },
    ],
    ctaTitle: "粘贴你的自我评价，1 秒检查是否空洞堆词",
    ctaHref: "/tools/resume-score",
    ctaLabel: "立即免费体验体检",
  },
  {
    slug: "english-resume-guide",
    title: "外企与留学英文简历怎么写：ATS 格式、强动词表与避坑指南",
    shortTitle: "外企英文简历怎么写？",
    intent: "英文简历",
    description:
      "投递外企、跨国科技公司或海外岗位如何写好英文简历（Resume / CV）？本文梳理美式单栏格式规范、禁用中式直译词、高频强动词分类及是否放照片与年龄的合规准则。",
    keywords: ["英文简历怎么写", "外企英文简历模板", "英语简历格式规范", "英文简历动词"],
    tldr:
      "外企与海外投递的英文简历应遵循四条硬标准：选用纯黑白或极简单栏模板（ATS 兼容）、不放照片/年龄/婚姻/性别等敏感个人信息、一律省略主语 I 并用过去式强动词起句（如 Led、Built、Reduced）、量化结果用具体百分比与体量收尾，并严格控制 1 页（5 年内经验）。",
    sections: [
      {
        heading: "1. 外企英文简历的版式与信息边界",
        paragraphs: [
          "欧美及跨国企业在招聘合规上要求严格，许多国内中文简历里的常规字段在英文简历中属于减分项：",
        ],
        bullets: [
          "不要放：个人证件照、出生日期/年龄、性别、籍贯、政治面貌与婚姻状况",
          "保留：姓名（拼音或常用英文名）、城市、邮箱、手机号、LinkedIn 或 GitHub 链接",
          "模板首选：极简（Minimal）或经典单栏（Classic），全篇字体统一、不塞彩色侧边栏",
        ],
      },
      {
        heading: "2. 替换中式「Responsible for」的强动词词库",
        paragraphs: [
          "英文简历每条 Bullet Point 直接以动词开头（在职当前段用一般现在时，过往经历统一用一般过去时），避免反复出现 Responsible for / Helped with：",
        ],
        bullets: [
          "主导与搭建：Led、Architected、Spearheaded、Launched、Established",
          "优化与提效：Optimized、Streamlined、Accelerated、Reduced、Automated",
          "分析与协作：Analyzed、Collaborated with、Delivered、Negotiated、Scaled",
        ],
      },
    ],
    faqs: [
      {
        q: "Easy Resume 支持把写好的中文简历快速做成英文简历吗？",
        a: "支持。你可以直接新建或复制一份简历改写为英文（所有模块标题均可自定义为 Experience / Education / Skills）；配置个人 API 密钥后还可使用内置的中英双语翻译功能一键翻译并核对差异。",
      },
      {
        q: "英文简历里的时间格式怎么写最规范？",
        a: "推荐使用简洁统一的「MMM YYYY – MMM YYYY」或「YYYY.MM – Present」（如 Mar 2023 – Present），整份简历保持同一种写法即可。",
      },
    ],
    relatedLinks: [
      { href: "/resume-templates/minimal", label: "极简纯黑白模板（外企与英文简历首选）" },
      { href: "/tools/ats-pdf-checker", label: "免费检查英文简历 PDF 的 ATS 解析顺序" },
      { href: "/guides/ats-keywords", label: "简历关键词如何对齐目标岗位 JD" },
      { href: "/resume-examples/frontend-engineer", label: "研发类量化简历范文参考" },
    ],
    ctaTitle: "用极简纯黑白单栏模板制作外企标准英文简历",
    ctaHref: "/dashboard?template=minimal",
    ctaLabel: "使用极简模板制作",
  },
  {
    slug: "state-owned-enterprise-resume",
    title: "国企与事业单位网申简历怎么写：信息清单、排版与附件要求",
    shortTitle: "国企与事业单位网申简历指南",
    intent: "国企网申",
    description:
      "投递央企、国企、商业银行与事业单位校招或社招时，简历该包含哪些必选字段？选什么模板？何时需要导出 Word？本文整理国企网申全流程核对清单。",
    keywords: ["国企简历怎么写", "央企校招简历模板", "事业单位简历要求", "国企简历 Word"],
    tldr:
      "国企、央企、银行与事业单位筛选高度看重基本面完整与版式端正：务必写齐政治面貌、本硕完整学历时间线、英语与计算机证书、奖学金及学生干部经历；排版首选典雅（宋体）或经典单栏，配蓝/白底一寸正装证件照，并同时备好可复制文字层 PDF 与无水印 Word（.docx）。",
    sections: [
      {
        heading: "1. 国企与事业单位简历必查的六项基础信息",
        paragraphs: [
          "与互联网岗位偏向极简不同，国企首筛会按明确条件逐项核对基本面：",
        ],
        bullets: [
          "政治面貌（中共党员/预备党员/共青团员/群众）与生源地/意向工作城市",
          "本硕完整学历（不要只写最高学历而省略本科院校与起止年月）",
          "英语四六级具体分数、计算机等级证或行业资格证书（如 CPA、法考、软考）",
          "在校荣誉（国家级/校级奖学金、优秀毕业生、优秀学生干部）与科研论文/专利",
          "端正的一寸蓝底或白底证件照（着深色正装或简洁有领衬衫）",
        ],
      },
      {
        heading: "2. 排版与附件提交注意事项",
        paragraphs: [
          "避免花哨的渐变色、进度条和双栏创意排版。优先使用典雅宋体或经典单栏模板，字号清晰、段落对称。许多国企报名表需上传 Word 格式或同时贴进网申表单，建议在 Easy Resume 编辑完一份后同时免费导出 .docx 与 .pdf 备用。",
        ],
      },
    ],
    faqs: [
      {
        q: "国企网申系统里已经手工填了表格，还需要认真做附件简历吗？",
        a: "需要。业务部门面试官在面谈前通常直接打印或阅览你上传的附件简历，一份结构端正、成果清晰的附件简历会直接决定面试第一印象。",
      },
      {
        q: "国企简历里党员身份和学生工作经历重要吗？",
        a: "较为重要，尤其在党群、行政、管培生及校招综合岗位中属于明确的加分信号，建议在教育背景或荣誉模块中规范标注。",
      },
    ],
    relatedLinks: [
      { href: "/resume-examples/soe-civil-service", label: "国企 / 事业单位通用简历完整范文" },
      { href: "/resume-templates/elegant", label: "典雅宋体单栏模板（国企与高校适用）" },
      { href: "/tools/word-resume", label: "免费无水印 Word（.docx）简历导出" },
      { href: "/tools/resume-photo", label: "免费简历证件照一寸蓝/白底换底" },
    ],
    ctaTitle: "一键套用国企通用范文与典雅宋体模板",
    ctaHref: "/dashboard?example=soe-civil-service",
    ctaLabel: "载入国企通用范文",
  },
  {
    slug: "boss-greeting-and-email",
    title: "BOSS 直聘打招呼与投递邮件正文怎么写：提高 HR 已读回复率",
    shortTitle: "打招呼与投递邮件正文写法",
    intent: "投递沟通",
    description:
      "招聘软件发「你好，在吗」经常已读不回？本文提供高回复率的三段式打招呼模板与正式邮箱投递正文结构，帮你用 60 字把核心匹配点递到 HR 眼前。",
    keywords: ["BOSS直聘打招呼话术", "简历投递邮件正文", "已读不回怎么改打招呼", "求职邮件模板"],
    tldr:
      "不要只发平台默认打招呼语或空泛的「您好，我对贵司岗位很感兴趣」。把打招呼控制在 60–90 字三段式：称呼与应聘岗位 + 1 条与该 JD 最直接对应的年限和量化成绩 + 明确询问是否方便发简历，即可大幅降低 HR 筛选判断成本。",
    sections: [
      {
        heading: "1. 招聘软件高回复率三段式打招呼模板",
        paragraphs: [
          "HR 在高峰期每天收到上百条消息，默认问候语会被直接折叠忽略。改写为以下结构：",
        ],
        bullets: [
          "社招通用：您好，看到贵司在招 [岗位名]。我有 [X] 年 [细分领域] 经验，近期主导 [代表项目] 使 [核心指标] 提升 [数值]，熟悉 JD 要求的 [2 个关键技能]。简历已附，方便时请查阅。",
          "校招/实习：您好，我是 2026 届 [专业] 应届生（[学校/学历]），具备 [X] 个月相关实习/独立上线项目经历，每周可出勤 4–5 天、随时到岗，诚投贵司 [岗位名]，期待交流。",
        ],
      },
      {
        heading: "2. 邮箱投递的标准主题与正文格式",
        paragraphs: [
          "邮件主题与附件名保持一致（如「应聘前端工程师-姓名-3年经验」），正文不要留白或仅写「见附件」，简要贴上三行核心亮点与联系方式即可。",
        ],
      },
    ],
    faqs: [
      {
        q: "给不同岗位投递需要每条都从头手写打招呼语吗？",
        a: "不需要。准备好 1 份基础骨架，每次投递前只需按对方 JD 替换第 2 句里的 2 个高频关键词即可；在 Easy Resume 工作台配置个人 API 密钥后，也可根据当前简历与 JD 直接生成定制版打招呼语与投递邮件正文。",
      },
      {
        q: "打招呼后多久没回复适合礼貌跟进一次？",
        a: "建议间隔 2–3 个工作日、针对已读未回的高意向岗位礼貌补充一句与业务相关的新信息或作品链接；若仍无回应则把精力转投下一家，保持稳定投递节奏。",
      },
    ],
    relatedLinks: [
      { href: "/tools/jd-keyword-match", label: "先用免费 JD 匹配工具找出岗位最看重的 2 个关键词" },
      { href: "/guides/resume-self-evaluation", label: "简历自我评价三句实证公式" },
      { href: "/guides/resume-pdf-or-word", label: "邮箱投递附件该发 PDF 还是 Word" },
      { href: "/resume-examples", label: "30 个高频岗位完整简历范文" },
    ],
    ctaTitle: "先对齐岗位关键词，再写出高匹配投递文案",
    ctaHref: "/tools/jd-keyword-match",
    ctaLabel: "免费匹配岗位 JD",
  },
];

export function getExtraGuide(slug: string): ExtraGuideItem | undefined {
  return EXTRA_GUIDES.find((g) => g.slug === slug);
}
