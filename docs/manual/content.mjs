// The words of the user manual, in three languages, for both versions (win = computer, mob = phone).
// [[Label]] is a button or field name: it is replaced by what the app really shows (public/js/my.js for Burmese),
// so the manual always matches the screens. The app has no Chinese screens; the Chinese part shows the English ones.

const s = (my, en, zh) => ({ my, en, zh });
const fig = (shot, caption) => ({ type: 'fig', shot, caption });
const steps = (...items) => ({ type: 'steps', items });
const tip = (text) => ({ type: 'tip', text });
const warn = (text) => ({ type: 'warn', text });
const sub = (text) => ({ type: 'sub', text });
const table = (head, rows) => ({ type: 'table', head, rows });
const mock = (name, caption) => ({ type: 'mock', name, caption });

export const SITE = 'https://kaekae-pos.onrender.com';

export const ui = {
  manual: s('အသုံးပြုသူ လက်စွဲ', 'User Manual', '使用手册'),
  edition: {
    win: s('Windows ကွန်ပျူတာ အတွက်', 'For Windows computers', 'Windows 电脑版'),
    mob: s('မိုဘိုင်းဖုန်း အတွက်', 'For mobile phones', '手机版'),
  },
  language: s('မြန်မာ', 'English', '中文'),
  contents: s('မာတိကာ', 'Contents', '目录'),
  page: s('စာမျက်နှာ', 'Page', '页'),
  owner: s('ပိုင်ရှင်သာ လုပ်နိုင်သည်', 'Owner only', '仅限店主'),
  everyone: s('ဝန်ထမ်းအားလုံး', 'All staff', '所有员工'),
  tip: s('သိထားရန်', 'Good to know', '小提示'),
  warn: s('သတိပြုရန်', 'Important', '注意'),
  demo: s(
    'ပုံများတွင် ပါသော ကုန်ပစ္စည်း၊ ဖောက်သည်နှင့် ဈေးနှုန်းများသည် နမူနာများသာ ဖြစ်သည်။',
    'The products, customers and prices in the pictures are only examples.',
    '图片中的商品、顾客和价格均为示例。',
  ),
  chineseNote: s(
    '',
    '',
    '系统界面目前只有英文和缅甸文。中文部分使用英文界面的图片，按钮名称保留英文，并附中文说明。',
  ),
  numbers: s(
    'ပုံပေါ်ရှိ နံပါတ်များသည် အောက်ပါ အဆင့်နံပါတ်များနှင့် ကိုက်ညီသည်။',
    'The numbers on each picture match the step numbers in the text.',
    '图片上的数字与文字中的步骤编号一致。',
  ),
};

export function sections(p) {
  const w = p === 'win';
  const C = w ? 'Click' : 'Tap';
  const c = w ? 'click' : 'tap';
  const checkout = w ? '[[Checkout & print]]' : '[[Checkout]]';
  const checkoutZh = w ? '（结账并打印）' : '（结账）';

  return [
    // ---------------------------------------------------------------- 1
    {
      id: 'login',
      title: s('စတင်အသုံးပြုခြင်းနှင့် အကောင့်ဝင်ခြင်း', 'Getting started and logging in', '开始使用与登录'),
      intro: s(
        `ဤ POS သည် ဝဘ်ဆိုက်ဖြစ်သောကြောင့် ဘာမှ ထည့်သွင်းရန် မလိုပါ။ အင်တာနက်နှင့် ${w ? 'Chrome (သို့) Edge' : 'Chrome (သို့) Safari'} ဘရောက်ဇာသာ လိုအပ်သည်။`,
        `The POS is a website, so there is nothing to install. You only need the internet and ${w ? 'Chrome or Edge' : 'Chrome or Safari'}.`,
        `本系统是一个网站，无需安装。只需要网络和${w ? ' Chrome 或 Edge ' : ' Chrome 或 Safari '}浏览器。`,
      ),
      blocks: [
        fig('login', s('အကောင့်ဝင်သည့် စာမျက်နှာ', 'The login page', '登录页面')),
        steps(
          s(`ဘရောက်ဇာကိုဖွင့်ပြီး {site} သို့ သွားပါ။`, `Open your browser and go to {site}`, `打开浏览器，进入 {site}`),
          s('ဘာသာစကား ရွေးပါ — English (သို့) မြန်မာ။', 'Choose the language: English or မြန်မာ (Burmese).', '选择语言：English（英文）或 မြန်မာ（缅甸文）。'),
          s('[[Username]] ထည့်ပါ။', 'Type your [[Username]].', '输入 [[Username]]（用户名）。'),
          s('[[Password]] ထည့်ပါ။', 'Type your [[Password]].', '输入 [[Password]]（密码）。'),
          s('[[Log in]] ကို နှိပ်ပါ။', `${C} [[Log in]].`, '点击 [[Log in]]（登录）。'),
        ),
        tip(
          s(
            'အသုံးပြုသူအမည်နှင့် စကားဝှက်ကို ဆိုင်ပိုင်ရှင်ထံမှ ရယူပါ။ အရောင်းတိုင်းတွင် ရောင်းသူအမည် မှတ်တမ်းတင်ထားသောကြောင့် ကိုယ့်အကောင့်ကိုသာ သုံးပါ။',
            'The shop owner gives you your username and password. Every sale records who made it, so always use your own account.',
            '用户名和密码由店主提供。每笔销售都会记录经手人，请只使用自己的账号。',
          ),
        ),
        tip(
          s(
            'အချိန်အတော်ကြာ မသုံးထားလျှင် ပထမဆုံးဖွင့်ချိန်တွင် 1 မိနစ်ခန့် ကြာနိုင်သည်။ ခဏစောင့်ပါ။',
            'If nobody has used the site for a while, the first page can take about a minute to open. Please wait.',
            '如果网站有一段时间没人使用，第一次打开可能需要约 1 分钟，请耐心等待。',
          ),
        ),
        w
          ? tip(
              s(
                'နောက်တစ်ကြိမ် လွယ်ကူစွာဖွင့်ရန် ကီးဘုတ်တွင် Ctrl + D နှိပ်ပြီး ဝဘ်ဆိုက်ကို Bookmark (Favorite) မှတ်ထားပါ။',
                'To open it quickly next time, press Ctrl + D on the keyboard to save the site as a bookmark (favorite).',
                '想下次快速打开，可按键盘 Ctrl + D 将网站加入书签（收藏夹）。',
              ),
            )
          : { type: 'none' },
        ...(w
          ? []
          : [
              sub(s('ဖုန်းမျက်နှာပြင်တွင် အိုင်ကွန်ထည့်ရန်', 'Put the app on your home screen', '添加到手机主屏幕')),
              mock('home', s('ကဲကဲ POS အိုင်ကွန်', 'The ကဲကဲ POS icon', 'ကဲကဲ POS 图标')),
              steps(
                s(
                  'Android (Chrome): ညာဘက်အပေါ်ရှိ ⋮ ကိုနှိပ်ပြီး Add to Home screen ကို ရွေးပါ။',
                  'Android (Chrome): tap ⋮ at the top right, then choose Add to Home screen.',
                  'Android（Chrome）：点击右上角 ⋮，选择“添加到主屏幕”（Add to Home screen）。',
                ),
                s(
                  'iPhone (Safari): Share ခလုတ်ကိုနှိပ်ပြီး Add to Home Screen ကို ရွေးပါ။',
                  'iPhone (Safari): tap the Share button, then choose Add to Home Screen.',
                  'iPhone（Safari）：点击分享按钮，选择“添加到主屏幕”（Add to Home Screen）。',
                ),
                s(
                  'နောက်တစ်ကြိမ်တွင် ဤအိုင်ကွန်ကိုနှိပ်၍ ဖွင့်ပါ။',
                  'Next time, open the POS by tapping this icon.',
                  '以后点击这个图标即可打开系统。',
                ),
              ),
            ]),
      ],
    },

    // ---------------------------------------------------------------- 2
    {
      id: 'pages',
      title: s('စာမျက်နှာများ မိတ်ဆက်', 'What each page does', '各页面介绍'),
      intro: s(
        `မီနူးသည် မျက်နှာပြင်၏ ${w ? 'အပေါ်ဘက်' : 'အောက်ဘက်'}တွင် အမြဲရှိသည်။`,
        `The menu is always at the ${w ? 'top' : 'bottom'} of the screen.`,
        `菜单始终显示在屏幕${w ? '顶部' : '底部'}。`,
      ),
      blocks: [
        fig('home', s('ပင်မစာမျက်နှာနှင့် မီနူး', 'The main page and the menu', '主页面与菜单')),
        table(
          [s('ခလုတ်', 'Button', '按钮'), s('ဘာလုပ်ရန်', 'What it is for', '用途')],
          [
            [s('1 [[New sale]]', '1 [[New sale]]', '1 [[New sale]]（新销售）'), s('ပစ္စည်းရောင်းပြီး ဘောက်ချာထုတ်ရန်', 'Sell products and make a receipt', '销售商品并开收据')],
            [s('2 [[Products]]', '2 [[Products]]', '2 [[Products]]（商品）'), s('ကုန်ပစ္စည်း၊ ဈေးနှုန်းနှင့် လက်ကျန် စီမံရန် (ပိုင်ရှင်သာ)', 'Manage products, prices and stock (owner only)', '管理商品、价格和库存（仅限店主）')],
            [s('3 [[Transactions]]', '3 [[Transactions]]', '3 [[Transactions]]（交易记录）'), s('ယခင်အရောင်းများရှာရန်၊ ဘောက်ချာပြန်ထုတ်ရန်၊ အကြွေးငွေလက်ခံရန်', 'Find past sales, reprint receipts, receive credit payments', '查找以往销售、重印收据、收取欠款')],
            [s('4 [[Staff]]', '4 [[Staff]]', '4 [[Staff]]（员工）'), s('ဝန်ထမ်းအကောင့်များ စီမံရန် (ပိုင်ရှင်သာ)', 'Manage staff accounts (owner only)', '管理员工账号（仅限店主）')],
            [s('5 English | မြန်မာ', '5 English | မြန်မာ', '5 English | မြန်မာ'), s('ဘာသာစကား ပြောင်းရန်။ ဘောက်ချာလည်း လိုက်ပြောင်းသည်', 'Change the language. Receipts change too', '切换语言，收据语言也会随之改变')],
            [s('6 [[Log out]]', '6 [[Log out]]', '6 [[Log out]]（退出）'), s('အလုပ်ပြီးလျှင် အကောင့်မှ ထွက်ရန်', 'Leave your account when you finish work', '下班时退出账号')],
          ],
        ),
        sub(s('ဘယ်သူက ဘာလုပ်နိုင်သလဲ', 'Who can do what', '权限说明')),
        table(
          [s('လုပ်ဆောင်ချက်', 'Action', '操作'), s('[[Cashier]]', '[[Cashier]]', '[[Cashier]]（收银员）'), s('[[Owner]]', '[[Owner]]', '[[Owner]]（店主）')],
          [
            [s('ရောင်းချခြင်း၊ ဘောက်ချာထုတ်ခြင်း၊ မျှဝေခြင်း', 'Sell, print and share receipts', '销售、打印和分享收据'), '✓', '✓'],
            [s('အကြွေးငွေ လက်ခံ မှတ်တမ်းတင်ခြင်း', 'Record credit payments', '登记欠款付款'), '✓', '✓'],
            [s('အရောင်းမှတ်တမ်းကြည့်ခြင်း၊ Excel ထုတ်ခြင်း', 'See transactions, export to Excel', '查看交易、导出 Excel'), '✓', '✓'],
            [s('အရောင်း ပြင်ခြင်း၊ ပယ်ဖျက်ခြင်း', 'Edit or cancel a transaction', '修改或取消交易'), '–', '✓'],
            [s('ကုန်ပစ္စည်း၊ လက်ကျန်၊ ဝန်ထမ်း စီမံခြင်း', 'Manage products, stock and staff', '管理商品、库存和员工'), '–', '✓'],
          ],
        ),
      ],
    },

    // ---------------------------------------------------------------- 3
    {
      id: 'sale',
      title: s('အရောင်း မှတ်တမ်းတင်ခြင်း', 'Record a sale', '登记一笔销售'),
      intro: s(
        '[[New sale]] စာမျက်နှာတွင် လုပ်ပါ။ စုစုပေါင်းကို အလိုအလျောက် တွက်ပေးပြီး လက်ကျန်ကိုလည်း အလိုအလျောက် နုတ်ပေးသည်။',
        'Use the [[New sale]] page. The total is calculated and the stock is reduced for you.',
        '在 [[New sale]]（新销售）页面操作。系统会自动计算总额并扣减库存。',
      ),
      blocks: w
        ? [
            fig('sale', s('အရောင်းသစ် စာမျက်နှာ — ဘယ်ဘက်တွင် ကုန်ပစ္စည်း၊ ညာဘက်တွင် အော်ဒါ', 'New sale: products on the left, the order on the right', '新销售页面：左边是商品，右边是订单')),
            steps(
              s('ကုန်ပစ္စည်းအမည် (သို့) SKU ကို ရိုက်ရှာပါ။ ဘားကုဒ်စကင်နာရှိလျှင် ဤနေရာတွင် စကင်ဖတ်ပါ။', 'Search by product name or SKU. If you have a barcode scanner, scan into this box.', '输入商品名称或 SKU 搜索。如有条码扫描器，可在此框中扫描。'),
              s('ကုန်ပစ္စည်းကို နှိပ်ပါ။ တစ်ချက်နှိပ်တိုင်း 1 ခု တိုးသည်။', 'Click the product. Each click adds one more.', '点击商品，每点一次增加 1 件。'),
              s('အရေအတွက်ကို − နှင့် + ဖြင့် ပြင်ပါ။ မလိုလျှင် [[Remove]] ကို နှိပ်ပါ။', 'Change the quantity with − and +, or click [[Remove]].', '用 − 和 + 调整数量，不需要时点击 [[Remove]]（移除）。'),
              s('[[Amount paid (Ks)]] ကို စစ်ပါ။ ငွေအပြည့် အလိုအလျောက် ဖြည့်ထားပြီးဖြစ်သည်။', 'Check [[Amount paid (Ks)]]. It is already filled with the full total.', '检查 [[Amount paid (Ks)]]（实付金额），系统已自动填入全额。'),
              s('[[Checkout & print]] ကို နှိပ်ပါ။ အရောင်းကို သိမ်းပြီး ဘောက်ချာ ပေါ်လာမည်။', 'Click [[Checkout & print]]. The sale is saved and the receipt opens.', '点击 [[Checkout & print]]（结账并打印）。销售已保存，并自动打开收据。'),
            ),
            tip(s('အော်ဒါတစ်ခုလုံး ဖျက်လိုလျှင် [[Clear]] ကို နှိပ်ပါ။ မှိန်နေသော ကုန်ပစ္စည်းများသည် ပစ္စည်းကုန်နေသဖြင့် ရောင်း၍မရပါ။', 'To empty the whole order, click [[Clear]]. Grey products are out of stock and cannot be sold.', '要清空整个订单，点击 [[Clear]]（清空）。灰色的商品表示缺货，无法销售。')),
            warn(s('[[Amount paid (Ks)]] တွင် ဆိုင်ရရှိသည့်ငွေကိုသာ ထည့်ပါ။ ဥပမာ — စုစုပေါင်း 18,000 ကျပ်အတွက် 20,000 ကျပ် ပေးလျှင် 18,000 ဟု ထည့်ပါ။', 'In [[Amount paid (Ks)]], enter what the shop keeps. Example: the total is 18,000 and the customer hands over 20,000: enter 18,000.', '[[Amount paid (Ks)]] 请填写店里实际收下的金额。例如总额 18,000，顾客给 20,000，应填 18,000。')),
          ]
        : [
            fig('sale', s('ကုန်ပစ္စည်း ရွေးခြင်း', 'Choosing products', '选择商品')),
            steps(
              s('ကုန်ပစ္စည်းအမည် (သို့) SKU ကို ရိုက်ရှာပါ။', 'Search by product name or SKU.', '输入商品名称或 SKU 搜索。'),
              s('ကုန်ပစ္စည်းကို နှိပ်ပါ။ တစ်ချက်နှိပ်တိုင်း 1 ခု တိုးပြီး အရေအတွက်ကို အဝိုင်းထဲတွင် ပြသည်။', 'Tap the product. Each tap adds one, and the circle shows how many.', '点击商品，每点一次增加 1 件，圆圈内显示数量。'),
              s('အောက်ရှိ [[View order]] ဘားကို နှိပ်ပါ။', 'Tap the [[View order]] bar at the bottom.', '点击底部的 [[View order]]（查看订单）。'),
            ),
            fig('order', s('အော်ဒါ စစ်ဆေးခြင်း', 'Checking the order', '核对订单')),
            {
              type: 'steps',
              start: 4,
              items: [
                s('အရေအတွက်ကို − နှင့် + ဖြင့် ပြင်ပါ။ မလိုလျှင် [[Remove]] ကို နှိပ်ပါ။', 'Change the quantity with − and +, or tap [[Remove]].', '用 − 和 + 调整数量，不需要时点击 [[Remove]]（移除）。'),
                s('[[Amount paid (Ks)]] ကို စစ်ပါ။ ငွေအပြည့် အလိုအလျောက် ဖြည့်ထားပြီးဖြစ်သည်။', 'Check [[Amount paid (Ks)]]. It is already filled with the full total.', '检查 [[Amount paid (Ks)]]（实付金额），系统已自动填入全额。'),
                s('[[Checkout]] ကို နှိပ်ပါ။ အရောင်းကို သိမ်းပြီး ဘောက်ချာ ပေါ်လာမည်။', 'Tap [[Checkout]]. The sale is saved and the receipt opens.', '点击 [[Checkout]]（结账）。销售已保存，并自动打开收据。'),
              ],
            },
            tip(s('ကုန်ပစ္စည်း ထပ်ထည့်လိုလျှင် [[Close]] (သို့) ဖုန်း၏ Back ကို နှိပ်ပါ။ အော်ဒါ မပျောက်ပါ။', 'To add more products, tap [[Close]] or the phone’s Back button. The order is kept.', '要继续添加商品，点击 [[Close]]（关闭）或手机返回键，订单不会丢失。')),
            warn(s('[[Amount paid (Ks)]] တွင် ဆိုင်ရရှိသည့်ငွေကိုသာ ထည့်ပါ။ ဥပမာ — စုစုပေါင်း 18,000 ကျပ်အတွက် 20,000 ကျပ် ပေးလျှင် 18,000 ဟု ထည့်ပါ။', 'In [[Amount paid (Ks)]], enter what the shop keeps. Example: the total is 18,000 and the customer hands over 20,000: enter 18,000.', '[[Amount paid (Ks)]] 请填写店里实际收下的金额。例如总额 18,000，顾客给 20,000，应填 18,000。')),
          ],
    },

    // ---------------------------------------------------------------- 4
    {
      id: 'credit',
      title: s('အကြွေးဖြင့် ရောင်းခြင်း', 'Sell on credit', '赊账销售'),
      intro: s(
        'ဖောက်သည်က ငွေအပြည့်မပေးသေးလျှင် ကျန်ငွေကို အကြွေးအဖြစ် မှတ်တမ်းတင်ပါ။',
        'When a customer does not pay in full, the rest is recorded as credit.',
        '顾客没有付清全款时，剩余金额会记为欠款。',
      ),
      blocks: [
        fig('credit', s('အကြွေးကျန်သော အော်ဒါ', 'An order with credit', '有欠款的订单')),
        steps(
          s(`ကုန်ပစ္စည်းများကို ပုံမှန်အတိုင်း ထည့်ပါ${w ? '' : '။ ပြီးလျှင် [[View order]] ကို နှိပ်ပါ'}။`, `Add the products as usual${w ? '' : ', then tap [[View order]]'}.`, `照常添加商品${w ? '' : '，然后点击 [[View order]]（查看订单）'}。`),
          s('[[Customer name]] ထည့်ပါ။ အကြွေးရောင်းလျှင် မဖြစ်မနေ ထည့်ရမည်။', 'Enter the [[Customer name]]. It is required for credit.', '填写 [[Customer name]]（顾客姓名），赊账时必填。'),
          s('[[Amount paid (Ks)]] တွင် ယခုရရှိသည့်ငွေကို ထည့်ပါ။ လုံးဝမပေးသေးလျှင် 0 ထည့်ပါ။', 'In [[Amount paid (Ks)]], enter the money received now. Enter 0 if nothing was paid.', '在 [[Amount paid (Ks)]] 填写现在收到的金额，未付款则填 0。'),
          s('[[Credit (still owed)]] ကို စစ်ပါ။', 'Check [[Credit (still owed)]].', '核对 [[Credit (still owed)]]（尚欠金额）。'),
          s(`${checkout} ကို နှိပ်ပါ။ ဘောက်ချာတွင် ပေးငွေနှင့် ကျန်ငွေ ပါလာမည်။`, `${C} ${checkout}. The receipt shows the paid amount and the balance due.`, `点击 ${checkout}${checkoutZh}。收据上会显示已付和未付金额。`),
        ),
        warn(
          s(
            'ဖောက်သည်တစ်ဦးကို အမည်တစ်မျိုးတည်းဖြင့် အမြဲရေးပါ။ အမည်ကွဲလျှင် အကြွေးစာရင်း ကွဲသွားမည်။ ရိုက်နေစဉ် ပေါ်လာသော ယခင်အမည်များမှ ရွေးနိုင်သည်။',
            'Always write a customer’s name the same way. Different spellings are counted as different customers. You can pick earlier names from the list that appears as you type.',
            '同一位顾客请始终使用相同的写法，写法不同会被当作不同顾客。输入时可从出现的列表中选择以前的名字。',
          ),
        ),
      ],
    },

    // ---------------------------------------------------------------- 5
    {
      id: 'receipt',
      title: w ? s('ဘောက်ချာ ပရင့်ထုတ်ခြင်း', 'Print the receipt', '打印收据') : s('ဘောက်ချာ ပို့ခြင်းနှင့် ပရင့်ထုတ်ခြင်း', 'Share or print the receipt', '分享或打印收据'),
      intro: w
        ? s('ရောင်းပြီးသည်နှင့် ဘောက်ချာနှင့် ပရင့်ဝင်းဒိုး အလိုအလျောက် ပေါ်လာမည်။', 'After checkout, the receipt and the print window open by themselves.', '结账后，收据和打印窗口会自动打开。')
        : s('ရောင်းပြီးသည်နှင့် ဘောက်ချာ ပေါ်လာမည်။ ဖောက်သည်ထံ PDF ဖိုင်အဖြစ် ပို့နိုင်သည်။', 'After checkout, the receipt opens. You can send it to the customer as a PDF.', '结账后会自动打开收据，可以将 PDF 发送给顾客。'),
      blocks: w
        ? [
            mock('print', s('ပရင့်ဝင်းဒိုး (ပုံကြမ်း — ဘရောက်ဇာအလိုက် အနည်းငယ် ကွာနိုင်သည်)', 'The print window (drawing; yours may look a little different)', '打印窗口（示意图，不同浏览器略有差别）')),
            steps(
              s('ပရင်တာကို ရွေးပါ။', 'Choose your printer.', '选择打印机。'),
              s('စက္ကူအရွယ်အစား ရွေးပါ — 80mm (သို့) 58mm ဘောက်ချာစက္ကူ၊ ရိုးရိုးပရင်တာဆိုလျှင် A4။', 'Choose the paper size: 80mm or 58mm for a receipt printer, or A4 for a normal printer.', '选择纸张：小票打印机选 80mm 或 58mm，普通打印机选 A4。'),
              s('Print ကို နှိပ်ပါ။', 'Click Print.', '点击 Print（打印）。'),
            ),
            tip(s('Cancel နှိပ်လိုက်လျှင်လည်း အရောင်းကို သိမ်းပြီးဖြစ်သည်။ ဘောက်ချာကို နောက်မှ ပြန်ထုတ်နိုင်သည်။', 'If you click Cancel, the sale is still saved. You can print the receipt later.', '即使点击 Cancel（取消），销售也已保存，之后仍可打印收据。')),
            sub(s('ဘောက်ချာ စာမျက်နှာရှိ ခလုတ်များ', 'Buttons on the receipt page', '收据页面的按钮')),
            fig('receipt', s('ဘောက်ချာ စာမျက်နှာ', 'The receipt page', '收据页面')),
            steps(
              s('[[New sale]] — နောက်ဖောက်သည်အတွက် ရောင်းရန်။', '[[New sale]]: serve the next customer.', '[[New sale]]（新销售）：接待下一位顾客。'),
              s('[[Print]] — ဘောက်ချာ ထပ်ထုတ်ရန်။', '[[Print]]: print the receipt again.', '[[Print]]（打印）：再次打印收据。'),
              s('[[Share]] — PDF ဖိုင်အဖြစ် ပို့ရန် (သို့) သိမ်းရန်။', '[[Share]]: send or save the receipt as a PDF.', '[[Share]]（分享）：以 PDF 发送或保存收据。'),
              s('[[Transactions]] — အရောင်းမှတ်တမ်းသို့ သွားရန်။', '[[Transactions]]: go to the list of past sales.', '[[Transactions]]（交易记录）：查看以往销售。'),
            ),
          ]
        : [
            fig('receipt', s('ဘောက်ချာ စာမျက်နှာ', 'The receipt page', '收据页面')),
            steps(
              s('[[Share]] — ဖောက်သည်ထံ PDF ပို့ရန်။', '[[Share]]: send the PDF to the customer.', '[[Share]]（分享）：将 PDF 发送给顾客。'),
              s('[[New sale]] — နောက်ဖောက်သည်အတွက် ရောင်းရန်။', '[[New sale]]: serve the next customer.', '[[New sale]]（新销售）：接待下一位顾客。'),
              s('[[Print]] — ဖုန်းနှင့်ချိတ်ထားသော ပရင်တာဖြင့် ထုတ်ရန်။', '[[Print]]: print on a printer connected to the phone.', '[[Print]]（打印）：用已连接手机的打印机打印。'),
              s('[[Transactions]] — အရောင်းမှတ်တမ်းသို့ သွားရန်။', '[[Transactions]]: go to the list of past sales.', '[[Transactions]]（交易记录）：查看以往销售。'),
            ),
            sub(s('Viber၊ WeChat စသည်ဖြင့် ပို့ခြင်း', 'Send by Viber, WeChat and others', '通过 Viber、微信等发送')),
            mock('share', s('မျှဝေရန် မီနူး (ပုံကြမ်း — ဖုန်းအလိုက် ကွာနိုင်သည်)', 'The share menu (drawing; each phone looks different)', '分享菜单（示意图，不同手机有所不同）')),
            steps(
              s('[[Share]] ကို နှိပ်ပါ။', 'Tap [[Share]].', '点击 [[Share]]（分享）。'),
              s('အက်ပ်ကို ရွေးပါ။ သင့်ဖုန်းတွင် ရှိသောအက်ပ်များသာ ပေါ်မည်။', 'Choose an app. Only apps on your phone are shown.', '选择应用，只会显示手机上已安装的应用。'),
              s('ဖောက်သည်ကို ရွေးပြီး ပို့ပါ။', 'Choose the customer and send.', '选择顾客并发送。'),
            ),
            tip(s('မျှဝေရန်မီနူး မပေါ်လျှင် PDF ကို ဖုန်းထဲသို့ ဒေါင်းလုဒ်လုပ်ပေးမည်။ ထိုဖိုင်ကို Viber (သို့) WeChat တွင် တွဲပို့ပါ။', 'If no share menu opens, the PDF is downloaded to your phone. Attach that file in Viber or WeChat.', '如果没有出现分享菜单，PDF 会下载到手机，再在 Viber 或微信中作为文件发送。')),
            sub(s('စက္ကူဖြင့် ပရင့်ထုတ်ခြင်း', 'Print on paper', '打印纸质收据')),
            steps(
              s('[[Print]] ကို နှိပ်ပါ။', 'Tap [[Print]].', '点击 [[Print]]（打印）。'),
              s('ပရင်တာကို ရွေးပြီး ပရင့်ထုတ်ပါ။', 'Choose the printer, then print.', '选择打印机并打印。'),
            ),
            tip(s('ဖုန်းတွင် ပရင်တာ ချိတ်မထားလျှင် ဆိုင်ကွန်ပျူတာမှ ထုတ်ပါ — [[Transactions]] တွင် ထိုအရောင်းကို ဖွင့်ပြီး [[View receipt]] → [[Print]]။', 'No printer on the phone? Use the shop computer: open the same sale in [[Transactions]], then [[View receipt]] → [[Print]].', '手机没有连接打印机时，可用店里的电脑：在 [[Transactions]] 打开该笔销售，再点击 [[View receipt]] → [[Print]]。')),
          ],
    },

    // ---------------------------------------------------------------- 6
    {
      id: 'find',
      title: s('အရောင်းမှတ်တမ်း ရှာခြင်း', 'Find past transactions', '查找交易记录'),
      intro: s(
        '[[Transactions]] စာမျက်နှာသည် အစတွင် ယနေ့အရောင်းကို ပြသည်။',
        'The [[Transactions]] page starts with today’s sales.',
        '[[Transactions]]（交易记录）页面默认显示今天的销售。',
      ),
      blocks: w
        ? [
            fig('sales', s('အရောင်းမှတ်တမ်း စာမျက်နှာ', 'The Transactions page', '交易记录页面')),
            steps(
              s('[[From]] နှင့် [[To]] တွင် ရက်စွဲ ရွေးပါ။', 'Choose the dates in [[From]] and [[To]].', '在 [[From]]（从）和 [[To]]（到）选择日期。'),
              s('(သို့) [[Today]]၊ [[This month]]၊ [[Last month]] ကို နှိပ်ပါ။', 'Or click [[Today]], [[This month]] or [[Last month]].', '或点击 [[Today]]（今天）、[[This month]]（本月）、[[Last month]]（上月）。'),
              s('[[Only with credit]] — အကြွေးကျန်သော အရောင်းများသာ ပြရန်။ [[Show cancelled]] — ပယ်ဖျက်ထားသည်များပါ ပြရန်။', '[[Only with credit]] shows only unpaid sales. [[Show cancelled]] also shows cancelled ones.', '[[Only with credit]] 只显示有欠款的销售；[[Show cancelled]] 同时显示已取消的销售。'),
              s('ကော်လံခေါင်းစဉ်ကို နှိပ်၍ အစဉ်လိုက် စီပါ။ ထပ်နှိပ်လျှင် ပြောင်းပြန် စီသည်။', 'Click a column heading to sort. Click again to reverse the order.', '点击列标题排序，再次点击则反向排序。'),
              s('[[Open]] — အရောင်းတစ်ခုကို အသေးစိတ် ကြည့်ရန်။', '[[Open]] shows the details of one sale.', '[[Open]]（打开）查看某笔销售的详情。'),
              s('[[Export to Excel]] — ပြထားသောစာရင်းကို Excel ဖိုင်အဖြစ် သိမ်းရန်။', '[[Export to Excel]] saves the list as an Excel file.', '[[Export to Excel]] 将列表保存为 Excel 文件。'),
            ),
          ]
        : [
            fig('sales', s('အရောင်းမှတ်တမ်း စာမျက်နှာ', 'The Transactions page', '交易记录页面')),
            steps(
              s('[[Today]]၊ [[This month]] (သို့) [[Last month]] ကို နှိပ်ပါ။', 'Tap [[Today]], [[This month]] or [[Last month]].', '点击 [[Today]]（今天）、[[This month]]（本月）或 [[Last month]]（上月）。'),
              s('အခြားရက်စွဲများအတွက် [[Filters]] ကို နှိပ်ပါ။', 'For other dates, tap [[Filters]].', '要选择其他日期，点击 [[Filters]]（筛选）。'),
              s('[[Sort by]] တွင် စီလိုသည့်ပုံစံ ရွေးပါ။', 'Choose the order in [[Sort by]].', '在 [[Sort by]]（排序）选择排列方式。'),
              s('အရောင်းကတ်ကို နှိပ်၍ အသေးစိတ် ကြည့်ပါ။', 'Tap a sale to see its details.', '点击某笔销售查看详情。'),
            ),
            fig('filters', s('[[Filters]] ဖွင့်ထားပုံ', '[[Filters]] opened', '打开 [[Filters]]（筛选）后')),
            {
              type: 'steps',
              start: 5,
              items: [
                s('[[From]] နှင့် [[To]] တွင် ရက်စွဲ ရွေးပါ။', 'Choose the dates in [[From]] and [[To]].', '在 [[From]]（从）和 [[To]]（到）选择日期。'),
                s('[[Only with credit]] — အကြွေးကျန်သည်များသာ။ [[Show cancelled]] — ပယ်ဖျက်ထားသည်များပါ ပြရန်။', '[[Only with credit]] shows only unpaid sales. [[Show cancelled]] also shows cancelled ones.', '[[Only with credit]] 只显示有欠款的销售；[[Show cancelled]] 同时显示已取消的销售。'),
                s('[[Export to Excel]] — စာရင်းကို Excel ဖိုင်အဖြစ် သိမ်းရန်။', '[[Export to Excel]] saves the list as an Excel file.', '[[Export to Excel]] 将列表保存为 Excel 文件。'),
              ],
            },
          ],
    },

    // ---------------------------------------------------------------- 7
    {
      id: 'reprint',
      title: s('ယခင်ဘောက်ချာ ပြန်ထုတ်ခြင်း', 'Print an old receipt again', '重新打印以往的收据'),
      intro: s(
        'ဘောက်ချာပျောက်သွားလျှင် (သို့) မထုတ်ခဲ့ရလျှင် အချိန်မရွေး ပြန်ထုတ်နိုင်သည်။',
        'You can print any past receipt again, at any time.',
        '任何以往的收据都可以随时重新打印。',
      ),
      blocks: [
        fig('transaction', s('အရောင်းတစ်ခု၏ အသေးစိတ်', 'The details of one transaction', '某笔交易的详情')),
        steps(
          s(`[[Transactions]] တွင် အရောင်းကိုရှာပြီး ${w ? '[[Open]] ကို' : 'ထိုကတ်ကို'} နှိပ်ပါ။`, `Find the sale in [[Transactions]] and ${c} ${w ? '[[Open]]' : 'it'}.`, `在 [[Transactions]] 中找到该笔销售，${w ? '点击 [[Open]]（打开）' : '点击打开'}。`),
          s('[[View receipt]] ကို နှိပ်ပါ။', `${C} [[View receipt]].`, '点击 [[View receipt]]（查看收据）。'),
          w
            ? s('[[Print]] (သို့) [[Share]] ကို နှိပ်ပါ။', 'Click [[Print]] or [[Share]].', '点击 [[Print]]（打印）或 [[Share]]（分享）。')
            : s('[[Share]] (သို့) [[Print]] ကို နှိပ်ပါ။', 'Tap [[Share]] or [[Print]].', '点击 [[Share]]（分享）或 [[Print]]（打印）。'),
        ),
        tip(
          s(
            'ဤစာမျက်နှာတွင် ရက်စွဲ၊ ဖောက်သည်၊ ရောင်းသူ၊ ပစ္စည်းစာရင်းနှင့် ငွေပေးချေမှုအားလုံးကို တွေ့နိုင်သည်။',
            'This page shows the date, customer, cashier, items and every payment for the sale.',
            '此页面显示该笔销售的日期、顾客、经手人、商品和所有付款记录。',
          ),
        ),
      ],
    },

    // ---------------------------------------------------------------- 8
    {
      id: 'payment',
      title: s('အကြွေးငွေ လက်ခံခြင်း', 'Receive a credit payment', '收取欠款'),
      intro: s(
        'ဖောက်သည်က အကြွေးလာဆပ်လျှင် မူလအရောင်းတွင် မှတ်တမ်းတင်ပါ။ အရောင်းသစ် မလုပ်ပါနှင့်။',
        'When a customer pays back credit, record it on the original sale. Do not make a new sale.',
        '顾客还款时，请登记在原来的销售上，不要新建销售。',
      ),
      blocks: [
        fig('payment', s('ငွေပေးချေမှုများ အပိုင်း', 'The Payments part of a transaction', '交易中的付款部分')),
        steps(
          s(
            `[[Transactions]] တွင် ${w ? '' : '[[Filters]] ကိုဖွင့်ပြီး '}[[Only with credit]] ကို အမှန်ခြစ်ပါ။ ဖောက်သည်၏ အရောင်းကို ဖွင့်ပါ။`,
            `In [[Transactions]], ${w ? '' : 'open [[Filters]] and '}tick [[Only with credit]]. Open the customer’s sale.`,
            `在 [[Transactions]] 中${w ? '' : '打开 [[Filters]]（筛选），'}勾选 [[Only with credit]]（仅欠款），打开该顾客的销售。`,
          ),
          s('[[Amount received (Ks)]] တွင် ရရှိငွေကို ထည့်ပါ။ ကျန်ငွေအပြည့် ဖြည့်ထားပြီးဖြစ်သည်။', 'Enter the [[Amount received (Ks)]]. The full amount owed is already filled in.', '填写 [[Amount received (Ks)]]（收到金额），系统已填入全部欠款。'),
          s('[[Date]] တွင် ငွေရသည့်ရက်ကို စစ်ပါ။', 'Check the [[Date]] the money was received.', '核对收款 [[Date]]（日期）。'),
          s('[[Record payment]] ကို နှိပ်ပါ။', `${C} [[Record payment]].`, '点击 [[Record payment]]（登记付款）。'),
        ),
        tip(
          s(
            'တစ်စိတ်တစ်ပိုင်းစီ ခွဲဆပ်နိုင်သည်။ အကုန်ဆပ်ပြီးလျှင် အမှတ်အသားသည် [[Credit]] မှ [[Paid]] သို့ ပြောင်းသွားမည်။ မှားမှတ်မိလျှင် ပိုင်ရှင်က [[Remove]] ဖြင့် ဖယ်နိုင်သည်။',
            'Customers can pay in parts. When everything is paid, the label changes from [[Credit]] to [[Paid]]. The owner can [[Remove]] a payment entered by mistake.',
            '顾客可以分多次还款。全部付清后，标签会从 [[Credit]]（欠款）变为 [[Paid]]（已付）。如登记有误，店主可用 [[Remove]] 删除该付款。',
          ),
        ),
      ],
    },

    // ---------------------------------------------------------------- 9
    {
      id: 'monthend',
      title: s('လကုန် အကြွေးစာရင်း', 'Month-end credit list', '月末欠款清单'),
      intro: s(
        'လကုန်ရက်တွင် ဖောက်သည်တစ်ဦးချင်း အကြွေးမည်မျှ ကျန်သည်ကို ကြည့်ပါ။ [[Transactions]] စာမျက်နှာ၏ အောက်ဆုံးတွင် ရှိသည်။',
        'See how much each customer owed on the last day of a month. It is at the bottom of the [[Transactions]] page.',
        '查看每位顾客在月末最后一天的欠款金额。位于 [[Transactions]] 页面底部。',
      ),
      blocks: [
        fig('monthend', s('လကုန် အကြွေးစာရင်း', 'The month-end credit list', '月末欠款清单')),
        steps(
          w
            ? s('[[Transactions]] စာမျက်နှာ၏ အောက်ဆုံးသို့ ဆင်းပါ။', 'Scroll to the bottom of [[Transactions]].', '滚动到 [[Transactions]] 页面底部。')
            : s('[[Transactions]] တွင် [[Month-end credit]] ကို နှိပ်ပါ။', 'In [[Transactions]], tap [[Month-end credit]].', '在 [[Transactions]] 中点击 [[Month-end credit]]（月末欠款）。'),
          s('[[Month]] တွင် လကို ရွေးပါ။', 'Choose the [[Month]].', '选择 [[Month]]（月份）。'),
          s('[[Total owed]] တွင် အကြွေးစုစုပေါင်းကို ကြည့်ပါ။', 'See the [[Total owed]].', '查看 [[Total owed]]（欠款总额）。'),
          s('[[Export to Excel]] — စာရင်းကို Excel ဖိုင်အဖြစ် သိမ်းရန်။', '[[Export to Excel]] saves the list as an Excel file.', '[[Export to Excel]] 将清单保存为 Excel 文件。'),
          s('ဖောက်သည်တစ်ဦးချင်း၏ အကြွေးကို စာရင်းတွင် ကြည့်ပါ။', 'See what each customer owes in the list.', '在清单中查看每位顾客的欠款。'),
        ),
      ],
    },

    // ---------------------------------------------------------------- 10
    {
      id: 'fix',
      owner: true,
      title: s('အရောင်း ပြင်ခြင်းနှင့် ပယ်ဖျက်ခြင်း', 'Correct or cancel a transaction', '修改或取消交易'),
      intro: s(
        'ပစ္စည်း၊ အရေအတွက် (သို့) ဖောက်သည်အမည် မှားလျှင် ပြင်ပါ။ အရောင်းတစ်ခုလုံး မှားလျှင် ပယ်ဖျက်ပါ။',
        'Edit a sale when an item, quantity or customer name is wrong. Cancel it when the whole sale was a mistake.',
        '商品、数量或顾客姓名有误时可修改；整笔销售有误时可取消。',
      ),
      blocks: [
        sub(s('အရောင်း ပြင်ခြင်း', 'Edit a transaction', '修改交易')),
        fig('edit', s('အရောင်းကို ပြင်နေပုံ', 'Editing a transaction', '正在修改交易')),
        steps(
          s('အရောင်းကို ဖွင့်ပြီး [[Edit items & customer]] ကို နှိပ်ပါ။', `Open the sale and ${c} [[Edit items & customer]].`, '打开该笔销售，点击 [[Edit items & customer]]（修改商品和顾客）。'),
          s('အရေအတွက်ကို ပြင်ပါ (သို့) [[Remove]] ဖြင့် ဖယ်ပါ။', 'Change the quantity, or [[Remove]] the item.', '修改数量，或用 [[Remove]] 移除商品。'),
          s('ပစ္စည်းထပ်ထည့်ရန် ရွေးပြီး [[Add]] ကို နှိပ်ပါ။', `To add a product, choose it and ${c} [[Add]].`, '要添加商品，选择后点击 [[Add]]（添加）。'),
          s('လိုအပ်လျှင် [[Customer name]] ကို ပြင်ပါ။', 'Correct the [[Customer name]] if needed.', '如有需要，修改 [[Customer name]]（顾客姓名）。'),
          s('[[Save changes]] ကို နှိပ်ပါ။ လက်ကျန်ကို အလိုအလျောက် ပြင်ပေးမည်။', `${C} [[Save changes]]. The stock is corrected for you.`, '点击 [[Save changes]]（保存）。库存会自动调整。'),
        ),
        sub(s('အရောင်း ပယ်ဖျက်ခြင်း', 'Cancel a transaction', '取消交易')),
        fig('void', s('[[Cancel transaction]] ခလုတ်', 'The [[Cancel transaction]] button', '[[Cancel transaction]]（取消交易）按钮')),
        steps(
          s('အရောင်းကို ဖွင့်ပြီး [[Cancel transaction]] ကို နှိပ်ပါ။', `Open the sale and ${c} [[Cancel transaction]].`, '打开该笔销售，点击 [[Cancel transaction]]（取消交易）。'),
          s('မေးခွန်းကို ဖတ်ပြီး OK ကို နှိပ်ပါ။ ပစ္စည်းများ လက်ကျန်ထဲ ပြန်ဝင်မည်။', `Read the question and ${c} OK. The items go back into stock.`, '阅读提示后点击 OK（确定），商品会退回库存。'),
        ),
        warn(
          s(
            'ပယ်ဖျက်ပြီးလျှင် ပြန်ပြင်၍ မရပါ။ စာရင်းတွင် [[Cancelled]] ဟု ကျန်ရှိမည်။',
            'Cancelling cannot be undone. The sale stays in the list marked [[Cancelled]].',
            '取消后无法恢复。该笔销售仍保留在列表中，并标记为 [[Cancelled]]（已取消）。',
          ),
        ),
      ],
    },

    // ---------------------------------------------------------------- 11
    {
      id: 'addproduct',
      owner: true,
      title: s('ကုန်ပစ္စည်းအသစ် ထည့်ခြင်း', 'Add a new product', '添加新商品'),
      intro: s(
        '[[Products]] စာမျက်နှာတွင် လုပ်ပါ။ ထည့်ပြီးသည်နှင့် ရောင်းနိုင်ပြီ။',
        'Use the [[Products]] page. The product can be sold as soon as it is added.',
        '在 [[Products]]（商品）页面操作，添加后即可销售。',
      ),
      blocks: [
        fig('addproduct', s('ကုန်ပစ္စည်းအသစ် ဖြည့်ရန် ပုံစံ', 'The form for a new product', '添加商品表单')),
        steps(
          ...(w ? [] : [s('[[Add a product]] ကို နှိပ်ပါ။', 'Tap [[Add a product]].', '点击 [[Add a product]]（添加商品）。')]),
          s('[[SKU / barcode]] — ကုန်ပစ္စည်းကုဒ်။ တစ်ခုနှင့်တစ်ခု မတူရပါ။ ဥပမာ BEEF100။', '[[SKU / barcode]]: a code for the product. Each product needs a different one, for example BEEF100.', '[[SKU / barcode]]（商品编码/条码）：每个商品必须不同，例如 BEEF100。'),
          s('[[Name]] — ဘောက်ချာတွင် ပေါ်မည့် အမည်။', '[[Name]]: the name printed on the receipt.', '[[Name]]（名称）：会显示在收据上。'),
          s('[[Price (Ks)]] — တစ်ခု၏ ရောင်းဈေး။', '[[Price (Ks)]]: the selling price of one.', '[[Price (Ks)]]（价格）：单件售价。'),
          s('[[Starting stock]] — ယခုရှိသော အရေအတွက်။', '[[Starting stock]]: how many you have now.', '[[Starting stock]]（初始库存）：现有数量。'),
          s('[[Add product]] ကို နှိပ်ပါ။', `${C} [[Add product]].`, '点击 [[Add product]]（添加）。'),
        ),
      ],
    },

    // ---------------------------------------------------------------- 12
    {
      id: 'stock',
      owner: true,
      title: s('လက်ကျန် စီမံခြင်း', 'Manage the inventory', '管理库存'),
      intro: s(
        'ပစ္စည်းအသစ် ရောက်လာလျှင် (သို့) ပျက်စီးလျှင် လက်ကျန်ကို ပြင်ပါ။ ရောင်းသည့်အခါ ကိုယ်တိုင်ပြင်ရန် မလိုပါ။',
        'Change the stock when new goods arrive or goods are damaged. You never need to do it for a sale.',
        '进货或商品损坏时调整库存。销售时无需手动调整。',
      ),
      blocks: [
        fig('stock', s('ကုန်ပစ္စည်းနှင့် လက်ကျန်စာရင်း', 'The product and stock list', '商品与库存列表')),
        steps(
          s('ကုန်ပစ္စည်းကိုရှာပြီး လက်ကျန်ကို ကြည့်ပါ။ 5 ခု (သို့) ထိုထက်နည်းလျှင် လိမ္မော်ရောင် ပြသည်။', 'Find the product and look at its stock. It turns orange at 5 or fewer.', '找到商品并查看库存，剩余 5 件或更少时显示为橙色。'),
          s('[[Stock ±]] ကို နှိပ်ပါ။', `${C} [[Stock ±]].`, '点击 [[Stock ±]]（库存增减）。'),
        ),
        mock('stock', s('အရေအတွက် ထည့်ရန် ဝင်းဒိုး (ပုံကြမ်း)', 'The window that asks for the number (drawing)', '输入数量的窗口（示意图）')),
        {
          type: 'steps',
          start: 3,
          items: [
            s('ထည့်မည့် (သို့) လျှော့မည့် အရေအတွက်ကို ရေးပါ။ ဥပမာ — 20 ခု ရောက်လျှင် 20၊ 2 ခု ပျက်လျှင် -2။', 'Type how many to add or remove. Examples: 20 arrived, type 20. 2 were damaged, type -2.', '输入增加或减少的数量。例如：进货 20 件输入 20，损坏 2 件输入 -2。'),
            s('OK ကို နှိပ်ပါ။', `${C} OK.`, '点击 OK（确定）。'),
          ],
        },
        warn(
          s(
            'လက်ကျန်စုစုပေါင်းကို မရေးပါနှင့်။ ပြောင်းလဲမည့် အရေအတွက်ကိုသာ ရေးပါ။',
            'Type the change, not the new total.',
            '请输入变化的数量，而不是新的总数。',
          ),
        ),
        sub(s('လက်ကျန် ဘယ်အချိန် ပြောင်းသလဲ', 'When the stock changes', '库存何时变化')),
        table(
          [s('ဖြစ်ရပ်', 'What happens', '情况'), s('လက်ကျန်', 'Stock', '库存')],
          [
            [s('ရောင်းသည်', 'A sale is made', '完成销售'), s('အလိုအလျောက် လျော့သည်', 'Goes down automatically', '自动减少')],
            [s('အရောင်းကို ပြင်သည်', 'A sale is edited', '修改销售'), s('ကွာခြားချက်အတိုင်း အလိုအလျောက် ပြင်သည်', 'Corrected automatically', '自动调整')],
            [s('အရောင်းကို ပယ်ဖျက်သည်', 'A sale is cancelled', '取消销售'), s('အလိုအလျောက် ပြန်တက်သည်', 'Goes back up automatically', '自动恢复')],
            [s('ပစ္စည်းရောက်သည် / ပျက်စီးသည်', 'Goods arrive or are damaged', '进货或损坏'), s('[[Stock ±]] ဖြင့် ကိုယ်တိုင်ပြင်ပါ', 'You change it with [[Stock ±]]', '用 [[Stock ±]] 手动调整')],
          ],
        ),
      ],
    },

    // ---------------------------------------------------------------- 13
    {
      id: 'editproduct',
      owner: true,
      title: s('ဈေးနှုန်းပြင်ခြင်းနှင့် ရောင်းချမှု ရပ်ခြင်း', 'Change a price or stop selling a product', '修改价格或停售商品'),
      blocks: [
        fig('editproduct', s('ကုန်ပစ္စည်းကို ပြင်နေပုံ', 'Editing a product', '正在修改商品')),
        steps(
          s('[[Products]] တွင် ကုန်ပစ္စည်း၏ [[Edit]] ကို နှိပ်ပါ။', `In [[Products]], ${c} [[Edit]] next to the product.`, '在 [[Products]] 中点击该商品的 [[Edit]]（编辑）。'),
          s('အမည် (သို့) ဈေးနှုန်းကို ပြင်ပါ။', 'Change the name or the price.', '修改名称或价格。'),
          s('[[Save changes]] ကို နှိပ်ပါ။', `${C} [[Save changes]].`, '点击 [[Save changes]]（保存）。'),
          s('မရောင်းတော့လျှင် [[Archive]] ကို နှိပ်ပါ။ [[New sale]] တွင် မပေါ်တော့ပါ။ ပြန်ရောင်းလိုလျှင် [[Restore]] ကို နှိပ်ပါ။', `To stop selling it, ${c} [[Archive]]. It disappears from [[New sale]]. To sell it again, ${c} [[Restore]].`, '要停售商品，点击 [[Archive]]（归档），它将不再出现在 [[New sale]] 中。要恢复销售，点击 [[Restore]]（恢复）。'),
        ),
        tip(
          s(
            'ဈေးနှုန်းပြင်လိုက်လျှင် ယခင်ဘောက်ချာများ မပြောင်းပါ။ နောက်ရောင်းမည့် အရောင်းများအတွက်သာ ဈေးအသစ် သုံးမည်။',
            'Changing a price does not change old receipts. Only new sales use the new price.',
            '修改价格不会影响以往的收据，只对之后的销售生效。',
          ),
        ),
      ],
    },

    // ---------------------------------------------------------------- 14
    {
      id: 'staff',
      owner: true,
      title: s('ဝန်ထမ်းအကောင့် စီမံခြင်း', 'Manage staff accounts', '管理员工账号'),
      intro: s(
        '[[Staff]] စာမျက်နှာတွင် ဝန်ထမ်းတစ်ဦးလျှင် အကောင့်တစ်ခုစီ ဖွင့်ပေးပါ။',
        'On the [[Staff]] page, make one account for each person.',
        '在 [[Staff]]（员工）页面，为每位员工建立一个账号。',
      ),
      blocks: [
        fig('staffform', s('ဝန်ထမ်းအသစ် ဖြည့်ရန် ပုံစံ', 'The form for a new staff member', '添加员工表单')),
        steps(
          ...(w ? [] : [s('[[Add a staff member]] ကို နှိပ်ပါ။', 'Tap [[Add a staff member]].', '点击 [[Add a staff member]]（添加员工）。')]),
          s('[[Name]] — ဘောက်ချာတွင် ပေါ်မည့် အမည်။', '[[Name]]: shown on receipts.', '[[Name]]（姓名）：会显示在收据上。'),
          s('[[Username]] — အကောင့်ဝင်ရန် အမည်။ အင်္ဂလိပ်စာလုံးနှင့် ဂဏန်းသာ သုံးပါ။', '[[Username]]: used to log in. Use English letters and numbers.', '[[Username]]（用户名）：用于登录，请使用英文字母和数字。'),
          s('[[Password]] — အနည်းဆုံး 8 လုံး။', '[[Password]]: at least 8 characters.', '[[Password]]（密码）：至少 8 个字符。'),
          s('[[Role]] — [[Cashier]] (သို့) [[Owner]] ရွေးပါ။', '[[Role]]: choose [[Cashier]] or [[Owner]].', '[[Role]]（角色）：选择 [[Cashier]]（收银员）或 [[Owner]]（店主）。'),
          s('[[Add]] ကို နှိပ်ပါ။ အသုံးပြုသူအမည်နှင့် စကားဝှက်ကို ဝန်ထမ်းအား ပေးပါ။', `${C} [[Add]], then give the username and password to the person.`, '点击 [[Add]]（添加），并把用户名和密码交给该员工。'),
        ),
        sub(s('ရှိပြီးသား အကောင့်များ', 'Existing accounts', '已有账号')),
        fig('stafflist', s('ဝန်ထမ်းစာရင်း', 'The staff list', '员工列表')),
        steps(
          s('[[Reset password]] — စကားဝှက်မေ့လျှင် အသစ်ပေးရန်။', '[[Reset password]]: set a new one if it was forgotten.', '[[Reset password]]（重设密码）：忘记密码时设置新密码。'),
          s('[[Make owner]] / [[Make cashier]] — ရာထူးပြောင်းရန်။', '[[Make owner]] / [[Make cashier]]: change the role.', '[[Make owner]] / [[Make cashier]]：更改角色。'),
          s('[[Disable]] — အလုပ်ထွက်သွားသူ၏ အကောင့်ကို ပိတ်ရန်။ ယခင်အရောင်းမှတ်တမ်းများ ကျန်ရှိမည်။', '[[Disable]]: close the account of someone who has left. Their past sales are kept.', '[[Disable]]（停用）：停用离职员工的账号，以往的销售记录会保留。'),
        ),
      ],
    },

    // ---------------------------------------------------------------- 15
    {
      id: 'help',
      title: s('ပြဿနာများနှင့် ဖြေရှင်းနည်း', 'Problems and answers', '常见问题'),
      blocks: [
        table(
          [s('ပြဿနာ', 'Problem', '问题'), s('ဖြေရှင်းနည်း', 'What to do', '解决方法')],
          [
            [s('ဝဘ်ဆိုက် ပွင့်ရန် ကြာသည်', 'The site is slow to open', '网站打开很慢'), s('ပထမဆုံးဖွင့်ချိန်တွင် 1 မိနစ်ခန့် စောင့်ပါ။ မရသေးလျှင် အင်တာနက်ကို စစ်ပါ။', 'Wait about a minute the first time. If it still does not open, check the internet.', '第一次打开请等待约 1 分钟。仍打不开时请检查网络。')],
            [s('အကောင့်ဝင်၍ မရပါ', 'I cannot log in', '无法登录'), s('အမည်နှင့် စကားဝှက်ကို ပြန်စစ်ပါ။ ပိုင်ရှင်က စကားဝှက်အသစ် ပေးနိုင်သည်။ 10 ကြိမ် မှားလျှင် 15 မိနစ် စောင့်ပါ။', 'Check the username and password. The owner can set a new password. After 10 wrong tries, wait 15 minutes.', '检查用户名和密码，店主可以重设密码。输错 10 次后需等待 15 分钟。')],
            [s('ကုန်ပစ္စည်းကို နှိပ်၍ မရပါ', 'A product cannot be added', '商品无法添加'), s('ပစ္စည်းကုန်နေသည်။ ပိုင်ရှင်က [[Stock ±]] ဖြင့် လက်ကျန်ထည့်ရမည်။', 'It is out of stock. The owner must add stock with [[Stock ±]].', '该商品缺货，需由店主用 [[Stock ±]] 增加库存。')],
            [s('ဖောက်သည်အမည် တောင်းနေသည်', 'It asks for a customer name', '提示需要顾客姓名'), s('ပေးငွေသည် စုစုပေါင်းထက် နည်းနေသည်။ အကြွေးဆိုလျှင် အမည်ထည့်ပါ။ မဟုတ်လျှင် ပေးငွေကို ပြင်ပါ။', 'The amount paid is less than the total. For credit, enter the name. If not, correct the amount.', '实付金额少于总额。如为赊账请填写姓名，否则请更正金额。')],
            [s('“ပေးငွေသည် စုစုပေါင်းထက် များနေသည်” ဟု ပြသည်', 'It says the amount paid is more than the total', '提示实付金额大于总额'), s('အမ်းငွေနုတ်ပြီး ဆိုင်ရရှိသည့်ငွေကိုသာ ထည့်ပါ။', 'Enter only what the shop keeps, after giving change.', '只填写找零后店里实际收下的金额。')],
            w
              ? [s('ပရင့်ဝင်းဒိုး မပေါ်ပါ', 'The print window does not open', '打印窗口没有出现'), s('ဘောက်ချာစာမျက်နှာရှိ [[Print]] ကို နှိပ်ပါ။ ပရင်တာ ဖွင့်ထားခြင်း၊ ချိတ်ထားခြင်း ရှိမရှိ စစ်ပါ။', 'Click [[Print]] on the receipt page. Check that the printer is on and connected.', '点击收据页面的 [[Print]]，并检查打印机是否已开机并连接。')]
              : [s('မျှဝေရန်မီနူး မပေါ်ပါ', 'The share menu does not open', '分享菜单没有出现'), s('PDF ကို ဖုန်းထဲသို့ ဒေါင်းလုဒ်လုပ်ပြီးဖြစ်သည်။ Viber (သို့) WeChat တွင် ဖိုင်တွဲပို့ပါ။', 'The PDF was downloaded to your phone. Attach the file in Viber or WeChat.', 'PDF 已下载到手机，请在 Viber 或微信中作为文件发送。')],
            [s('ရောင်းနေစဉ် အင်တာနက် ပြတ်သွားသည်', 'The internet stopped during checkout', '结账时断网'), s('ထပ်မရောင်းမီ [[Transactions]] တွင် ထိုအရောင်း ရှိမရှိ အရင်စစ်ပါ။ ရှိပြီးသားဆိုလျှင် ထပ်မလုပ်ပါနှင့်။', 'Before trying again, look in [[Transactions]]. If the sale is there, do not enter it again.', '重试前请先查看 [[Transactions]]。如果该笔销售已存在，请勿重复登记。')],
            [s('အရောင်း မှားသွားသည်', 'I made a mistake in a sale', '销售登记有误'), s('ပိုင်ရှင်အား ပြောပါ။ ပိုင်ရှင်က ပြင်နိုင်၊ ပယ်ဖျက်နိုင်သည်။', 'Tell the owner, who can edit or cancel it.', '请告知店主，由店主修改或取消。')],
          ],
        ),
      ],
    },
  ];
}
