// Original, short independent practice sets. The stories, figures and names are fictional.
export type Question = {
  type: string
  stem: string
  answer: string
  choices?: string[]
  line: number // one-based evidence passage / utterance
  why: string
}
export type Lesson = {
  id: string
  title: string
  focus: string
  topic: string
  lines: string[]
  qs: Question[]
  pairs: [string, string][]
}
const judge = (stem: string, answer: string, line: number, why: string): Question => ({
  type: '判断信息',
  stem,
  answer,
  line,
  why,
  choices: ['True', 'False', 'Not Given'],
})
const claim = (stem: string, answer: string, line: number, why: string): Question => ({
  type: '判断观点',
  stem,
  answer,
  line,
  why,
  choices: ['Yes', 'No', 'Not Given'],
})
const gap = (stem: string, answer: string, line: number, why: string, type = '填词'): Question => ({
  type,
  stem,
  answer,
  line,
  why,
})
const select = (
  stem: string,
  choices: string[],
  index: number,
  line: number,
  why: string,
  type = '单选'
): Question => ({ type, stem, choices, answer: choices[index], line, why })
const match = (stem: string, index: number, why: string): Question =>
  select(stem, ['A', 'B', 'C', 'D'], index - 1, index, why, '段落匹配')
export const reading: Lesson[] = [
  {
    id: 'r1',
    title: 'A forest above the street',
    topic: '城市生态',
    focus: '判断信息 · 摘要填空',
    lines: [
      'A city park can look impressively green on a map while offering very little shelter to someone waiting for a bus. To find out where shade was needed most, a team in the coastal town of Eastwick decided to study the routes residents actually walked, rather than calculate the total area of public gardens.',
      'For eight weeks, volunteers carried small temperature sensors along twelve streets. They walked the same routes just after midday, noting how long each stretch of pavement remained in direct sunlight. On cloudy days they still recorded the temperature but left the sunlight column blank.',
      'The most comfortable street had fewer trees than several of its neighbours. Its advantage was the position of the trees. Their branches extended over the pavement, whereas on the other streets most branches shaded parked cars. A further surprise was that the hottest part of a journey often occurred at a crossing, where pedestrians had to stand still.',
      'The town has since introduced a new rule for selecting planting sites. Instead of setting a target for the number of trees on each street, planners now give priority to places where people wait. The first planting season will focus on crossings and bus stops. The team intends to repeat its walks after the young trees have grown.',
    ],
    qs: [
      judge(
        'The researchers used the total area of gardens as their main measure of shade.',
        'False',
        1,
        'rather than 后的做法正是题干描述的做法。团队实际研究的是步行路线。'
      ),
      judge(
        'Volunteers collected temperature readings even when the sky was cloudy.',
        'True',
        2,
        'still recorded the temperature 与题干同义。留空的是日照一栏。'
      ),
      judge(
        'Most volunteers had previously worked as gardeners.',
        'Not Given',
        2,
        '文章介绍了志愿者的工作内容，没有提到他们过去的职业。'
      ),
      gap(
        'On the most comfortable street, branches reached over the ____.',
        'pavement',
        3,
        '定位 extended over。此处填一个原文中的名词。',
        '摘要填空'
      ),
      gap(
        'In the first season, trees will be planted at bus stops and ____.',
        'crossings',
        4,
        '并列成分的顺序发生了变化，注意复数形式。',
        '摘要填空'
      ),
    ],
    pairs: [
      ['give priority to', 'put first'],
      ['extended over', 'reached over'],
    ],
  },
  {
    id: 'r2',
    title: 'What a tool library lends',
    topic: '社会与经济',
    focus: '标题匹配 · 段落匹配',
    lines: [
      'In a district of small flats, few residents could spare a cupboard for a drill they might use twice a year. A local association collected unused tools and began lending them from a converted shop. A modest annual fee covered the cost of replacement parts.',
      'Within a month the organisers noticed an odd pattern. Many members would reserve a tool online but fail to collect it. Interviews revealed that the equipment looked more complicated in person than it did in photographs. Several people feared damaging either the tool or the wall they hoped to repair.',
      'The library began to offer ten-minute demonstrations on Saturday mornings. Volunteers used a practice wall so that beginners could make mistakes without consequences. Collections rose, even though neither the opening hours nor the membership fee had changed.',
      'At first, the committee measured success by the number of loans. It now also asks borrowers whether they could complete a similar job without assistance. The answers are helping staff decide which demonstrations to repeat and which new skills to teach.',
    ],
    qs: [
      select(
        'Choose a heading for paragraph B.',
        [
          'A rise in repair costs',
          'Why reservations went unused',
          'Changes to opening times',
          'Learning to work alone',
        ],
        1,
        2,
        '关注整段的因果关系。预订后没有领取表明会员存在顾虑。',
        '标题匹配'
      ),
      select(
        'Choose a heading for paragraph C.',
        [
          'A place to practise safely',
          'Replacing damaged equipment',
          'A more expensive service',
          'A shortage of volunteers',
        ],
        0,
        3,
        'practice wall 和 without consequences 共同说明练习场所的价值。',
        '标题匹配'
      ),
      match(
        'Which paragraph describes a change in the way progress is evaluated?',
        4,
        'At first 与 now 强调评价标准的变化。'
      ),
      match(
        'Which paragraph mentions a lack of storage space?',
        1,
        'few residents could spare a cupboard 对应 lack of storage space。'
      ),
      gap('The annual fee paid for replacement ____.', 'parts', 1, 'covered the cost of 对应 paid for。'),
    ],
    pairs: [
      ['without assistance', 'independently'],
      ['a modest fee', 'a small charge'],
    ],
  },
  {
    id: 'r3',
    title: 'The value of a rough sketch',
    topic: '教育与心理',
    focus: '判断观点 · 单选',
    lines: [
      'A polished diagram is often the first thing an instructor shows a class. I would reverse that order. Before students see an expert illustration of a process, they should be asked to draw what they think happens, however clumsy the result.',
      'Consider a student asked to sketch water moving through a plant. To put an arrow on the page, she must make a decision about direction. A vague statement that water travels around the plant allows her to avoid that decision. The sketch therefore gives a teacher access to an idea that might otherwise remain hidden.',
      'It is tempting to give marks for accuracy at this stage. In my view, that would discourage the very behaviour the exercise is meant to invite. If a pupil is worried about losing marks, copying a neighbour becomes a safer option than exploring a personal theory.',
      'The most useful moment arrives when the expert diagram is finally revealed. Students can then compare it with their first attempt and explain a single change they would make. Keeping the original drawing is essential because the contrast is what makes a revised explanation meaningful.',
    ],
    qs: [
      claim(
        'Students should see a specialist diagram before making a drawing of their own.',
        'No',
        1,
        '作者用 reverse that order 明确反对题干中的顺序。'
      ),
      claim(
        'A sketch can reveal a belief that a spoken statement leaves unclear.',
        'Yes',
        2,
        '学生画箭头时必须选择方向，这能暴露模糊语言里隐藏的想法。'
      ),
      claim(
        'Drawing is more effective in biology classes than in physics classes.',
        'Not Given',
        2,
        '植物是举例，没有对不同学科的效果作比较。'
      ),
      select(
        'Why does the writer oppose giving marks for the first sketch?',
        ['The process is too slow.', 'Students may imitate someone else.', 'Teachers disagree on quality.'],
        1,
        3,
        'copying a neighbour 对应 imitate someone else。'
      ),
      gap(
        'The writer wants pupils to explain one ____ to their original sketch.',
        'change',
        4,
        'single 在此处等于 one，定位其后的名词。'
      ),
    ],
    pairs: [
      ['reverse the order', 'do things in the opposite sequence'],
      ['remain hidden', 'go unnoticed'],
    ],
  },
  {
    id: 'r4',
    title: 'Keeping a record of the tide',
    topic: '科学与技术',
    focus: '流程填空 · 表格与图示',
    lines: [
      'Long before electronic gauges were installed in North Bay, the harbour office kept handwritten observations of the tide. Each entry recorded the depth of water beside the landing stage at noon. When the office moved, several boxes of records were discovered in a locked cupboard.',
      'A research group photographed every page and gave the images to two groups of volunteers. Each group entered the figures into a separate file. A computer compared the files and flagged differences. Only those differences had to be checked by a historian familiar with local handwriting.',
      'One difficulty remained. The landing stage had been rebuilt, and the scale used to read the water depth had been moved. A drawing in an engineer’s notebook supplied the missing measurement. It allowed the team to adjust the earlier figures so that the two sets could be compared.',
      'The resulting series is not a continuous account of the sea. It contains just one reading per day and gives little evidence of short storms at night. Even so, its length makes it valuable to researchers interested in gradual changes over decades.',
    ],
    qs: [
      gap(
        'Photograph pages → enter readings in separate files → compare the files using a ____.',
        'computer',
        2,
        '定位 compared the files 的主语。',
        '流程填空'
      ),
      gap(
        'Send conflicting figures to a ____ for review.',
        'historian',
        2,
        '只有不一致的记录才会交给熟悉笔迹的人核对。',
        '流程填空'
      ),
      gap(
        'Use a drawing from an engineer’s ____ to adjust older data.',
        'notebook',
        3,
        '图纸来自工程师的笔记本。',
        '流程填空'
      ),
      select(
        'What is the main advantage of these observations?',
        ['They cover a long period.', 'They include every storm.', 'They were made electronically.'],
        0,
        4,
        'its length 和 over decades 指出长时间跨度的价值。'
      ),
      judge(
        'The depth of the water was recorded several times a day.',
        'False',
        4,
        'just one reading per day 与 several times 矛盾。'
      ),
      gap(
        'Complete the observation log. Enter the time of day.',
        'noon',
        1,
        '表格的时间栏需要填写原文 at 后的时间名词。',
        '表格填空'
      ),
      gap(
        'Label the measuring device indicated by the arrow.',
        'scale',
        3,
        '箭头指向用来读水深的标尺。查找第三段描述水深读数的名词。',
        '图示填空'
      ),
    ],
    pairs: [
      ['flagged differences', 'identified discrepancies'],
      ['gradual changes', 'slow shifts'],
    ],
  },
]
export const listening: Lesson[] = [
  {
    id: 'l1',
    title: 'Booking a pottery class',
    topic: 'Part 1',
    focus: '日常对话 · 表格填空',
    lines: [
      'Good morning, West Hill Arts Centre. Are you calling about the painting course?',
      'Actually, I’d like to book a place on the pottery course for beginners. Is the Friday evening group still available?',
      'That group is full, I’m afraid. There are a few spaces on Tuesday. The class starts at six thirty, but please get here at six fifteen to register.',
      'Tuesday is fine. I saw a price of forty pounds in the guide. Does that include the materials?',
      'That was the winter price. It’s now forty-five pounds for the whole course, including clay and tools.',
      'Great. Do I need to bring any special clothing?',
      'We have gloves, but please bring an apron. You can leave your coat in a locker near reception.',
      'Thank you. I’ll see you on Tuesday.',
    ],
    qs: [
      gap('Day of class: ____', 'Tuesday', 3, 'Friday 已满，实际可报名的是 Tuesday。'),
      gap(
        'Time to arrive for registration: ____ p.m.',
        '6:15',
        3,
        '课程开始时间是六点半，登记需要提前十五分钟。'
      ),
      gap('Current course fee: £____', '45', 5, '40 是冬季旧价格。注意 now 后面的数字。'),
      gap('Bring an ____ to wear.', 'apron', 7, '手套由中心提供，围裙需要自带。'),
    ],
    pairs: [
      ['available', 'open for booking'],
      ['arrive', 'get here'],
    ],
  },
  {
    id: 'l2',
    title: 'A walk around Mill Island',
    topic: 'Part 2',
    focus: '导览独白 · 方位与细节',
    lines: [
      'Welcome to Mill Island. We are standing just inside the east gate, beside the old ticket office. Before we set off, let me explain the route.',
      'The shortest path to the mill crosses a wooden bridge. Repairs are taking longer than expected, so today we will follow the river instead.',
      'Our first stop is the orchard, where we will see how different varieties of apple are grown. Please leave the fruit on the trees.',
      'Beyond the orchard is a small museum. The photographs upstairs are worth a look. You can leave your bags downstairs, next to the stairs.',
      'We had planned to have lunch in the garden. Because of the wind, we have booked tables inside the café.',
      'At the end of the visit, meet your driver at the north gate. The coach will leave at three o’clock.',
    ],
    qs: [
      select(
        'Why will the visitors follow the river?',
        ['A bridge is being repaired.', 'The guide prefers the view.', 'A gate is locked.'],
        0,
        2,
        'Repairs 和 instead 标记路线更改原因。'
      ),
      gap('First stop: the ____', 'orchard', 3, '定位 first stop 后的名词。'),
      select(
        'Where will lunch take place?',
        ['In the garden', 'Inside the café', 'Beside the river'],
        1,
        5,
        'had planned 是原先打算。因为风大，午餐改在室内。'
      ),
      gap('Meet the driver at the ____ gate.', 'north', 6, 'east gate 是出发地，留意结尾集合点。'),
    ],
    pairs: [
      ['set off', 'begin the walk'],
      ['because of', 'due to'],
    ],
  },
  {
    id: 'l3',
    title: 'Planning a campus survey',
    topic: 'Part 3',
    focus: '学术讨论 · 观点识别',
    lines: [
      'Have you decided what to focus on for our campus travel project? I originally wanted to compare the cost of driving and cycling.',
      'That would be interesting, but several groups have done it. Why don’t we look at how safe students feel on their way home?',
      'Good idea. We could put a survey on the student website and wait for people to respond.',
      'The trouble is that people with strong opinions are much more likely to reply. How about interviewing every fifth student leaving the library?',
      'That sounds fairer. But if we only go there in the afternoon, we’ll miss people who study late.',
      'Right, so we’ll work in two shifts, one at midday and one in the evening. I’ll ask our tutor to check the questions on Monday.',
      'In that case I’ll prepare a map so that students can point out the exact locations they’re talking about.',
      'Excellent. Let’s test the interview with a few friends before the real survey.',
    ],
    qs: [
      select(
        'What will the students investigate?',
        ['Travel costs', 'Perceptions of safety', 'Access to bicycles'],
        1,
        2,
        '第一个选题已有多个小组做过，最后选了 how safe students feel。'
      ),
      select(
        'What is their concern about a website survey?',
        ['It may attract a biased sample.', 'It costs too much.', 'The site is hard to use.'],
        0,
        4,
        '观点强烈的人更可能回复，会使样本产生偏差。'
      ),
      gap('Interview every fifth student leaving the ____.', 'library', 4, '地点紧跟在 leaving the 后。'),
      gap(
        'Take a ____ to identify specific places.',
        'map',
        7,
        'point out the exact locations 对应 identify specific places。'
      ),
    ],
    pairs: [
      ['respond', 'reply'],
      ['exact locations', 'specific places'],
    ],
  },
  {
    id: 'l4',
    title: 'How archives preserve sound',
    topic: 'Part 4',
    focus: '学术讲座 · 笔记填空',
    lines: [
      'In today’s lecture we’ll examine the work of a sound archive. Imagine that a collection of old recordings arrives in a set of cardboard boxes.',
      'The first task is not to listen to the recordings. Staff photograph each label, since even a faded pencil mark may reveal the date of a performance.',
      'Next, they inspect the surface of each disc for damage. Dust can interfere with the transfer, so a soft brush is used to remove it.',
      'During the transfer, the aim is to capture the original sound as accurately as possible. No attempt is made to remove background noise from the master file.',
      'For public access, engineers make a separate copy. They may reduce noise on that version, but they always document the changes they make.',
      'Finally, the archive stores copies in two buildings. If a flood damages one location, the second copy can be used to restore the collection.',
    ],
    qs: [
      gap('Photograph the ____ on each item.', 'label', 2, '留意 first task 后的否定与转折。'),
      gap('Remove dust with a soft ____.', 'brush', 3, 'soft 后面是清洁工具名称。'),
      gap(
        'Keep background ____ in the master file.',
        'noise',
        4,
        'No attempt is made to remove 意味着保留。'
      ),
      gap(
        'Keep copies in two different ____.',
        'buildings',
        6,
        'different 是题目中的补充说明，答题要用复数。'
      ),
    ],
    pairs: [
      ['interfere with', 'disrupt'],
      ['restore', 'recover'],
    ],
  },
]
export const speaking = [
  {
    topic: '学习',
    parts: [
      [
        'What time of day do you find it easiest to study?',
        'Where do you usually go when you need to concentrate?',
        'What is something you would like to learn next year?',
      ],
      [
        'Describe a skill you learnt from someone else.',
        'What the skill was',
        'Who helped you and how',
        'What you found difficult',
        'Why the skill matters to you now',
      ],
      [
        'How can schools help young people become independent learners?',
        'Should employers pay for further education?',
        'How might digital tools change the role of teachers?',
      ],
    ],
  },
  {
    topic: '城市',
    parts: [
      [
        'What do you like most about the neighbourhood you live in?',
        'Have you noticed any recent changes there?',
        'How often do you visit parks?',
      ],
      [
        'Describe a public space you enjoy visiting.',
        'Where it is',
        'What it looks like',
        'What people do there',
        'Why you like spending time there',
      ],
      [
        'Who should decide how public spaces are designed?',
        'What are the disadvantages of living in a large city?',
        'How can a city preserve its history as it grows?',
      ],
    ],
  },
  {
    topic: '科技',
    parts: [
      [
        'Which device do you use most often?',
        'Do you prefer to type or write by hand?',
        'When do you usually turn your phone off?',
      ],
      [
        'Describe a piece of technology that saves you time.',
        'What it is',
        'How you discovered it',
        'How you use it',
        'What you would do without it',
      ],
      [
        'Why do some people hesitate to adopt new technologies?',
        'Should schools limit the use of mobile phones?',
        'Who benefits most from automation in the workplace?',
      ],
    ],
  },
  {
    topic: '旅行',
    parts: [
      [
        'How do you usually travel to work or university?',
        'Do you like planning trips in advance?',
        'Which place in your country would you like to visit?',
      ],
      [
        'Describe a journey that did not go as planned.',
        'Where you were going',
        'Who you travelled with',
        'What went wrong',
        'How you felt afterwards',
      ],
      [
        'What problems can tourism cause for local people?',
        'How can cities encourage public transport use?',
        'Will people take fewer business trips in the future?',
      ],
    ],
  },
]
export const essays = [
  {
    topic: '柱状图',
    title: 'Travel to campus',
    prompt:
      'The chart shows the percentage of students using each mode of transport to reach a university in 2015 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
  },
  {
    topic: '折线图',
    title: 'Library attendance',
    prompt:
      'The graph shows the average number of visits per day to two libraries between 2010 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
  },
  {
    topic: '饼图',
    title: 'A household budget',
    prompt:
      'The charts show how households in a town distributed their monthly spending in 2000 and 2025. Summarise the main features and make comparisons where relevant.',
  },
  {
    topic: '表格',
    title: 'Museum visitors',
    prompt:
      'The table shows annual visitor numbers in thousands at three museums. Summarise the main features and make comparisons where relevant.',
  },
  {
    topic: '地图',
    title: 'A changing village',
    prompt:
      'The two maps show changes in a village between 1990 and 2025. Summarise the main features and make comparisons where relevant.',
  },
  {
    topic: '流程图',
    title: 'From fruit to juice',
    prompt:
      'The diagram shows how a factory produces bottled apple juice. Summarise the process by selecting and reporting the main stages.',
  },
  {
    topic: '观点讨论',
    title: 'How children learn',
    prompt:
      'Some people think that schools should devote more time to practical skills. Others believe academic subjects should remain the main priority. Discuss both views and give your own opinion.',
  },
  {
    topic: '同意与否',
    title: 'Public transport',
    prompt:
      'All public transport in large cities should be free of charge. To what extent do you agree or disagree?',
  },
  {
    topic: '问题解决',
    title: 'Urban waste',
    prompt:
      'Many cities are producing more household waste each year. What are the causes of this problem and what could be done to address it?',
  },
  {
    topic: '利弊分析',
    title: 'Remote work',
    prompt:
      'More people now work from home for at least part of the week. Do the advantages of this development outweigh the disadvantages?',
  },
]

// Link to the original exercise pages. All text and audio stay on the publisher’s site.
export const moreLessons = {
  listening: [
    [
      'A lecture about an experiment',
      'lecture-about-experiment',
      'Why is the material in the experiment surprising?',
    ],
    ['A talk about motivation', 'talk-about-motivation', 'What does the speaker suggest about rewards?'],
    ['Creating a study group', 'creating-study-group', 'How do the students plan to organise their work?'],
    ['A digital detox podcast', 'digital-detox-podcast', 'Which suggestion would be easiest for you to try?'],
  ],
  reading: [
    ['Asteroids', 'asteroids', 'Which detail changes your understanding of the risk?'],
    [
      'Cultural expectations and leadership',
      'cultural-expectations-leadership',
      'How can the same behaviour be understood differently?',
    ],
    [
      'Millennials in the workplace',
      'millennials-workplace',
      'Identify a claim and the evidence given for it.',
    ],
    ['The sharing economy', 'sharing-economy', 'What is one benefit and one possible drawback?'],
  ],
}
export const translations: [string, string][] = [
  [
    '十年间，开车上学的学生比例下降了一半。',
    'The proportion of students travelling to campus by car halved over the decade.',
  ],
  [
    '中央图书馆每天的平均到访人数从 200 人增加到了 450 人。',
    'Daily visits to the central library rose from an average of 200 to 450.',
  ],
  [
    '到了 2025 年，出行已经取代住房，成为开支最大的项目。',
    'By 2025, travel had overtaken housing as the largest category of expenditure.',
  ],
  [
    '历史博物馆的参观人数持续下降，而另两家则有所增加。',
    'Visitor numbers at the history museum fell steadily, while the other two museums saw increases.',
  ],
  ['一所学校取代了村庄西北部的田地。', 'A school replaced the fields in the north-west of the village.'],
  [
    '果肉经压榨后，得到的液体会在加热前经过过滤。',
    'Once the pulp has been pressed, the resulting liquid is filtered before being heated.',
  ],
  [
    '实践任务可以帮助孩子把课堂上的知识用到日常生活中。',
    'Practical tasks can help children apply what they learn in class to everyday situations.',
  ],
  [
    '如果公交车班次太少，即使免票，通勤者也可能仍然选择开车。',
    'If buses run too infrequently, commuters may still choose to drive even when fares are removed.',
  ],
  [
    '通过鼓励消费者重复使用容器，商店可以减少包装垃圾。',
    'Shops can reduce packaging waste by encouraging customers to reuse containers.',
  ],
  [
    '虽然远程办公节省了通勤时间，但也可能让新员工更难与同事建立关系。',
    'Although remote work cuts commuting time, it can make it harder for new employees to build relationships with colleagues.',
  ],
]
