// The candidate's name, taken from the resume. File names are often "resume final (2).pdf".

const SURNAMES = "王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖萧田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付傅方白邹孟熊秦邱江尹薛闫阎段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤温康施文牛樊葛邢安齐易乔伍庞颜倪庄聂章鲁岳翟殷詹申欧耿关兰焦俞左柳甘祝包宁尚符舒阮柯纪梅童凌毕单季裴霍涂成苗谷盛曲翁冉骆蓝路游辛靳管柴蒙鲍华喻祁蒲房滕屈饶解牟艾尤阳时穆农司卓古吉缪简车项连芦麦褚娄窦戚岑景党宫费卜冷晏席卫米柏宗瞿桂全佟应臧闵苟邬边卞姬师和仇栾隋商刁沙荣巫寇桑郎甄丛仲虞敖巩明佘池查麻苑迟邝封官";
const DOUBLE = "欧阳|上官|司马|诸葛|司徒|慕容|皇甫|尉迟|令狐|东方|夏侯|长孙|宇文|端木|南宫|公孙";
const HAN_NAME = new RegExp(`^(?:(?:${DOUBLE})\\p{Script=Han}{1,2}|[${SURNAMES}]\\p{Script=Han}{1,2}|\\p{Script=Han}{2,6}·\\p{Script=Han}{2,8})$`, "u");
// Words that start with a surname character but are not names.
const NOT_NAME = /简历|履历|经理|主管|总监|总裁|主任|工程|销售|助理|专员|顾问|设计|会计|出纳|财务|行政|运营|产品|项目|技术|开发|编辑|教师|老师|司机|客服|前台|文员|招聘|人事|应聘|求职|应届|毕业|本科|硕士|博士|大专|专科|学历|学校|大学|学院|中学|公司|集团|科技|信息|资料|教育|经验|经历|工作|能力|技能|证书|荣誉|评价|介绍|联系|电话|手机|邮箱|地址|现居|籍贯|汉族|民族|性别|年龄|^[全成单万]年|全国|全职|兼职|华东|华南|华北|华中|江苏|江西|安徽|金融|金牌|高级|高中|高管|资深|方案|方向|管理|成都|广州|温州|苏州|石家庄|武汉|宁波|安全|文档|最新|终稿|单位|关于|时间|城市|地区|市$|省$/;
const NOT_LATIN = /\b(resume|cv|curriculum|vitae|profile|summary|objective|experience|education|skills|contact|manager|director|engineer|sales|senior|junior|lead|head|university|college|company|ltd|inc|final|copy|new|phone|email|address|personal|information|about|work|looking|date)\b/i;

function asName(raw: string) {
  const s = raw.replace(/[（(【[].*$/, "").trim();
  // "王 小 雨" is a common way to fill the width.
  const han = s.replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han}(?:\s|$))/gu, "").replace(/[•・.]/g, "·");
  if (HAN_NAME.test(han) && !NOT_NAME.test(han)) return han;
  return /^\p{Lu}[\p{L}'’-]*\.?(?: \p{Lu}[\p{L}'’-]*\.?){1,3}$/u.test(s) && s.length <= 40 && !NOT_LATIN.test(s) ? s : "";
}
const first = (list: string[]) => { for (const x of list) { const n = asName(x); if (n) return n; } return ""; };
const squash = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s·•・.]/g, "");

/** Works without AI. Returns '' when nothing looks clearly like a name. */
export function findName(text: string, fileName = "") {
  const label = text.match(/(?:姓\s*名|(?:^|\n)\s*(?:full )?name)\s*[:：|]?\s*([^\n|,，;；:：\t]{2,40})/i)?.[1].trim() ?? "";
  const words = label.split(/\s+/);
  const named = first([label.split(/\s{2,}/)[0], ...[4, 3, 2].map((n) => words.slice(0, n).join(" ")), words[0]]);
  if (named) return named;
  const parts = fileName.replace(/\.[^.]+$/, "").split(/[\s_\-—–+|,，、.()（）【】[\]\d]+/).map((x) => x.replace(/(?:的)?(?:个人|求职)?简历.*$/, ""));
  const fromFile = first([parts.filter(Boolean).join(" "), ...parts]);
  if (fromFile && squash(text).includes(squash(fromFile))) return fromFile;
  const top = text.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 8);
  return first(top.flatMap((x) => [x, x.split(/\s{2,}|[|｜/,，\t]/)[0], x.split(/\s+/)[0]])) || fromFile;
}

/** The AI's answer counts only if it is in the resume and has the length of a name. */
export function cleanName(raw: unknown, text: string) {
  const s = String(raw ?? "").trim();
  return s.length >= 2 && s.length <= 40 && !/[\d@:：\n]/.test(s) && !NOT_NAME.test(s) && squash(text).includes(squash(s)) ? s : "";
}
