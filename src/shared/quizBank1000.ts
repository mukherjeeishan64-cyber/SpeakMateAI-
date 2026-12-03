import {LearningLevel, QuizQuestion, ScenarioItem, VocabItem} from './speakmateTypes.ts';

interface VerbTuple {
  base: string;
  third: string;
  past: string;
  pp: string;
  gerund: string;
  subject: string;
  pluralSubject: string;
  obj: string;
  bnMean: string;
  hiMean: string;
  level: LearningLevel;
}

const VERB_TUPLES: VerbTuple[] = [
  {base: 'go', third: 'goes', past: 'went', pp: 'gone', gerund: 'going', subject: 'Rafi', pluralSubject: 'They', obj: 'to the office early', bnMean: 'যাওয়া', hiMean: 'जाना', level: 'BEGINNER'},
  {base: 'speak', third: 'speaks', past: 'spoke', pp: 'spoken', gerund: 'speaking', subject: 'Priya', pluralSubject: 'We', obj: 'English with confidence', bnMean: 'কথা বলা', hiMean: 'बोलना', level: 'BEGINNER'},
  {base: 'write', third: 'writes', past: 'wrote', pp: 'written', gerund: 'writing', subject: 'Arif', pluralSubject: 'The students', obj: 'a clear email', bnMean: 'লেখা', hiMean: 'लिखना', level: 'BEGINNER'},
  {base: 'eat', third: 'eats', past: 'ate', pp: 'eaten', gerund: 'eating', subject: 'Nadia', pluralSubject: 'They', obj: 'a healthy breakfast', bnMean: 'খাওয়া', hiMean: 'खाना', level: 'BEGINNER'},
  {base: 'drink', third: 'drinks', past: 'drank', pp: 'drunk', gerund: 'drinking', subject: 'Kabir', pluralSubject: 'We', obj: 'warm tea in the morning', bnMean: 'পান করা', hiMean: 'पीना', level: 'BEGINNER'},
  {base: 'take', third: 'takes', past: 'took', pp: 'taken', gerund: 'taking', subject: 'Sara', pluralSubject: 'The learners', obj: 'notes during class', bnMean: 'নেওয়া', hiMean: 'लेना', level: 'BEGINNER'},
  {base: 'give', third: 'gives', past: 'gave', pp: 'given', gerund: 'giving', subject: 'The coach', pluralSubject: 'Teachers', obj: 'helpful feedback', bnMean: 'দেওয়া', hiMean: 'देना', level: 'BEGINNER'},
  {base: 'make', third: 'makes', past: 'made', pp: 'made', gerund: 'making', subject: 'Ananya', pluralSubject: 'They', obj: 'a weekly study plan', bnMean: 'তৈরি করা', hiMean: 'बनाना', level: 'BEGINNER'},
  {base: 'see', third: 'sees', past: 'saw', pp: 'seen', gerund: 'seeing', subject: 'Imran', pluralSubject: 'We', obj: 'great progress this week', bnMean: 'দেখা', hiMean: 'देखना', level: 'BEGINNER'},
  {base: 'come', third: 'comes', past: 'came', pp: 'come', gerund: 'coming', subject: 'Tariq', pluralSubject: 'Friends', obj: 'home before dinner', bnMean: 'আসা', hiMean: 'आना', level: 'BEGINNER'},
  {base: 'know', third: 'knows', past: 'knew', pp: 'known', gerund: 'knowing', subject: 'Meera', pluralSubject: 'They', obj: 'the answer clearly', bnMean: 'জানা', hiMean: 'जानना', level: 'ELEMENTARY'},
  {base: 'buy', third: 'buys', past: 'bought', pp: 'bought', gerund: 'buying', subject: 'Hasan', pluralSubject: 'We', obj: 'fresh groceries online', bnMean: 'কেনা', hiMean: 'खरीदना', level: 'BEGINNER'},
  {base: 'bring', third: 'brings', past: 'brought', pp: 'brought', gerund: 'bringing', subject: 'Farah', pluralSubject: 'The guests', obj: 'snacks for everyone', bnMean: 'নিয়ে আসা', hiMean: 'लाना', level: 'ELEMENTARY'},
  {base: 'teach', third: 'teaches', past: 'taught', pp: 'taught', gerund: 'teaching', subject: 'Maya', pluralSubject: 'Mentors', obj: 'practical spoken English', bnMean: 'শেখানো', hiMean: 'सिखाना', level: 'BEGINNER'},
  {base: 'learn', third: 'learns', past: 'learned', pp: 'learned', gerund: 'learning', subject: 'Rohan', pluralSubject: 'Learners', obj: 'five new words daily', bnMean: 'শেখা', hiMean: 'सीखना', level: 'BEGINNER'},
  {base: 'study', third: 'studies', past: 'studied', pp: 'studied', gerund: 'studying', subject: 'Tania', pluralSubject: 'Students', obj: 'grammar before the test', bnMean: 'পড়াশোনা করা', hiMean: 'अध्ययन करना', level: 'BEGINNER'},
  {base: 'work', third: 'works', past: 'worked', pp: 'worked', gerund: 'working', subject: 'Zayed', pluralSubject: 'Engineers', obj: 'on the client report', bnMean: 'কাজ করা', hiMean: 'काम करना', level: 'BEGINNER'},
  {base: 'help', third: 'helps', past: 'helped', pp: 'helped', gerund: 'helping', subject: 'Amina', pluralSubject: 'Volunteers', obj: 'newcomers at the desk', bnMean: 'সাহায্য করা', hiMean: 'मदद करना', level: 'BEGINNER'},
  {base: 'call', third: 'calls', past: 'called', pp: 'called', gerund: 'calling', subject: 'Deepak', pluralSubject: 'They', obj: 'the hotel reception', bnMean: 'কল করা', hiMean: 'कॉल करना', level: 'BEGINNER'},
  {base: 'send', third: 'sends', past: 'sent', pp: 'sent', gerund: 'sending', subject: 'Nabila', pluralSubject: 'Managers', obj: 'the meeting invite', bnMean: 'পাঠানো', hiMean: 'भेजना', level: 'ELEMENTARY'},
  {base: 'spend', third: 'spends', past: 'spent', pp: 'spent', gerund: 'spending', subject: 'Karan', pluralSubject: 'We', obj: 'twenty minutes speaking', bnMean: 'ব্যয় করা', hiMean: 'खर्च करना', level: 'ELEMENTARY'},
  {base: 'build', third: 'builds', past: 'built', pp: 'built', gerund: 'building', subject: 'Sadia', pluralSubject: 'Teams', obj: 'strong communication skills', bnMean: 'গড়ে তোলা', hiMean: 'बनाना', level: 'ELEMENTARY'},
  {base: 'choose', third: 'chooses', past: 'chose', pp: 'chosen', gerund: 'choosing', subject: 'Vikram', pluralSubject: 'Buyers', obj: 'the best option carefully', bnMean: 'বেছে নেওয়া', hiMean: 'चुनना', level: 'ELEMENTARY'},
  {base: 'find', third: 'finds', past: 'found', pp: 'found', gerund: 'finding', subject: 'Rima', pluralSubject: 'They', obj: 'a quiet room to study', bnMean: 'খুঁজে পাওয়া', hiMean: 'ढूँढना', level: 'ELEMENTARY'},
  {base: 'keep', third: 'keeps', past: 'kept', pp: 'kept', gerund: 'keeping', subject: 'Sajid', pluralSubject: 'Members', obj: 'a daily speaking journal', bnMean: 'রাখা', hiMean: 'रखना', level: 'ELEMENTARY'},
  {base: 'leave', third: 'leaves', past: 'left', pp: 'left', gerund: 'leaving', subject: 'Pooja', pluralSubject: 'The buses', obj: 'the station at eight', bnMean: 'ছেড়ে যাওয়া', hiMean: 'निकलना', level: 'ELEMENTARY'},
  {base: 'meet', third: 'meets', past: 'met', pp: 'met', gerund: 'meeting', subject: 'Faisal', pluralSubject: 'Colleagues', obj: 'the project lead today', bnMean: 'দেখা করা', hiMean: 'मिलना', level: 'BEGINNER'},
  {base: 'pay', third: 'pays', past: 'paid', pp: 'paid', gerund: 'paying', subject: 'Neha', pluralSubject: 'Customers', obj: 'the restaurant bill', bnMean: 'পরিশোধ করা', hiMean: 'भुगतान करना', level: 'ELEMENTARY'},
  {base: 'drive', third: 'drives', past: 'drove', pp: 'driven', gerund: 'driving', subject: 'Omar', pluralSubject: 'Drivers', obj: 'safely through traffic', bnMean: 'গাড়ি চালানো', hiMean: 'गाड़ी चलाना', level: 'ELEMENTARY'},
  {base: 'begin', third: 'begins', past: 'began', pp: 'begun', gerund: 'beginning', subject: 'The class', pluralSubject: 'Sessions', obj: 'with a warm greeting', bnMean: 'শুরু করা', hiMean: 'शुरू करना', level: 'ELEMENTARY'},
  {base: 'break', third: 'breaks', past: 'broke', pp: 'broken', gerund: 'breaking', subject: 'He', pluralSubject: 'They', obj: 'the long silence politely', bnMean: 'ভাঙা', hiMean: 'तोड़ना', level: 'INTERMEDIATE'},
  {base: 'forget', third: 'forgets', past: 'forgot', pp: 'forgotten', gerund: 'forgetting', subject: 'Aman', pluralSubject: 'People', obj: 'the password sometimes', bnMean: 'ভুলে যাওয়া', hiMean: 'भूल जाना', level: 'ELEMENTARY'},
  {base: 'grow', third: 'grows', past: 'grew', pp: 'grown', gerund: 'growing', subject: 'Her confidence', pluralSubject: 'Learners', obj: 'stronger every month', bnMean: 'বৃদ্ধি পাওয়া', hiMean: 'बढ़ना', level: 'ELEMENTARY'},
  {base: 'hear', third: 'hears', past: 'heard', pp: 'heard', gerund: 'hearing', subject: 'Lina', pluralSubject: 'Listeners', obj: 'clear pronunciation tips', bnMean: 'শোনা', hiMean: 'सुनना', level: 'BEGINNER'},
  {base: 'hold', third: 'holds', past: 'held', pp: 'held', gerund: 'holding', subject: 'The team', pluralSubject: 'They', obj: 'a weekly review call', bnMean: 'আয়োজন করা', hiMean: 'आयोजित करना', level: 'INTERMEDIATE'},
  {base: 'lose', third: 'loses', past: 'lost', pp: 'lost', gerund: 'losing', subject: 'Nobody', pluralSubject: 'Players', obj: 'hope during practice', bnMean: 'হারানো', hiMean: 'खोना', level: 'ELEMENTARY'},
  {base: 'run', third: 'runs', past: 'ran', pp: 'run', gerund: 'running', subject: 'Sohan', pluralSubject: 'Athletes', obj: 'two kilometers daily', bnMean: 'দৌড়ানো', hiMean: 'दौड़ना', level: 'BEGINNER'},
  {base: 'sell', third: 'sells', past: 'sold', pp: 'sold', gerund: 'selling', subject: 'The shop', pluralSubject: 'Vendors', obj: 'fresh fruit every morning', bnMean: 'বিক্রি করা', hiMean: 'बेचना', level: 'BEGINNER'},
  {base: 'show', third: 'shows', past: 'showed', pp: 'shown', gerund: 'showing', subject: 'This chart', pluralSubject: 'Reports', obj: 'steady improvement', bnMean: 'দেখানো', hiMean: 'दिखाना', level: 'ELEMENTARY'},
  {base: 'sing', third: 'sings', past: 'sang', pp: 'sung', gerund: 'singing', subject: 'Mita', pluralSubject: 'Children', obj: 'a cheerful song', bnMean: 'গান গাওয়া', hiMean: 'गाना', level: 'BEGINNER'},
  {base: 'sit', third: 'sits', past: 'sat', pp: 'sat', gerund: 'sitting', subject: 'Rehan', pluralSubject: 'Students', obj: 'near the front window', bnMean: 'বসা', hiMean: 'बैठना', level: 'BEGINNER'},
  {base: 'stand', third: 'stands', past: 'stood', pp: 'stood', gerund: 'standing', subject: 'The speaker', pluralSubject: 'They', obj: 'calmly on the stage', bnMean: 'দাঁড়ানো', hiMean: 'खड़े होना', level: 'ELEMENTARY'},
  {base: 'tell', third: 'tells', past: 'told', pp: 'told', gerund: 'telling', subject: 'Grandma', pluralSubject: 'Mentors', obj: 'an inspiring story', bnMean: 'বলা', hiMean: 'बताना', level: 'BEGINNER'},
  {base: 'think', third: 'thinks', past: 'thought', pp: 'thought', gerund: 'thinking', subject: 'Aditi', pluralSubject: 'We', obj: 'carefully before answering', bnMean: 'চিন্তা করা', hiMean: 'सोचना', level: 'ELEMENTARY'},
  {base: 'understand', third: 'understands', past: 'understood', pp: 'understood', gerund: 'understanding', subject: 'Every learner', pluralSubject: 'They', obj: 'the grammar rule', bnMean: 'বোঝা', hiMean: 'समझना', level: 'ELEMENTARY'},
  {base: 'wear', third: 'wears', past: 'wore', pp: 'worn', gerund: 'wearing', subject: 'Samir', pluralSubject: 'Guests', obj: 'formal clothes to interviews', bnMean: 'পরা', hiMean: 'पहनना', level: 'ELEMENTARY'},
  {base: 'win', third: 'wins', past: 'won', pp: 'won', gerund: 'winning', subject: 'Our squad', pluralSubject: 'They', obj: 'the debate competition', bnMean: 'জেতা', hiMean: 'जीतना', level: 'ELEMENTARY'},
  {base: 'ask', third: 'asks', past: 'asked', pp: 'asked', gerund: 'asking', subject: 'Ritu', pluralSubject: 'Customers', obj: 'polite questions', bnMean: 'জিজ্ঞাসা করা', hiMean: 'पूछना', level: 'BEGINNER'},
  {base: 'answer', third: 'answers', past: 'answered', pp: 'answered', gerund: 'answering', subject: 'The candidate', pluralSubject: 'Applicants', obj: 'every question clearly', bnMean: 'উত্তর দেওয়া', hiMean: 'जवाब देना', level: 'ELEMENTARY'},
  {base: 'check', third: 'checks', past: 'checked', pp: 'checked', gerund: 'checking', subject: 'Tarek', pluralSubject: 'Editors', obj: 'the spelling twice', bnMean: 'যাচাই করা', hiMean: 'जाँचना', level: 'BEGINNER'},
  {base: 'clean', third: 'cleans', past: 'cleaned', pp: 'cleaned', gerund: 'cleaning', subject: 'Sumi', pluralSubject: 'Roommates', obj: 'the study desk', bnMean: 'পরিষ্কার করা', hiMean: 'साफ़ करना', level: 'BEGINNER'},
  {base: 'close', third: 'closes', past: 'closed', pp: 'closed', gerund: 'closing', subject: 'The bank', pluralSubject: 'Offices', obj: 'at five o’clock', bnMean: 'বন্ধ করা', hiMean: 'बंद करना', level: 'BEGINNER'},
  {base: 'cook', third: 'cooks', past: 'cooked', pp: 'cooked', gerund: 'cooking', subject: 'Fahim', pluralSubject: 'They', obj: 'dinner for guests', bnMean: 'রান্না করা', hiMean: 'पकाना', level: 'BEGINNER'},
  {base: 'explain', third: 'explains', past: 'explained', pp: 'explained', gerund: 'explaining', subject: 'The trainer', pluralSubject: 'Guides', obj: 'difficult concepts simply', bnMean: 'ব্যাখ্যা করা', hiMean: 'समझाना', level: 'INTERMEDIATE'},
  {base: 'finish', third: 'finishes', past: 'finished', pp: 'finished', gerund: 'finishing', subject: 'Nikhil', pluralSubject: 'Teams', obj: 'tasks ahead of schedule', bnMean: 'শেষ করা', hiMean: 'पूरा करना', level: 'ELEMENTARY'},
  {base: 'follow', third: 'follows', past: 'followed', pp: 'followed', gerund: 'following', subject: 'She', pluralSubject: 'Learners', obj: 'a consistent routine', bnMean: 'অনুসরণ করা', hiMean: 'पालन करना', level: 'ELEMENTARY'},
  {base: 'improve', third: 'improves', past: 'improved', pp: 'improved', gerund: 'improving', subject: 'Daily practice', pluralSubject: 'Sessions', obj: 'speaking fluency rapidly', bnMean: 'উন্নতি করা', hiMean: 'सुधार करना', level: 'INTERMEDIATE'},
  {base: 'listen', third: 'listens', past: 'listened', pp: 'listened', gerund: 'listening', subject: 'Dev', pluralSubject: 'Participants', obj: 'to native English podcasts', bnMean: 'মন দিয়ে শোনা', hiMean: 'सुनना', level: 'BEGINNER'},
  {base: 'open', third: 'opens', past: 'opened', pp: 'opened', gerund: 'opening', subject: 'The library', pluralSubject: 'Stores', obj: 'at nine in the morning', bnMean: 'খোলা', hiMean: 'खोलना', level: 'BEGINNER'},
  {base: 'plan', third: 'plans', past: 'planned', pp: 'planned', gerund: 'planning', subject: 'Shreya', pluralSubject: 'Organizers', obj: 'the team outing', bnMean: 'পরিকল্পনা করা', hiMean: 'योजना बनाना', level: 'ELEMENTARY'},
  {base: 'practice', third: 'practices', past: 'practiced', pp: 'practiced', gerund: 'practicing', subject: 'Rafi', pluralSubject: 'Speakers', obj: 'pronunciation aloud', bnMean: 'অনুশীলন করা', hiMean: 'अभ्यास करना', level: 'BEGINNER'},
  {base: 'prepare', third: 'prepares', past: 'prepared', pp: 'prepared', gerund: 'preparing', subject: 'Megha', pluralSubject: 'Candidates', obj: 'for upcoming interviews', bnMean: 'প্রস্তুতি নেওয়া', hiMean: 'तैयारी करना', level: 'INTERMEDIATE'},
  {base: 'share', third: 'shares', past: 'shared', pp: 'shared', gerund: 'sharing', subject: 'Arjun', pluralSubject: 'Friends', obj: 'useful study tips', bnMean: 'ভাগ করে নেওয়া', hiMean: 'साझा करना', level: 'BEGINNER'},
  {base: 'start', third: 'starts', past: 'started', pp: 'started', gerund: 'starting', subject: 'The webinar', pluralSubject: 'Meetings', obj: 'on time every Friday', bnMean: 'শুরু করা', hiMean: 'शुरू करना', level: 'BEGINNER'},
  {base: 'visit', third: 'visits', past: 'visited', pp: 'visited', gerund: 'visiting', subject: 'Suman', pluralSubject: 'Tourists', obj: 'historical museums', bnMean: 'ভ্রমণ করা', hiMean: 'घूमने जाना', level: 'ELEMENTARY'},
];

function uniqueFour(correct: string, rawDistractors: string[]): {options: [string, string, string, string]; correctIndex: number} {
  const seen = new Set<string>([correct]);
  const pool = [correct];
  for (const d of rawDistractors) {
    if (d && !seen.has(d)) {
      seen.add(d);
      pool.push(d);
      if (pool.length === 4) break;
    }
  }
  const fillers = ['none of these', 'always doing', 'was be', 'having done'];
  let idx = 0;
  while (pool.length < 4 && idx < fillers.length) {
    if (!seen.has(fillers[idx])) {
      seen.add(fillers[idx]);
      pool.push(fillers[idx]);
    }
    idx++;
  }
  return {
    options: [pool[0], pool[1], pool[2], pool[3]],
    correctIndex: 0,
  };
}

function rotateOptions(
  correct: string,
  distractors: string[],
  seed: number,
): {options: [string, string, string, string]; correctIndex: number} {
  const base = uniqueFour(correct, distractors).options;
  const shift = ((seed % 4) + 4) % 4;
  const rotated: [string, string, string, string] = [
    base[(0 - shift + 4) % 4],
    base[(1 - shift + 4) % 4],
    base[(2 - shift + 4) % 4],
    base[(3 - shift + 4) % 4],
  ];
  return {
    options: rotated,
    correctIndex: shift,
  };
}

function generateVerbTenseQuestions(): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  VERB_TUPLES.forEach((v, i) => {
    // 1. Simple Present 3rd-person singular
    const p1 = rotateOptions(v.third, [v.base, v.gerund, `is ${v.base}`], i + 1);
    out.push({
      id: `qz_vb_pres_${i + 1}`,
      level: v.level,
      category: 'FILL_BLANK',
      prompt: `Every day, ${v.subject} ___ ${v.obj}.`,
      options: p1.options,
      correctIndex: p1.correctIndex,
      explanation: `With singular subjects like "${v.subject}" in Simple Present habit sentences, add -s/-es: "${v.third}".`,
      bengaliHint: `"${v.subject}" একবচন এবং প্রতিদিনের অভ্যাস বোঝাচ্ছে (${v.bnMean})।`,
      hindiHint: `"${v.subject}" एकवचन है और रोज़ की आदत बता रहा है (${v.hiMean})।`,
    });

    // 2. Simple Past
    const p2 = rotateOptions(v.past, [v.base, v.third, `was ${v.base}`], i + 2);
    out.push({
      id: `qz_vb_past_${i + 1}`,
      level: v.level === 'BEGINNER' ? 'ELEMENTARY' : v.level,
      category: 'FILL_BLANK',
      prompt: `Yesterday, ${v.subject} ___ ${v.obj}.`,
      options: p2.options,
      correctIndex: p2.correctIndex,
      explanation: `"Yesterday" shows a finished past time, so use the Simple Past form "${v.past}".`,
      bengaliHint: '"গতকাল" বোঝাতে verb-এর Past form বসে।',
      hindiHint: '"कल" के लिए क्रिया का Past रूप (V2) इस्तेमाल करें।',
    });

    // 3. Negative Past Trap (didn't + base verb)
    const correctNeg = `${v.subject} did not ${v.base} ${v.obj}.`;
    const p3 = rotateOptions(
      correctNeg,
      [
        `${v.subject} did not ${v.past} ${v.obj}.`,
        `${v.subject} not ${v.past} ${v.obj}.`,
        `${v.subject} did not ${v.third} ${v.obj}.`,
      ],
      i + 3,
    );
    out.push({
      id: `qz_vb_neg_${i + 1}`,
      level: 'ELEMENTARY',
      category: 'GRAMMAR_MCQ',
      prompt: `Choose the grammatically correct past negative sentence (${v.bnMean} / ${v.hiMean}):`,
      options: p3.options,
      correctIndex: p3.correctIndex,
      explanation: `After "did not" (didn't), always use the base verb "${v.base}", never "${v.past}".`,
      bengaliHint: '"did not"-এর পরে মূল verb (V1) বসে।',
      hindiHint: '"did not" के बाद हमेशा क्रिया का मूल रूप (V1) आता है।',
    });

    // 4. Present Perfect (have/has + V3)
    const p4 = rotateOptions(v.pp, [v.base, v.gerund, `${v.third}`], i + 4);
    out.push({
      id: `qz_vb_perf_${i + 1}`,
      level: v.level === 'ADVANCED' ? 'ADVANCED' : 'INTERMEDIATE',
      category: 'FILL_BLANK',
      prompt: `${v.pluralSubject} have already ___ ${v.obj}.`,
      options: p4.options,
      correctIndex: p4.correctIndex,
      explanation: `After "have/has", use the past participle (V3): "${v.pp}".`,
      bengaliHint: '"have/has"-এর পরে V3 (Past Participle) বসে।',
      hindiHint: '"have/has" के बाद क्रिया का तीसरा रूप (V3) लगता है।',
    });

    // 5. Present Continuous (Right now)
    const p5 = rotateOptions(
      `is ${v.gerund}`,
      [`are ${v.gerund}`, `is ${v.base}`, `${v.gerund}`],
      i + 5,
    );
    out.push({
      id: `qz_vb_cont_${i + 1}`,
      level: 'BEGINNER',
      category: 'GRAMMAR_MCQ',
      prompt: `Right now, ${v.subject} ___ ${v.obj}.`,
      options: p5.options,
      correctIndex: p5.correctIndex,
      explanation: `For actions happening right now with singular "${v.subject}", use "is + verb-ing" ("is ${v.gerund}").`,
      bengaliHint: 'এই মুহূর্তে কোনো কাজ চলছে বোঝাতে "is + -ing" বসে।',
      hindiHint: 'अभी चल रहे काम के लिए "is + verb-ing" का प्रयोग करें।',
    });
  });
  return out;
}

interface GrammarPatternItem {
  prompt: string;
  correct: string;
  wrong: [string, string, string];
  explanation: string;
  level: LearningLevel;
  category: QuizQuestion['category'];
  bn?: string;
  hi?: string;
}

const GRAMMAR_PATTERNS: GrammarPatternItem[] = [
  // Prepositions of time & place
  {prompt: 'The train arrives ___ 6:30 PM.', correct: 'at', wrong: ['on', 'in', 'to'], explanation: 'Use "at" for exact clock times.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Our English workshop starts ___ Monday morning.', correct: 'on', wrong: ['in', 'at', 'by'], explanation: 'Use "on" for specific days and dates.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'She was born ___ July.', correct: 'in', wrong: ['on', 'at', 'from'], explanation: 'Use "in" for months, years, and seasons.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Let us meet ___ the main bus stop.', correct: 'at', wrong: ['on', 'into', 'by'], explanation: 'Use "at" for a specific meeting point.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Your notebook is ___ the wooden desk.', correct: 'on', wrong: ['at', 'into', 'above'], explanation: 'Use "on" when resting on a surface.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'He has lived in Dhaka ___ 2019.', correct: 'since', wrong: ['for', 'from', 'during'], explanation: 'Use "since" with a starting point in time.', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'We practiced speaking ___ forty minutes.', correct: 'for', wrong: ['since', 'from', 'at'], explanation: 'Use "for" with a duration of time.', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Share the biscuits equally ___ the two brothers.', correct: 'between', wrong: ['among', 'across', 'into'], explanation: 'Use "between" for two people or items.', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'The prize money was divided ___ all five winners.', correct: 'among', wrong: ['between', 'into', 'beside'], explanation: 'Use "among" for more than two people.', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Riya is very good ___ explaining math problems.', correct: 'at', wrong: ['in', 'on', 'with'], explanation: 'The fixed collocation is "good at + noun/verb-ing".', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Are you interested ___ joining our speaking club?', correct: 'in', wrong: ['on', 'for', 'to'], explanation: 'Always say "interested in".', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Many beginners are afraid ___ making mistakes.', correct: 'of', wrong: ['from', 'with', 'about'], explanation: 'Say "afraid of", never "afraid from".', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'I am proud ___ my steady daily progress.', correct: 'of', wrong: ['for', 'with', 'on'], explanation: 'The correct preposition is "proud of".', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Success depends ___ consistent effort.', correct: 'on', wrong: ['of', 'in', 'with'], explanation: 'Use "depend on" (never "depend of").', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Please listen carefully ___ the audio clip.', correct: 'to', wrong: ['at', 'for', 'on'], explanation: '"Listen" always takes "to" before an object.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'I look forward ___ meeting you next week.', correct: 'to', wrong: ['for', 'at', 'with'], explanation: 'The phrase is "look forward to" (+ noun or -ing).', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Who is responsible ___ organizing the welcome event?', correct: 'for', wrong: ['of', 'to', 'about'], explanation: 'Say "responsible for".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'The manager was satisfied ___ our presentation.', correct: 'with', wrong: ['from', 'by', 'at'], explanation: 'Use "satisfied with".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Kolkata is famous ___ its literature and sweets.', correct: 'for', wrong: ['of', 'in', 'with'], explanation: 'Say "famous for".', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'He apologized ___ arriving late to the call.', correct: 'for', wrong: ['about', 'to', 'of'], explanation: 'Use "apologize for + reason" and "apologize to + person".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'This book belongs ___ my younger sister.', correct: 'to', wrong: ['with', 'for', 'of'], explanation: 'Use "belong to".', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'She insisted ___ paying for the coffee.', correct: 'on', wrong: ['for', 'in', 'to'], explanation: 'Say "insist on + verb-ing".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'The flight was delayed ___ heavy fog.', correct: 'due to', wrong: ['because', 'for', 'since'], explanation: '"Due to" is followed by a noun phrase ("heavy fog").', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'We arrived ___ the airport two hours early.', correct: 'at', wrong: ['to', 'in', 'on'], explanation: 'Use "arrive at" for buildings/stations/airports and "arrive in" for cities/countries.', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'When did they arrive ___ Mumbai?', correct: 'in', wrong: ['at', 'to', 'on'], explanation: 'Use "arrive in" for cities and countries.', level: 'ELEMENTARY', category: 'FILL_BLANK'},

  // Articles (a / an / the / zero)
  {prompt: 'My uncle is ___ honest shopkeeper.', correct: 'an', wrong: ['a', 'the', 'no article'], explanation: '"Honest" begins with a silent "h" and vowel sound /ɒ/, so use "an".', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'She studies at ___ university in Bengaluru.', correct: 'a', wrong: ['an', 'the', 'any'], explanation: '"University" starts with a /j/ ("yoo") consonant sound, so use "a".', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'He works as ___ MBA mentor at a startup.', correct: 'an', wrong: ['a', 'the', 'one'], explanation: '"MBA" is pronounced "em-bee-ay" (vowel sound), so use "an".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: '___ sun rises in the east every morning.', correct: 'The', wrong: ['A', 'An', 'No article'], explanation: 'Use "the" before unique natural objects like the sun and moon.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Can you pass me ___ salt on the dining table?', correct: 'the', wrong: ['a', 'an', 'some of'], explanation: 'Use "the" for a specific item both speakers can see.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Most children love playing ___ football after school.', correct: '(no article)', wrong: ['the', 'a', 'an'], explanation: 'Sports names ("football", "cricket") do not take an article.', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Wait ___ hour before checking the oven.', correct: 'an', wrong: ['a', 'the', 'few'], explanation: '"Hour" has a silent "h", so it starts with a vowel sound ("an hour").', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'She plays ___ violin beautifully.', correct: 'the', wrong: ['a', 'an', 'no article'], explanation: 'Use "the" before musical instruments after "play".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},

  // Common South Asian L1 Interference Traps
  {prompt: 'Choose the natural English sentence:', correct: 'I agree with your suggestion.', wrong: ['I am agree with your suggestion.', 'I agreeing your suggestion.', 'I am agreed your suggestion.'], explanation: '"Agree" is a verb, not an adjective—never write "I am agree".', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural English sentence:', correct: 'Let us discuss the quarterly budget.', wrong: ['Let us discuss about the quarterly budget.', 'Let us discussing about the budget.', 'Let us discuss on the quarterly budget.'], explanation: '"Discuss" already means "talk about", so never add "about".', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural English sentence:', correct: 'Could you please reply to my email?', wrong: ['Could you please revert back to my email?', 'Could you please return back my email?', 'Could you please answer back to email?'], explanation: '"Reply" or "get back to me" is natural globally instead of "revert back".', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural English sentence:', correct: 'She is my cousin.', wrong: ['She is my cousin sister.', 'She is mine cousin sister.', 'She is cousin to me sister.'], explanation: '"Cousin" is already gender-neutral in standard English—never say "cousin brother/sister".', level: 'BEGINNER', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural English sentence:', correct: 'I have some important information for you.', wrong: ['I have some important informations for you.', 'I have an important information for you.', 'I have many informations for you.'], explanation: '"Information" is uncountable—never add "-s" or "an".', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural English sentence:', correct: 'How much luggage are you carrying?', wrong: ['How many luggages are you carrying?', 'How much luggages do you have?', 'How many luggage are you carry?'], explanation: '"Luggage" and "baggage" are uncountable, so use "much luggage".', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural English sentence:', correct: 'The teacher ordered new classroom furniture.', wrong: ['The teacher ordered new classroom furnitures.', 'The teacher ordered a new furnitures.', 'The teacher ordered many furniture.'], explanation: '"Furniture" is uncountable (no plural "-s").', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural English sentence:', correct: 'Please repeat that sentence.', wrong: ['Please repeat again that sentence.', 'Please repeat back again that sentence.', 'Please repeat it more again.'], explanation: '"Repeat" already means "say again"—adding "again" is redundant.', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural English sentence:', correct: 'I graduated from college in 2023.', wrong: ['I passed out from college in 2023.', 'I pass out from college in 2023.', 'I was pass out from college in 2023.'], explanation: '"Pass out" means fainting; use "graduated from" for finishing college.', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural English sentence:', correct: 'What is your name?', wrong: ['What is your good name?', 'Tell me your good name?', 'What your name is?'], explanation: 'In natural English, simply ask "What is your name?" or "May I ask your name?".', level: 'BEGINNER', category: 'GRAMMAR_MCQ'},
];

// Fix the last item cleanly & add 75 more rich grammar/modal/conditional/passive/polite patterns
const EXTRA_GRAMMAR_PATTERNS: GrammarPatternItem[] = [
  {prompt: 'How should you introduce yourself professionally?', correct: 'Hi, I am Rohan, and I work in product design.', wrong: ['Myself Rohan, working in product design.', 'I myself is Rohan in design.', 'My self name Rohan working design.'], explanation: 'Always start with "I am..." or "My name is..." rather than "Myself...".', level: 'BEGINNER', category: 'GRAMMAR_MCQ'},
  {prompt: 'Pick the natural way to explain an absence:', correct: 'I could not attend because I had a fever.', wrong: ['I could not attend because I was having fever.', 'I not attended as fever happened.', 'I cannot attend yesterday due to fever.'], explanation: 'Use "I had a fever" (Simple Past) rather than "was having".', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Pick the correct sentence with "prefer":', correct: 'I prefer tea to coffee.', wrong: ['I prefer tea than coffee.', 'I am preferring tea than coffee.', 'I prefer tea over than coffee.'], explanation: 'Use "prefer X to Y" (not "than").', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Pick the correct sentence with "senior":', correct: 'He is two years senior to me at the firm.', wrong: ['He is two years senior than me at the firm.', 'He is more senior than me in two years.', 'He is senior from me by two years.'], explanation: 'Adjectives ending in -ior ("senior", "junior", "superior", "prior") take "to", not "than".', level: 'ADVANCED', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete the sentence: "Neither Maya nor her friends ___ available today."', correct: 'are', wrong: ['is', 'was', 'has'], explanation: 'With "neither...nor", the verb agrees with the closer noun ("friends" -> plural "are").', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete the sentence: "Each of the participants ___ given a certificate."', correct: 'was', wrong: ['were', 'are', 'have'], explanation: '"Each of + plural noun" takes a singular verb ("was").', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete the sentence: "One of my colleagues ___ moving to London."', correct: 'is', wrong: ['are', 'were', 'have'], explanation: 'The subject is "One" (singular), so use "is".', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Complete the First Conditional: "If it rains tomorrow, we ___ indoors."', correct: 'will stay', wrong: ['stayed', 'would stay', 'staying'], explanation: 'First Conditional uses "If + Present Simple, ... will + base verb".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete the Second Conditional: "If I had more free time, I ___ a third language."', correct: 'would learn', wrong: ['will learn', 'learned', 'am learning'], explanation: 'Second Conditional (hypothetical present) uses "If + Past Simple, ... would + base verb".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete the Third Conditional: "If she had left earlier, she ___ the flight."', correct: 'would have caught', wrong: ['will catch', 'would catch', 'had caught'], explanation: 'Third Conditional (unreal past) uses "If + had + V3, ... would have + V3".', level: 'ADVANCED', category: 'FILL_BLANK'},
  {prompt: 'Choose the polite office request:', correct: 'Would you mind reviewing this draft when you have a moment?', wrong: ['Review this draft immediately.', 'Do you mind to review this draft right now?', 'You must reviewing this draft for me.'], explanation: '"Would you mind + verb-ing" is courteous and professional.', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "Although she was nervous, ___ she spoke clearly."', correct: '(nothing — remove "but")', wrong: ['but', 'yet still', 'however also'], explanation: 'Never use "but" after "although"—one conjunction connects the two clauses.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Unless you practice daily, you ___ fluent quickly."', correct: 'will not become', wrong: ['will not not become', 'do not became', 'would not becoming'], explanation: '"Unless" already means "if not", so do not add a second negative inside the "unless" clause.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Choose the correct question tag: "You finished the assignment, ___?"', correct: "didn't you", wrong: ["isn't it", "don't you", "haven't you"], explanation: 'Simple Past positive statement ("You finished") takes the tag "didn\'t you?".', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Choose the correct question tag: "Let us start speaking in English, ___?"', correct: 'shall we', wrong: ["isn't it", 'will we', "don't we"], explanation: 'Suggestions starting with "Let us" always take the tag "shall we?".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Choose the correct passive sentence:', correct: 'The weekly report was submitted by the team.', wrong: ['The weekly report submitted by the team.', 'The weekly report was submit by the team.', 'The weekly report is submitting by the team.'], explanation: 'Past passive uses "was/were + past participle (V3)".', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "I am used to ___ early for work."', correct: 'waking up', wrong: ['wake up', 'woke up', 'wakes up'], explanation: '"Be used to" (accustomed to) takes a noun or -ing gerund ("waking up").', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "She used to ___ in Siliguri before moving to Delhi."', correct: 'live', wrong: ['living', 'lived', 'lives'], explanation: '"Subject + used to + base verb" expresses a past habit ("used to live").', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Choose the correct comparison:', correct: 'Speaking aloud is much more effective than silent reading.', wrong: ['Speaking aloud is more effective from silent reading.', 'Speaking aloud is most effective than silent reading.', 'Speaking aloud is very effective than silent reading.'], explanation: 'Comparative adjectives use "more + adjective + than".', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "Hardly had I reached the station ___ the train arrived."', correct: 'when', wrong: ['than', 'then', 'that'], explanation: 'Correlative pair: "Hardly/Scarcely ... when", whereas "No sooner ... than".', level: 'ADVANCED', category: 'FILL_BLANK'},
  {prompt: 'Complete: "No sooner had we started the call ___ the internet stabilized."', correct: 'than', wrong: ['when', 'then', 'after'], explanation: 'Always pair "No sooner" with "than".', level: 'ADVANCED', category: 'FILL_BLANK'},
  {prompt: 'Choose the correct reported speech:', correct: 'He told me that he was preparing for an interview.', wrong: ['He told me that he is prepare for an interview.', 'He said me that he was preparing for an interview.', 'He told to me that he preparing for interview.'], explanation: 'Say "told me" (no "to") and backshift tense to "was preparing".', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "Could you tell me where ___?"', correct: 'the nearest metro station is', wrong: ['is the nearest metro station', 'the nearest metro station are', 'is located the metro station'], explanation: 'In indirect embedded questions ("Could you tell me where..."), use statement word order: subject + verb.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "It is high time we ___ seriously about daily speaking."', correct: 'thought', wrong: ['think', 'will think', 'thinking'], explanation: '"It is high time + subject" uses the past subjunctive ("thought") to urge immediate action.', level: 'ADVANCED', category: 'FILL_BLANK'},
  {prompt: 'Choose the natural sentence with "despite":', correct: 'Despite the heavy rain, everyone joined the class.', wrong: ['Despite of the heavy rain, everyone joined the class.', 'Despite it rained heavily, everyone joined.', 'In despite of heavy rain, everyone joined.'], explanation: 'Never write "despite of"—use "Despite + noun" or "In spite of + noun".', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "Not only ___ fluent, but he also listens empathetically."', correct: 'is he', wrong: ['he is', 'was being he', 'does he'], explanation: 'Negative inversion at the start ("Not only") puts the auxiliary before the subject ("is he").', level: 'ADVANCED', category: 'FILL_BLANK'},
  {prompt: 'Complete: "There are ___ mistakes in this paragraph than yesterday."', correct: 'fewer', wrong: ['less', 'lesser', 'little'], explanation: 'Use "fewer" with countable plural nouns ("mistakes") and "less" with uncountable nouns.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "We have ___ time left before the meeting starts."', correct: 'little', wrong: ['few', 'many', 'several'], explanation: '"Time" is uncountable here, so use "little" (not "few").', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Choose the correct sentence with "suggest":', correct: 'I suggest practicing aloud for ten minutes.', wrong: ['I suggest you to practice aloud for ten minutes.', 'I am suggest to practice aloud ten minutes.', 'I suggested him to practice aloud.'], explanation: '"Suggest" takes "-ing" or "that + subject + verb", not "suggest someone to do".', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural phrasal verb: "Please ___ the form carefully before submitting."', correct: 'fill out', wrong: ['fill up into', 'full out', 'write in up'], explanation: '"Fill out" (or "fill in") a form means completing the blanks.', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Do not give ___ even if a sentence feels tricky at first."', correct: 'up', wrong: ['in out', 'away off', 'over'], explanation: '"Give up" means to quit trying.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Let us ___ the main points before ending the meeting."', correct: 'go over', wrong: ['go under', 'go out to', 'go away from'], explanation: '"Go over" means to review carefully.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "The team had to ___ the outdoor event until Sunday."', correct: 'put off', wrong: ['put on', 'put out of', 'put down'], explanation: '"Put off" means postpone.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Can you ___ the volume slightly? I cannot hear clearly."', correct: 'turn up', wrong: ['turn down', 'turn off', 'turn away'], explanation: '"Turn up" increases audio volume.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Complete: "I ran ___ an old college friend at the book fair."', correct: 'into', wrong: ['onto', 'over from', 'across at'], explanation: '"Run into someone" means meeting someone unexpectedly.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Choose the best modal for polite permission:', correct: 'May I ask a quick follow-up question?', wrong: ['Must I asking a quick question?', 'Should I to ask a question?', 'Can I asking one question?'], explanation: '"May I + base verb" is clear and polite.', level: 'BEGINNER', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "You ___ bring your passport to the visa interview—it is mandatory."', correct: 'must', wrong: ['might not', 'would rather', 'used to'], explanation: '"Must" expresses strong necessity or obligation.', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Choose the accurate comparative structure:', correct: 'The more you speak, the faster you improve.', wrong: ['More you speak, faster you improve.', 'The most you speak, the fastest you improve.', 'As more you speak, so faster you improve.'], explanation: 'Parallel comparative structure: "The + comparative..., the + comparative...".', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "She avoided ___ personal details on public forums."', correct: 'sharing', wrong: ['to share', 'share', 'shared'], explanation: '"Avoid" is always followed by a gerund (-ing).', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "He promised ___ me prepare for tomorrow’s presentation."', correct: 'to help', wrong: ['helping', 'help', 'helped'], explanation: '"Promise" is followed by "to + base verb" ("to help").', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Would you like ___ a short break now?"', correct: 'to take', wrong: ['taking', 'take', 'took'], explanation: '"Would like" takes the infinitive "to + base verb".', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Choose the correct possessive pronoun:', correct: 'This notebook is mine, and that blue one is hers.', wrong: ['This notebook is my, and that blue one is her.', 'This notebook is mines, and that is hers.', 'This notebook belongs to mine.'], explanation: 'Stand-alone possessive pronouns are "mine, yours, his, hers, ours, theirs".', level: 'BEGINNER', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "Whose bag is this? It must be ___."', correct: "Arjun's", wrong: ['Arjun', 'Arjuns of', "Arjun's one bag"], explanation: 'Use apostrophe + s ("Arjun\'s") to show ownership.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Complete: "By the time we reached the theater, the movie ___."', correct: 'had already started', wrong: ['has already started', 'already starts', 'was start'], explanation: 'Use Past Perfect ("had started") for an action completed before another past event.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "This time tomorrow, we ___ to Bengaluru."', correct: 'will be flying', wrong: ['flew', 'have flown', 'are fly'], explanation: 'Use Future Continuous ("will be + -ing") for an action in progress at a future time.', level: 'ADVANCED', category: 'FILL_BLANK'},
  {prompt: 'Choose the natural sentence:', correct: 'Make sure you double-check the numbers before sending.', wrong: ['Make sure you double-check the numbers before to send.', 'Ensure yourself double-checking before send.', 'Make sure of double-check numbers before send.'], explanation: 'After preposition "before", use "-ing" ("before sending").', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "I wish I ___ speak English as smoothly as Maya."', correct: 'could', wrong: ['can', 'will', 'am able'], explanation: 'After "I wish", use past/modal "could" for a present desire.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Had I known about the traffic, I ___ earlier."', correct: 'would have left', wrong: ['will leave', 'had left', 'left'], explanation: 'Inverted Third Conditional: "Had + S + V3, ... would have + V3".', level: 'ADVANCED', category: 'FILL_BLANK'},
  {prompt: 'Choose the correct quantifier: "Are there ___ questions before we wrap up?"', correct: 'any', wrong: ['much', 'a little', 'no any'], explanation: 'Use "any" in standard questions with plural countable nouns.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Choose the best connector for contrast:', correct: 'The task was challenging; nevertheless, we finished on time.', wrong: ['The task was challenging; therefore, we finished on time.', 'The task was challenging; moreover, we failed.', 'The task was challenging; similarly, we finished.'], explanation: '"Nevertheless" contrasts a difficulty with a positive outcome.', level: 'ADVANCED', category: 'GRAMMAR_MCQ'},
  {prompt: 'What does the idiom "break the ice" mean in a conversation?', correct: 'Make people feel relaxed at the start of a meeting', wrong: ['Cancel a scheduled appointment', 'Argue angrily with someone', 'Drop cold water accidentally'], explanation: '"Break the ice" means helping strangers feel comfortable talking.', level: 'INTERMEDIATE', category: 'VOCABULARY'},
  {prompt: 'What does "hit the nail on the head" mean?', correct: 'Describe the exact cause or truth accurately', wrong: ['Make a careless grammar mistake', 'Work overtime on Sunday', 'Delay a decision needlessly'], explanation: '"Hit the nail on the head" praises an exact, spot-on point.', level: 'INTERMEDIATE', category: 'VOCABULARY'},
  {prompt: 'What does "on the same page" mean at work?', correct: 'Having a shared understanding and agreement', wrong: ['Reading the exact same textbook', 'Sitting next to each other', 'Finishing work at midnight'], explanation: 'Teams say "Let us get on the same page" to align expectations.', level: 'INTERMEDIATE', category: 'VOCABULARY'},
  {prompt: 'What does "call it a day" mean?', correct: 'Stop working for the rest of the day', wrong: ['Schedule another phone meeting', 'Complain about the schedule', 'Start a brand-new project'], explanation: '"Let us call it a day" politely ends work after finishing enough.', level: 'ELEMENTARY', category: 'VOCABULARY'},
  {prompt: 'What does "piece of cake" mean?', correct: 'Something very easy to do', wrong: ['A sweet dessert after dinner', 'An unfair share of work', 'A stressful final exam'], explanation: '"Don’t worry, it is a piece of cake!" means it is effortless.', level: 'BEGINNER', category: 'VOCABULARY'},
  {prompt: 'What does "under the weather" mean?', correct: 'Feeling slightly sick or unwell', wrong: ['Standing outside in heavy rain', 'Working on an outdoor project', 'Feeling thrilled about good news'], explanation: '"I am feeling a bit under the weather" is a polite way to say you feel unwell.', level: 'INTERMEDIATE', category: 'VOCABULARY'},
  {prompt: 'What does "cut corners" mean?', correct: 'Do something cheaply or carelessly to save time', wrong: ['Take a shorter walking route home', 'Improve product quality steadily', 'Negotiate a higher salary'], explanation: '"Do not cut corners on safety" means do not skip important steps.', level: 'ADVANCED', category: 'VOCABULARY'},
  {prompt: 'What does "think outside the box" mean?', correct: 'Find creative, non-traditional solutions', wrong: ['Pack luggage before traveling', 'Follow strict textbook formulas', 'Ignore customer complaints'], explanation: '"Think outside the box" encourages fresh, inventive ideas.', level: 'INTERMEDIATE', category: 'VOCABULARY'},
  {prompt: 'What does "back to the drawing board" mean?', correct: 'Start planning again after a failed attempt', wrong: ['Take an art class on weekends', 'Sign the final client contract', 'Present yesterday’s numbers again'], explanation: 'Use "back to the drawing board" when an approach didn’t work and needs a fresh plan.', level: 'ADVANCED', category: 'VOCABULARY'},
  {prompt: 'What does "touch base" mean in business English?', correct: 'Briefly check in or reconnect with someone', wrong: ['Cancel a business trip urgently', 'Sign a legal agreement immediately', 'Criticize a colleague’s report'], explanation: '"Let us touch base on Friday" means have a quick check-in chat.', level: 'INTERMEDIATE', category: 'VOCABULARY'},
  {prompt: 'Complete the phrasal verb: "We need to ___ a smart solution before noon."', correct: 'come up with', wrong: ['come down on', 'come away for', 'come across at'], explanation: '"Come up with" means invent or think of an idea or plan.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Please ___ your shoes before entering the prayer room."', correct: 'take off', wrong: ['take out of', 'put off', 'turn off'], explanation: '"Take off" is used for removing shoes, hats, or jackets.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Complete: "I am trying to ___ sugar in my evening tea."', correct: 'cut down on', wrong: ['cut up with', 'cut away in', 'cut out over'], explanation: '"Cut down on" means reduce the amount you consume.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Can you ___ my cat while I am in Delhi?"', correct: 'look after', wrong: ['look into', 'look up to', 'look out for on'], explanation: '"Look after" means take care of someone or a pet.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Complete: "The manager promised to ___ the delivery delay right away."', correct: 'look into', wrong: ['look after', 'look over up', 'look on'], explanation: '"Look into" means investigate or check a problem carefully.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Do not forget to ___ the lights before locking the office."', correct: 'switch off', wrong: ['switch up', 'close off', 'open out'], explanation: 'Say "switch off / turn off" the lights (not "close the lights").', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Choose the natural English phrase (avoid direct translation):', correct: 'Turn on the fan, please.', wrong: ['Open the fan, please.', 'Start up fan switch.', 'Put open the fan now.'], explanation: 'In English, turn devices "on" or "off", not "open" or "close".', level: 'BEGINNER', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural English sentence:', correct: 'He has been waiting for the bus for twenty minutes.', wrong: ['He is waiting for the bus since twenty minutes.', 'He waited since twenty minutes for bus.', 'He waiting for the bus since twenty minutes.'], explanation: 'Use Present Perfect Continuous ("has been waiting") + "for" with durations.', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the natural English question:', correct: 'How long have you been learning English?', wrong: ['Since when you are learning English?', 'How many time you learn English?', 'From how long you learning English?'], explanation: '"How long have you been...?" is the natural way to ask duration up to now.', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the correct collocation:', correct: 'Did you make any mistakes in the test?', wrong: ['Did you do any mistakes in the test?', 'Did you take any mistakes in test?', 'Did you got any mistakes in test?'], explanation: 'Use "make a mistake" (never "do a mistake").', level: 'BEGINNER', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the correct collocation:', correct: 'Always do your homework before relaxing.', wrong: ['Always make your homework before relaxing.', 'Always take your homework before relax.', 'Always did your homework before relaxing.'], explanation: 'Use "do homework" and "do housework", whereas "make breakfast/a mistake/a plan".', level: 'BEGINNER', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the correct collocation:', correct: 'I need to make an important phone call.', wrong: ['I need to do an important phone call.', 'I need to tell an important phone call.', 'I need to give an important phone call.'], explanation: 'Say "make a phone call".', level: 'BEGINNER', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the correct collocation:', correct: 'Try to pay close attention during the briefing.', wrong: ['Try to give close attention during briefing.', 'Try to do close attention during briefing.', 'Try to take close attention during briefing.'], explanation: 'Natural collocation: "pay attention to".', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the correct collocation:', correct: 'She will take an English exam next Friday.', wrong: ['She will give an English exam next Friday.', 'She will put an English exam next Friday.', 'She will say an English exam next Friday.'], explanation: 'Students "take/sit an exam", while teachers "give/set an exam".', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the correct sentence:', correct: 'The seminar was quite informative.', wrong: ['The seminar was quiet informative.', 'The seminar was quitely informative.', 'The seminar was quite an informative.'], explanation: '"Quite" (/kwaɪt/) means fairly/very, whereas "quiet" (/ˈkwaɪət/) means silent.', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the correct sentence:', correct: 'His calm feedback did not affect my confidence.', wrong: ['His calm feedback did not effect my confidence.', 'His calm feedback was not affecting to confidence.', 'His calm feedback not effect my confidence.'], explanation: '"Affect" is usually a verb (to influence); "effect" is usually a noun (a result).', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the correct sentence:', correct: 'That quiet park is an ideal place to read.', wrong: ['That quite park is an ideal place to read.', 'That quit park is ideal place to read.', 'That quietness park is ideal to reading.'], explanation: '"Quiet" means peaceful and silent.', level: 'BEGINNER', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "Could you ___ me your charger for ten minutes?"', correct: 'lend', wrong: ['borrow', 'rent out', 'loan from'], explanation: 'You "lend" something TO someone, and you "borrow" something FROM someone.', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Complete: "May I ___ a pen from you to sign this form?"', correct: 'borrow', wrong: ['lend', 'give', 'spend'], explanation: '"Borrow from" means temporarily taking something with permission.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Choose the natural sentence with "say/tell":', correct: 'He told me the meeting had been moved to 4 PM.', wrong: ['He said me the meeting had been moved to 4 PM.', 'He told to me the meeting moved to 4 PM.', 'He spoke me the meeting moved to 4 PM.'], explanation: 'Use "tell someone" (no "to") and "say something (to someone)".', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "Nobody in the room ___ the real reason yet."', correct: 'knows', wrong: ['know', 'are knowing', 'were knowing'], explanation: 'Indefinite pronouns like "Nobody", "Everyone", and "Someone" take a singular verb.', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Everyone ___ excited about the annual trip."', correct: 'is', wrong: ['are', 'were', 'have'], explanation: '"Everyone" is grammatically singular and pairs with "is/was".', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Complete: "The news about the scholarship ___ wonderful!"', correct: 'is', wrong: ['are', 'were', 'have been'], explanation: '"News" ends in -s but is an uncountable singular noun ("The news is").', level: 'ELEMENTARY', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Physics ___ my favorite subject in high school."', correct: 'was', wrong: ['were', 'are', 'have'], explanation: 'Academic subject names ending in -s (physics, mathematics, economics) take singular verbs.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "A pair of running shoes ___ near the front door."', correct: 'is', wrong: ['are', 'were', 'have'], explanation: 'The head noun is singular "A pair", so use singular "is".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Choose the best polite opener for an email:', correct: 'I hope you are having a productive week.', wrong: ['Read this mail urgently and do fast.', 'I am writing for telling you something now.', 'You must see my message today itself.'], explanation: '"I hope you are having a productive/great week" sets a warm professional tone.', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the clearest email closing:', correct: 'Best regards, Ananya', wrong: ['Yours obediently forever, Ananya', 'Bye take care friend, Ananya', 'Reply fast, Ananya'], explanation: '"Best regards" or "Warm regards" is standard across global business emails.', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "Attached ___ the updated presentation slides for your review."', correct: 'are', wrong: ['is', 'has', 'being'], explanation: 'Subject "slides" is plural, so "Attached are the slides".', level: 'ADVANCED', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Thank you for getting ___ to me so quickly."', correct: 'back', wrong: ['return', 'reply', 'revert'], explanation: '"Get back to someone" is the natural idiom for replying.', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Let me check my calendar and confirm ___ you by noon."', correct: 'with', wrong: ['to', 'on', 'at'], explanation: 'Say "confirm with someone" or "confirm something to a team".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Choose the best sentence for clarifying politely:', correct: 'Sorry, I missed that—could you say it one more time?', wrong: ['What you say? Speak loud.', 'Tell again, I cannot listen properly.', 'Repeat back again what you just tell.'], explanation: '"Sorry, I missed that—could you say it one more time?" is clear and courteous.', level: 'BEGINNER', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "Could you speak ___ little slower, please?"', correct: 'a', wrong: ['the', 'an', 'one'], explanation: 'Say "a little slower" before comparative adjectives.', level: 'BEGINNER', category: 'FILL_BLANK'},
  {prompt: 'Choose the correct IELTS/interview upgrade for "I want to say":', correct: 'I would like to highlight that...', wrong: ['I wanting to tell you that...', 'I am say that...', 'Let me telling you that...'], explanation: '"I would like to highlight that..." elevates spoken interviews immediately.', level: 'ADVANCED', category: 'GRAMMAR_MCQ'},
  {prompt: 'Choose the strong interview phrase for teamwork:', correct: 'I partnered closely with engineering to launch ahead of schedule.', wrong: ['I just did whatever people told me.', 'My team worked and I watched.', 'We all together made things nicely.'], explanation: 'Action verbs ("partnered", "launched") communicate initiative and impact.', level: 'ADVANCED', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "From my perspective, steady practice ___ better than memorizing rules."', correct: 'works', wrong: ['work', 'are working', 'working'], explanation: 'Uncountable singular noun "steady practice" takes singular "works".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Choose the accurate conditional sentence:', correct: 'If you speak for 15 minutes daily, your hesitation will fade.', wrong: ['If you will speak 15 minutes daily, hesitation fades.', 'If you speaking daily, hesitation fade.', 'If you spoke daily, hesitation will fade.'], explanation: 'Keep Simple Present ("speak") inside the "if" clause for future real conditionals.', level: 'INTERMEDIATE', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "She stayed calm ___ the tough follow-up questions."', correct: 'throughout', wrong: ['among', 'between', 'since'], explanation: '"Throughout" means from beginning to end of an event.', level: 'ADVANCED', category: 'FILL_BLANK'},
  {prompt: 'Complete: "Instead of memorizing isolated words, learn them ___ context."', correct: 'in', wrong: ['at', 'to', 'for'], explanation: 'The fixed phrase is "learn words in context".', level: 'INTERMEDIATE', category: 'FILL_BLANK'},
  {prompt: 'Choose the natural sentence:', correct: 'Why did you stay up so late last night?', wrong: ['Why you stayed up so late last night?', 'Why did you stayed up so late last night?', 'Why were you stay up so late last night?'], explanation: 'Past questions use "did + subject + base verb" ("did you stay").', level: 'ELEMENTARY', category: 'GRAMMAR_MCQ'},
  {prompt: 'Complete: "This course helped me overcome my fear ___ public speaking."', correct: 'of', wrong: ['from', 'in', 'with'], explanation: 'Always pair "fear" with "of" ("fear of public speaking").', level: 'ELEMENTARY', category: 'FILL_BLANK'},
];

interface VocabSeed {
  id: string;
  word: string;
  phonetic: string;
  pos: string;
  def: string;
  bn: string;
  hi: string;
  example: string;
  blankExample: string;
  syn: string;
  ant: string;
  level: LearningLevel;
}

const EXPANDED_VOCAB_SEEDS: VocabSeed[] = [
  {id: 'v21', word: 'Accurate', phonetic: '/ˈækjərət/', pos: 'Adjective', def: 'Correct and free from mistakes', bn: 'নিখুঁত / সঠিক', hi: 'सटीक / सही', example: 'Give accurate facts during the interview.', blankExample: 'Give ___ facts during the interview.', syn: 'Exact', ant: 'Inaccurate', level: 'ELEMENTARY'},
  {id: 'v22', word: 'Achieve', phonetic: '/əˈtʃiːv/', pos: 'Verb', def: 'To successfully reach a goal through effort', bn: 'অর্জন করা', hi: 'हासिल करना', example: 'You can achieve fluency with daily speaking.', blankExample: 'You can ___ fluency with daily speaking.', syn: 'Accomplish', ant: 'Fail', level: 'BEGINNER'},
  {id: 'v23', word: 'Adapt', phonetic: '/əˈdæpt/', pos: 'Verb', def: 'To adjust smoothly to new situations', bn: 'মানিয়ে নেওয়া', hi: 'ढलना / अनुकूल होना', example: 'Good speakers adapt their tone to the audience.', blankExample: 'Good speakers ___ their tone to the audience.', syn: 'Adjust', ant: 'Resist', level: 'INTERMEDIATE'},
  {id: 'v24', word: 'Adequate', phonetic: '/ˈædɪkwət/', pos: 'Adjective', def: 'Enough or satisfactory for a specific need', bn: 'পর্যাপ্ত', hi: 'पर्याप्त', example: 'Ten minutes of daily practice is adequate to build momentum.', blankExample: 'Ten minutes of daily practice is ___ to build momentum.', syn: 'Sufficient', ant: 'Insufficient', level: 'INTERMEDIATE'},
  {id: 'v25', word: 'Admire', phonetic: '/ədˈmaɪər/', pos: 'Verb', def: 'To respect or look up to someone warmly', bn: 'প্রশংসা ও শ্রদ্ধা করা', hi: 'प्रशंसा करना', example: 'I admire her calm confidence on stage.', blankExample: 'I ___ her calm confidence on stage.', syn: 'Respect', ant: 'Despise', level: 'ELEMENTARY'},
  {id: 'v26', word: 'Advocate', phonetic: '/ˈædvəkeɪt/', pos: 'Verb', def: 'To publicly support or recommend a cause', bn: 'সমর্থন করা / পক্ষে বলা', hi: 'समर्थन करना', example: 'Teachers advocate practicing aloud every day.', blankExample: 'Teachers ___ practicing aloud every day.', syn: 'Champion', ant: 'Oppose', level: 'ADVANCED'},
  {id: 'v27', word: 'Ambiguous', phonetic: '/æmˈbɪɡjuəs/', pos: 'Adjective', def: 'Unclear or open to more than one meaning', bn: 'অস্পষ্ট / দ্ব্যর্থবোধক', hi: 'अस्पष्ट', example: 'Avoid ambiguous wording in client emails.', blankExample: 'Avoid ___ wording in client emails.', syn: 'Vague', ant: 'Clear', level: 'ADVANCED'},
  {id: 'v28', word: 'Analyze', phonetic: '/ˈænəlaɪz/', pos: 'Verb', def: 'To examine something carefully in detail', bn: 'বিশ্লেষণ করা', hi: 'विश्लेषण करना', example: 'Let us analyze why that sentence sounded awkward.', blankExample: 'Let us ___ why that sentence sounded awkward.', syn: 'Examine', ant: 'Ignore', level: 'INTERMEDIATE'},
  {id: 'v29', word: 'Appreciate', phonetic: '/əˈpriːʃieɪt/', pos: 'Verb', def: 'To recognize the value of something gratefully', bn: 'মূল্যায়ন ও কৃতজ্ঞতা জানানো', hi: 'सराहना करना', example: 'I truly appreciate your prompt reply.', blankExample: 'I truly ___ your prompt reply.', syn: 'Value', ant: 'Undervalue', level: 'ELEMENTARY'},
  {id: 'v30', word: 'Approach', phonetic: '/əˈproʊtʃ/', pos: 'Noun', def: 'A method or way of handling a task', bn: 'পদ্ধতি / দৃষ্টিভঙ্গি', hi: 'तरीका / दृष्टिकोण', example: 'A step-by-step approach makes grammar easy.', blankExample: 'A step-by-step ___ makes grammar easy.', syn: 'Method', ant: 'Avoidance', level: 'INTERMEDIATE'},
  {id: 'v31', word: 'Assertive', phonetic: '/əˈsɜːrtɪv/', pos: 'Adjective', def: 'Expressing opinions confidently yet respectfully', bn: 'দৃঢ় অথচ ভদ্র', hi: 'आत्मविश्वासी व स्पष्ट', example: 'Stay polite and assertive during salary talks.', blankExample: 'Stay polite and ___ during salary talks.', syn: 'Confident', ant: 'Timid', level: 'ADVANCED'},
  {id: 'v32', word: 'Assist', phonetic: '/əˈsɪst/', pos: 'Verb', def: 'To help someone complete a task', bn: 'সহায়তা করা', hi: 'सहायता करना', example: 'How may I assist you at the front desk?', blankExample: 'How may I ___ you at the front desk?', syn: 'Support', ant: 'Hinder', level: 'BEGINNER'},
  {id: 'v33', word: 'Assure', phonetic: '/əˈʃʊr/', pos: 'Verb', def: 'To promise or tell someone confidently to remove doubt', bn: 'আশ্বস্ত করা', hi: 'आश्वस्त करना', example: 'I can assure you that the report will be ready.', blankExample: 'I can ___ you that the report will be ready.', syn: 'Reassure', ant: 'Alarm', level: 'INTERMEDIATE'},
  {id: 'v34', word: 'Authentic', phonetic: '/ɔːˈθɛntɪk/', pos: 'Adjective', def: 'Genuine, real, and true to nature', bn: 'খাঁটি / বাস্তবসম্মত', hi: 'असली / प्रामाणिक', example: 'Practice authentic everyday conversations.', blankExample: 'Practice ___ everyday conversations.', syn: 'Genuine', ant: 'Fake', level: 'INTERMEDIATE'},
  {id: 'v35', word: 'Benefit', phonetic: '/ˈbɛnɪfɪt/', pos: 'Noun', def: 'An advantage or positive result gained from something', bn: 'সুবিধা / উপকার', hi: 'लाभ / फायदा', example: 'Speaking aloud has a huge benefit for memory.', blankExample: 'Speaking aloud has a huge ___ for memory.', syn: 'Advantage', ant: 'Drawback', level: 'BEGINNER'},
  {id: 'v36', word: 'Brief', phonetic: '/briːf/', pos: 'Adjective', def: 'Short in duration or using few words', bn: 'সংক্ষিপ্ত', hi: 'संक्षिप्त', example: 'Give a brief introduction about your background.', blankExample: 'Give a ___ introduction about your background.', syn: 'Short', ant: 'Lengthy', level: 'BEGINNER'},
  {id: 'v37', word: 'Capable', phonetic: '/ˈkeɪpəbl/', pos: 'Adjective', def: 'Having the skill or ability to do something well', bn: 'সক্ষম', hi: 'सक्षम', example: 'She is capable of leading international calls.', blankExample: 'She is ___ of leading international calls.', syn: 'Competent', ant: 'Incapable', level: 'ELEMENTARY'},
  {id: 'v38', word: 'Challenge', phonetic: '/ˈtʃælɪndʒ/', pos: 'Noun', def: 'A difficult task that tests your skill', bn: 'চ্যালেঞ্জ / কঠিন কাজ', hi: 'चुनौती', example: 'Pronouncing th-sounds was a small challenge at first.', blankExample: 'Pronouncing th-sounds was a small ___ at first.', syn: 'Test', ant: 'Ease', level: 'BEGINNER'},
  {id: 'v39', word: 'Coherent', phonetic: '/koʊˈhɪrənt/', pos: 'Adjective', def: 'Logical, well-organized, and easy to follow', bn: 'সুসংগত ও পরিষ্কার', hi: 'सुसंगत और स्पष्ट', example: 'Present your ideas in a coherent order.', blankExample: 'Present your ideas in a ___ order.', syn: 'Logical', ant: 'Disjointed', level: 'ADVANCED'},
  {id: 'v40', word: 'Collaborate', phonetic: '/kəˈlæbəreɪt/', pos: 'Verb', def: 'To work jointly with others toward a shared goal', bn: 'একসাথে মিলে কাজ করা', hi: 'मिलकर काम करना', example: 'Designers and developers collaborate closely.', blankExample: 'Designers and developers ___ closely.', syn: 'Cooperate', ant: 'Compete', level: 'INTERMEDIATE'},
  {id: 'v41', word: 'Commit', phonetic: '/kəˈmɪt/', pos: 'Verb', def: 'To dedicate yourself fully to a plan or promise', bn: 'প্রতিশ্রুতিবদ্ধ হওয়া', hi: 'समर्पित होना', example: 'Commit to fifteen minutes of English every evening.', blankExample: '___ to fifteen minutes of English every evening.', syn: 'Dedicate', ant: 'Neglect', level: 'ELEMENTARY'},
  {id: 'v42', word: 'Compare', phonetic: '/kəmˈpɛr/', pos: 'Verb', def: 'To check similarities and differences between items', bn: 'তুলনা করা', hi: 'तुलना करना', example: 'Compare your recording with the model audio.', blankExample: '___ your recording with the model audio.', syn: 'Contrast', ant: 'Ignore', level: 'BEGINNER'},
  {id: 'v43', word: 'Compelling', phonetic: '/kəmˈpɛlɪŋ/', pos: 'Adjective', def: 'Convincing and holding attention strongly', bn: 'আকর্ষণীয় ও বিশ্বাসযোগ্য', hi: 'प्रभावशाली', example: 'She told a compelling story in her interview.', blankExample: 'She told a ___ story in her interview.', syn: 'Persuasive', ant: 'Boring', level: 'ADVANCED'},
  {id: 'v44', word: 'Comprehend', phonetic: '/ˌkɒmprɪˈhɛnd/', pos: 'Verb', def: 'To understand something completely', bn: 'ভালোভাবে উপলব্ধি করা', hi: 'पूरी तरह समझना', example: 'Slow playback helps beginners comprehend fast speech.', blankExample: 'Slow playback helps beginners ___ fast speech.', syn: 'Grasp', ant: 'Misunderstand', level: 'INTERMEDIATE'},
  {id: 'v45', word: 'Confirm', phonetic: '/kənˈfɜːrm/', pos: 'Verb', def: 'To verify that an arrangement or fact is definite', bn: 'নিশ্চিত করা', hi: 'पुष्टि करना', example: 'Please confirm your appointment time via email.', blankExample: 'Please ___ your appointment time via email.', syn: 'Verify', ant: 'Cancel', level: 'BEGINNER'},
  {id: 'v46', word: 'Constructive', phonetic: '/kənˈstrʌktɪv/', pos: 'Adjective', def: 'Intended to help improve rather than criticize harshly', bn: 'গঠনমূলক', hi: 'रचनात्मक', example: 'The coach gave constructive feedback on my grammar.', blankExample: 'The coach gave ___ feedback on my grammar.', syn: 'Helpful', ant: 'Destructive', level: 'INTERMEDIATE'},
  {id: 'v47', word: 'Contribute', phonetic: '/kənˈtrɪbjuːt/', pos: 'Verb', def: 'To add ideas, effort, or support to a group', bn: 'অবদান রাখা', hi: 'योगदान देना', example: 'Every team member should contribute during meetings.', blankExample: 'Every team member should ___ during meetings.', syn: 'Supply', ant: 'Withhold', level: 'INTERMEDIATE'},
  {id: 'v48', word: 'Convenient', phonetic: '/kənˈviːniənt/', pos: 'Adjective', def: 'Easy to use or fitting well with your schedule', bn: 'সুবিধাজনক', hi: 'सुविधाजनक', example: 'Evening sessions are convenient for office workers.', blankExample: 'Evening sessions are ___ for office workers.', syn: 'Handy', ant: 'Inconvenient', level: 'ELEMENTARY'},
  {id: 'v49', word: 'Convey', phonetic: '/kənˈveɪ/', pos: 'Verb', def: 'To communicate or express an idea clearly', bn: 'প্রকাশ করা / পৌঁছে দেওয়া', hi: 'संदेश पहुँचाना', example: 'Tone of voice helps convey warmth.', blankExample: 'Tone of voice helps ___ warmth.', syn: 'Express', ant: 'Conceal', level: 'ADVANCED'},
  {id: 'v50', word: 'Courteous', phonetic: '/ˈkɜːrtiəs/', pos: 'Adjective', def: 'Polite, respectful, and considerate in behavior', bn: 'ভদ্র ও বিনয়ী', hi: 'विनम्र और शिष्ट', example: 'Always stay courteous with hotel staff.', blankExample: 'Always stay ___ with hotel staff.', syn: 'Polite', ant: 'Rude', level: 'INTERMEDIATE'},
  {id: 'v51', word: 'Crucial', phonetic: '/ˈkruːʃəl/', pos: 'Adjective', def: 'Extremely important for success', bn: 'অত্যন্ত গুরুত্বপূর্ণ', hi: 'अत्यंत महत्वपूर्ण', example: 'Listening carefully is crucial in conversations.', blankExample: 'Listening carefully is ___ in conversations.', syn: 'Vital', ant: 'Trivial', level: 'INTERMEDIATE'},
  {id: 'v52', word: 'Curious', phonetic: '/ˈkjʊriəs/', pos: 'Adjective', def: 'Eager to learn or know more', bn: 'কৌতূহলী', hi: 'जिज्ञासु', example: 'Curious learners ask great questions.', blankExample: '___ learners ask great questions.', syn: 'Inquisitive', ant: 'Indifferent', level: 'ELEMENTARY'},
  {id: 'v53', word: 'Decisive', phonetic: '/dɪˈsaɪsɪv/', pos: 'Adjective', def: 'Able to make firm choices quickly', bn: 'সিদ্ধান্ত গ্রহণে দৃঢ়', hi: 'निर्णायक', example: 'A decisive leader keeps projects moving.', blankExample: 'A ___ leader keeps projects moving.', syn: 'Resolute', ant: 'Indecisive', level: 'ADVANCED'},
  {id: 'v54', word: 'Dedicated', phonetic: '/ˈdɛdɪkeɪtɪd/', pos: 'Adjective', def: 'Devoted wholeheartedly to a task or goal', bn: 'নিবেদিতপ্রাণ', hi: 'समर्पित', example: 'Dedicated practice turns beginners into fluent speakers.', blankExample: '___ practice turns beginners into fluent speakers.', syn: 'Committed', ant: 'Halfhearted', level: 'INTERMEDIATE'},
  {id: 'v55', word: 'Demonstrate', phonetic: '/ˈdɛmənstreɪt/', pos: 'Verb', def: 'To show clearly with examples or actions', bn: 'প্রদর্শন করা / প্রমাণ করা', hi: 'प्रदर्शित करना', example: 'Projects demonstrate your skills better than claims.', blankExample: 'Projects ___ your skills better than claims.', syn: 'Illustrate', ant: 'Hide', level: 'INTERMEDIATE'},
  {id: 'v56', word: 'Determine', phonetic: '/dɪˈtɜːrmɪn/', pos: 'Verb', def: 'To decide or discover something firmly', bn: 'নির্ধারণ করা', hi: 'तय करना', example: 'Your daily habits determine your fluency.', blankExample: 'Your daily habits ___ your fluency.', syn: 'Decide', ant: 'Hesitate', level: 'INTERMEDIATE'},
  {id: 'v57', word: 'Diligent', phonetic: '/ˈdɪlɪdʒənt/', pos: 'Adjective', def: 'Careful, steady, and hardworking', bn: 'পরিশ্রমী ও মনোযোগী', hi: 'परिश्रमी और लगनशील', example: 'A diligent student reviews mistakes weekly.', blankExample: 'A ___ student reviews mistakes weekly.', syn: 'Hardworking', ant: 'Lazy', level: 'ADVANCED'},
  {id: 'v58', word: 'Distinct', phonetic: '/dɪˈstɪŋkt/', pos: 'Adjective', def: 'Clearly different and easy to recognize', bn: 'স্বতন্ত্র ও স্পষ্ট', hi: 'अलग और स्पष्ट', example: 'British and American accents have distinct vowels.', blankExample: 'British and American accents have ___ vowels.', syn: 'Clear', ant: 'Blurry', level: 'INTERMEDIATE'},
  {id: 'v59', word: 'Efficient', phonetic: '/ɪˈfɪʃənt/', pos: 'Adjective', def: 'Achieving maximum results without wasting time', bn: 'দক্ষ ও সময়সাশ্রয়ী', hi: 'कुशल', example: 'Flashcards are an efficient way to review words.', blankExample: 'Flashcards are an ___ way to review words.', syn: 'Productive', ant: 'Wasteful', level: 'INTERMEDIATE'},
  {id: 'v60', word: 'Emphasize', phonetic: '/ˈɛmfəsaɪz/', pos: 'Verb', def: 'To give special importance or stress to something', bn: 'গুরুত্ব আরোপ করা', hi: 'ज़ोर देना', example: 'Emphasize key words when speaking publicly.', blankExample: '___ key words when speaking publicly.', syn: 'Highlight', ant: 'Downplay', level: 'INTERMEDIATE'},
  {id: 'v61', word: 'Encourage', phonetic: '/ɪnˈkʌrɪdʒ/', pos: 'Verb', def: 'To give someone hope, confidence, and support', bn: 'উৎসাহিত করা', hi: 'प्रोत्साहित करना', example: 'Good mentors encourage shy speakers.', blankExample: 'Good mentors ___ shy speakers.', syn: 'Inspire', ant: 'Discourage', level: 'BEGINNER'},
  {id: 'v62', word: 'Enhance', phonetic: '/ɪnˈhæns/', pos: 'Verb', def: 'To improve the quality or strength of something', bn: 'মান উন্নত করা', hi: 'बेहतर बनाना', example: 'Reading aloud helps enhance pronunciation.', blankExample: 'Reading aloud helps ___ pronunciation.', syn: 'Boost', ant: 'Weaken', level: 'INTERMEDIATE'},
  {id: 'v63', word: 'Enthusiastic', phonetic: '/ɪnˌθuːziˈæstɪk/', pos: 'Adjective', def: 'Showing lively excitement and interest', bn: 'প্রবল উৎসাহী', hi: 'उत्साहित', example: 'Sound enthusiastic when greeting an interviewer.', blankExample: 'Sound ___ when greeting an interviewer.', syn: 'Eager', ant: 'Apathetic', level: 'INTERMEDIATE'},
  {id: 'v64', word: 'Essential', phonetic: '/ɪˈsɛnʃəl/', pos: 'Adjective', def: 'Absolutely necessary and fundamental', bn: 'অপরিহার্য', hi: 'आवश्यक', example: 'Polite greetings are essential in daily English.', blankExample: 'Polite greetings are ___ in daily English.', syn: 'Necessary', ant: 'Optional', level: 'ELEMENTARY'},
  {id: 'v65', word: 'Evaluate', phonetic: '/ɪˈvæljueɪt/', pos: 'Verb', def: 'To judge the quality or performance carefully', bn: 'মূল্যায়ন করা', hi: 'मूल्यांकन करना', example: 'Use Fluency X-Ray to evaluate your pace.', blankExample: 'Use Fluency X-Ray to ___ your pace.', syn: 'Assess', ant: 'Guess', level: 'INTERMEDIATE'},
  {id: 'v66', word: 'Expand', phonetic: '/ɪkˈspænd/', pos: 'Verb', def: 'To grow larger in size, range, or detail', bn: 'প্রসারিত করা', hi: 'विस्तार करना', example: 'Learn synonyms to expand your vocabulary.', blankExample: 'Learn synonyms to ___ your vocabulary.', syn: 'Broaden', ant: 'Shrink', level: 'ELEMENTARY'},
  {id: 'v67', word: 'Explore', phonetic: '/ɪkˈsplɔːr/', pos: 'Verb', def: 'To investigate or travel through something new', bn: 'অন্বেষণ করা', hi: 'खोजना / जानना', example: 'Explore new speaking scenarios every week.', blankExample: '___ new speaking scenarios every week.', syn: 'Discover', ant: 'Ignore', level: 'BEGINNER'},
  {id: 'v68', word: 'Express', phonetic: '/ɪkˈsprɛs/', pos: 'Verb', def: 'To put thoughts or feelings into words', bn: 'প্রকাশ করা', hi: 'व्यक्त करना', example: 'Simple words help you express big ideas.', blankExample: 'Simple words help you ___ big ideas.', syn: 'Articulate', ant: 'Suppress', level: 'BEGINNER'},
  {id: 'v69', word: 'Flexible', phonetic: '/ˈflɛksəbl/', pos: 'Adjective', def: 'Able to change easily when plans shift', bn: 'নমনীয় / পরিবর্তনশীল', hi: 'लचीला', example: 'Our team is flexible about Friday’s meeting time.', blankExample: 'Our team is ___ about Friday’s meeting time.', syn: 'Adaptable', ant: 'Rigid', level: 'INTERMEDIATE'},
  {id: 'v70', word: 'Fluent', phonetic: '/ˈfluːənt/', pos: 'Adjective', def: 'Able to speak smoothly and effortlessly', bn: 'সাবলীল', hi: 'धाराप्रवाह', example: 'Consistent practice makes you fluent.', blankExample: 'Consistent practice makes you ___.', syn: 'Smooth', ant: 'Halting', level: 'BEGINNER'},
  {id: 'v71', word: 'Focus', phonetic: '/ˈfoʊkəs/', pos: 'Verb', def: 'To direct full attention toward one thing', bn: 'মনোযোগ দেওয়া', hi: 'ध्यान केंद्रित करना', example: 'Focus on clarity first, then speed.', blankExample: '___ on clarity first, then speed.', syn: 'Concentrate', ant: 'Distract', level: 'BEGINNER'},
  {id: 'v72', word: 'Frequent', phonetic: '/ˈfriːkwənt/', pos: 'Adjective', def: 'Happening often at short intervals', bn: 'ঘন ঘন / নিয়মিত', hi: 'बार-बार होने वाला', example: 'Frequent short drills beat long rare sessions.', blankExample: '___ short drills beat long rare sessions.', syn: 'Regular', ant: 'Rare', level: 'ELEMENTARY'},
  {id: 'v73', word: 'Genuine', phonetic: '/ˈdʒɛnjuɪn/', pos: 'Adjective', def: 'Sincere, honest, and real', bn: 'আসল / আন্তরিক', hi: 'सच्चा / वास्तविक', example: 'A genuine smile makes small talk warmer.', blankExample: 'A ___ smile makes small talk warmer.', syn: 'Sincere', ant: 'Fake', level: 'INTERMEDIATE'},
  {id: 'v74', word: 'Habit', phonetic: '/ˈhæbɪt/', pos: 'Noun', def: 'Something done regularly without much thought', bn: 'অভ্যাস', hi: 'आदत', example: 'Build a daily ten-minute speaking habit.', blankExample: 'Build a daily ten-minute speaking ___.', syn: 'Routine', ant: 'Whim', level: 'BEGINNER'},
  {id: 'v75', word: 'Handle', phonetic: '/ˈhændl/', pos: 'Verb', def: 'To manage or deal with a situation', bn: 'সামলানো / পরিচালনা করা', hi: 'संभालना', example: 'She knows how to handle difficult customer calls.', blankExample: 'She knows how to ___ difficult customer calls.', syn: 'Manage', ant: 'Drop', level: 'ELEMENTARY'},
  {id: 'v76', word: 'Honest', phonetic: '/ˈɒnɪst/', pos: 'Adjective', def: 'Truthful and sincere', bn: 'সৎ', hi: 'ईमानदार', example: 'Give an honest answer if you do not know.', blankExample: 'Give an ___ answer if you do not know.', syn: 'Truthful', ant: 'Dishonest', level: 'BEGINNER'},
  {id: 'v77', word: 'Identify', phonetic: '/aɪˈdɛntɪfaɪ/', pos: 'Verb', def: 'To recognize and name something clearly', bn: 'শনাক্ত করা', hi: 'पहचानना', example: 'Identify your top three grammar mistakes.', blankExample: '___ your top three grammar mistakes.', syn: 'Spot', ant: 'Overlook', level: 'ELEMENTARY'},
  {id: 'v78', word: 'Illustrate', phonetic: '/ˈɪləstreɪt/', pos: 'Verb', def: 'To explain clearly using an example', bn: 'উদাহরণ দিয়ে বোঝানো', hi: 'उदाहरण से समझाना', example: 'Let me illustrate that rule with two sentences.', blankExample: 'Let me ___ that rule with two sentences.', syn: 'Clarify', ant: 'Confuse', level: 'ADVANCED'},
  {id: 'v79', word: 'Impact', phonetic: '/ˈɪmpækt/', pos: 'Noun', def: 'A strong effect or influence on someone or something', bn: 'প্রভাব', hi: 'प्रभाव', example: 'Clear speaking has a strong impact in interviews.', blankExample: 'Clear speaking has a strong ___ in interviews.', syn: 'Effect', ant: 'Insignificance', level: 'INTERMEDIATE'},
  {id: 'v80', word: 'Implement', phonetic: '/ˈɪmplɪmɛnt/', pos: 'Verb', def: 'To put a plan or decision into action', bn: 'বাস্তবায়ন করা', hi: 'लागू करना', example: 'We will implement the new schedule tomorrow.', blankExample: 'We will ___ the new schedule tomorrow.', syn: 'Execute', ant: 'Delay', level: 'ADVANCED'},
  {id: 'v81', word: 'Impressive', phonetic: '/ɪmˈprɛsɪv/', pos: 'Adjective', def: 'Admirable because of high skill or quality', bn: 'মুগ্ধকর / প্রশংসনীয়', hi: 'प्रभावशाली', example: 'Your speaking speed showed impressive growth.', blankExample: 'Your speaking speed showed ___ growth.', syn: 'Remarkable', ant: 'Ordinary', level: 'ELEMENTARY'},
  {id: 'v82', word: 'Include', phonetic: '/ɪnˈkluːd/', pos: 'Verb', def: 'To make someone or something part of a group', bn: 'অন্তর্ভুক্ত করা', hi: 'शामिल करना', example: 'Include a real example in every interview answer.', blankExample: '___ a real example in every interview answer.', syn: 'Contain', ant: 'Exclude', level: 'BEGINNER'},
  {id: 'v83', word: 'Independent', phonetic: '/ˌɪndɪˈpɛndənt/', pos: 'Adjective', def: 'Able to work or think on your own', bn: 'স্বাধীন / স্বনির্ভর', hi: 'आत्मनिर्भर', example: 'Independent learners practice even without reminders.', blankExample: '___ learners practice even without reminders.', syn: 'Self-reliant', ant: 'Dependent', level: 'INTERMEDIATE'},
  {id: 'v84', word: 'Influence', phonetic: '/ˈɪnfluəns/', pos: 'Verb', def: 'To affect how someone thinks or acts', bn: 'প্রভাবিত করা', hi: 'प्रभावित करना', example: 'Good storytelling can influence an entire room.', blankExample: 'Good storytelling can ___ an entire room.', syn: 'Shape', ant: 'Ignore', level: 'INTERMEDIATE'},
  {id: 'v85', word: 'Innovative', phonetic: '/ˈɪnəveɪtɪv/', pos: 'Adjective', def: 'Introducing original and creative new ideas', bn: 'উদ্ভাবনী / নতুন ধারার', hi: 'नया और रचनात्मक', example: 'The team proposed an innovative learning game.', blankExample: 'The team proposed an ___ learning game.', syn: 'Creative', ant: 'Outdated', level: 'ADVANCED'},
  {id: 'v86', word: 'Insight', phonetic: '/ˈɪnsaɪt/', pos: 'Noun', def: 'A deep, clear understanding of a situation', bn: 'গভীর উপলব্ধি', hi: 'गहरी समझ', example: 'The coach shared helpful insight on word stress.', blankExample: 'The coach shared helpful ___ on word stress.', syn: 'Understanding', ant: 'Ignorance', level: 'ADVANCED'},
  {id: 'v87', word: 'Inspire', phonetic: '/ɪnˈspaɪər/', pos: 'Verb', def: 'To fill someone with the urge to do great work', bn: 'অনুপ্রাণিত করা', hi: 'प्रेरित करना', example: 'Your daily streak will inspire your friends.', blankExample: 'Your daily streak will ___ your friends.', syn: 'Motivate', ant: 'Discourage', level: 'ELEMENTARY'},
  {id: 'v88', word: 'Maintain', phonetic: '/meɪnˈteɪn/', pos: 'Verb', def: 'To keep something going steadily at the same level', bn: 'বজায় রাখা', hi: 'बनाए रखना', example: 'Maintain eye contact while greeting people.', blankExample: '___ eye contact while greeting people.', syn: 'Preserve', ant: 'Abandon', level: 'INTERMEDIATE'},
  {id: 'v89', word: 'Method', phonetic: '/ˈmɛθəd/', pos: 'Noun', def: 'An organized procedure for doing something', bn: 'পদ্ধতি', hi: 'तरीका / विधि', example: 'Shadowing audio is a proven method for fluency.', blankExample: 'Shadowing audio is a proven ___ for fluency.', syn: 'Technique', ant: 'Chaos', level: 'BEGINNER'},
  {id: 'v90', word: 'Motivate', phonetic: '/ˈmoʊtɪveɪt/', pos: 'Verb', def: 'To give someone a strong reason to act', bn: 'উদ্বুদ্ধ করা', hi: 'प्रेरित करना', example: 'Small wins motivate beginners to keep going.', blankExample: 'Small wins ___ beginners to keep going.', syn: 'Encourage', ant: 'Deter', level: 'ELEMENTARY'},
  {id: 'v91', word: 'Natural', phonetic: '/ˈnætʃərəl/', pos: 'Adjective', def: 'Normal, relaxed, and not forced', bn: 'স্বাভাবিক', hi: 'स्वाभाविक', example: 'Use contractions to sound more natural.', blankExample: 'Use contractions to sound more ___.', syn: 'Relaxed', ant: 'Artificial', level: 'BEGINNER'},
  {id: 'v92', word: 'Objective', phonetic: '/əbˈdʒɛktɪv/', pos: 'Noun', def: 'A specific goal you aim to achieve', bn: 'লক্ষ্য / উদ্দেশ্য', hi: 'लक्ष्य / उद्देश्य', example: 'Today’s objective is mastering polite questions.', blankExample: 'Today’s ___ is mastering polite questions.', syn: 'Goal', ant: 'Aimlessness', level: 'INTERMEDIATE'},
  {id: 'v93', word: 'Observe', phonetic: '/əbˈzɜːrv/', pos: 'Verb', def: 'To watch or listen carefully to notice details', bn: 'পর্যবেক্ষণ করা', hi: 'ध्यान से देखना', example: 'Observe how native speakers pause at commas.', blankExample: '___ how native speakers pause at commas.', syn: 'Notice', ant: 'Overlook', level: 'ELEMENTARY'},
  {id: 'v94', word: 'Opportunity', phonetic: '/ˌɒpərˈtjuːnəti/', pos: 'Noun', def: 'A favorable time or chance to do something', bn: 'সুযোগ', hi: 'अवसर / मौका', example: 'Every conversation is an opportunity to learn.', blankExample: 'Every conversation is an ___ to learn.', syn: 'Chance', ant: 'Obstacle', level: 'ELEMENTARY'},
  {id: 'v95', word: 'Organize', phonetic: '/ˈɔːrɡənaɪz/', pos: 'Verb', def: 'To arrange thoughts or items neatly', bn: 'সাজানো / গুছিয়ে নেওয়া', hi: 'व्यवस्थित करना', example: 'Organize your speech into three clear points.', blankExample: '___ your speech into three clear points.', syn: 'Structure', ant: 'Scatter', level: 'BEGINNER'},
  {id: 'v96', word: 'Overcome', phonetic: '/ˌoʊvərˈkʌm/', pos: 'Verb', def: 'To succeed in defeating a fear or barrier', bn: 'জয় করা / কাটিয়ে ওঠা', hi: 'काबू पाना', example: 'Daily voice chats help overcome hesitation.', blankExample: 'Daily voice chats help ___ hesitation.', syn: 'Conquer', ant: 'Surrender', level: 'INTERMEDIATE'},
  {id: 'v97', word: 'Patient', phonetic: '/ˈpeɪʃənt/', pos: 'Adjective', def: 'Able to wait or keep trying calmly without anger', bn: 'ধৈর্যশীল', hi: 'धैर्यवान', example: 'Be patient with yourself as you learn.', blankExample: 'Be ___ with yourself as you learn.', syn: 'Calm', ant: 'Impatient', level: 'BEGINNER'},
  {id: 'v98', word: 'Persuade', phonetic: '/pərˈsweɪd/', pos: 'Verb', def: 'To convince someone through clear reasons', bn: 'রাজি করানো / বোঝানো', hi: 'मनाना / समझाना', example: 'Data helps persuade clients during meetings.', blankExample: 'Data helps ___ clients during meetings.', syn: 'Convince', ant: 'Dissuade', level: 'INTERMEDIATE'},
  {id: 'v99', word: 'Polite', phonetic: '/pəˈlaɪt/', pos: 'Adjective', def: 'Having good manners and respectful words', bn: 'ভদ্র', hi: 'विनम्र', example: 'Saying "Could you please" is always polite.', blankExample: 'Saying "Could you please" is always ___.', syn: 'Courteous', ant: 'Impolite', level: 'BEGINNER'},
  {id: 'v100', word: 'Practical', phonetic: '/ˈpræktɪkəl/', pos: 'Adjective', def: 'Useful in real everyday situations', bn: 'বাস্তবসম্মত ও কার্যকর', hi: 'व्यावहारिक', example: 'Focus on practical phrases you use daily.', blankExample: 'Focus on ___ phrases you use daily.', syn: 'Useful', ant: 'Impractical', level: 'ELEMENTARY'},
  {id: 'v101', word: 'Precise', phonetic: '/prɪˈsaɪs/', pos: 'Adjective', def: 'Exact, clear, and accurate in detail', bn: 'সুনির্দিষ্ট', hi: 'बिल्कुल सटीक', example: 'Give precise dates when booking a hotel.', blankExample: 'Give ___ dates when booking a hotel.', syn: 'Exact', ant: 'Vague', level: 'ADVANCED'},
  {id: 'v102', word: 'Predict', phonetic: '/prɪˈdɪkt/', pos: 'Verb', def: 'To say what you expect will happen next', bn: 'পূর্বানুমান করা', hi: 'अनुमान लगाना', example: 'Can you predict how the story ends?', blankExample: 'Can you ___ how the story ends?', syn: 'Forecast', ant: 'Doubt', level: 'ELEMENTARY'},
  {id: 'v103', word: 'Prepare', phonetic: '/prɪˈpɛr/', pos: 'Verb', def: 'To get ready in advance for an event', bn: 'প্রস্তুত হওয়া', hi: 'तैयारी करना', example: 'Prepare three questions before the interview.', blankExample: '___ three questions before the interview.', syn: 'Ready', ant: 'Neglect', level: 'BEGINNER'},
  {id: 'v104', word: 'Progress', phonetic: '/ˈprɒɡrɛs/', pos: 'Noun', def: 'Forward movement toward improvement', bn: 'অগ্রগতি', hi: 'प्रगति', example: 'Track your weekly speaking progress.', blankExample: 'Track your weekly speaking ___.', syn: 'Growth', ant: 'Decline', level: 'BEGINNER'},
  {id: 'v105', word: 'Prompt', phonetic: '/prɒmpt/', pos: 'Adjective', def: 'Done quickly and without delay', bn: 'দ্রুত ও সময়মতো', hi: 'तुरंत / समय पर', example: 'Thank you for your prompt response.', blankExample: 'Thank you for your ___ response.', syn: 'Timely', ant: 'Delayed', level: 'INTERMEDIATE'},
  {id: 'v106', word: 'Pronounce', phonetic: '/prəˈnaʊns/', pos: 'Verb', def: 'To say the sounds of a word correctly', bn: 'উচ্চারণ করা', hi: 'उच्चारण करना', example: 'How do you pronounce this medical word?', blankExample: 'How do you ___ this medical word?', syn: 'Articulate', ant: 'Mumble', level: 'BEGINNER'},
  {id: 'v107', word: 'Reliable', phonetic: '/rɪˈlaɪəbl/', pos: 'Adjective', def: 'Consistently good and trustworthy', bn: 'নির্ভরযোগ্য', hi: 'भरोसेमंद', example: 'She is a reliable teammate on deadlines.', blankExample: 'She is a ___ teammate on deadlines.', syn: 'Dependable', ant: 'Unreliable', level: 'ELEMENTARY'},
  {id: 'v108', word: 'Remarkable', phonetic: '/rɪˈmɑːrkəbl/', pos: 'Adjective', def: 'Unusual and worthy of special attention', bn: 'অসাধারণ / লক্ষণীয়', hi: 'असाधारण', example: 'He made remarkable progress in one month.', blankExample: 'He made ___ progress in one month.', syn: 'Extraordinary', ant: 'Ordinary', level: 'INTERMEDIATE'},
  {id: 'v109', word: 'Request', phonetic: '/rɪˈkwɛst/', pos: 'Verb', def: 'To ask politely for something', bn: 'অনুরোধ করা', hi: 'अनुरोध करना', example: 'You may request a quiet table near the window.', blankExample: 'You may ___ a quiet table near the window.', syn: 'Ask', ant: 'Demand', level: 'BEGINNER'},
  {id: 'v110', word: 'Respond', phonetic: '/rɪˈspɒnd/', pos: 'Verb', def: 'To reply or react to someone', bn: 'সাড়া দেওয়া', hi: 'जवाब देना', example: 'Respond clearly when your name is called.', blankExample: '___ clearly when your name is called.', syn: 'Reply', ant: 'Ignore', level: 'BEGINNER'},
  {id: 'v111', word: 'Routine', phonetic: '/ruːˈtiːn/', pos: 'Noun', def: 'A regular sequence of daily actions', bn: 'দৈনন্দিন নিয়ম', hi: 'दिनचर्या', example: 'Morning speaking is part of my daily routine.', blankExample: 'Morning speaking is part of my daily ___.', syn: 'Schedule', ant: 'Disorder', level: 'BEGINNER'},
  {id: 'v112', word: 'Significant', phonetic: '/sɪɡˈnɪfɪkənt/', pos: 'Adjective', def: 'Large or important enough to be noticed', bn: 'তাৎপর্যপূর্ণ', hi: 'महत्वपूर्ण', example: 'There was a significant improvement in grammar.', blankExample: 'There was a ___ improvement in grammar.', syn: 'Notable', ant: 'Minor', level: 'INTERMEDIATE'},
  {id: 'v113', word: 'Simplify', phonetic: '/ˈsɪmplɪfaɪ/', pos: 'Verb', def: 'To make something easier to understand', bn: 'সহজ করা', hi: 'सरल बनाना', example: 'Simplify long sentences when explaining to clients.', blankExample: '___ long sentences when explaining to clients.', syn: 'Clarify', ant: 'Complicate', level: 'INTERMEDIATE'},
  {id: 'v114', word: 'Sincere', phonetic: '/sɪnˈsɪr/', pos: 'Adjective', def: 'Honest and genuinely felt', bn: 'আন্তরিক', hi: 'सच्चा / ईमानदार', example: 'Accept our sincere apology for the delay.', blankExample: 'Accept our ___ apology for the delay.', syn: 'Heartfelt', ant: 'Insincere', level: 'INTERMEDIATE'},
  {id: 'v115', word: 'Solution', phonetic: '/səˈluːʃən/', pos: 'Noun', def: 'An answer to a problem or difficulty', bn: 'সমাধান', hi: 'समाधान', example: 'Together we found a simple solution.', blankExample: 'Together we found a simple ___.', syn: 'Answer', ant: 'Problem', level: 'BEGINNER'},
  {id: 'v116', word: 'Strategy', phonetic: '/ˈstrætədʒi/', pos: 'Noun', def: 'A long-term plan to reach a major goal', bn: 'কৌশল', hi: 'रणनीति', example: 'Share our marketing strategy in three minutes.', blankExample: 'Share our marketing ___ in three minutes.', syn: 'Plan', ant: 'Guesswork', level: 'INTERMEDIATE'},
  {id: 'v117', word: 'Summarize', phonetic: '/ˈsʌməraɪz/', pos: 'Verb', def: 'To state the main points briefly', bn: 'সারসংক্ষেপ বলা', hi: 'सारांश बताना', example: 'Summarize the article in two sentences.', blankExample: '___ the article in two sentences.', syn: 'Recap', ant: 'Elaborate', level: 'INTERMEDIATE'},
  {id: 'v118', word: 'Supportive', phonetic: '/səˈpɔːrtɪv/', pos: 'Adjective', def: 'Providing encouragement and practical help', bn: 'সহযোগিতামূলক', hi: 'सहायक', example: 'Practice with a supportive speaking partner.', blankExample: 'Practice with a ___ speaking partner.', syn: 'Encouraging', ant: 'Critical', level: 'ELEMENTARY'},
  {id: 'v119', word: 'Thorough', phonetic: '/ˈθɜːroʊ/', pos: 'Adjective', def: 'Complete, careful, and paying attention to every detail', bn: 'পুঙ্খানুপুঙ্খ', hi: 'गहन और पूरा', example: 'She did a thorough check before submitting.', blankExample: 'She did a ___ check before submitting.', syn: 'Detailed', ant: 'Careless', level: 'ADVANCED'},
  {id: 'v120', word: 'Versatile', phonetic: '/ˈvɜːrsətaɪl/', pos: 'Adjective', def: 'Able to adapt smoothly to many uses or tasks', bn: 'বহুমুখী দক্ষতাসম্পন্ন', hi: 'बहुमुखी', example: '"Get" is one of the most versatile English verbs.', blankExample: '"Get" is one of the most ___ English verbs.', syn: 'Adaptable', ant: 'Limited', level: 'ADVANCED'},
];

export const EXTRA_BUILTIN_VOCABULARY: VocabItem[] = EXPANDED_VOCAB_SEEDS.map((s) => ({
  id: `voc_ex_${s.id}`,
  word: s.word,
  phonetic: s.phonetic,
  partOfSpeech: s.pos,
  definition: s.def,
  bengaliMeaning: s.bn,
  hindiMeaning: s.hi,
  examples: [s.example],
  synonyms: [s.syn],
  antonyms: [s.ant],
  level: s.level,
}));

function generateVocabularyQuestions(): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  const total = EXPANDED_VOCAB_SEEDS.length;
  EXPANDED_VOCAB_SEEDS.forEach((seed, idx) => {
    const d1 = EXPANDED_VOCAB_SEEDS[(idx + 7) % total];
    const d2 = EXPANDED_VOCAB_SEEDS[(idx + 19) % total];
    const d3 = EXPANDED_VOCAB_SEEDS[(idx + 37) % total];

    // 1. Definition -> Word
    const q1 = rotateOptions(seed.word, [d1.word, d2.word, d3.word], idx + 1);
    out.push({
      id: `qz_voc_def_${idx + 1}`,
      level: seed.level,
      category: 'VOCABULARY',
      prompt: `Which English word means "${seed.def}"?`,
      options: q1.options,
      correctIndex: q1.correctIndex,
      explanation: `"${seed.word}" (${seed.phonetic}) means "${seed.def}".`,
      bengaliHint: `বাংলা অর্থ: ${seed.bn}`,
      hindiHint: `हिन्दी अर्थ: ${seed.hi}`,
    });

    // 2. Context Blank
    const q2 = rotateOptions(seed.word, [d1.word, d2.word, d3.word], idx + 2);
    out.push({
      id: `qz_voc_ctx_${idx + 1}`,
      level: seed.level,
      category: 'VOCABULARY',
      prompt: `Choose the best word to complete: "${seed.blankExample}"`,
      options: q2.options,
      correctIndex: q2.correctIndex,
      explanation: `"${seed.word}" fits naturally here: "${seed.example}"`,
      bengaliHint: `ইঙ্গিত: ${seed.bn}`,
      hindiHint: `संकेत: ${seed.hi}`,
    });

    // 3. Synonym Match
    const q3 = rotateOptions(seed.syn, [d1.syn, d2.syn, seed.ant], idx + 3);
    out.push({
      id: `qz_voc_syn_${idx + 1}`,
      level: seed.level,
      category: 'VOCABULARY',
      prompt: `Which word is closest in meaning to "${seed.word}"?`,
      options: q3.options,
      correctIndex: q3.correctIndex,
      explanation: `"${seed.syn}" is a synonym for "${seed.word}", whereas "${seed.ant}" is the opposite.`,
    });
  });
  return out;
}

interface TranslationPair {
  en: string;
  bn: string;
  hi: string;
  wrong: [string, string, string];
  rule: string;
  level: LearningLevel;
}

const CORE_TRANSLATION_ITEMS: TranslationPair[] = [
  {en: 'Could you speak a little more slowly, please?', bn: 'দয়া করে কি আরেকটু ধীরে বলবেন?', hi: 'कृपया क्या आप थोड़ा धीरे बोलेंगे?', wrong: ['Speak slow please now.', 'Are you speaking slowly to me?', 'You can slow talk please.'], rule: '"Could you ... please?" makes requests polite and clear.', level: 'BEGINNER'},
  {en: 'I did not understand that part.', bn: 'আমি ওই অংশটা বুঝতে পারিনি।', hi: 'मैं वह हिस्सा समझ नहीं पाया।', wrong: ['I am not understand that part.', 'I no understood that part.', 'That part I not understanding.'], rule: 'Use "did not + base verb (understand)" for past negatives.', level: 'BEGINNER'},
  {en: 'How much does this shirt cost?', bn: 'এই শার্টটার দাম কত?', hi: 'इस शर्ट की कीमत कितनी है?', wrong: ['How many money this shirt?', 'What price is cost of shirt?', 'How much costing this shirt?'], rule: 'Use "How much does ... cost?" when asking prices.', level: 'BEGINNER'},
  {en: 'Where is the nearest metro station?', bn: 'সবচেয়ে কাছের মেট্রো স্টেশন কোথায়?', hi: 'सबसे नज़दीकी मेट्रो स्टेशन कहाँ है?', wrong: ['Where staying nearest metro?', 'Nearest metro station is where?', 'Where are metro station near?'], rule: 'Question word + is + singular subject.', level: 'BEGINNER'},
  {en: 'I have been learning English for three months.', bn: 'আমি তিন মাস ধরে ইংরেজি শিখছি।', hi: 'मैं तीन महीने से अंग्रेज़ी सीख रहा हूँ।', wrong: ['I am learning English since three months.', 'I learn English from three months.', 'I was learned English three months.'], rule: 'Use "have been + -ing" with "for + duration".', level: 'INTERMEDIATE'},
  {en: 'Let me check my calendar and get back to you.', bn: 'আমি ক্যালেন্ডার দেখে আপনাকে জানাচ্ছি।', hi: 'मैं अपना कैलेंडर देखकर आपको बताता हूँ।', wrong: ['Let me checking calendar and revert back.', 'Allow me check calendar to tell.', 'I will check calendar and back you.'], rule: '"Get back to you" is natural polite phrasing.', level: 'INTERMEDIATE'},
  {en: 'Thank you so much for your time today.', bn: 'আজকে আপনার মূল্যবান সময়ের জন্য অনেক ধন্যবাদ।', hi: 'आज आपका समय देने के लिए बहुत धन्यवाद।', wrong: ['Thanks very for time today.', 'Thank you too much of time.', 'I thanking you for today time.'], rule: '"Thank you so much for..." is warm and natural.', level: 'BEGINNER'},
  {en: 'Could you repeat that, please?', bn: 'দয়া করে ওটা আরেকবার বলবেন?', hi: 'कृपया क्या आप उसे दोहरा सकते हैं?', wrong: ['Repeat again please that.', 'Say me again it please.', 'Could you repeating that?'], rule: 'Never combine "repeat" with "again".', level: 'BEGINNER'},
  {en: 'I am looking forward to our next session.', bn: 'আমি আমাদের পরের ক্লাসের জন্য আগ্রহ নিয়ে অপেক্ষা করছি।', hi: 'मैं हमारे अगले सेशन का इंतज़ार कर रहा हूँ।', wrong: ['I looking forward for next session.', 'I wait forward to our session.', 'I am look forward to next session.'], rule: '"Looking forward to" takes a noun phrase.', level: 'INTERMEDIATE'},
  {en: 'Do you accept digital payments here?', bn: 'এখানে কি ডিজিটাল পেমেন্ট নেওয়া হয়?', hi: 'क्या यहाँ डिजिटल पेमेंट स्वीकार किया जाता है?', wrong: ['Are you accepting digital payment?', 'Do you take digital pay here?', 'Is digital payment take here?'], rule: 'Use "Do you accept..." in shops and restaurants.', level: 'ELEMENTARY'},
  {en: 'I would like to book a table for two.', bn: 'আমি দুইজনের জন্য একটি টেবিল বুক করতে চাই।', hi: 'मैं दो लोगों के लिए एक टेबल बुक करना चाहूँगा।', wrong: ['I want booking two table.', 'I like to book table of two.', 'Please book me two person table.'], rule: '"I would like to..." is polite in restaurants.', level: 'ELEMENTARY'},
  {en: 'Excuse me, is this seat taken?', bn: 'মাফ করবেন, এই সিটটা কি খালি আছে / কেউ বসেছেন?', hi: 'माफ़ कीजिए, क्या यह सीट खाली है?', wrong: ['Excuse me, anyone sit here?', 'Sorry, is this seat busy?', 'Is someone sitting on seat?'], rule: '"Is this seat taken?" is the standard polite question.', level: 'ELEMENTARY'},
  {en: 'I missed the morning bus because of heavy traffic.', bn: 'প্রচণ্ড জ্যামের কারণে আমি সকালের বাস মিস করেছি।', hi: 'भारी ट्रैफ़िक के कारण मेरी सुबह की बस छूट गई।', wrong: ['I am missed morning bus for traffic.', 'Because heavy traffic I miss bus.', 'My bus missed me due to traffic.'], rule: 'Use "because of + noun phrase" ("heavy traffic").', level: 'ELEMENTARY'},
  {en: 'Could you tell me how to reach the airport?', bn: 'এয়ারপোর্টে কীভাবে যাব একটু বলবেন?', hi: 'क्या आप बता सकते हैं कि एयरपोर्ट कैसे पहुँचें?', wrong: ['Tell me how go airport.', 'Could you say how reaching airport?', 'How to reach airport tell please.'], rule: '"Could you tell me how to..." sounds natural and polite.', level: 'ELEMENTARY'},
  {en: 'I need a few days to think about this offer.', bn: 'এই অফারটা নিয়ে ভাবতে আমার কয়েক দিন সময় লাগবে।', hi: 'इस ऑफ़र के बारे में सोचने के लिए मुझे कुछ दिन चाहिए।', wrong: ['I needing few day for think offer.', 'Give me little days to thinking.', 'I want few days think offer.'], rule: '"A few" goes with countable plural "days".', level: 'INTERMEDIATE'},
  {en: 'Sorry for keeping you waiting.', bn: 'আপনাকে অপেক্ষা করানোর জন্য দুঃখিত।', hi: 'आपको इंतज़ार कराने के लिए माफ़ी चाहता हूँ।', wrong: ['Sorry to wait you.', 'Sorry for you waiting me.', 'I am sorry wait you long.'], rule: '"Sorry for keeping you waiting" is the natural idiom.', level: 'INTERMEDIATE'},
  {en: 'What do you do for a living?', bn: 'আপনি পেশায় কী করেন?', hi: 'आप क्या काम करते हैं?', wrong: ['What you doing for live?', 'What is your living work?', 'How do you work for living?'], rule: '"What do you do for a living?" is natural small talk.', level: 'ELEMENTARY'},
  {en: 'I am working on improving my pronunciation.', bn: 'আমি আমার উচ্চারণ আরও ভালো করার চেষ্টা করছি।', hi: 'मैं अपने उच्चारण को बेहतर बनाने पर काम कर रहा हूँ।', wrong: ['I working to improve pronounce.', 'I am work on improve pronunciation.', 'I try improving my pronounce.'], rule: 'After preposition "on", use "-ing" ("improving").', level: 'INTERMEDIATE'},
  {en: 'Please let me know if you need any help.', bn: 'কোনো সাহায্যের দরকার হলে আমাকে জানাবেন।', hi: 'अगर किसी मदद की ज़रूरत हो तो मुझे बताइएगा।', wrong: ['Tell me if needing help.', 'Please inform me when help want.', 'Let me knowing if need help.'], rule: '"Please let me know if..." is helpful and courteous.', level: 'ELEMENTARY'},
  {en: 'That sounds like a great idea!', bn: 'দারুণ আইডিয়া মনে হচ্ছে!', hi: 'यह बहुत बढ़िया विचार लगता है!', wrong: ['That hearing like great idea!', 'It is sound good idea!', 'That sounds a great ideas!'], rule: 'Use "That sounds like + singular noun phrase".', level: 'BEGINNER'},
];

interface SituationalSentenceSeed {
  topic: string;
  en: string;
  bn: string;
  hi: string;
  wrong: [string, string, string];
  rule: string;
  level: LearningLevel;
}

const DAILY_TIME_FRAMES: {
  timeEn: string;
  timeBn: string;
  timeHi: string;
  wrongTime: string;
}[] = [
  {timeEn: 'in the morning', timeBn: 'সকালে', timeHi: 'सुबह में', wrongTime: 'at morning'},
  {timeEn: 'in the evening', timeBn: 'সন্ধ্যায়', timeHi: 'शाम को', wrongTime: 'on evening'},
  {timeEn: 'every weekend', timeBn: 'প্রতি সপ্তাহান্তে', timeHi: 'हर वीकेंड पर', wrongTime: 'every weekends'},
  {timeEn: 'before dinner', timeBn: 'রাতের খাবারের আগে', timeHi: 'रात के खाने से पहले', wrongTime: 'before of dinner'},
  {timeEn: 'after work', timeBn: 'কাজের পরে', timeHi: 'काम के बाद', wrongTime: 'after works'},
  {timeEn: 'on Monday mornings', timeBn: 'সোমবার সকালে', timeHi: 'सोमवार सुबह', wrongTime: 'in Monday mornings'},
  {timeEn: 'every day', timeBn: 'প্রতিদিন', timeHi: 'रोज़ाना', wrongTime: 'every days'},
];

const DAILY_ACTION_FRAMES: {
  subj: string;
  subjBn: string;
  subjHi: string;
  verbEn: string;
  wrongVerb: string;
  phraseBn: string;
  phraseHi: string;
  level: LearningLevel;
}[] = [
  {subj: 'I', subjBn: 'আমি', subjHi: 'मैं', verbEn: 'practice speaking English', wrongVerb: 'practicing English speak', phraseBn: 'ইংরেজিতে কথা বলার অনুশীলন করি', phraseHi: 'अंग्रेज़ी बोलने का अभ्यास करता हूँ', level: 'BEGINNER'},
  {subj: 'I', subjBn: 'আমি', subjHi: 'मैं', verbEn: 'read English news aloud', wrongVerb: 'am read English news loud', phraseBn: 'জোরে জোরে ইংরেজি খবর পড়ি', phraseHi: 'ज़ोर से अंग्रेज़ी समाचार पढ़ता हूँ', level: 'BEGINNER'},
  {subj: 'We', subjBn: 'আমরা', subjHi: 'हम', verbEn: 'discuss new vocabulary words', wrongVerb: 'discuss about new vocabulary', phraseBn: 'নতুন শব্দভাণ্ডার নিয়ে আলোচনা করি', phraseHi: 'नए शब्दों पर चर्चा करते हैं', level: 'ELEMENTARY'},
  {subj: 'I', subjBn: 'আমি', subjHi: 'मैं', verbEn: 'review my grammar notes', wrongVerb: 'am reviewing grammar note', phraseBn: 'আমার গ্রামার নোটগুলো রিভাইজ করি', phraseHi: 'अपने ग्रामर नोट्स दोहराता हूँ', level: 'ELEMENTARY'},
  {subj: 'We', subjBn: 'আমরা', subjHi: 'हम', verbEn: 'listen to short English podcasts', wrongVerb: 'listen short English podcast', phraseBn: 'ছোট ইংরেজি পডকাস্ট শুনি', phraseHi: 'छोटे अंग्रेज़ी पॉडकास्ट सुनते हैं', level: 'BEGINNER'},
  {subj: 'I', subjBn: 'আমি', subjHi: 'मैं', verbEn: 'write five clear sentences', wrongVerb: 'writing five clear sentence', phraseBn: 'পাঁচটি সুন্দর বাক্য লিখি', phraseHi: 'पाँच साफ़ वाक्य लिखता हूँ', level: 'BEGINNER'},
  {subj: 'We', subjBn: 'আমরা', subjHi: 'हम', verbEn: 'prepare for job interviews', wrongVerb: 'preparing to job interview', phraseBn: 'চাকরির ইন্টারভিউয়ের প্রস্তুতি নিই', phraseHi: 'नौकरी के इंटरव्यू की तैयारी करते हैं', level: 'INTERMEDIATE'},
  {subj: 'I', subjBn: 'আমি', subjHi: 'मैं', verbEn: 'go for a brisk walk', wrongVerb: 'am go for walk', phraseBn: 'দ্রুত হাঁটতে বের হই', phraseHi: 'तेज़ टहलने जाता हूँ', level: 'BEGINNER'},
  {subj: 'We', subjBn: 'আমরা', subjHi: 'हम', verbEn: 'plan our weekly tasks', wrongVerb: 'planning weekly task', phraseBn: 'সাপ্তাহিক কাজের পরিকল্পনা করি', phraseHi: 'साप्ताहिक कामों की योजना बनाते हैं', level: 'ELEMENTARY'},
  {subj: 'I', subjBn: 'আমি', subjHi: 'मैं', verbEn: 'call my parents', wrongVerb: 'calling to parents', phraseBn: 'মা-বাবাকে ফোন করি', phraseHi: 'माता-पिता को फ़ोन करता हूँ', level: 'BEGINNER'},
  {subj: 'I', subjBn: 'আমি', subjHi: 'मैं', verbEn: 'organize my study desk', wrongVerb: 'am organize study desk', phraseBn: 'পড়ার টেবিল গুছিয়ে রাখি', phraseHi: 'अपनी स्टडी डेस्क व्यवस्थित करता हूँ', level: 'BEGINNER'},
  {subj: 'We', subjBn: 'আমরা', subjHi: 'हम', verbEn: 'share constructive feedback', wrongVerb: 'sharing constructive feedbacks', phraseBn: 'গঠনমূলক মতামত বিনিময় করি', phraseHi: 'रचनात्मक सुझाव साझा करते हैं', level: 'INTERMEDIATE'},
  {subj: 'I', subjBn: 'আমি', subjHi: 'मैं', verbEn: 'record a short voice note', wrongVerb: 'am record short voice notes', phraseBn: 'একটি ছোট ভয়েস নোট রেকর্ড করি', phraseHi: 'एक छोटा वॉइस नोट रिकॉर्ड करता हूँ', level: 'ELEMENTARY'},
  {subj: 'We', subjBn: 'আমরা', subjHi: 'हम', verbEn: 'check our email replies', wrongVerb: 'checking to email reply', phraseBn: 'ইমেইলের উত্তরগুলো চেক করি', phraseHi: 'ईमेल के जवाब जाँचते हैं', level: 'ELEMENTARY'},
  {subj: 'I', subjBn: 'আমি', subjHi: 'मैं', verbEn: 'cook a simple meal', wrongVerb: 'am cook simple meals', phraseBn: 'সহজ একটি খাবার রান্না করি', phraseHi: 'साधारण खाना बनाता हूँ', level: 'BEGINNER'},
  {subj: 'We', subjBn: 'আমরা', subjHi: 'हम', verbEn: 'practice polite phone calls', wrongVerb: 'practicing polite phone call', phraseBn: 'ভদ্রভাবে ফোনে কথা বলা অনুশীলন করি', phraseHi: 'विनम्र फ़ोन बातचीत का अभ्यास करते हैं', level: 'INTERMEDIATE'},
  {subj: 'I', subjBn: 'আমি', subjHi: 'मैं', verbEn: 'drink a glass of water', wrongVerb: 'am drink glass water', phraseBn: 'এক গ্লাস জল পান করি', phraseHi: 'एक गिलास पानी पीता हूँ', level: 'BEGINNER'},
  {subj: 'We', subjBn: 'আমরা', subjHi: 'हम', verbEn: 'summarize the main ideas', wrongVerb: 'summarizing to main idea', phraseBn: 'মূল বিষয়গুলো সংক্ষেপে বলি', phraseHi: 'मुख्य बातें संक्षेप में बताते हैं', level: 'ADVANCED'},
  {subj: 'I', subjBn: 'আমি', subjHi: 'मैं', verbEn: 'check the weather forecast', wrongVerb: 'am check weather forecasts', phraseBn: 'আবহাওয়ার পূর্বাভাস দেখি', phraseHi: 'मौसम का हाल देखता हूँ', level: 'ELEMENTARY'},
  {subj: 'We', subjBn: 'আমরা', subjHi: 'हम', verbEn: 'help our teammates', wrongVerb: 'helping to our teammate', phraseBn: 'সহকর্মীদের সাহায্য করি', phraseHi: 'अपने साथियों की मदद करते हैं', level: 'BEGINNER'},
];

const EXTRA_SITUATIONAL_TRANSLATIONS: SituationalSentenceSeed[] = [
  {topic: 'Doctor', en: 'I have had a mild fever since last night.', bn: 'গত রাত থেকে আমার হালকা জ্বর আছে।', hi: 'कल रात से मुझे हल्का बुखार है।', wrong: ['I am having fever from yesterday night.', 'Yesterday night I got fever still.', 'My fever is coming since night.'], rule: 'Use Present Perfect ("have had") with "since" for ongoing symptoms.', level: 'INTERMEDIATE'},
  {topic: 'Doctor', en: 'How many times a day should I take this medicine?', bn: 'এই ওষুধটা দিনে কতবার খেতে হবে?', hi: 'यह दवा दिन में कितनी बार लेनी है?', wrong: ['How much time a day eat medicine?', 'When to eat this medicine daily?', 'How many medicine eat in day?'], rule: 'In English, you "take medicine", never "eat medicine".', level: 'ELEMENTARY'},
  {topic: 'Interview', en: 'My biggest strength is solving problems calmly under pressure.', bn: 'চাপের মধ্যেও শান্ত থেকে সমস্যার সমাধান করা আমার সবচেয়ে বড় শক্তি।', hi: 'दबाव में भी शांत रहकर समस्या सुलझाना मेरी सबसे बड़ी ताकत है।', wrong: ['My big strong point is calm solve problem.', 'I am very strong in pressure solving.', 'My strength is solve calmly pressure.'], rule: 'After "is", use "-ing" gerund ("solving") to describe a skill.', level: 'INTERMEDIATE'},
  {topic: 'Interview', en: 'I am eager to learn new tools and grow with this team.', bn: 'আমি নতুন টুলস শিখতে এবং এই টিমের সাথে এগিয়ে যেতে আগ্রহী।', hi: 'मैं नए टूल्स सीखने और इस टीम के साथ आगे बढ़ने के लिए उत्सुक हूँ।', wrong: ['I eager learn new tools for grow.', 'I am exciting to learning new tools.', 'I want grow with team learning tools.'], rule: '"Eager to + base verb" sounds confident and natural.', level: 'INTERMEDIATE'},
  {topic: 'Office', en: 'Could we reschedule our meeting to 4 PM?', bn: 'আমরা কি মিটিংটা বিকেল ৪টায় পিছিয়ে নিতে পারি?', hi: 'क्या हम मीटिंग को शाम 4 बजे के लिए रीशेड्यूल कर सकते हैं?', wrong: ['Can we shift meeting on 4 PM?', 'Should we postpone meeting at 4 PM?', 'We reschedule meeting to 4 PM?'], rule: '"Reschedule ... to [time]" is standard workplace English.', level: 'INTERMEDIATE'},
  {topic: 'Office', en: 'Please find the updated report attached below.', bn: 'নিচে আপডেট করা রিপোর্টটি সংযুক্ত করা হয়েছে।', hi: 'कृपया नीचे संलग्न अपडेटेड रिपोर्ट देखें।', wrong: ['Please see attach report down.', 'I am attaching update report belowly.', 'Find attachment of update report.'], rule: 'Classic email phrasing: "Please find ... attached".', level: 'ADVANCED'},
  {topic: 'Travel', en: 'Which gate does the flight to Delhi depart from?', bn: 'দিল্লির ফ্লাইটটি কোন গেট থেকে ছাড়বে?', hi: 'दिल्ली की फ़्लाइट किस गेट से रवाना होगी?', wrong: ['From which gate Delhi flight going?', 'Which gate is depart Delhi flight?', 'Delhi flight leaves what gate?'], rule: 'Use "Which gate does ... depart from?" at airports.', level: 'INTERMEDIATE'},
  {topic: 'Travel', en: 'Could you recommend a good restaurant nearby?', bn: 'কাছাকাছি একটি ভালো রেস্টুরেন্টের নাম বলতে পারবেন?', hi: 'क्या आप पास में किसी अच्छे रेस्टोरेंट का सुझाव दे सकते हैं?', wrong: ['Tell me near good restaurant.', 'Can you suggest a good hotel food?', 'Which restaurant good near here?'], rule: '"Could you recommend..." is warm and polite while traveling.', level: 'ELEMENTARY'},
  {topic: 'Shopping', en: 'Do you have this jacket in a medium size?', bn: 'এই জ্যাকেটটা কি মিডিয়াম সাইজে পাওয়া যাবে?', hi: 'क्या यह जैकेट मीडियम साइज़ में उपलब्ध है?', wrong: ['Is medium size inside this jacket?', 'Give me medium size jacket please.', 'Do you having medium jacket?'], rule: 'Use "Do you have ... in a [size] size?" in clothing stores.', level: 'BEGINNER'},
  {topic: 'Shopping', en: 'Can I exchange this if it does not fit?', bn: 'ঠিকমতো না হলে কি এটা বদলে নেওয়া যাবে?', hi: 'अगर यह फिट न हो तो क्या मैं इसे बदल सकता हूँ?', wrong: ['Can I change it if no fit?', 'Is exchange possible when size wrong?', 'Will you replace if not fitting me?'], rule: '"Exchange" is the natural word for swapping sizes in stores.', level: 'ELEMENTARY'},
  {topic: 'Phone', en: 'May I speak with Mr. Sharma, please?', bn: 'দয়া করে মি. শর্মার সাথে একটু কথা বলতে পারি?', hi: 'क्या मैं मिस्टर शर्मा से बात कर सकता हूँ?', wrong: ['Give phone to Mr. Sharma.', 'I want talk Mr. Sharma please.', 'Is Mr. Sharma talking on phone?'], rule: 'Start phone requests politely with "May I speak with...".', level: 'BEGINNER'},
  {topic: 'Phone', en: 'Your voice is breaking up—could you call back in a minute?', bn: 'আপনার কথা কেটে কেটে আসছে—এক মিনিট পর আবার কল করবেন?', hi: 'आपकी आवाज़ कट रही है—क्या आप एक मिनट में दोबारा कॉल कर सकते हैं?', wrong: ['Your voice is cutting—call again fast.', 'Sound breaking—phone me back quick.', 'Voice not coming clear, call back.'], rule: '"Breaking up" is the exact natural phrase for poor call audio.', level: 'INTERMEDIATE'},
  {topic: 'Hotel', en: 'Is breakfast included in the room rate?', bn: 'রুম ভাড়ার সাথে কি সকালের নাস্তা অন্তর্ভুক্ত আছে?', hi: 'क्या कमरे के किराए में नाश्ता शामिल है?', wrong: ['Breakfast is inside room money?', 'Do you give free breakfast with room?', 'Is breakfast coming in room rate?'], rule: '"Included in the room rate" is clear hotel vocabulary.', level: 'ELEMENTARY'},
  {topic: 'Hotel', en: 'The air conditioner in my room is not working properly.', bn: 'আমার রুমের এসিটা ঠিকমতো কাজ করছে না।', hi: 'मेरे कमरे का एसी ठीक से काम नहीं कर रहा है।', wrong: ['My room AC no working good.', 'Air conditioner is broke in room.', 'AC not doing work in my room.'], rule: '"Not working properly" is polite and accurate.', level: 'ELEMENTARY'},
  {topic: 'Social', en: 'It was lovely catching up with you today.', bn: 'আজ আপনার সাথে গল্প করে খুব ভালো লাগল।', hi: 'आज आपसे मिलकर और बात करके बहुत अच्छा लगा।', wrong: ['It was nice catch up to you.', 'I happy meeting you today talk.', 'Good feeling talking with you today.'], rule: '"Catching up" means reconnecting and sharing news.', level: 'INTERMEDIATE'},
  {topic: 'Social', en: 'Take care and have a safe journey home.', bn: 'ভালো থাকবেন এবং নিরাপদে বাড়ি ফিরুন।', hi: 'अपना ध्यान रखें और सुरक्षित घर पहुँचें।', wrong: ['Take caring and safe go home.', 'Care yourself for home journey.', 'Go safe home and take care.'], rule: '"Have a safe journey" is the natural farewell.', level: 'BEGINNER'},
  {topic: 'Bank', en: 'I would like to open a savings account.', bn: 'আমি একটি সেভিংস অ্যাকাউন্ট খুলতে চাই।', hi: 'मैं एक बचत खाता खोलना चाहता हूँ।', wrong: ['I want opening saving account.', 'Open me one savings account.', 'I like to start saving bank.'], rule: '"Open a savings account" is standard banking phrasing.', level: 'ELEMENTARY'},
  {topic: 'Bank', en: 'Could you help me reset my online banking PIN?', bn: 'অনলাইন ব্যাংকিং পিন রিসেট করতে একটু সাহায্য করবেন?', hi: 'क्या आप मेरा ऑनलाइन बैंकिंग पिन रीसेट करने में मदद कर सकते हैं?', wrong: ['Help me change PIN banking.', 'Reset my PIN please now.', 'How reset online bank PIN?'], rule: '"Could you help me + base verb" works for any service request.', level: 'INTERMEDIATE'},
  {topic: 'Academic', en: 'Could you clarify the deadline for this project?', bn: 'এই প্রজেক্টের শেষ তারিখটা একটু পরিষ্কার করে বলবেন?', hi: 'क्या आप इस प्रोजेक्ट की अंतिम तिथि स्पष्ट कर सकते हैं?', wrong: ['Tell clearly last date of project.', 'When finish date for project?', 'Clarify me deadline of this project.'], rule: 'Use "clarify" without an indirect object ("clarify the deadline").', level: 'ADVANCED'},
  {topic: 'Academic', en: 'In conclusion, daily speaking builds true confidence.', bn: 'পরিশেষে বলা যায়, প্রতিদিন কথা বলার চর্চাই আসল আত্মবিশ্বাস গড়ে তোলে।', hi: 'निष्कर्ष यह है कि रोज़ बोलने का अभ्यास ही सच्चा आत्मविश्वास बनाता है।', wrong: ['At ending, daily speak making confidence.', 'To conclude, everyday talk build confident.', 'Finally speaking build real confident.'], rule: 'Pair "In conclusion," with singular verb "builds".', level: 'INTERMEDIATE'},
];

function generateTranslationQuestions(): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  CORE_TRANSLATION_ITEMS.forEach((item, idx) => {
    const res = rotateOptions(item.en, item.wrong, idx + 1);
    out.push({
      id: `qz_tr_core_${idx + 1}`,
      level: item.level,
      category: 'TRANSLATION',
      prompt: `Translate naturally to English: "${item.bn}" / "${item.hi}"`,
      options: res.options,
      correctIndex: res.correctIndex,
      explanation: item.rule,
    });
  });

  EXTRA_SITUATIONAL_TRANSLATIONS.forEach((item, idx) => {
    const res = rotateOptions(item.en, item.wrong, idx + 2);
    out.push({
      id: `qz_tr_sit_${idx + 1}`,
      level: item.level,
      category: 'TRANSLATION',
      prompt: `[${item.topic}] Say naturally in English: "${item.bn}" / "${item.hi}"`,
      options: res.options,
      correctIndex: res.correctIndex,
      explanation: item.rule,
    });
  });

  // 20 actions x 7 time frames = 140 clean distinct daily-habit translations
  let seq = 1;
  for (const act of DAILY_ACTION_FRAMES) {
    for (const tm of DAILY_TIME_FRAMES) {
      const correct = `${act.subj} ${act.verbEn} ${tm.timeEn}.`;
      const wrong1 = `${act.subj} ${act.wrongVerb} ${tm.timeEn}.`;
      const wrong2 = `${act.subj} ${act.verbEn} ${tm.wrongTime}.`;
      const wrong3 = `${act.subj} was ${act.verbEn} ${tm.timeEn}.`;
      const res = rotateOptions(correct, [wrong1, wrong2, wrong3], seq);
      out.push({
        id: `qz_tr_daily_${seq}`,
        level: act.level,
        category: 'TRANSLATION',
        prompt: `Translate to natural English: "${act.subjBn} ${tm.timeBn} ${act.phraseBn}।" / "${act.subjHi} ${tm.timeHi} ${act.phraseHi}।"`,
        options: res.options,
        correctIndex: res.correctIndex,
        explanation: `Use Simple Present ("${act.subj} ${act.verbEn}") for routines and correct time preposition ("${tm.timeEn}").`,
      });
      seq++;
    }
  }

  // Add 85 more everyday past-tense & polite request translations for 260+ translations total!
  const POLITE_VERB_PROMPTS: {enAction: string; bnAction: string; hiAction: string; wrongAction: string}[] = [
    {enAction: 'send me the document', bnAction: 'আমাকে ডকুমেন্টটি পাঠাতে', hiAction: 'मुझे दस्तावेज़ भेजने', wrongAction: 'sending me document'},
    {enAction: 'explain this grammar rule', bnAction: 'এই গ্রামারের নিয়মটা বুঝিয়ে দিতে', hiAction: 'यह ग्रामर नियम समझाने', wrongAction: 'explaining this grammar'},
    {enAction: 'open the window slightly', bnAction: 'জানালাটা একটু খুলে দিতে', hiAction: 'खिड़की थोड़ा खोलने', wrongAction: 'opening window slight'},
    {enAction: 'check my pronunciation', bnAction: 'আমার উচ্চারণটা যাচাই করতে', hiAction: 'मेरा उच्चारण जाँचने', wrongAction: 'checking pronounce'},
    {enAction: 'wait five more minutes', bnAction: 'আরও পাঁচ মিনিট অপেক্ষা করতে', hiAction: 'पाँच मिनट और इंतज़ार करने', wrongAction: 'waiting five minute'},
    {enAction: 'share the meeting link', bnAction: 'মিটিংয়ের লিংকটা শেয়ার করতে', hiAction: 'मीटिंग का लिंक साझा करने', wrongAction: 'sharing meeting links'},
    {enAction: 'speak a bit louder', bnAction: 'আরেকটু জোরে বলতে', hiAction: 'थोड़ा और ज़ोर से बोलने', wrongAction: 'speaking bit loud'},
    {enAction: 'turn off the background music', bnAction: 'পেছনের মিউজিকটা বন্ধ করতে', hiAction: 'पीछे का संगीत बंद करने', wrongAction: 'close background music'},
    {enAction: 'spell your last name', bnAction: 'আপনার পদবির বানানটা বলতে', hiAction: 'अपने उपनाम की स्पेलिंग बताने', wrongAction: 'spelling your last name'},
    {enAction: 'give me a quick example', bnAction: 'আমাকে একটি ছোট উদাহরণ দিতে', hiAction: 'मुझे एक छोटा उदाहरण देने', wrongAction: 'giving quick example'},
    {enAction: 'confirm the delivery address', bnAction: 'ডেলিভারি ঠিকানাটা নিশ্চিত করতে', hiAction: 'डिलीवरी का पता कन्फ़र्म करने', wrongAction: 'confirming deliver address'},
    {enAction: 'print two copies for me', bnAction: 'আমার জন্য দুই কপি প্রিন্ট করতে', hiAction: 'मेरे लिए दो कॉपी प्रिंट करने', wrongAction: 'printing two copy'},
    {enAction: 'translate this short note', bnAction: 'এই ছোট নোটটি অনুবাদ করতে', hiAction: 'इस छोटे नोट का अनुवाद करने', wrongAction: 'translating short note'},
    {enAction: 'review my cover letter', bnAction: 'আমার কভার লেটারটা দেখে দিতে', hiAction: 'मेरा कवर लेटर देखने', wrongAction: 'reviewing cover letter'},
    {enAction: 'lower the air conditioning', bnAction: 'এসির ঠান্ডা একটু কমাতে', hiAction: 'एसी थोड़ा कम करने', wrongAction: 'lowing air condition'},
    {enAction: 'pass the water bottle', bnAction: 'জলের বোতলটা এগিয়ে দিতে', hiAction: 'पानी की बोतल देने', wrongAction: 'passing water bottle'},
    {enAction: 'recommend a beginner book', bnAction: 'শুরুর জন্য ভালো একটা বই সাজেস্ট করতে', hiAction: 'शुरुआत के लिए एक अच्छी किताब सुझाने', wrongAction: 'recommending beginner book'},
    {enAction: 'take a photo for us', bnAction: 'আমাদের একটি ছবি তুলে দিতে', hiAction: 'हमारी एक फ़ोटो लेने', wrongAction: 'taking photo for us'},
    {enAction: 'hold the elevator door', bnAction: 'লিফটের দরজাটা একটু ধরে রাখতে', hiAction: 'लिफ़्ट का दरवाज़ा रोकने', wrongAction: 'holding elevator door'},
    {enAction: 'remind me before the call', bnAction: 'কলের আগে আমাকে মনে করিয়ে দিতে', hiAction: 'कॉल से पहले मुझे याद दिलाने', wrongAction: 'reminding me before call'},
    {enAction: 'schedule a follow-up chat', bnAction: 'পরবর্তী আলোচনার সময় ঠিক করতে', hiAction: 'अगली बातचीत का समय तय करने', wrongAction: 'scheduling follow chat'},
    {enAction: 'update the shared sheet', bnAction: 'শেয়ার করা শিটটি আপডেট করতে', hiAction: 'शेयर की गई शीट अपडेट करने', wrongAction: 'updating share sheet'},
    {enAction: 'show me the nearest exit', bnAction: 'সবচেয়ে কাছের বেরোনোর পথটা দেখাতে', hiAction: 'सबसे नज़दीकी बाहर जाने का रास्ता दिखाने', wrongAction: 'showing nearest exit'},
    {enAction: 'help carry this suitcase', bnAction: 'এই সুটকেসটা তুলতে সাহায্য করতে', hiAction: 'यह सूटकेस उठाने में मदद करने', wrongAction: 'helping carry suitcase'},
    {enAction: 'check the Wi-Fi password', bnAction: 'ওয়াই-ফাই পাসওয়ার্ডটা দেখে দিতে', hiAction: 'वाई-फ़ाई पासवर्ड देखने', wrongAction: 'checking wifi password'},
  ];

  const POLITE_FRAMES: {prefix: string; bnSuffix: string; hiSuffix: string; wrongPrefix: string}[] = [
    {prefix: 'Could you please', bnSuffix: 'দয়া করে কি ... পারবেন?', hiSuffix: 'क्या आप कृपया ... सकते हैं?', wrongPrefix: 'Can you to'},
    {prefix: 'Would you please', bnSuffix: 'আপনি কি অনুগ্রহ করে ... দেবেন?', hiSuffix: 'क्या आप कृपया ... करेंगे?', wrongPrefix: 'Do you please'},
    {prefix: 'May I ask you to', bnSuffix: 'আমি কি আপনাকে ... অনুরোধ করতে পারি?', hiSuffix: 'क्या मैं आपसे ... का अनुरोध कर सकता हूँ?', wrongPrefix: 'May I ask you'},
  ];

  let pSeq = 1;
  for (const frame of POLITE_FRAMES) {
    for (const act of POLITE_VERB_PROMPTS) {
      const correct = `${frame.prefix} ${act.enAction}?`;
      const wrong1 = `${frame.wrongPrefix} ${act.enAction}?`;
      const wrong2 = `${frame.prefix} ${act.wrongAction}?`;
      const wrong3 = `You please ${act.enAction}?`;
      const res = rotateOptions(correct, [wrong1, wrong2, wrong3], pSeq);
      out.push({
        id: `qz_tr_pol_${pSeq}`,
        level: 'ELEMENTARY',
        category: 'TRANSLATION',
        prompt: `Polite Request (${frame.bnSuffix} / ${frame.hiSuffix}): "${act.bnAction}" / "${act.hiAction}"`,
        options: res.options,
        correctIndex: res.correctIndex,
        explanation: `Use "${frame.prefix} + base verb (${act.enAction})?" for smooth polite requests.`,
      });
      pSeq++;
    }
  }

  return out;
}

export const GENERATED_1000_PLUS_QUIZZES: QuizQuestion[] = [
  ...generateVerbTenseQuestions(),
  ...[...GRAMMAR_PATTERNS, ...EXTRA_GRAMMAR_PATTERNS].map((g, idx) => {
    const res = rotateOptions(g.correct, g.wrong, idx + 1);
    return {
      id: `qz_gram_pat_${idx + 1}`,
      level: g.level,
      category: g.category,
      prompt: g.prompt,
      options: res.options,
      correctIndex: res.correctIndex,
      explanation: g.explanation,
      bengaliHint: g.bn,
      hindiHint: g.hi,
    };
  }),
  ...generateVocabularyQuestions(),
  ...generateTranslationQuestions(),
];

export const EXTRA_CONVERSATION_SCENARIOS: ScenarioItem[] = [
  {
    id: 'sc_doctor',
    title: 'Doctor & Pharmacy Visit',
    category: 'Health',
    description: 'Explain symptoms clearly, ask dosage instructions, and check recovery tips.',
    starterPrompt: 'Hello! Please have a seat. What symptoms have you been experiencing, and how long have they lasted?',
    bengaliCue: 'আপনার শারীরিক সমস্যা ও ওষুধের নিয়ম নিয়ে ডাক্তারের সাথে কথা বলুন।',
    hindiCue: 'अपने लक्षणों और दवा के बारे में डॉक्टर से बात करें।',
  },
  {
    id: 'sc_standup',
    title: 'Daily Office Standup',
    category: 'Career',
    description: 'Share yesterday’s work, today’s plan, and blockers concisely in 60 seconds.',
    starterPrompt: 'Good morning everyone! Let us kick off our daily standup. What did you complete yesterday, and what is your top focus today?',
    bengaliCue: 'অফিস মিটিংয়ে গতকালের কাজ ও আজকের প্ল্যান সংক্ষেপে বলুন।',
    hindiCue: 'ऑफ़िस मीटिंग में कल का काम और आज की योजना संक्षेप में बताएँ।',
  },
  {
    id: 'sc_bank_visa',
    title: 'Bank & Visa Counter',
    category: 'Formal',
    description: 'Request documents, ask account fees, and answer visa purpose questions clearly.',
    starterPrompt: 'Good afternoon! Welcome to the counter. How can I assist you with your documents or travel application today?',
    bengaliCue: 'ব্যাংক বা ভিসা কাউন্টারে প্রয়োজনীয় তথ্য ও ডকুমেন্ট নিয়ে কথা বলুন।',
    hindiCue: 'बैंक या वीज़ा काउंटर पर ज़रूरी कागज़ात के बारे में बात करें।',
  },
  {
    id: 'sc_hotel_help',
    title: 'Hotel Check-in & Support',
    category: 'Travel',
    description: 'Check in smoothly, ask about breakfast Wi-Fi, or politely report a room issue.',
    starterPrompt: 'Welcome to Sunrise Hotel! Do you have a reservation under your name, and is there anything special you need for your stay?',
    bengaliCue: 'হোটেলে চেক-ইন এবং রুম সার্ভিস নিয়ে ভদ্রভাবে কথা বলুন।',
    hindiCue: 'होटल में चेक-इन और रूम सर्विस के बारे में विनम्रता से बात करें।',
  },
  {
    id: 'sc_debate',
    title: 'Polite Opinions & Debate',
    category: 'Fluency',
    description: 'Agree, disagree diplomatically, and back up opinions with clear examples.',
    starterPrompt: 'That is an interesting topic! Do you think remote work helps people stay more productive, or is working in an office better?',
    bengaliCue: 'কোনো বিষয়ে আপনার মতামত ও যুক্তি ভদ্রভাবে তুলে ধরুন।',
    hindiCue: 'किसी विषय पर अपनी राय और तर्क विनम्रता से रखें।',
  },
  {
    id: 'sc_storytelling',
    title: 'Storytelling & Past Memories',
    category: 'Fluency',
    description: 'Describe a memorable trip or childhood memory using smooth past-tense flow.',
    starterPrompt: 'I would love to hear a story from your life! Tell me about a memorable day or trip that still makes you smile.',
    bengaliCue: 'আপনার জীবনের সুন্দর কোনো ভ্রমণ বা স্মৃতির গল্প বলুন।',
    hindiCue: 'अपनी किसी यादगार यात्रा या दिन की कहानी सुनाएँ।',
  },
  {
    id: 'sc_renting',
    title: 'Renting an Apartment',
    category: 'Everyday',
    description: 'Ask about rent, security deposit, neighborhood safety, and utility bills.',
    starterPrompt: 'Thanks for coming to see the apartment! Would you like to walk through the rooms first or ask about the monthly rent and utilities?',
    bengaliCue: 'বাড়ি ভাড়া, ডিপোজিট ও বিল সম্পর্কে বাড়িওয়ালাকে প্রশ্ন করুন।',
    hindiCue: 'किराया, डिपॉज़िट और सुविधाओं के बारे में सवाल पूछें।',
  },
  {
    id: 'sc_support',
    title: 'Customer Support Resolution',
    category: 'Communication',
    description: 'Report an order delay or refund request calmly and get clear confirmation.',
    starterPrompt: 'Thank you for calling support. Could you share your order number and tell me what happened so I can resolve it right away?',
    bengaliCue: 'অর্ডার বা সার্ভিস সমস্যা শান্তভাবে বুঝিয়ে সমাধান চান।',
    hindiCue: 'ऑर्डर या सर्विस की समस्या शांति से बताकर समाधान माँगें।',
  },
];

export const EXTRA_PRONUNCIATION_DRILLS = [
  {id: 'pr_5', level: 'BEGINNER' as const, text: 'Very good vegetables are available at the village market.', phonetic: '/ˈvɛri ɡʊd ˈvɛdʒtəblz ɑːr əˈveɪləbl æt ðə ˈvɪlɪdʒ ˈmɑːrkɪt/', focus: 'Keep /v/ gentle with upper teeth touching lower lip (avoid /bh/).'},
  {id: 'pr_6', level: 'BEGINNER' as const, text: 'We will wait near the warm water fountain.', phonetic: '/wiː wɪl weɪt nɪr ðə wɔːrm ˈwɔːtər ˈfaʊntən/', focus: 'Round your lips cleanly for /w/ in "we, will, wait, warm, water".'},
  {id: 'pr_7', level: 'ELEMENTARY' as const, text: 'She sells fresh seashells by the sunny shore.', phonetic: '/ʃiː sɛlz frɛʃ ˈsiːʃɛlz baɪ ðə ˈsʌni ʃɔːr/', focus: 'Contrast soft "sh" (/ʃ/) in "she, fresh, shore" vs crisp "s" (/s/) in "sells, sunny".'},
  {id: 'pr_8', level: 'ELEMENTARY' as const, text: 'Thank you for thinking through these three things.', phonetic: '/θæŋk juː fɔːr ˈθɪŋkɪŋ θruː ðiːz θriː θɪŋz/', focus: 'Place tongue lightly between teeth for soft "th" (/θ/) instead of hard /t̪/.'},
  {id: 'pr_9', level: 'ELEMENTARY' as const, text: 'Zero zebras zoomed past the busy zoo.', phonetic: '/ˈzɪroʊ ˈziːbrəz zuːmd pæst ðə ˈbɪzi zuː/', focus: 'Buzz smoothly on /z/ in "zero, zebras, zoomed, zoo" (avoid /dʒ/).'},
  {id: 'pr_10', level: 'INTERMEDIATE' as const, text: 'I would like to schedule a comfortable Wednesday meeting.', phonetic: '/aɪ wʊd laɪk tuː ˈskɛdʒuːl ə ˈkʌmftəbl ˈwɛnzdeɪ ˈmiːtɪŋ/', focus: 'Watch silent letters: "Wenz-day" (not Wed-nes-day) and "kumf-tə-bl".'},
  {id: 'pr_11', level: 'INTERMEDIATE' as const, text: 'Please focus on career development and clear communication.', phonetic: '/pliːz ˈfoʊkəs ɒn kəˈrɪr dɪˈvɛləpmənt ænd klɪr kəˌmjuːnɪˈkeɪʃən/', focus: 'Stress "ca-REER", "de-VEL-op-ment", and "com-mu-ni-CA-tion".'},
  {id: 'pr_12', level: 'INTERMEDIATE' as const, text: 'Actually, I appreciate your prompt feedback on the proposal.', phonetic: '/ˈæktʃuəli aɪ əˈpriːʃieɪt jʊr prɒmpt ˈfiːdbæk ɒn ðə prəˈpoʊzəl/', focus: 'Pronounce final /t/ in "prompt" and stress "ap-PRE-ci-ate".'},
  {id: 'pr_13', level: 'ADVANCED' as const, text: 'Although the itinerary changed, our executive team remained resilient.', phonetic: '/ɔːlˈðoʊ ði aɪˈtɪnəˌrɛri tʃeɪndʒd ˈaʊər ɪɡˈzɛkjətɪv tiːm rɪˈmeɪnd rɪˈzɪljənt/', focus: 'Pronounce "i-TIN-ə-rary" and "re-SIL-ient" smoothly.'},
  {id: 'pr_14', level: 'ADVANCED' as const, text: 'Entrepreneurship requires thorough research and persuasive storytelling.', phonetic: '/ˌɒntrəprəˈnɜːrʃɪp rɪˈkwaɪərz ˈθɜːroʊ rɪˈsɜːrtʃ ænd pərˈsweɪsɪv ˈstɔːriˌtɛlɪŋ/', focus: 'Keep "thorough" (/θɜːroʊ/) distinct from "through" (/θruː/).'},
  {id: 'pr_15', level: 'BEGINNER' as const, text: 'Good morning! How is your day going so far?', phonetic: '/ɡʊd ˈmɔːrnɪŋ haʊ ɪz jʊr deɪ ˈɡoʊɪŋ soʊ fɑːr/', focus: 'Let your voice rise gently at the end of friendly greetings.'},
  {id: 'pr_16', level: 'ELEMENTARY' as const, text: 'Excuse me, could you tell me where the pharmacy is?', phonetic: '/ɪkˈskjuːz miː kʊd juː tɛl miː wɛr ðə ˈfɑːrməsi ɪz/', focus: 'Pronounce "ph" as clear /f/ in "FAR-ma-cy".'},
  {id: 'pr_17', level: 'INTERMEDIATE' as const, text: 'Let us collaborate to resolve the logistics issue before Friday.', phonetic: '/lɛt ʌs kəˈlæbəreɪt tuː rɪˈzɒlv ðə ləˈdʒɪstɪks ˈɪʃuː bɪˈfɔːr ˈfraɪdeɪ/', focus: 'Clear /z/ in "resolve" and soft /ʃ/ in "issue".'},
  {id: 'pr_18', level: 'ADVANCED' as const, text: 'Data-driven insights help leaders prioritize high-impact initiatives.', phonetic: '/ˈdeɪtə ˈdrɪvən ˈɪnsaɪts hɛlp ˈliːdərz praɪˈɒrɪtaɪz haɪ ˈɪmpækt ɪˈnɪʃətɪvz/', focus: 'Stress "pri-OR-i-tize" and "in-I-tia-tives".'},
];

export const FLUENCY_CHALLENGE_TOPICS: {
  id: string;
  title: string;
  prompt: string;
  bnHint: string;
  hiHint: string;
  level: LearningLevel;
}[] = [
  {
    id: 'fx_intro',
    title: '60s Self-Introduction Pitch',
    prompt: 'Introduce yourself, your current work or studies, one strength, and one future goal.',
    bnHint: 'আপনার নাম, বর্তমান কাজ বা পড়াশোনা, একটি দক্ষতা ও ভবিষ্যৎ লক্ষ্য বলুন।',
    hiHint: 'अपना परिचय, काम या पढ़ाई, एक खूबी और भविष्य का लक्ष्य बताएँ।',
    level: 'BEGINNER',
  },
  {
    id: 'fx_morning',
    title: 'Describe Your Ideal Morning',
    prompt: 'Talk about how your morning starts, what motivates you, and how you plan your day.',
    bnHint: 'সকালে কখন ওঠেন, কী খান এবং দিনের কাজ কীভাবে সাজান তা বলুন।',
    hiHint: 'सुबह की शुरुआत, नाश्ता और दिन की योजना के बारे में बोलें।',
    level: 'BEGINNER',
  },
  {
    id: 'fx_trip',
    title: 'A Memorable Trip or Place',
    prompt: 'Describe a favorite place you visited, who went with you, and why you recommend it.',
    bnHint: 'আপনার পছন্দের কোনো ভ্রমণ বা জায়গার অভিজ্ঞতা গল্পের মতো বলুন।',
    hiHint: 'अपनी किसी पसंदीदा यात्रा या जगह का अनुभव बताइए।',
    level: 'ELEMENTARY',
  },
  {
    id: 'fx_interview',
    title: 'Why Should We Hire You?',
    prompt: 'Explain a problem you solved recently and what makes you a dependable teammate.',
    bnHint: 'সম্প্রতি সমাধান করা কোনো সমস্যা এবং আপনার কাজের ধরন ব্যাখ্যা করুন।',
    hiHint: 'हाल में सुलझाई कोई समस्या और अपनी टीमवर्क खूबी बताएँ।',
    level: 'INTERMEDIATE',
  },
  {
    id: 'fx_tech',
    title: 'How AI Helps Daily Learning',
    prompt: 'Share your opinion on how voice tools and daily habits make learning faster.',
    bnHint: 'শেখার ক্ষেত্রে প্রতিদিন চর্চা ও আধুনিক টুলসের ভূমিকা নিয়ে মতামত দিন।',
    hiHint: 'सीखने में रोज़ के अभ्यास और AI टूल्स की भूमिका पर विचार रखें।',
    level: 'INTERMEDIATE',
  },
  {
    id: 'fx_leadership',
    title: 'Handling Disagreement Calmly',
    prompt: 'Describe how you would disagree politely with a colleague while keeping teamwork strong.',
    bnHint: 'কারও মতের সাথে ভিন্নমত হলে কীভাবে ভদ্রভাবে তা বলবেন ব্যাখ্যা করুন।',
    hiHint: 'किसी सहकर्मी से विनम्रता से असहमत होने का तरीका बताएँ।',
    level: 'ADVANCED',
  },
];
