import builtinDataRaw from './builtinData.json';
import type { MaterialItem, QuestionItem, ThemeId } from '../types';

export const SUPABASE_URL = 'https://fgtxlrzyqlxenyjqyvaz.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_RW3bX_fbebVTJ-ZFFqc0VA_uSlhtGyN';
export const STORAGE_KEY = 'unified_study_platform_v4';
export const PROFILE_STORAGE_KEY = 'unified_study_profile_v1';
export const YT_KEY_STORAGE = 'study_platform_yt_api_key_v1';

export const BUILTIN_DATA = builtinDataRaw as Record<string, QuestionItem[]>;

export const DEFAULT_SUBJ_STYLES: Record<string, { name: string; icon: string; type: 'mc' | 'ticket'; tag: string; color: string; semester: string }> = {
  physics: { name: 'ფიზიკა', icon: '⚛️', type: 'mc', tag: 'მექანიკა', color: '#c26d2d', semester: 'I სემესტრი' },
  sea: { name: 'საზღვაო საქმე', icon: '⚓', type: 'ticket', tag: 'ნავიგაცია და IMO', color: '#2b7a94', semester: 'I სემესტრი' },
  it: { name: 'კომპიუტერები', icon: '💻', type: 'mc', tag: 'IT და ოფისი', color: '#3b6fd8', semester: 'I სემესტრი' },
};

export const ABITURIENT_BUILTIN_DATA: Record<string, QuestionItem[]> = {
  geo_lit: [
    {
      num: 1,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'გრამატიკა და ორთოგრაფია',
      question: 'რომელი ფორმაა სწორი სალიტერატურო ქართულში?',
      options: ['ვინაიდან და რადგანაც', 'იქიდან გამომდინარე, რომ', 'მისი თქმით, პრობლემა მოგვარდა', 'პირველ რიგში მინდა ავღნიშნო'],
      correct_answer: 'მისი თქმით, პრობლემა მოგვარდა',
    },
    {
      num: 2,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'ლიტერატურა',
      question: 'ვის ეკუთვნის პოემა „ალუდა ქეთელაური“?',
      options: ['ვაჟა-ფშაველას', 'ილია ჭავჭავაძეს', 'აკაკი წერეთელს', 'გალაკტიონ ტაბიძეს'],
      correct_answer: 'ვაჟა-ფშაველას',
    },
    {
      num: 3,
      year: 2026,
      variant: 'II ვარიანტი',
      topic: 'გრამატიკა',
      question: 'რომელ ბრუნვაში დგას ზმნის მოქმედი სუბიექტი წინადადებაში: „მოსწავლემ დაწერა თემა“?',
      options: ['მოთხრობით ბრუნვაში', 'სახელობით ბრუნვაში', 'მიცემით ბრუნვაში', 'ნათესაობით ბრუნვაში'],
      correct_answer: 'მოთხრობით ბრუნვაში',
    },
    {
      num: 4,
      year: 2025,
      variant: 'I ვარიანტი',
      topic: 'ლიტერატურა',
      question: 'რომელ საუკუნეში მოღვაწეობდა შოთა რუსთაველი?',
      options: ['XII-XIII საუკუნეების მიჯნაზე', 'X საუკუნეში', 'XV საუკუნეში', 'XVIII საუკუნეში'],
      correct_answer: 'XII-XIII საუკუნეების მიჯნაზე',
    },
    {
      num: 5,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'ტექსტის რედაქტირება',
      questionKind: 'text_edit',
      question: 'იპოვე და გაასწორე ორთოგრაფიული და სტილისტური შეცდომები მოცემულ ტექსტში:',
      incorrectText:
        'პირველ რიგში მინდა ავღნიშნო, რომ თანამედროვე ტექნოლოგიებმა ჩვენს ყოველ დღიურ ცხოვრებაზე ძალიან დიდი ზეგავლენა მოახდინა. მოსწავლეების უმრავლესობა იყენებენ ციფრულ რესურსებს, რადგანაც ისინი ინფორმაციის სწრაფად მოძიებაში ეხმარება.',
      correctText:
        'პირველ ყოვლისა, მინდა აღვნიშნო, რომ თანამედროვე ტექნოლოგიებმა ჩვენს ყოველდღიურ ცხოვრებაზე ძალიან დიდი გავლენა მოახდინა. მოსწავლეთა უმრავლესობა იყენებს ციფრულ რესურსებს, რადგან ისინი ინფორმაციის სწრაფად მოძიებაში ეხმარება.',
      textEditHint:
        'ყურადღება მიაქციე ზმნის ფორმას („ავღნიშნო“ → „აღვნიშნო“), კომპოზიტს („ყოველდღიურ“), „უმრავლესობა“ სიტყვასთან ზმნის რიცხვს და კალკებს.',
    },
    {
      num: 6,
      year: 2026,
      variant: 'II ვარიანტი',
      topic: 'ტექსტის რედაქტირება',
      questionKind: 'text_edit',
      question: 'გადაწერე ტექსტი გრაფაში და გაასწორე დაშვებული გრამატიკული შეცდომები:',
      incorrectText:
        'საქართველოს სხვადასხვა კუთხეებში უძველესი ძეგლები მდებარეობენ, რომლებიც დღესაც აოცებენ მნახველს. გამონაკლისი არც სვანეთია, სადაც კოშკები შუა საუკუნეებში იყვნენ აგებულნი.',
      correctText:
        'საქართველოს სხვადასხვა კუთხეში უძველესი ძეგლები მდებარეობს, რომლებიც დღესაც აოცებს მნახველს. გამონაკლისი არც სვანეთია, სადაც კოშკები შუა საუკუნეებში იყო აგებული.',
      textEditHint:
        'უსულო არსებითი სახელის მრავლობით რიცხვთან ზმნა მხოლობითში დგას; „სხვადასხვა“ სიტყვასთან სახელი მხოლობით რიცხვშია.',
    },
  ],
  math_abi: [
    {
      num: 1,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'ალგებრა',
      question: 'რას უდრის x² - 5x + 6 = 0 კვადრატული განტოლების ფესვების ჯამი?',
      options: ['5', '-5', '6', '-6'],
      correct_answer: '5',
    },
    {
      num: 2,
      year: 2026,
      variant: 'II ვარიანტი',
      topic: 'გეომეტრია',
      question: 'მართკუთხა სამკუთხედის კათეტებია 6 სმ და 8 სმ. რას უდრის ჰიპოტენუზა?',
      options: ['10 სმ', '14 სმ', '12 სმ', '48 სმ'],
      correct_answer: '10 სმ',
    },
    {
      num: 3,
      year: 2025,
      variant: 'I ვარიანტი',
      topic: 'ფუნქციები',
      question: 'რას უდრის log₂(32)?',
      options: ['5', '4', '6', '16'],
      correct_answer: '5',
    },
  ],
  eng_abi: [
    {
      num: 1,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'Grammar',
      question: 'Choose the correct option: If I _____ more time yesterday, I would have finished the essay.',
      options: ['had had', 'have', 'had', 'would have'],
      correct_answer: 'had had',
    },
    {
      num: 2,
      year: 2026,
      variant: 'II ვარიანტი',
      topic: 'Vocabulary',
      question: 'Which word is closest in meaning to "inevitable"?',
      options: ['unavoidable', 'uncertain', 'temporary', 'optional'],
      correct_answer: 'unavoidable',
    },
    {
      num: 3,
      year: 2025,
      variant: 'I ვარიანტი',
      topic: 'Grammar',
      question: 'She is interested _____ learning marine engineering.',
      options: ['in', 'on', 'at', 'for'],
      correct_answer: 'in',
    },
    {
      num: 4,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'Listening Comprehension',
      questionKind: 'listening',
      listeningGroupId: 'eng_sample_listen_1',
      listeningTitle: 'Audio Task 1: Summer Marine Research Announcement',
      audioUrl:
        'tts:en:Welcome students. The Batumi Summer Marine Research Internship begins on July fifteenth. All applicants must submit their application form before May tenth. Please note that basic swimming certification is required, and sessions take place every morning at the coastal laboratory.',
      audioTranscript:
        'Welcome students. The Batumi Summer Marine Research Internship begins on July 15th. All applicants must submit their application form before May 10th. Please note that basic swimming certification is required, and sessions take place every morning at the coastal laboratory.',
      question: 'Listen to the announcement. By what date must applicants submit their application form?',
      options: [
        'Before May 10th',
        'On July 15th',
        'Every Monday morning',
        'After the coastal laboratory session',
      ],
      correct_answer: 'Before May 10th',
    },
    {
      num: 5,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'Listening Comprehension',
      questionKind: 'listening',
      listeningGroupId: 'eng_sample_listen_1',
      listeningTitle: 'Audio Task 1: Summer Marine Research Announcement',
      audioUrl:
        'tts:en:Welcome students. The Batumi Summer Marine Research Internship begins on July fifteenth. All applicants must submit their application form before May tenth. Please note that basic swimming certification is required, and sessions take place every morning at the coastal laboratory.',
      audioTranscript:
        'Welcome students. The Batumi Summer Marine Research Internship begins on July 15th. All applicants must submit their application form before May 10th. Please note that basic swimming certification is required, and sessions take place every morning at the coastal laboratory.',
      question: 'According to the speaker, what requirement is needed to join the sessions?',
      options: [
        'Basic swimming certification',
        'A master’s degree in chemistry',
        'Five years of sailing experience',
        'Personal scuba equipment',
      ],
      correct_answer: 'Basic swimming certification',
    },
  ],
  history_abi: [
    {
      num: 1,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'საქართველოს ისტორია',
      question: 'რომელ წელს გაიმართა დიდგორის ბრძოლა?',
      options: ['1121 წელს', '1122 წელს', '1089 წელს', '1195 წელს'],
      correct_answer: '1121 წელს',
    },
    {
      num: 2,
      year: 2026,
      variant: 'II ვარიანტი',
      topic: 'საქართველოს ისტორია',
      question: 'ვინ იყო საქართველოს დემოკრატიული რესპუბლიკის (1918-1921) მთავრობის თავმჯდომარე?',
      options: ['ნოე ჟორდანია', 'ნოე რამიშვილი', 'აკაკი ჩხენკელი', 'ნიკოლოზ ჩხეიძე'],
      correct_answer: 'ნოე ჟორდანია',
    },
    {
      num: 3,
      year: 2025,
      variant: 'I ვარიანტი',
      topic: 'მსოფლიო ისტორია',
      question: 'რომელ წელს დაინგრა ბერლინის კედელი?',
      options: ['1989 წელს', '1991 წელს', '1985 წელს', '1979 წელს'],
      correct_answer: '1989 წელს',
    },
  ],
  physics_abi: [
    {
      num: 1,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'მექანიკა',
      question: 'რომელი ფორმულით გამოითვლება სხეულის კინეტიკური ენერგია?',
      options: ['mv² / 2', 'mgh', 'ma', 'Ft'],
      correct_answer: 'mv² / 2',
    },
    {
      num: 2,
      year: 2026,
      variant: 'II ვარიანტი',
      topic: 'ელექტროდინამიკა',
      question: 'რა არის ელექტრული წინაღობის ერთეული SI სისტემაში?',
      options: ['ომი (Ω)', 'ვოლტი (V)', 'ამპერი (A)', 'ვატი (W)'],
      correct_answer: 'ომი (Ω)',
    },
    {
      num: 3,
      year: 2025,
      variant: 'I ვარიანტი',
      topic: 'ოპტიკა',
      question: 'რას უდრის სინათლის სიჩქარე ვაკუუმში დაახლოებით?',
      options: ['3 × 10⁸ მ/წმ', '3 × 10⁶ მ/წმ', '3 × 10⁵ მ/წმ', '340 მ/წმ'],
      correct_answer: '3 × 10⁸ მ/წმ',
    },
  ],
  biology_abi: [
    {
      num: 1,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'უჯრედის ბიოლოგია',
      question: 'უჯრედის რომელი ორგანოიდია პასუხისმგებელი ატფ-ის (ATP) ძირითადი ნაწილის სინთეზზე?',
      options: ['მიტოქონდრია', 'რიბოსომა', 'ლიზოსომა', 'გოლჯის აპარტი'],
      correct_answer: 'მიტოქონდრია',
    },
    {
      num: 2,
      year: 2026,
      variant: 'II ვარიანტი',
      topic: 'გენეტიკა',
      question: 'დნმ-ის მოლეკულაში რომელი აზოტოვანი ფუძე უკავშირდება ადენინს (A)?',
      options: ['თიმინი (T)', 'ციტოზინი (C)', 'გუანინი (G)', 'ურაცილი (U)'],
      correct_answer: 'თიმინი (T)',
    },
    {
      num: 3,
      year: 2025,
      variant: 'I ვარიანტი',
      topic: 'ეკოლოგია',
      question: 'რა პროცესის შედეგად წარმოიქმნება ჟანგბადი მწვანე მცენარეებში?',
      options: ['ფოტოსინთეზი', 'გლიკოლიზი', 'ფერმენტაცია', 'ტრანსპირაცია'],
      correct_answer: 'ფოტოსინთეზი',
    },
  ],
  chemistry_abi: [
    {
      num: 1,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'ატომის აღნაგობა',
      question: 'რა განსაზღვრავს ქიმიური ელემენტის რიგობრივ ნომერს პერიოდულ სისტემაში?',
      options: ['პროტონების რაოდენობა ბირთვში', 'ნეიტრონების რაოდენობა', 'ატომური მასა', 'ვალენტური ელექტრონების რიცხვი'],
      correct_answer: 'პროტონების რაოდენობა ბირთვში',
    },
    {
      num: 2,
      year: 2026,
      variant: 'II ვარიანტი',
      topic: 'არაორგანული ქიმია',
      question: 'როგორია წყლის (H₂O) მოლური მასა?',
      options: ['18 გ/მოლი', '16 გ/მოლი', '20 გ/მოლი', '32 გ/მოლი'],
      correct_answer: '18 გ/მოლი',
    },
    {
      num: 3,
      year: 2025,
      variant: 'I ვარიანტი',
      topic: 'ხსნარები',
      question: 'რომელი pH მნიშვნელობა შეესაბამება ნეიტრალურ გარემოს 25°C-ზე?',
      options: ['7', '1', '14', '5'],
      correct_answer: '7',
    },
  ],
  geography_abi: [
    {
      num: 1,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'საქართველოს გეოგრაფია',
      question: 'რომელია საქართველოს უმაღლესი მწვერვალი?',
      options: ['შხარა', 'მყინვარწვერი', 'თეთნულდი', 'უშბა'],
      correct_answer: 'შხარა',
    },
    {
      num: 2,
      year: 2026,
      variant: 'II ვარიანტი',
      topic: 'ჰიდროსფერო',
      question: 'რომელი ოკეანეა ფართობით ყველაზე დიდი დედამიწაზე?',
      options: ['წყნარი ოკეანე', 'ატლანტის ოკეანე', 'ინდოეთის ოკეანე', 'ჩრდილოეთის ყინულოვანი ოკეანე'],
      correct_answer: 'წყნარი ოკეანე',
    },
    {
      num: 3,
      year: 2025,
      variant: 'I ვარიანტი',
      topic: 'საქართველოს გეოგრაფია',
      question: 'რომელ ზღვაში ჩაედინება მდინარე რიონი?',
      options: ['შავ ზღვაში', 'კასპიის ზღვაში', 'აზოვის ზღვაში', 'ხმელთაშუა ზღვაში'],
      correct_answer: 'შავ ზღვაში',
    },
  ],
  civics_abi: [
    {
      num: 1,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'სამართალი და კონსტიტუცია',
      question: 'რომელი წელია მოქმედი საქართველოს კონსტიტუციის მიღების წელი?',
      options: ['1995 წელი', '1991 წელი', '2004 წელი', '1921 წელი'],
      correct_answer: '1995 წელი',
    },
    {
      num: 2,
      year: 2026,
      variant: 'II ვარიანტი',
      topic: 'სახელმწიფო მოწყობა',
      question: 'ხელისუფლების დანაწილების პრინციპით რომელი შტოები გამოიყოფა?',
      options: ['საკანონმდებლო, აღმასრულებელი და სასამართლო', 'ცენტრალური და რეგიონული', 'საპარლამენტო და მუნიციპალური', 'საჯარო და კერძო'],
      correct_answer: 'საკანონმდებლო, აღმასრულებელი და სასამართლო',
    },
    {
      num: 3,
      year: 2025,
      variant: 'I ვარიანტი',
      topic: 'ეკონომიკა',
      question: 'რა ეწოდება საქონლისა და მომსახურების ფასების საერთო დონის ზრდას?',
      options: ['ინფლაცია', 'დეფლაცია', 'მონოპოლია', 'სუბსიდია'],
      correct_answer: 'ინფლაცია',
    },
  ],
  literature_abi: [
    {
      num: 1,
      year: 2026,
      variant: 'I ვარიანტი',
      topic: 'ქართული ლიტერატურა',
      question: 'ვინ არის მოთხრობის „კაცია-ადამიანი?!“ ავტორი?',
      options: ['ილია ჭავჭავაძე', 'აკაკი წერეთელი', 'ალექსანდრე ყაზბეგი', 'დავით კლდიაშვილი'],
      correct_answer: 'ილია ჭავჭავაძე',
    },
    {
      num: 2,
      year: 2026,
      variant: 'II ვარიანტი',
      topic: 'ლიტერატურის თეორია',
      question: 'რა ეწოდება მხატვრულ ხერხს, როცა ერთი საგნის თვისება გადატანილია მეორეზე მსგავსების საფუძველზე („ოქროს გული“)?',
      options: ['მეტაფორა', 'ჰიპერბოლა', 'ალიტერაცია', 'ირონია'],
      correct_answer: 'მეტაფორა',
    },
    {
      num: 3,
      year: 2025,
      variant: 'I ვარიანტი',
      topic: 'მსოფლიო ლიტერატურა',
      question: 'რომელ ეპოქას მიეკუთვნება უილიამ შექსპირის შემოქმედება?',
      options: ['რენესანსი (აღორძინება)', 'რომანტიზმი', 'რეალიზმი', 'მოდერნიზმი'],
      correct_answer: 'რენესანსი (აღორძინება)',
    },
  ],
};

export const ABITURIENT_SUBJ_STYLES: Record<string, { name: string; icon: string; type: 'mc' | 'ticket'; tag: string; color: string; semester: string }> = {
  geo_lit: { name: 'ქართული ენა და ლიტერატურა', icon: '📖', type: 'mc', tag: 'სავალდებულო', color: '#a8446c', semester: 'ძირითადი საგნები' },
  math_abi: { name: 'მათემატიკა', icon: '📐', type: 'mc', tag: 'ტექნიკური', color: '#5c55b8', semester: 'ძირითადი საგნები' },
  eng_abi: { name: 'ინგლისური ენა', icon: '🌍', type: 'mc', tag: 'უცხო ენა', color: '#2a8567', semester: 'ძირითადი საგნები' },
  history_abi: { name: 'ისტორია', icon: '🏛️', type: 'mc', tag: 'ჰუმანიტარული', color: '#b8762c', semester: 'არჩევითი საგნები' },
  physics_abi: { name: 'ფიზიკა', icon: '⚛️', type: 'mc', tag: 'საბუნებისმეტყველო', color: '#c26d2d', semester: 'არჩევითი საგნები' },
  biology_abi: { name: 'ბიოლოგია', icon: '🧬', type: 'mc', tag: 'საბუნებისმეტყველო', color: '#2f855a', semester: 'არჩევითი საგნები' },
  chemistry_abi: { name: 'ქიმია', icon: '🧪', type: 'mc', tag: 'საბუნებისმეტყველო', color: '#2b7a94', semester: 'არჩევითი საგნები' },
  geography_abi: { name: 'გეოგრაფია', icon: '🗺️', type: 'mc', tag: 'საზოგადოებრივი', color: '#3b6fd8', semester: 'არჩევითი საგნები' },
  civics_abi: { name: 'სამოქალაქო განათლება', icon: '⚖️', type: 'mc', tag: 'საზოგადოებრივი', color: '#4c5bb5', semester: 'არჩევითი საგნები' },
  literature_abi: { name: 'ლიტერატურა', icon: '🖋️', type: 'mc', tag: 'ჰუმანიტარული', color: '#9f3b52', semester: 'არჩევითი საგნები' },
};

export const ACCENT_PRESETS = [
  '#1b365d',
  '#2b7a94',
  '#3b6fd8',
  '#8b2635',
  '#2a8567',
  '#c26d2d',
  '#5c55b8',
  '#9f3b52',
];

export const STRICT_ACCENT_PRESETS: { color: string; label: string }[] = [
  { color: '#e59332', label: 'ქარვის ოქრო (HUD)' },
  { color: '#1b365d', label: 'ოქსფორდის ლურჯი' },
  { color: '#274c77', label: 'კლასიკური ინდიგო' },
  { color: '#8b2635', label: 'უნივერსიტეტის ბორდო' },
  { color: '#1f5e4b', label: 'საბიბლიოთეკო ზურმუხტი' },
  { color: '#334155', label: 'მკაცრი ფიქალი' },
  { color: '#3b82f6', label: 'საღამოს ცისფერი' },
];

export const PRESET_SUBJECT_TAGS = [
  'რჩეული',
  'სავალდებულო',
  'გასამეორებელი',
  'რთული',
  'გამოცდა',
];

export const SITE_THEMES: { id: ThemeId; name: string; desc: string; dots: string[] }[] = [
  { id: 'gov-strict', name: 'ოქსფორდის სტილი', desc: 'ნათელი საუნივერსიტეტო სტილი მკაფიო ჩარჩოებით', dots: ['#f8f9fb', '#ffffff', '#1b365d'] },
  { id: 'gov-dark', name: 'კაბინეტის მუქი', desc: 'მშვიდი ღამის აკადემიური კონტრასტი', dots: ['#0b1220', '#111a2c', '#4f83cc'] },
  { id: 'midnight', name: 'Charcoal Dark', desc: 'მშვიდი გრაფიტის მუქი თემა', dots: ['#121316', '#191b20', '#3b6fd8'] },
  { id: 'nord', name: 'Slate Study', desc: 'რბილი სასწავლო ნაცრისფერი', dots: ['#181c22', '#20252d', '#4c82c3'] },
  { id: 'oled', name: 'Obsidian Ink', desc: 'ღრმა შავი კონტრასტი', dots: ['#0a0b0d', '#121418', '#5b8def'] },
  { id: 'daylight', name: 'Paper Light', desc: 'სუფთა თეთრი სამუშაო ფურცელი', dots: ['#f6f6f3', '#ffffff', '#2b59c3'] },
  { id: 'warm-paper', name: 'Editorial Cream', desc: 'თბილი წიგნის ფურცლის ტონი', dots: ['#f3eee5', '#fcfaf5', '#b45309'] },
];

export const DEFAULT_MATERIALS: MaterialItem[] = [
  {
    id: 'm-phy-1',
    subj: 'physics',
    semester: 'I სემესტრი',
    builtin: true,
    title: 'კინემატიკა და დინამიკა — ძირითადი ფორმულები',
    body: '• გადაადგილების მოდული სიბრტყეზე: s = √(s_x² + s_y²)\n• საშუალო სიჩქარე: v_საშ = l / t\n• ნიუტონის II კანონი: F = m · a\n• სიმძლავრე: N = A / t',
  },
  {
    id: 'm-it-1',
    subj: 'it',
    semester: 'I სემესტრი',
    builtin: true,
    title: 'ინფორმაციის ერთეულები და საოფისე მალსახმობები',
    body: '• 1 დიუმი = 25.4 მმ = 2.54 სმ\n• Word: .docx | Excel: .xlsx | PowerPoint: .pptx\n• Ctrl+N (ახალი), Ctrl+O (გახსნა), Ctrl+S (შენახვა), Alt+F4 (ფანჯრის დახურვა), F5 (სლაიდ-შოუ)\n• Excel ფორმულა ყოველთვის იწყება \'=\' ნიშნით',
  },
  {
    id: 'm-sea-1',
    subj: 'sea',
    semester: 'I სემესტრი',
    builtin: true,
    title: 'საერთაშორისო კონვენციები, ვადები და ორგანოები',
    body: '• IMO — გაეროს სპეციალიზებული სააგენტო (შტაბ-ბინა: ლონდონი)\n• STCW — კვალიფიკაცია, ტრენინგი და ვახტა (განახლება ყოველ 5 წელიწადში)\n• MLC 2006 — მეზღვაურთა შრომის სტანდარტები (მინიმუმ 10 სთ დასვენება 24 სთ-ში; სამუშაო ნორმა 8 სთ)\n• SOLAS — უსაფრთხოება ზღვაში (1914 წ., ტიტანიკის კატასტროფის შემდეგ)\n• მეზღვაურთა საერთაშორისო დღე: 25 ივნისი',
  },
];

export const ABITURIENT_DEFAULT_MATERIALS: MaterialItem[] = [
  {
    id: 'm-abi-geo-1',
    subj: 'geo_lit',
    semester: 'ძირითადი საგნები',
    builtin: true,
    title: 'არგუმენტირებული ესეს სტრუქტურა (NAEC)',
    body: '• შესავალი: თემის აქტუალობა და მკაფიო თეზისი\n• ძირითადი ნაწილი: მინიმუმ 2 არგუმენტი კონკრეტული მაგალითებით (ლიტერატურული ან ისტორიული)\n• კონტრარგუმენტი და მისი გაბათილება\n• დასკვნა: თეზისის შეჯამება ახალი პერსპექტივით',
  },
  {
    id: 'm-abi-math-1',
    subj: 'math_abi',
    semester: 'ძირითადი საგნები',
    builtin: true,
    title: 'ვიეტის თეორემა და ლოგარითმების თვისებები',
    body: '• ax² + bx + c = 0 => x₁ + x₂ = -b/a, x₁·x₂ = c/a\n• log_a(b·c) = log_a(b) + log_a(c)\n• log_a(b^k) = k·log_a(b)',
  },
  {
    id: 'm-abi-hist-1',
    subj: 'history_abi',
    semester: 'არჩევითი საგნები',
    builtin: true,
    title: 'საქართველოს ისტორიის საკვანძო თარიღები',
    body: '• 1089–1125 წწ. — დავით IV აღმაშენებლის მეფობა\n• 1121 წ. 12 აგვისტო — დიდგორის ბრძოლა\n• 1783 წ. — გეორგიევსკის ტრაქტატი\n• 1918 წ. 26 მაისი — დამოუკიდებლობის აქტი',
  },
  {
    id: 'm-abi-bio-1',
    subj: 'biology_abi',
    semester: 'არჩევითი საგნები',
    builtin: true,
    title: 'გენეტიკური კოდისა და უჯრედის ძირითადი ცნებები',
    body: '• ჩარგაფის წესი დნმ-ში: A = T და G = C\n• რნმ-ში თიმინის ნაცვლად არის ურაცილი (U)\n• მიტოზის შედეგად მიიღება 2 დიპლოიდური უჯრედი, მეიოზით — 4 ჰაპლოიდური გამეტა',
  },
];
