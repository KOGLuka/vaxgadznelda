export interface FormulaStageDef {
  id: string;
  order: number;
  title: string;
  category: string;
  prompt: string;
  lhs: string;
  placeholder: string;
  acceptedAnswers: string[];
  displayFormula: string;
  hints: [string, string];
  explanation: string;
  keypadSymbols: string[];
}

export const FORMULA_STAGES: FormulaStageDef[] = [
  {
    id: 'log_rules',
    order: 1,
    title: 'ლოგარითმის კანონები',
    category: 'ალგებრა',
    prompt: 'ჩაწერე ნამრავლის ლოგარითმის კანონი (გამოიყენე log_a(...) ფორმატი):',
    lhs: 'logₐ(x · y) =',
    placeholder: 'მაგ: log_a(x) + log_a(y)',
    acceptedAnswers: [
      'log_a(x)+log_a(y)',
      'log_a(y)+log_a(x)',
      'loga(x)+loga(y)',
      'loga(y)+loga(x)',
      'log(x)+log(y)',
      'log(y)+log(x)',
    ],
    displayFormula: 'logₐ(x · y) = logₐ(x) + logₐ(y)',
    hints: [
      'ნამრავლის ლოგარითმი ორი ცალკეული ლოგარითმის ჯამად იშლება.',
      'ჩაწერე log_a(x) + ... მეორე წევრი y-ისთვის.',
    ],
    explanation: 'როცა a > 0, a ≠ 1 და x, y > 0, ნამრავლის ლოგარითმი უდრის თანამამრავლების ლოგარითმების ჯამს.',
    keypadSymbols: ['log_a(', 'x', 'y', '+', ')', '-'],
  },
  {
    id: 'vieta_secret',
    order: 2,
    title: 'ვიეტას საიდუმლო',
    category: 'ალგებრა',
    prompt: 'ax² + bx + c = 0 კვადრატული განტოლებისთვის ჩაწერე ფესვების ჯამის ფორმულა:',
    lhs: 'x₁ + x₂ =',
    placeholder: 'მაგ: -b/a',
    acceptedAnswers: ['-b/a', '-(b/a)', '(-b)/a'],
    displayFormula: 'x₁ + x₂ = -b / a',
    hints: [
      'პირველადი კოეფიციენტის (a) გარდა, გამოიყენება მხოლოდ b კოეფიციენტი უარყოფითი ნიშნით.',
      'შეფარდება იწყება მინუსით: -b გაყოფილი a-ზე.',
    ],
    explanation: 'ვიეტას თეორემით ax² + bx + c = 0 განტოლების ფესვების ჯამი -b/a-ს, ხოლო ნამრავლი c/a-ს უდრის.',
    keypadSymbols: ['-', 'b', '/', 'a', '(', ')'],
  },
  {
    id: 'progression_chain',
    order: 3,
    title: 'პროგრესიის ჯაჭვი',
    category: 'მიმდევრობები',
    prompt: 'ჩაწერე არითმეტიკული პროგრესიის n-ური წევრის ფორმულა (a1, n და სხვაობა d):',
    lhs: 'aₙ =',
    placeholder: 'მაგ: a1 + (n - 1) * d',
    acceptedAnswers: [
      'a1+(n-1)*d',
      'a1+(n-1)d',
      'a_1+(n-1)*d',
      'a_1+(n-1)d',
      'a1+d*(n-1)',
      'a1+d(n-1)',
      'a_1+d*(n-1)',
      'a_1+d(n-1)',
    ],
    displayFormula: 'aₙ = a₁ + (n - 1) · d',
    hints: [
      'ფორმულა იწყება პირველი წევრით a1, რომელსაც ემატება სხვაობა d რამდენჯერმე.',
      'd მრავლდება (n - 1)-ზე: a1 + (n - 1) * d.',
    ],
    explanation: 'n-ური წევრის მისაღებად პირველ წევრს ემატება (n − 1) ცალი პროგრესიის სხვაობა d.',
    keypadSymbols: ['a1', '+', '(', 'n', '-', '1', ')', '*', 'd'],
  },
  {
    id: 'pie_percent',
    order: 4,
    title: 'წრიული დიაგრამა და პროცენტი',
    category: 'სტატისტიკა',
    prompt: 'წრიულ დიაგრამაზე p% სექტორის ცენტრალური კუთხე (გრადუსებში):',
    lhs: 'α =',
    placeholder: 'მაგ: 3.6 * p ან 360 * p / 100',
    acceptedAnswers: [
      '3.6*p',
      '3.6p',
      'p*3.6',
      '360*p/100',
      '360p/100',
      '(p/100)*360',
      '(360/100)*p',
      'p*360/100',
    ],
    displayFormula: 'α = 3.6 · p  (ან 360 · p / 100)',
    hints: [
      'სრული წრე 360°-ია, რაც შეესაბამება 100%-ს. გაარკვიე, რამდენი გრადუსია 1%.',
      '1% = 360 / 100 = 3.6°. გაამრავლე ეს რიცხვი p-ზე.',
    ],
    explanation: 'რადგან სრული წრე 360° = 100%, თითოეულ პროცენტს 3.6° შეესაბამება (α = 3.6·p).',
    keypadSymbols: ['3.6', '*', 'p', '360', '/', '100', '(', ')'],
  },
  {
    id: 'count_shapes',
    order: 5,
    title: 'დათვალე ნახაზები',
    category: 'გეომეტრია',
    prompt: 'ჩაწერე სამკუთხედის ფართობის ფორმულა ფუძით a და მასზე დაშვებული სიმაღლით h:',
    lhs: 'S =',
    placeholder: 'მაგ: (a * h) / 2',
    acceptedAnswers: [
      'a*h/2',
      '(a*h)/2',
      'ah/2',
      '(ah)/2',
      'h*a/2',
      '(h*a)/2',
      '0.5*a*h',
      '0.5ah',
      '1/2*a*h',
      '(1/2)*a*h',
      '(1/2)ah',
    ],
    displayFormula: 'S = (a · h) / 2',
    hints: [
      'სამკუთხედის ფართობი იმავე ფუძისა და სიმაღლის მართკუთხედის ფართობის ნახევარია.',
      'გადაამრავლე a და h, შემდეგ გაყავი 2-ზე.',
    ],
    explanation: 'ნებისმიერი სამკუთხედის ფართობი უდრის ფუძისა და მასზე დაშვებული სიმაღლის ნამრავლის ნახევარს.',
    keypadSymbols: ['(', 'a', '*', 'h', ')', '/', '2', '0.5'],
  },
  {
    id: 'trig_table',
    order: 6,
    title: 'ტრიგონომეტრიის ცხრილი',
    category: 'ტრიგონომეტრია',
    prompt: 'ჩაწერე ორმაგი კუთხის სინუსის ფორმულა α კუთხისთვის (დაწერე a კუთხის ნაცვლად):',
    lhs: 'sin(2α) =',
    placeholder: 'მაგ: 2 * sin(a) * cos(a)',
    acceptedAnswers: [
      '2*sin(a)*cos(a)',
      '2sin(a)cos(a)',
      '2*cos(a)*sin(a)',
      '2cos(a)sin(a)',
      '2sina*cosa',
      '2sinacosa',
    ],
    displayFormula: 'sin(2α) = 2 · sin(α) · cos(α)',
    hints: [
      'გამოსახულება შეიცავს კოეფიციენტ 2-ს, sin(a)-ს და cos(a)-ს ნამრავლს.',
      'სტრუქტურა: 2 * sin(a) * cos(a).',
    ],
    explanation: 'ორმაგი კუთხის სინუსი 2 · sin(α) · cos(α)-ის ტოლია და ხშირად გვხვდება NAEC ტესტებში.',
    keypadSymbols: ['2', '*', 'sin(', 'cos(', 'a', ')'],
  },
  {
    id: 'vector_transform',
    order: 7,
    title: 'ვექტორი და გარდაქმნა',
    category: 'ვექტორები',
    prompt: 'ჩაწერე v(x ; y) ვექტორის სიგრძის (მოდულის) ფორმულა კოორდინატებში:',
    lhs: '|v| =',
    placeholder: 'მაგ: sqrt(x^2 + y^2)',
    acceptedAnswers: [
      'sqrt(x^2+y^2)',
      'sqrt(y^2+x^2)',
      '(x^2+y^2)^0.5',
      '(x^2+y^2)^(1/2)',
    ],
    displayFormula: '|v| = √(x² + y²)',
    hints: [
      'გამოიყენე პითაგორას თეორემა x და y კათეტებისთვის.',
      'კვადრატული ფესვისთვის დაწერე sqrt(...) ან დააჭირე √ ღილაკს.',
    ],
    explanation: 'სიბრტყეზე მოცემული ვექტორის სიგრძე კოორდინატთა კვადრატების ჯამის კვადრატული ფესვია.',
    keypadSymbols: ['sqrt(', 'x', 'y', '^2', '+', ')'],
  },
  {
    id: 'tangent_radius',
    order: 8,
    title: 'მხები და რადიუსი',
    category: 'გეომეტრია',
    prompt: 'ჩაწერე r რადიუსიანი წრის ფართობის ფორმულა (გამოიყენე pi ან π):',
    lhs: 'S =',
    placeholder: 'მაგ: pi * r^2',
    acceptedAnswers: ['pi*r^2', 'pir^2', 'r^2*pi', 'pi*r*r'],
    displayFormula: 'S = π · r²',
    hints: [
      'ფორმულა აერთიანებს მუდმივა π-ს (pi) და რადიუსის კვადრატს.',
      'ჩაწერე pi * r^2.',
    ],
    explanation: 'წრის ფართობი S = π·r², ხოლო მხები შეხების წერტილში გავლებულ რადიუსთან 90° კუთხეს ქმნის.',
    keypadSymbols: ['pi', '*', 'r', '^2'],
  },
  {
    id: 'probability_core',
    order: 9,
    title: 'ალბათობის ბირთვი',
    category: 'ალბათობა',
    prompt: 'ჩაწერე კლასიკური ალბათობის ფორმულა, თუ m ხელშემწყობი და n სულ ტოლშესაძლო შედეგია:',
    lhs: 'P(A) =',
    placeholder: 'მაგ: m / n',
    acceptedAnswers: ['m/n', '(m)/(n)'],
    displayFormula: 'P(A) = m / n',
    hints: [
      'ალბათობა ხელშემწყობი შემთხვევებისა და სულ შემთხვევების ფარდობაა.',
      'მრიცხველში m, მნიშვნელში n.',
    ],
    explanation: 'ხდომილობის ალბათობა ყოველთვის მოთავსებულია [0 ; 1] შუალედში და უდრის m / n-ს.',
    keypadSymbols: ['m', '/', 'n', '(', ')'],
  },
  {
    id: 'discriminant',
    order: 10,
    title: 'დისკრიმინანტის გასაღები',
    category: 'ალგებრა',
    prompt: 'ჩაწერე ax² + bx + c = 0 კვადრატული განტოლების დისკრიმინანტის ფორმულა:',
    lhs: 'D =',
    placeholder: 'მაგ: b^2 - 4*a*c',
    acceptedAnswers: ['b^2-4*a*c', 'b^2-4ac', 'b*b-4*a*c', 'b*b-4ac'],
    displayFormula: 'D = b² - 4 · a · c',
    hints: [
      'პირველი წევრი არის b კვადრატში.',
      'გამოაკელი 4-ის, a-სა და c-ს ნამრავლი.',
    ],
    explanation: 'თუ D > 0, განტოლებას 2 განსხვავებული ფესვი აქვს; D = 0 შემთხვევაში — 1; D < 0 — ამონახსნი არ აქვს ℝ-ში.',
    keypadSymbols: ['b', '^2', '-', '4', '*', 'a', 'c'],
  },
  {
    id: 'diff_squares',
    order: 11,
    title: 'კვადრატების სხვაობა',
    category: 'შემოკლებული გამრავლება',
    prompt: 'დაშალე მამრავლებად კვადრატების სხვაობის იგივეობა:',
    lhs: 'a² - b² =',
    placeholder: 'მაგ: (a - b) * (a + b)',
    acceptedAnswers: ['(a-b)*(a+b)', '(a-b)(a+b)', '(a+b)*(a-b)', '(a+b)(a-b)'],
    displayFormula: 'a² - b² = (a - b) · (a + b)',
    hints: [
      'ეს არის ორი ფრჩხილის ნამრავლი: ერთში სხვაობა, მეორეში ჯამი.',
      'ჩაწერე (a - b) * (a + b).',
    ],
    explanation: 'ერთ-ერთი ყველაზე ხშირი გამარტივების ფორმულა ალგებრულ წილადებში.',
    keypadSymbols: ['(', 'a', '-', '+', 'b', ')', '*'],
  },
  {
    id: 'square_sum',
    order: 12,
    title: 'ჯამის კვადრატი',
    category: 'შემოკლებული გამრავლება',
    prompt: 'გაშალე ორი რიცხვის ჯამის კვადრატის ფორმულა:',
    lhs: '(a + b)² =',
    placeholder: 'მაგ: a^2 + 2*a*b + b^2',
    acceptedAnswers: [
      'a^2+2*a*b+b^2',
      'a^2+2ab+b^2',
      'a^2+b^2+2*a*b',
      'a^2+b^2+2ab',
      'b^2+2*a*b+a^2',
      'b^2+2ab+a^2',
    ],
    displayFormula: '(a + b)² = a² + 2·a·b + b²',
    hints: [
      'არ დაგავიწყდეს შუა წევრი — გაორმაგებული ნამრავლი!',
      'პირველის კვადრატს ემატება 2ab და მეორის კვადრატი.',
    ],
    explanation: '(a + b)² არ არის მხოლოდ a² + b² — აუცილებელია 2·a·b წევრი.',
    keypadSymbols: ['a', 'b', '^2', '+', '2', '*'],
  },
  {
    id: 'distance_points',
    order: 13,
    title: 'მანძილი წერტილებს შორის',
    category: 'ანალიზური გეომეტრია',
    prompt: 'ჩაწერე მანძილი A(x1 ; y1) და B(x2 ; y2) წერტილებს შორის საკოორდინატო სიბრტყეზე:',
    lhs: 'd(A, B) =',
    placeholder: 'მაგ: sqrt((x2 - x1)^2 + (y2 - y1)^2)',
    acceptedAnswers: [
      'sqrt((x2-x1)^2+(y2-y1)^2)',
      'sqrt((x1-x2)^2+(y1-y2)^2)',
      'sqrt((y2-y1)^2+(x2-x1)^2)',
      'sqrt((y1-y2)^2+(x1-x2)^2)',
    ],
    displayFormula: 'd = √((x₂ - x₁)² + (y₂ - y₁)²)',
    hints: [
      'იპოვე x და y კოორდინატების სხვაობების კვადრატების ჯამი.',
      'ჩასვი მთელი გამოსახულება sqrt(...) ფესვის ქვეშ.',
    ],
    explanation: 'წერტილებს შორის მანძილი გამომდინარეობს პითაგორას თეორემიდან საკოორდინატო ღერძებზე.',
    keypadSymbols: ['sqrt(', '(', 'x2', 'x1', 'y2', 'y1', '-', '+', '^2', ')'],
  },
  {
    id: 'power_derivative',
    order: 14,
    title: 'ფუნქციის წარმოებული',
    category: 'ანალიზი',
    prompt: 'ჩაწერე ხარისხოვანი ფუნქციის xⁿ წარმოებულის ზოგადი ფორმულა:',
    lhs: '(xⁿ)′ =',
    placeholder: 'მაგ: n * x^(n - 1)',
    acceptedAnswers: ['n*x^(n-1)', 'nx^(n-1)', 'n*(x^(n-1))'],
    displayFormula: '(xⁿ)′ = n · xⁿ⁻¹',
    hints: [
      'ხარისხის მაჩვენებელი n წინ გადმოდის თანამამრავლად.',
      'ახალი ხარისხი ერთით მცირდება: n - 1.',
    ],
    explanation: 'წარმოებულის ძირითადი წესი: ხარისხი გადმოდის კოეფიციენტად, ხოლო მაჩვენებელს აკლდება 1.',
    keypadSymbols: ['n', '*', 'x', '^', '(', '-', '1', ')'],
  },
];

export function normalizeFormulaInput(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√([a-z0-9]+)/g, 'sqrt($1)')
    .replace(/[·×⋅]/g, '*')
    .replace(/[−–—]/g, '-')
    .replace(/[÷:]/g, '/')
    .replace(/π/g, 'pi')
    .replace(/α/g, 'a')
    .replace(/β/g, 'b')
    .replace(/₀/g, '0')
    .replace(/₁/g, '1')
    .replace(/₂/g, '2')
    .replace(/₃/g, '3')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/ⁿ/g, '^n')
    .replace(/,/g, '.');
}

export function isFormulaAnswerCorrect(stage: FormulaStageDef, userInput: string): boolean {
  const normUser = normalizeFormulaInput(userInput);
  if (!normUser) return false;
  return stage.acceptedAnswers.some((ans) => normalizeFormulaInput(ans) === normUser);
}
