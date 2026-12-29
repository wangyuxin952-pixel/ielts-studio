// Six original passages. Case studies, observations and figures are fictional teaching material.
// Evidence is one-based within a passage. Blank numbers run across groups in the same passage.
import type { DailyUnit, TaskGroup, TaskQuestion } from './dailyTypes.ts'

function q(
  stem: string,
  answer: string,
  evidence: number | number[],
  quote: string,
  why: string,
  pair: [string, string],
  syntax?: string
): TaskQuestion {
  return {
    stem,
    answer,
    evidence: Array.isArray(evidence) ? evidence : [evidence],
    quote,
    why,
    pair,
    ...(syntax ? { syntax } : {}),
  }
}
const mc = (question: TaskQuestion, ...choices: string[]): TaskQuestion => ({ ...question, choices })
const tf = (qs: TaskQuestion[]): TaskGroup => ({
  type: '判断题',
  instruction: 'Do the following statements agree with the information given in the reading passage?',
  options: [
    'The statement agrees with the information.',
    'The statement contradicts the information.',
    'There is no information on this.',
  ],
  labels: ['TRUE', 'FALSE', 'NOT GIVEN'],
  reusable: true,
  qs,
})
const yn = (qs: TaskQuestion[]): TaskGroup => ({
  type: '观点判断',
  instruction: 'Do the following statements agree with the views of the writer in the reading passage?',
  options: [
    'The statement agrees with the views of the writer.',
    'The statement contradicts the views of the writer.',
    'It is impossible to say what the writer thinks about this.',
  ],
  labels: ['YES', 'NO', 'NOT GIVEN'],
  reusable: true,
  qs,
})
const single = (qs: TaskQuestion[]): TaskGroup => ({
  type: '单项选择',
  instruction: 'Choose the correct letter, A, B, C or D.',
  qs,
})
const one = 'Choose ONE WORD ONLY from the passage for each answer.'
const two = 'Choose NO MORE THAN TWO WORDS from the passage for each answer.'
export const dailyReading: DailyUnit[] = [
  {
    id: 'dr1',
    kind: 'reading',
    set: 1,
    part: 1,
    title: 'Harvesting the mist above El Arenillo',
    topic: '环境工程 · 雾水收集',
    lines: [
      'From the fishing boats below, the ridge behind El Arenillo often looks as if it has been rubbed out. Banks of low cloud form over the cold coastal water, and a daily breeze carries them inland until they meet the hillside. The mist can be so dense that drivers have to switch on their lights at noon. Yet a conventional rain gauge on the ridge may remain empty for weeks. Most of the water travels almost horizontally in droplets too small to fall into the gauge.',
      'It was the maintenance crew responsible for a radio mast who first drew attention to a possible source of water. Even in the driest months, the wire fence surrounding the mast left a narrow strip of wet soil along its base. They needed a supply of water for cleaning equipment, so they hung a bucket beneath a section of fence and collected enough liquid to wash their tools. A group of local growers then asked whether a much larger fence could supply a nursery where young trees were being raised to stabilise the slopes.',
      'Before ordering any materials, the growers put up small test panels at three elevations. At first they favoured the highest site because the view from the village suggested that it spent longest in cloud. Measurements taken over a full season reversed that judgement. Quite often the summit emerged into clear air while a lower shelf remained submerged in fog. A third site, close to the nursery, had equally frequent fog but little wind. It was on the middle shelf that the panels collected the greatest volume of water.',
      'The full-sized device that now stands there resembles a volleyball net suspended between two posts. Instead of a single sheet of fabric, it uses two layers of mesh. As wind passes through the tiny openings, a proportion of the droplets strike a strand and stick to it. Further droplets join them until their combined weight causes them to slide downwards. An open trough, running the entire length of the lower edge, receives the falling water. A slight incline directs the flow towards an outlet at one end.',
      'From there a pipe takes the water into a small box packed with gravel. This material traps fragments of vegetation blown against the collector. The water continues downhill to a covered cistern immediately above the nursery, where several days’ supply can be stored. Flexible lines lead from its base to the rows of seedlings. The difference in height between the shelf and the growing beds is sufficient to move the water through the entire system. The project team had allowed for an electric pump in its original budget but never bought one.',
      'Keeping the panels working has proved more demanding than putting them up. When a gale tears a large section of fabric, the damage is obvious. A gradual loss of tension is harder to spot. Loose fabric billows in the wind, shedding some of its water beyond the edge of the channel below. To detect this problem, a caretaker stretches a cord between the posts each Monday and measures the gap between the cord and the centre of the fabric. The reading determines whether the fastenings need adjusting.',
      'The amount collected varies considerably. A single productive morning may provide more water than the nursery needs in a week, while a run of clear days can exhaust the reserve. Rather than plant a fixed number of seeds each month, the growers check the level in the storage tank before deciding how many trays to fill. They still purchase water from a tanker on occasion. Their records show that the most substantial saving has come in spring, when demand from the nursery and the frequency of fog both reach a peak.',
      'A proposal to extend the network to the village school has raised a different question. Water suitable for young trees may contain substances that make it unsuitable for drinking. The growers have therefore agreed to provide samples for analysis at a regional laboratory. In particular, the laboratory will compare samples drawn just after a long dry spell, when particles may have accumulated on the fabric, with those taken after several consecutive days of fog. Until the results are available, the school will continue to obtain its drinking water elsewhere.',
    ],
    groups: [
      tf([
        q(
          'A standard rain gauge can give a misleading impression of the moisture available on the ridge.',
          'TRUE',
          1,
          'Most of the water travels almost horizontally',
          '水滴横向移动，雨量计即使连续空置，也不能说明山脊没有水分。',
          ['a standard rain gauge', 'a conventional rain gauge']
        ),
        q(
          'The crew used a bucket because they needed water for growing trees.',
          'FALSE',
          2,
          'collected enough liquid to wash their tools',
          '试验者是维护工，水够清洗工具。为苗圃供水的设想是种植户随后提出的。',
          ['young trees', 'a nursery where young trees were being raised']
        ),
        q(
          'The growers had expected the highest of the three sites to be the most promising.',
          'TRUE',
          3,
          'At first they favoured the highest site',
          'had expected 问的是最初的判断，中间地带是测量后的最终选择。',
          ['had expected', 'At first they favoured'],
          'because 引导最初判断的原因；that 从句说明村里观察者的推测，后文 reversed 表明推测被推翻。'
        ),
        q(
          'The test panels were made locally.',
          'NOT GIVEN',
          3,
          'put up small test panels at three elevations',
          '文章交代了安装地点与海拔，没有说明板材由何地制造。当地人安装不等于当地制造。',
          ['test panels', 'small test panels']
        ),
        q(
          'Fog occurred less frequently near the nursery than on the middle shelf.',
          'FALSE',
          3,
          'had equally frequent fog but little wind',
          '此处比较的是起雾频率。两地一样常起雾，靠近苗圃的地点缺的是风。',
          ['less frequently', 'equally frequent fog']
        ),
      ]),
      {
        type: '图示标注',
        instruction: 'Label the diagram below. ' + one,
        limit: 1,
        diagram: 'fog-grid.svg',
        qs: [
          {
            ...q(
              'The two layers on the frame',
              'mesh',
              4,
              'two layers of mesh',
              '题目指框架中的双层材料。fabric 是材料统称，mesh 是原文明示的具体结构。',
              ['on the frame', 'suspended between two posts']
            ),
            alternatives: ['fabric'],
          },
          {
            ...q(
              'The open fitting below the fabric',
              'trough',
              4,
              'An open trough, running the entire length of the lower edge',
              '水先落进底边的长槽，之后才进入管道。图中箭头指向槽体。',
              ['below the fabric', 'the lower edge'],
              'running 至 lower edge 是插入的分词短语，主干为 An open trough receives the falling water。'
            ),
            alternatives: ['channel'],
          },
          q(
            'The contents of the small box',
            'gravel',
            5,
            'a small box packed with gravel',
            '填箱内用于拦截杂物的介质，而非被拦截的碎屑。',
            ['contents', 'packed with']
          ),
          {
            ...q(
              'The covered storage vessel',
              'cistern',
              5,
              'a covered cistern immediately above the nursery',
              '位于过滤箱下游、有盖且储水的容器。文后也称 tank。',
              ['storage vessel', 'where several days’ supply can be stored']
            ),
            alternatives: ['tank'],
          },
        ],
      },
      {
        type: '笔记填空',
        instruction: 'Complete the notes below. ' + one,
        limit: 1,
        context:
          'Operating the collector\n• Checks on the fabric\n    – A reduction in {10} may cause water to escape.\n    – A {11} provides a straight reference for a weekly measurement.\n• Water purchases\n    – The largest reduction in costs occurs in {12}.\n• Possible new users\n    – The suitability of the supply will be investigated by a regional {13}.',
        qs: [
          q(
            'A reduction that may lead to water loss',
            'tension',
            6,
            'A gradual loss of tension',
            '布面变松会鼓起，水越过槽边。gale 表示另一类显眼的损坏。',
            ['a reduction', 'a gradual loss']
          ),
          q(
            'A reference used for measurement',
            'cord',
            6,
            'stretches a cord between the posts each Monday',
            '测量以拉紧的细绳为参照；gap 是测到的间距。',
            ['weekly', 'each Monday']
          ),
          q(
            'Season of greatest saving',
            'spring',
            7,
            'the most substantial saving has come in spring',
            'largest reduction in costs 指节省最多的季节；此时苗圃需求与起雾频率同时达到峰值。',
            ['largest reduction in costs', 'most substantial saving']
          ),
          q(
            'Where the water will be tested',
            'laboratory',
            8,
            'samples for analysis at a regional laboratory',
            '调查水质由地区实验室负责，学校只是潜在用水方。',
            ['will be investigated', 'samples for analysis']
          ),
        ],
      },
    ],
  },
  {
    id: 'dr2',
    kind: 'reading',
    set: 1,
    part: 2,
    title: 'When the example disappears',
    topic: '教育心理 · 学习迁移',
    lines: [
      'A trainee bicycle mechanic who fitted a brake cable perfectly on Tuesday may have considerable trouble repeating the operation on Wednesday. Nothing about the bicycle has changed, and the trainee can still recall the names of all the components. What has gone missing is the half-assembled bicycle that stood on the next bench during the first lesson. A glance at its exposed cable had resolved a series of small uncertainties without either the trainee or the instructor being aware of them. Incidents of this kind led four workshops in the Eastbank training network to reconsider how they used demonstrations.',
      'At the network’s annual meeting, instructors agreed to separate two questions that had previously been treated as equivalent. How many trainees could finish a repair during a lesson? And how many could recognise which procedure to use when presented with a different fault a week later? The first measure mattered to workshops whose customers expected to collect their bicycles that afternoon. The second mattered to employers who would eventually send junior staff out to work alone. Each workshop devised a way of testing the relationship between the two.',
      'At Bridge Street, instructor Mara Ellis started with a familiar teaching aid. Photographs above the bench showed every stage of a repair, including how to tell whether the cable was correctly seated. As the morning progressed, Ellis covered up the pictures one at a time, beginning with the final stage. Trainees therefore had to complete an increasingly long sequence from memory. She deliberately left the first photograph on display until the end. It showed the angle from which to inspect the brake, a detail that experienced mechanics rarely thought to explain.',
      'Across town, Joseph Neri retained every picture throughout the lesson but introduced a second series showing work on another model. The two bicycles looked almost identical, although the fastening on one required the cable to be threaded in the opposite direction. Trainees had to explain to a partner why a step that worked on one machine would fail on the other. Neri recorded their conversations. In the most productive exchanges the word ‘because’ was often followed by a gesture towards the bicycle rather than by a technical description.',
      'Leena Shah, at the station workshop, was concerned that those with the least experience spent most of their time watching someone else work. She gave each trainee a faulty wheel and asked them to attempt a diagnosis before she demonstrated anything. No tools were issued at this point. Several trainees proposed procedures that would have damaged the wheel if carried out. Once the demonstration began, however, these same individuals were particularly quick to ask about the consequences of using the wrong tool. Their unsuccessful proposals appeared to have given them a reason to pay attention.',
      'The fourth instructor, Kit Park, had planned to make a video showing a repair from the mechanic’s point of view. During filming, a reflection in a window revealed that the mechanic kept looking towards a tray just outside the frame. The components had been laid out in the order in which they would be needed. Park filmed a second version with everything in a single container. This time the mechanic paused occasionally to sort through the pieces, exposing decisions that viewers of the first recording would never have suspected were involved.',
      'A week later, independent examiners visited all four sites. Each participant received an unfamiliar bicycle with two apparent defects, only one of which required immediate attention. Before picking up a tool, the participant had to put a sticker beside the more urgent fault and give a reason for the choice. The examiners then supplied a printed instruction sheet and timed the repair. To prevent the quality of the written material from affecting the comparison, identical sheets were used at every site. The examiners did not know which method each instructor had adopted.',
      'The results gave the network little basis for ranking the four approaches. The groups differed in their previous experience, and some had spent considerably longer on the original lesson than others. There was, nevertheless, a striking pattern within each workshop. The speed with which individuals had completed the supervised repair was a poor guide to their ability to select the urgent fault. In several cases a trainee who had needed repeated assistance during the lesson made an excellent diagnosis and then took an unusually long time to finish the repair.',
      'The network now asks instructors to record separately the help provided in reaching a decision and the help provided in carrying it out. A student may need a diagram to locate a particular bolt yet have no difficulty deciding which part is responsible for a noise. Conversely, someone who handles a spanner with ease may depend entirely on the instructor to identify the problem. The extra entry on the assessment form takes seconds to complete. Its value lies in directing the next lesson towards the decision or action that still requires support.',
    ],
    groups: [
      {
        type: '段落标题匹配',
        instruction:
          'Choose the correct heading for each of paragraphs A–E from the list of headings below. Use each heading once only.',
        labels: ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii'],
        options: [
          'A costly delay in returning bicycles to customers',
          'Learning by contrasting two similar cases',
          'An unnoticed source of assistance',
          'The benefits of identifying a problem before being shown a solution',
          'A visual guide gradually withdrawn',
          'A disagreement over the correct names for parts',
          'Two different ways of judging success',
          'A decision to replace photographs with film',
        ],
        qs: [
          q(
            'Paragraph A',
            'iii',
            1,
            'without either the trainee or the instructor being aware of them',
            '学员暗中借助邻桌实物消除疑问，师生双方都没有意识到。零件名称只是排除记忆因素的细节。',
            ['unnoticed', 'without either the trainee or the instructor being aware']
          ),
          q(
            'Paragraph B',
            'vii',
            2,
            'separate two questions that had previously been treated as equivalent',
            '课堂能否完成与日后能否独立判断是两个指标。取车时间只是其中一个指标的现实背景。',
            ['judging success', 'two questions that had previously been treated as equivalent']
          ),
          q(
            'Paragraph C',
            'v',
            3,
            'covered up the pictures one at a time',
            '逐幅遮住照片使学员承担更多记忆任务；最后保留第一张也是渐进撤除的一部分。',
            ['gradually withdrawn', 'covered up the pictures one at a time']
          ),
          q(
            'Paragraph D',
            'ii',
            4,
            'why a step that worked on one machine would fail on the other',
            '两辆车外形相近，关键操作相反。整段重点是用比较来理解差别。',
            ['contrasting two similar cases', 'looked almost identical']
          ),
          q(
            'Paragraph E',
            'iv',
            5,
            'Their unsuccessful proposals appeared to have given them a reason to pay attention',
            '先尝试诊断让学员带着疑问看示范。注意方案并未真的执行，轮子没有受损。',
            ['before being shown a solution', 'before she demonstrated anything'],
            'would have damaged 表示本来可能造成的后果，if carried out 省略了主语与 were。'
          ),
        ],
      },
      {
        type: '特征匹配',
        instruction:
          'Match each action with the correct instructor, A–D. You may use any letter more than once.',
        options: ['Mara Ellis', 'Joseph Neri', 'Leena Shah', 'Kit Park'],
        reusable: true,
        qs: [
          q(
            'Changed the arrangement of materials after observing an expert at work',
            'D',
            6,
            'filmed a second version with everything in a single container',
            '录像中的反光暴露出零件托盘的提示作用，Park 随后改用一个容器装全部零件。',
            ['changed the arrangement', 'everything in a single container']
          ),
          q(
            'Kept one image visible because it conveyed information experts tended to omit',
            'A',
            3,
            'a detail that experienced mechanics rarely thought to explain',
            'Ellis 一直保留首图，因为图上展示了老手往往省略的观察角度。',
            ['experts tended to omit', 'experienced mechanics rarely thought to explain']
          ),
          q(
            'Noted that learners could give an explanation without putting it entirely into words',
            'B',
            4,
            'a gesture towards the bicycle rather than by a technical description',
            'Neri 发现学员以手势接续 because，用车上实物辅助解释。',
            ['without putting it entirely into words', 'a gesture towards the bicycle']
          ),
          q(
            'Withheld equipment while students worked out what was wrong',
            'C',
            5,
            'No tools were issued at this point',
            'Shah 让学员先诊断，尚未发放工具。G 段也提到工具，但那是考官的安排。',
            ['withheld equipment', 'No tools were issued']
          ),
        ],
      },
      {
        type: '摘要填空',
        instruction: 'Complete the summary below. ' + one,
        limit: 1,
        context:
          'The follow-up assessment\nThe assessors presented trainees with an unfamiliar bicycle. A {10} was used to mark the fault that had priority. After explaining this choice, each trainee received written guidance. The assessors measured how long the {11} took. Differences in the trainees’ earlier {12} made it difficult to compare workshops. At every site, however, the {13} of the initial supervised task gave little indication of a trainee’s ability to prioritise faults.',
        qs: [
          q(
            'Marker used on the bicycle',
            'sticker',
            7,
            'put a sticker beside the more urgent fault',
            '用贴纸标出需要优先处理的故障，随后才发说明书。',
            ['had priority', 'more urgent']
          ),
          q(
            'Activity timed by assessors',
            'repair',
            7,
            'timed the repair',
            '计时对象是修理过程，选故障和解释理由在计时之前。',
            ['measured how long', 'timed']
          ),
          q(
            'A difference between trainee groups',
            'experience',
            8,
            'The groups differed in their previous experience',
            'earlier 对应 previous。练习时间也不一致，但题干限定为学员先前已有的经历。',
            ['earlier', 'previous']
          ),
          q(
            'Feature of the supervised task with little predictive value',
            'speed',
            8,
            'The speed with which individuals had completed the supervised repair was a poor guide',
            '最初完成任务的快慢不能有效预测之后的判断力。题目询问预测指标，并非诊断的质量。',
            ['gave little indication', 'was a poor guide'],
            'with which 引导定语从句修饰 speed，抽出主干便是 The speed was a poor guide。'
          ),
        ],
      },
    ],
  },
  {
    id: 'dr3',
    kind: 'reading',
    set: 1,
    part: 3,
    title: 'Who gains an evening at the museum?',
    topic: '公共政策 · 文化服务评估',
    lines: [
      'Imagine a city museum which, having begun to stay open on Thursday evenings, announces that its new policy has attracted 12,000 visitors in a year. A journalist could reasonably ask how many had never entered the building before. I would start with a less obvious question. How many people who came on Thursday evening would otherwise have come on Saturday morning? The distinction matters because a turnstile registers an entrance, whereas the public promise made on behalf of extended hours usually concerns an opportunity that was previously unavailable.',
      'It would be tempting to subtract every visit transferred from Saturday and dismiss the remainder as the only authentic gain. That calculation has a certain administrative appeal. It is also remarkably insensitive to what happens inside a busy museum. A family freed from the pressure of a queue may spend an hour examining a single case. A child who would previously have seen a display of insects over the shoulders of adults may now have a view of her own. Neither experience will appear in a count of additional visitors.',
      'One response is to ask people directly whether the change has made a difference to them. But a survey conducted in the galleries will miss a group whose experience is particularly relevant to the policy. These are the people who still cannot get there. A cleaner who finishes work at half past eight may be as effectively excluded by a nine o’clock closure as by a five o’clock one if the journey to the museum takes forty minutes. A cheerful set of exit interviews can therefore coexist with the continued exclusion of the very residents the initiative was intended to reach.',
      'A neighbourhood survey would improve matters, provided that the question put to respondents went beyond whether they liked the idea of late opening. A public library, a swimming pool and a museum may all receive enthusiastic support from the same person for the same evening. That person cannot be in all three places at once. Asking residents to reconstruct their movements on a particular Thursday, including the obligations they could not readily rearrange, would tell us more about the practical reach of an institution than a collection of votes in favour of longer hours.',
      'Critics of such investigations sometimes point to the expense of finding out what did not happen. Their objection deserves serious consideration. A museum with one spare member of staff might reasonably prefer to put that person on the front desk rather than send them out with a questionnaire. Yet much of what is needed may already be collected by organisations whose responsibilities overlap with those of the museum. A transport authority, for instance, may have excellent information about the last bus that leaves the city centre for each suburb, and about the reliability of those services in winter.',
      'Consider a district served by a bus that leaves at eight. Bringing the opening of the evening programme forward by half an hour might allow residents to see an entire performance and still get home. Keeping the building open an hour later would do nothing for them. We tend to picture access as a quantity that rises steadily with the number of hours printed on the door. In practice, it can change abruptly at the point where two independent timetables happen to fit together.',
      'An equally important timetable hangs in the staff room. If the person who runs a Thursday evening workshop must take Friday morning off, a school party may lose its only chance to work with a specialist. Simply recording the hours for which the front door is unlocked conceals this exchange. A visitor may still walk into the museum on Friday, but what she can do once she gets there has changed. An honest assessment should identify services displaced as well as visits gained, even where the displaced activity is harder to count.',
      'One solution occasionally proposed is to designate a single late evening for every cultural institution in the city. Such a scheme would certainly be easy to advertise. Whether it would be sensible to adopt it depends on a matter that publicity departments are poorly placed to settle. If the same festival technicians, language interpreters and volunteer guides are needed by several venues, simultaneous opening may diminish the range of activities available at each. Where those resources are plentiful, a common evening might instead allow small venues to benefit from the audience drawn by a larger neighbour.',
      'There is a useful discipline in asking a museum to specify, before it changes its hours, one concrete difficulty that a particular group of residents encounters. The museum might then try a revised schedule for a term and check whether that difficulty has become less common. It should also name a service that could suffer and watch what happens to it. The resulting account may lack the splendid simplicity of a figure such as 12,000. It would, however, give the city a basis for deciding whether to renew the experiment, alter it or spend the same money on an entirely different means of opening its collections to the public.',
    ],
    groups: [
      single([
        mc(
          q(
            'Why does the writer prefer the question about Saturday morning?',
            'C',
            1,
            'would otherwise have come on Saturday morning',
            '换一个时段参观不一定增加原本无法获得的机会。作者关心时间转移，未质疑闸机的机械精度。',
            ['a change in the timing', 'would otherwise have come on Saturday morning'],
            'would otherwise have come 表示假如没有延长开放时间，访客本来会在周六到来。'
          ),
          'It can reveal whether the equipment used to count visits is reliable.',
          'It can establish which exhibits are most popular at weekends.',
          'It distinguishes a change in the timing of a visit from a new opportunity.',
          'It identifies the best day for interviewing first-time visitors.'
        ),
        mc(
          q(
            'What is the purpose of the example of the child looking at insects?',
            'A',
            2,
            'may now have a view of her own',
            '人群减少让原来的访客也能看清展品，表明数字不变时体验仍可改善。没有讨论专为儿童设计的展览。',
            ['improve a visit', 'a view of her own']
          ),
          'To illustrate how redistribution can improve a visit',
          'To question the educational value of a particular display',
          'To explain why family visits take longer in the evening',
          'To show which age group accounts for the increase in attendance'
        ),
        mc(
          q(
            'What weakness of exit interviews does the writer identify?',
            'D',
            3,
            'a survey conducted in the galleries will miss a group',
            '在馆内发问接触不到仍被挡在门外的居民。这是抽样范围的缺陷，并非受访者隐瞒想法。',
            ['outside the sample', 'will miss a group']
          ),
          'Visitors may be reluctant to criticise museum staff.',
          'The survey results are difficult for journalists to understand.',
          'People often forget how long the journey has taken.',
          'Some intended beneficiaries are outside the sample.'
        ),
        mc(
          q(
            'Why are a library and a swimming pool mentioned in paragraph D?',
            'B',
            4,
            'That person cannot be in all three places at once',
            '同一人可以支持三处延时开放，却不能同时使用三处。支持政策和实际参与有差距。',
            ['approval', 'enthusiastic support']
          ),
          'To recommend that museums share their booking systems',
          'To show why expressions of approval may exaggerate likely use',
          'To suggest that sport attracts a wider audience than culture',
          'To explain why one neighbourhood needs more facilities'
        ),
      ]),
      yn([
        q(
          'The cost of investigating barriers to museum attendance is a legitimate concern.',
          'YES',
          5,
          'Their objection deserves serious consideration',
          '作者认可成本问题值得认真考虑，即使随后提出可复用其他机构资料。',
          ['a legitimate concern', 'deserves serious consideration']
        ),
        q(
          'Transport authorities should contribute to the wages of museum staff who work late.',
          'NOT GIVEN',
          5,
          'A transport authority, for instance, may have excellent information',
          '作者建议了解公交数据，未就交通部门分担工资表达看法。',
          ['Transport authorities', 'a transport authority']
        ),
        q(
          'Each additional hour of opening produces a comparable increase in access.',
          'NO',
          6,
          'it can change abruptly at the point where two independent timetables happen to fit together',
          '作者质疑每多开一小时都能带来相似收益。赶不上末班车时，延后闭馆也毫无帮助。',
          ['a comparable increase', 'rises steadily']
        ),
        q(
          'An evaluation should take account of activities that disappear from the daytime programme.',
          'YES',
          7,
          'An honest assessment should identify services displaced as well as visits gained',
          '周五学校团体可能失去专家服务。这类被挤掉的项目也应纳入评估。',
          ['activities that disappear', 'services displaced']
        ),
        q(
          'The convenience of advertising a citywide late evening is sufficient reason to introduce it.',
          'NO',
          8,
          'Whether it would be sensible to adopt it depends on a matter that publicity departments are poorly placed to settle',
          '作者承认统一宣传方便，却指出还应考察共享人员够不够用。sufficient 把一个优点扩大为充分条件。',
          ['convenience of advertising', 'easy to advertise'],
          'Whether 引导整句主语，谓语是 depends，that 引导定语从句修饰 matter。'
        ),
      ]),
      {
        type: '句尾匹配',
        instruction: 'Complete each sentence with the correct ending, A–H, below. Use each ending once only.',
        options: [
          'make more specialist activities available on Friday mornings.',
          'help people who rely on the last bus of the evening.',
          'give a misleading account of the services on offer.',
          'avoid the need to identify a particular group of residents.',
          'bring visitors to less prominent institutions.',
          'enable an institution to test whether a specific obstacle has been reduced.',
          'leave several museums competing for the same personnel.',
          'demonstrate that a longer trial will always be necessary.',
        ],
        qs: [
          q(
            'Rescheduling the start of a performance could',
            'B',
            6,
            'allow residents to see an entire performance and still get home',
            '末班车时间固定，提前开场才可能让依靠公交的人看完整场。',
            ['rescheduling the start', 'bringing the opening of the evening programme forward']
          ),
          q(
            'Measuring access by the time the building is unlocked could',
            'C',
            7,
            'conceals this exchange',
            '门开着不代表专家仍在，单看开放时长会掩盖服务内容的改变。',
            ['give a misleading account', 'conceals this exchange']
          ),
          q(
            'Holding events at the same time when skilled workers are scarce could',
            'G',
            8,
            'the same festival technicians, language interpreters and volunteer guides are needed by several venues',
            '同一批人被多家场馆同时需要，造成竞争。E 对应资源充足的条件。',
            ['personnel', 'festival technicians, language interpreters and volunteer guides']
          ),
          q(
            'Coordinating opening times where venues have sufficient staff could',
            'E',
            8,
            'allow small venues to benefit from the audience drawn by a larger neighbour',
            '充足的人手使小场馆有机会分享邻近大馆带来的观众。别将前题的人手短缺条件带入本题。',
            ['sufficient staff', 'those resources are plentiful']
          ),
          q(
            'A trial based on a clearly defined local problem could',
            'F',
            9,
            'check whether that difficulty has become less common',
            '先指出某群体的具体困难，再检查困难出现的频率。试验的结果也可能是停止项目。',
            ['a specific obstacle', 'that difficulty']
          ),
        ],
      },
    ],
  },
  {
    id: 'dr4',
    kind: 'reading',
    set: 2,
    part: 1,
    title: 'The colours of a buried workshop',
    topic: '考古学 · 纺织与染色技术',
    lines: [
      'When a trench was dug for a new heating pipe beside the old harbour of Ravelin, the work exposed a brick floor marked by a row of circular depressions. Local historians knew from tax records that cloth had been traded on the waterfront, but none of the surviving documents indicated where it was produced. The depressions could have held the bases of large wooden tubs. Whether these had belonged to a laundry, a dye house or a business preparing fish for export was initially impossible to tell.',
      'The first useful clue came from a drain running along one side of the floor. Its upper end had been blocked by a mass of short fibres, most of them wool. Beneath the blockage lay a deposit of dark mud in which scraps of brightly coloured material were still visible. Exposed to the air, these scraps rapidly lost their colour. The excavators covered the remaining section of drain with damp cloth and called in a team specialising in the recovery of fragile textiles.',
      'Three finds proved especially informative. In a narrow crack between two bricks, the specialists found a twist of red yarn. It was held in place by a bent pin, and there was no sign of stitching. Close to the doorway lay a piece of yellow cloth with a finished edge. This edge had been folded over a strip of leather, perhaps to prevent wear. Finally, a lump of clay lifted from the bottom of a tub impression contained a length of blue thread wound tightly around a small bone.',
      'The team wanted to find out whether the three colours came from plants that had once grown near the harbour. The colour of a surviving thread is seldom a reliable guide to the material used to dye it. A single plant can yield several shades, depending on the treatment of the fibre before it is immersed in the dye bath. In addition, prolonged contact with substances in the soil may alter the appearance of a textile long after it has been discarded.',
      'To provide material for comparison, the researchers established a reference collection. They obtained undyed wool from a single flock and divided it into equal bundles. Each bundle was washed in warm water to remove grease. A potter supplied a series of bowls of the same size, all with a white interior so that changes in the liquid could be seen easily. The researchers heated a different quantity of crushed bark in each bowl, keeping the volume of water constant. After an hour they poured the liquid through linen to remove solid matter. The procedure was repeated with bark from several other species, some yielding reds and others yellows.',
      'One bundle was then lowered into each bowl and left there until the contents had cooled. Once removed, the bundles were hung in the shade to dry. A short strand from each was stitched to a card bearing a code. Only the technician responsible for preparing the bowls knew which recipe the code represented. The rest of each bundle was placed in a tray of wet sediment from a part of the harbour where no industrial activity had been recorded.',
      'Every six weeks the team retrieved a few strands from each tray and compared them with the material on the cards. To keep the lighting consistent, the comparisons took place in a cabinet fitted with a special lamp. The results were recorded independently by two observers. When they disagreed about the degree of change, a third observer was asked to examine the strands without being told what the others had decided. The team also photographed each sample beside a scale showing a range of greys.',
      'After nine months several quite distinct reds had become almost indistinguishable to the eye. The yellow samples, by contrast, remained surprisingly easy to tell apart. A chemical examination of the ancient yarn revealed traces of a substance also present in the bark of a tree that grows along the river. Since the same substance occurs in several imported plants, however, its presence could not establish where the original dye had been obtained.',
      'An unexpected source of evidence eventually emerged from the underside of the brick floor. When a loose brick was lifted for conservation, its lower surface was found to carry the impression of a woven fabric. Similar marks appeared on nine more bricks. Their regular spacing suggests that wet bricks had been laid out on sheets of coarse cloth to dry. The harbour may therefore have been a place where textiles were routinely used in the manufacture of other goods as well as being traded in their own right.',
    ],
    groups: [
      {
        type: '表格填空',
        instruction: 'Complete the table below. ' + one,
        limit: 1,
        context:
          'Finds from the workshop\nColour | Where the find was discovered | Associated object or material\nRed | in a {1} in the floor | a damaged {2}\nYellow | near the {3} | a strip of {4}\nBlue | inside a piece of clay | a small {5}',
        qs: [
          q(
            'Location of the red yarn',
            'crack',
            3,
            'In a narrow crack between two bricks',
            '介词 in 要求填容纳红线的缝隙，bricks 是缝隙两侧的物体。',
            ['in the floor', 'between two bricks']
          ),
          q(
            'Damaged object holding the yarn',
            'pin',
            3,
            'held in place by a bent pin',
            'bent 是弯曲变形，题面用 damaged 概括。',
            ['damaged', 'bent']
          ),
          q(
            'Place near the yellow cloth',
            'doorway',
            3,
            'Close to the doorway lay a piece of yellow cloth',
            '地点状语前置，先出现地点再出现黄色布料。',
            ['near', 'Close to'],
            '正常语序是 a piece of yellow cloth lay close to the doorway，lay 意为位于。'
          ),
          q(
            'Material touching the yellow cloth',
            'leather',
            3,
            'folded over a strip of leather',
            'a strip of 后填材质。edge 指被折起的布边，不能用来表示所衬的材料。',
            ['associated material', 'a strip of leather']
          ),
          q(
            'Object wrapped in blue thread',
            'bone',
            3,
            'blue thread wound tightly around a small bone',
            'clay 包住了整件发现物，蓝线直接缠着的是一小块骨头。',
            ['wrapped in', 'wound tightly around']
          ),
        ],
      },
      {
        type: '流程填空',
        instruction: 'Complete the flow chart below. ' + one,
        limit: 1,
        context:
          'Preparing modern comparison samples\nWash equal quantities of wool to get rid of {6}.\n↓\nHeat varying amounts of {7} in a fixed quantity of water.\n↓\nFilter the dye using {8}, then immerse the wool.\n↓\nDry the wool away from direct sunlight.\n↓\nAttach a strand to a card marked with a {9}.\n↓\nBury the remaining wool in wet {10}.',
        qs: [
          q(
            'Substance removed from the wool',
            'grease',
            5,
            'washed in warm water to remove grease',
            '洗涤的目的是去油脂，warm water 是使用的手段。',
            ['get rid of', 'remove']
          ),
          q(
            'Ingredient whose amount was varied',
            'bark',
            5,
            'heated a different quantity of crushed bark in each bowl',
            '树皮用量改变，水量保持不变。限一词，不能连 crushed 一起写。',
            ['varying amounts', 'a different quantity'],
            'keeping 引导伴随动作，the volume of water 是宾语，constant 作宾补，说明保持不变的量。'
          ),
          q(
            'Material used to filter the liquid',
            'linen',
            5,
            'poured the liquid through linen to remove solid matter',
            '液体穿过亚麻布，留下固体；wool 是待染材料。',
            ['filter', 'poured the liquid through']
          ),
          q(
            'Identification mark on the card',
            'code',
            6,
            'stitched to a card bearing a code',
            '卡片上标记的是代号，配方只有技术人员知道。',
            ['marked with', 'bearing']
          ),
          q(
            'Material surrounding the remaining wool',
            'sediment',
            6,
            'placed in a tray of wet sediment',
            '放置剩余羊毛的是一盘潮湿沉积物；tray 是容器。',
            ['remaining wool', 'The rest of each bundle']
          ),
        ],
      },
      {
        type: '简答题',
        instruction: 'Answer the questions below. ' + two,
        limit: 2,
        qs: [
          {
            ...q(
              'Where did the researchers examine the wool under controlled lighting?',
              'cabinet',
              7,
              'the comparisons took place in a cabinet fitted with a special lamp',
              '题目问比较的地点。lamp 是光源，观察样本的场所是箱体。',
              ['under controlled lighting', 'To keep the lighting consistent']
            ),
            alternatives: ['a cabinet'],
          },
          {
            ...q(
              'Which colour remained easy to distinguish in its different shades?',
              'yellow',
              8,
              'The yellow samples, by contrast, remained surprisingly easy to tell apart',
              '红色样本变得几乎无法区分；by contrast 提示黄色样本的情况相反。',
              ['distinguish', 'tell apart']
            ),
            alternatives: ['yellow samples'],
          },
          {
            ...q(
              'What had the bricks apparently been laid on while they were drying?',
              'coarse cloth',
              9,
              'wet bricks had been laid out on sheets of coarse cloth to dry',
              '砖的下表面印有织物纹路，据此推断湿砖放在粗布上晾干。不能写超出两词限制的 sheets of coarse cloth。',
              ['while they were drying', 'to dry']
            ),
            alternatives: ['cloth', 'woven fabric', 'fabric'],
          },
        ],
      },
    ],
  },
  {
    id: 'dr5',
    kind: 'reading',
    set: 2,
    part: 2,
    title: 'Where do the moths cross?',
    topic: '城市生态 · 动物迁移研究',
    lines: [
      'Viewed from a train in daylight, the cutting through the centre of Fernbridge looks like an unusually long, narrow garden. Elder bushes hang over the retaining walls and wild flowers grow almost to the edge of the ballast. On a map the strip forms a continuous green line linking two substantial areas of woodland. For the city’s planning department, the temptation was to colour the line dark green and count it as a route along which wildlife could move safely between the woods. A group of local naturalists asked the department to leave it in pencil for a while.',
      'Their doubts concerned an insect rarely noticed by passengers. A small moth feeds on the nectar of flowers on both sides of the cutting, and its caterpillars eat the leaves of a shrub that grows in both woods. Adults are quite capable of covering the distance between them in a night. But the cutting passes under six bridges. Three carry roads, two carry footpaths and one supports a row of shops. While vegetation continues beneath several of these structures, the pattern of illumination changes sharply as one passes from the open track to the space under a bridge.',
      'A previous investigation had found large numbers of moths close to the bridges, apparently confirming the value of the strip. That conclusion troubled the naturalists. A crowd of people outside a theatre, they pointed out, might indicate that the doors had yet to open. The greater the delay in admitting the audience, the larger the crowd would grow. In much the same way, a high density of insects near a bridge could be evidence of an obstacle rather than proof that the insects were travelling freely.',
      'To investigate movement directly, the team caught moths at dusk and marked a small patch on one wing of each insect with coloured powder. The colour identified the place of release. Different colours were assigned to the same site on successive nights so that any difference in the visibility of the powders would not consistently favour one location. Traps were set on both sides of each bridge, at equal distances from its centre. A separate team inspected them just before dawn and recorded where each marked moth was found.',
      'There was a complication. The traps themselves used a weak light to attract insects. It was conceivable that they were drawing moths through a space the insects would otherwise have avoided. On alternate nights the team therefore replaced the traps with cameras that could detect movement in darkness. The images rarely showed the marks in sufficient detail to reveal where a moth had started its journey. They did, however, provide an independent record of the number of insects moving beneath each bridge and the direction in which they were flying.',
      'During the first fortnight the two methods produced much the same ranking of the six crossings. The bridge carrying the shops had surprisingly heavy traffic, even though it was by far the widest. A narrow footbridge at the eastern end of the line recorded the least. Under the former there was a continuous band of shadow beside the wall. Under the latter a newly installed lamp shone directly across the cutting, illuminating both walls and the vegetation at their base.',
      'With the agreement of the railway operator, an engineer fitted a shield to the offending lamp. The footpath above remained as bright as before, but a strip of darkness was restored below. Within a few nights the cameras were recording considerably more crossings. Then a spell of unusually warm weather brought a rise in moth numbers throughout the city. To separate these effects, the team compared the proportion of approaching insects that completed the crossing before and after the shield was fitted. That proportion, too, had risen.',
      'The naturalists resisted a suggestion that identical shields be fitted at every bridge immediately. Only one species had been marked, and the cameras could not always distinguish it from other moths of similar size. Moreover, the work had taken place during the brief period when the shrubs at the eastern end of the cutting were in flower. An insect travelling towards a rich supply of nectar might tolerate conditions that it would avoid later in the season, when there was less to be gained from the journey.',
      'For the next survey the team intends to recruit gardeners whose plots border the railway. They will be asked to record the opening of the first flowers on selected shrubs and the date by which the last flowers have fallen. The gardeners will receive no information about the nights on which the lamps are being adjusted. With a record of food availability that is independent of the lighting programme, the researchers hope to learn when a modest alteration to a lamp is most likely to make the difference between a line on a map and a usable route.',
    ],
    groups: [
      {
        type: '信息匹配',
        instruction:
          'Which paragraph contains the following information? Choose the correct letter, A–I. You may use any letter more than once.',
        labels: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'],
        reusable: true,
        qs: [
          q(
            'a reason why insects might accept an unfavourable route at one time of year',
            'H',
            8,
            'An insect travelling towards a rich supply of nectar might tolerate conditions that it would avoid later in the season',
            '花开时食物丰厚，可能值得忍受不利条件。I 段是未来验证方法。',
            ['accept an unfavourable route', 'tolerate conditions']
          ),
          q(
            'a comparison with human behaviour to illustrate a possible error of interpretation',
            'C',
            3,
            'A crowd of people outside a theatre',
            '剧院外聚集的人可能在等待入场。以此说明聚集也可能意味着通行受阻。',
            ['human behaviour', 'A crowd of people outside a theatre']
          ),
          q(
            'an unexpected contrast between the size of a structure and the number of insects using it',
            'F',
            6,
            'surprisingly heavy traffic, even though it was by far the widest',
            '最宽的桥下反而通行频繁，与最窄的一处形成对比。',
            ['number of insects', 'traffic']
          ),
          q(
            'a proposal to involve local residents without telling them about some aspects of the study',
            'I',
            9,
            'The gardeners will receive no information about the nights on which the lamps are being adjusted',
            '受邀居民是铁路附近的园丁；不告知的是调灯日期。',
            ['local residents', 'gardeners whose plots border the railway']
          ),
          q(
            'a difficulty in telling one species of moth from another in camera images',
            'H',
            8,
            'could not always distinguish it from other moths of similar size',
            'H 段说的是分辨相近物种，E 段说的是辨认个体的出发地。',
            ['telling one species from another', 'distinguish it from other moths']
          ),
        ],
      },
      {
        type: '句子填空',
        instruction: 'Complete the sentences below. ' + one,
        limit: 1,
        context:
          'The researchers applied {6} to part of each moth’s wing.\nThe traps were checked shortly before {7}.\nEvery other night, the trapping equipment was replaced with {8}.\nIn addition to counting insects, the alternative method indicated their {9} of travel.',
        qs: [
          q(
            'Material applied to the wing',
            'powder',
            4,
            'marked a small patch on one wing of each insect with coloured powder',
            '空格填一种涂在翅膀上的物质，颜色用于表示释放点。只取名词。',
            ['applied', 'marked a small patch']
          ),
          q(
            'Time of trap inspection',
            'dawn',
            4,
            'inspected them just before dawn',
            '捕捉发生在黄昏，检查发生在次日天亮前。两个时间对应不同动作。',
            ['checked shortly before', 'inspected them just before']
          ),
          q(
            'Alternative monitoring equipment',
            'cameras',
            5,
            'On alternate nights the team therefore replaced the traps with cameras',
            'every other night 指隔一晚。镜头记录黑暗中的运动，原词是复数。',
            ['Every other night', 'On alternate nights']
          ),
          q(
            'Information about travel',
            'direction',
            5,
            'the direction in which they were flying',
            '镜头难以看清标记，却能看出运动方向。地点与方向需要区别。',
            ['of travel', 'in which they were flying'],
            'did 在 They did, however, provide 中起强调作用，number 与 direction 是并列的记录内容。'
          ),
        ],
      },
      {
        type: '多项选择',
        instruction:
          'Choose TWO letters, A–E. Which TWO observations did the researchers report after the shield had been fitted?',
        options: [
          'The path used by pedestrians became darker.',
          'A greater share of insects approaching the bridge got through.',
          'Moth numbers fell away from the railway.',
          'Fewer species were seen near the shops.',
          'The cameras detected a rise in the number of crossings.',
        ],
        unordered: true,
        qs: [
          q(
            'First selection',
            'B',
            7,
            'That proportion, too, had risen',
            '研究者用成功穿过的比例来排除全市总量上升的影响。A 与步道亮度不变冲突。',
            ['a greater share', 'That proportion, too, had risen'],
            'that completed the crossing 修饰 insects，主句比较的是 proportion，不能只看飞蛾总数。'
          ),
          q(
            'Second selection',
            'E',
            7,
            'the cameras were recording considerably more crossings',
            '镜头记录到更多通行。天气变暖后全市飞蛾也增加了，因此仍需结合比例判断；文中没有商店附近物种变少的信息。',
            ['a rise in the number', 'considerably more crossings']
          ),
        ],
      },
      tf([
        q(
          'The naturalists recommended fitting shields at all six bridges straight away.',
          'FALSE',
          8,
          'resisted a suggestion that identical shields be fitted at every bridge immediately',
          '推广确实被提议，但自然观察者持保留态度。注意提议和他们自己的意见相反。',
          ['straight away', 'immediately']
        ),
        q(
          'The gardeners taking part in the next survey will be paid for recording flowering dates.',
          'NOT GIVEN',
          9,
          'They will be asked to record the opening of the first flowers',
          '任务及观察日期均有说明，报酬安排没有交代，不能推断有偿或无偿。',
          ['recording flowering dates', 'record the opening of the first flowers']
        ),
      ]),
    ],
  },
  {
    id: 'dr6',
    kind: 'reading',
    set: 2,
    part: 3,
    title: 'Can a work of art outlive its software?',
    topic: '数字艺术 · 作品的真实性',
    lines: [
      'In the entrance hall of a gallery, a visitor steps on a square of carpet and hears a chord from a loudspeaker. A second visitor joins her and the chord thickens. By the time there are ten people on the carpet, the sound has become a dense vibration that can be felt through the soles of their shoes. The installation, called Assembly, has been in storage for fifteen years. When the gallery decides to show it again, the computer that once converted the signals from the carpet into sound refuses to start.',
      'The gallery owns a spare machine of the same model. An engineer gets it working, but warns that the replacement is likely to fail in much the same way as its predecessor. A programmer offers to rewrite the software for a contemporary device. She promises that a person standing on any given square will produce precisely the same combination of notes as before. Is this enough to justify placing the artist’s name beside the result? A surprising number of perfectly sensible answers to that question rest on an assumption that deserves closer examination.',
      'The assumption is that we can draw a clear line between the work itself and the equipment that happens to deliver it. There are good historical reasons for finding the distinction attractive. A string quartet can be heard on instruments made long after the composer died, and few listeners would argue that the music had thereby ceased to be the composer’s. A score tells the players which features of a performance they are expected to reproduce. It leaves them considerable discretion over others. We have learned, over centuries, how to read its silences as well as its instructions.',
      'A computer programme also consists of instructions. Unlike a musical score, however, it may specify in extraordinary detail a procedure to which the artist attached no importance whatsoever. A programmer may have chosen a particular way of ordering incoming signals simply because it was economical in its use of memory. Conversely, a delay that was critical to the experience of the piece may appear nowhere in the code. It may have arisen from the time an elderly processor took to perform the calculations asked of it.',
      'In Assembly, for example, the new machine responds so promptly that the audience quickly discovers the relationship between a footstep and a change in pitch. With the earlier machine, the delay was just long enough for visitors to suspect that the sound was responding to someone else’s movements. They watched one another and experimented, often negotiating who should move next. The two machines agree on every note. They differ in the kind of gathering that forms on the carpet.',
      'It is possible, of course, to introduce an artificial delay. Whether we ought to do so is a question on which the artist’s recollections would be welcome. But suppose she tells us that the original delay was a source of intense frustration to her and that she had always wanted the response to be immediate. Her account would give the gallery a strong reason to exhibit the faster version. It would hardly warrant describing that version as a faithful reconstruction of what the first visitors encountered. A record of an ambition and a record of an achievement serve different historical purposes.',
      'Some conservators respond to this difficulty by proposing that everything be kept. The attraction of a store containing every cable, manual and circuit board is easy to understand. It leaves open questions that a future generation may be better equipped to answer. Yet even an exceptionally generous store cannot contain the expectations of a particular audience. People accustomed to screens that react instantly to a touch may interpret a brief pause as a malfunction. Their predecessors might have accepted a pause of the same length without giving it a moment’s thought.',
      'If I had to choose between a second set of spare parts and a detailed film of the first exhibition, I would ask what the camera had been pointed at. A succession of close views of the loudspeaker would add little to the engineer’s inventory. A fixed view of the entire carpet, accompanied by sound and extending over several hours, might reveal patterns of behaviour that no written account had thought worth mentioning. We are rather good at documenting the objects in a gallery. We are remarkably selective about documenting the people who make certain objects work.',
      'The practical consequence is that conservation should begin while a new installation is still being tried out. At this stage it costs very little to alter one condition temporarily and observe what follows. What happens if the room is twice as bright, if the carpet is laid against a wall, or if only one visitor is admitted at a time? A brief record of these experiments would help future custodians distinguish the circumstances the artist accepted by chance from those on which the character of the work depended.',
      'Such a record would settle few disputes in advance. Its purpose would be to make the grounds of disagreement visible. A gallery might reasonably decide to exhibit two versions of Assembly side by side, each with a short explanation of the question that guided its construction. The public would then be in a position to judge what had been preserved in each case. That seems a more interesting invitation than the assurance, on a small white label, that somebody else has already decided the matter.',
    ],
    groups: [
      single([
        mc(
          q(
            'What is the function of the programmer’s promise in paragraph B?',
            'B',
            2,
            'precisely the same combination of notes as before',
            '程序员承诺复现音符，作者随即追问这是否足以署艺术家的名字，借此引出对等性的判断标准。',
            ['reproduce the sounds', 'the same combination of notes']
          ),
          'It shows why the gallery should reject the engineer’s advice.',
          'It raises the question of whether the ability to reproduce the sounds is an adequate criterion.',
          'It explains the artist’s initial choice of computer.',
          'It indicates how the gallery could avoid employing any more specialists.'
        ),
        mc(
          q(
            'What point does the writer make about musical scores?',
            'D',
            3,
            'how to read its silences as well as its instructions',
            'silences 比喻乐谱未明示的部分。演奏者依靠逐渐形成的惯例理解自由裁量空间。',
            ['what can be left to performers', 'considerable discretion']
          ),
          'They have become more detailed as instruments have changed.',
          'They allow players to ignore the wishes of the composer.',
          'They specify how the audience should react to each performance.',
          'Conventions help musicians understand what can be left to performers.'
        ),
        mc(
          q(
            'According to paragraph D, a feature of the code may be the result of',
            'C',
            4,
            'economical in its use of memory',
            '信号排序方法可能仅为节省内存；对艺术体验有决定性的延迟甚至可能没写入代码。',
            ['a technical constraint', 'economical in its use of memory']
          ),
          'a request from an audience.',
          'the need to imitate a musical score.',
          'a technical constraint unrelated to artistic priorities.',
          'the artist’s wish to create a delay.'
        ),
        mc(
          q(
            'What did visitors using the original installation tend to do?',
            'A',
            5,
            'They watched one another and experimented',
            '延迟使参与者不确定是谁改变了音调，于是彼此观察，并协调下一步动作。',
            ['cooperate', 'negotiating who should move next']
          ),
          'Cooperate in trying to understand how it worked',
          'Leave the carpet as soon as the pitch changed',
          'Identify the cause of each sound immediately',
          'Ask a member of staff to explain the equipment'
        ),
      ]),
      {
        type: '摘要填空',
        instruction:
          'Complete the summary using the list of words, A–I, below. Choose the correct letter for each gap.',
        options: [
          'accuracy',
          'audiences',
          'intentions',
          'fault',
          'expense',
          'experience',
          'possibilities',
          'instructions',
          'publicity',
        ],
        context:
          'The limits of historical reconstruction\nThe artist’s account could clarify her original {5}. These might differ from the actual {6} of people who attended the first exhibition. Keeping all the physical components preserves {7} for later investigation. However, a store cannot preserve the assumptions of past {8}. With current technology, a visitor might mistake a short delay for a {9}.',
        qs: [
          q(
            'What an artist originally had in mind',
            'C',
            6,
            'she had always wanted the response to be immediate',
            '她可能一直希望装置即时响应，所述是创作意图。instructions 指明确指令，无法表达这种愿望。',
            ['intentions', 'had always wanted']
          ),
          q(
            'What the original visitors encountered',
            'F',
            6,
            'what the first visitors encountered',
            '最早的观众经历过真实的延迟。题干将实际体验和创作者的期望分开。',
            ['actual experience', 'what the first visitors encountered'],
            'what 引导名词性从句作 of 的宾语，指首批参观者实际遇到的情况。'
          ),
          q(
            'What can be retained for future investigation',
            'G',
            7,
            'It leaves open questions that a future generation may be better equipped to answer',
            '保存零件让未来研究仍有可能，并不保证复原的准确性。',
            ['preserves possibilities', 'leaves open questions']
          ),
          q(
            'People whose expectations have changed',
            'B',
            7,
            'the expectations of a particular audience',
            '实物能够入库，某个时代观众的预期无法一同封存。',
            ['assumptions', 'expectations']
          ),
          q(
            'How a pause might now be understood',
            'D',
            7,
            'interpret a brief pause as a malfunction',
            '习惯即时反馈的当代观众可能把停顿看成故障。',
            ['fault', 'malfunction']
          ),
        ],
      },
      yn([
        q(
          'A film of the first exhibition would be preferable to spare parts regardless of what it showed.',
          'NO',
          8,
          'I would ask what the camera had been pointed at',
          '作者先问摄像机拍到了什么。只有音箱特写的录像所能增加的信息很少，regardless 过于绝对。',
          ['regardless of what it showed', 'what the camera had been pointed at']
        ),
        q(
          'The behaviour of visitors to interactive works merits more systematic documentation.',
          'YES',
          8,
          'We are remarkably selective about documenting the people who make certain objects work',
          '作者强调全景长时录像可显露被文字遗漏的互动模式，批评现有记录对参与者关注不足。',
          ['visitor behaviour', 'patterns of behaviour']
        ),
        q(
          'Testing small changes while an installation is being developed could assist later conservation.',
          'YES',
          9,
          'A brief record of these experiments would help future custodians',
          '初期改变条件并记录结果，可帮助后人判断哪些条件对作品至关重要。',
          ['later conservation', 'future custodians'],
          'distinguish A from B 中的 those 指 circumstances，on which 从句限定第二类条件。'
        ),
        q(
          'Artists should receive extra payment for participating in conservation experiments.',
          'NOT GIVEN',
          9,
          'it costs very little to alter one condition temporarily',
          '改变单个条件的成本较低，不代表作者表明了是否应给艺术家额外报酬的意见。',
          ['experiments', 'alter one condition temporarily']
        ),
        q(
          'A gallery should aim to resolve all questions of authenticity before presenting a reconstructed work.',
          'NO',
          10,
          'The public would then be in a position to judge what had been preserved in each case',
          '作者接受展示两个版本并说明各自取舍，让公众参与判断。事先解决一切分歧并非作者的目标。',
          ['resolve all questions', 'settle few disputes in advance']
        ),
      ]),
    ],
  },
]
