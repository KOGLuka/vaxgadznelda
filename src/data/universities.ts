import type {
  UniversityCatalogPatch,
  UniversityCurriculumYear,
  UniversityFaculty,
  UniversityInfo,
} from '../types';

export type { UniversityCurriculumYear, UniversityFaculty, UniversityInfo };

export const GEORGIAN_UNIVERSITIES: UniversityInfo[] = [
  {
    id: 'bsma',
    name: 'ბათუმის სახელმწიფო საზღვაო აკადემია (ბსსა)',
    shortName: 'ბსსა / BSMA',
    city: 'ბათუმი',
    type: 'სახელმწიფო',
    naecCode: '024',
    website: 'https://bsma.edu.ge',
    description:
      'საქართველოს წამყვანი საზღვაო-საინჟინრო და ბიზნესის უმაღლესი სასწავლებელი IMO სტანდარტებით, საწვრთნელი ბაზით და ნავსადგურის მართვის პროგრამებით.',
    faculties: [
      {
        id: 'bsma-navigation',
        name: 'საზღვაო ნავიგაცია (გემთწამყვანობა)',
        degree: 'ბაკალავრიატი',
        places: 240,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა (ინგლისური)'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა', 'გეოგრაფია'],
        notes: 'STCW კონვენციით აკრედიტებული პროგრამა; საზღვაო პრაქტიკა საერთაშორისო გემებზე.',
        curriculumYears: [
          { year: 1, subjects: ['უმაღლესი მათემატიკა', 'საინჟინრო ფიზიკა', 'საზღვაო ინგლისური I', 'საზღვაო საქმის შესავალი და STCW'] },
          { year: 2, subjects: ['ზღვაოსნობის საფუძვლები და კარტოგრაფია', 'გემის მოწყობილობა და თეორია', 'მეტეოროლოგია და ოკეანოგრაფია', 'COLREGs — შეჯახების თავიდან აცილება'] },
          { year: 3, subjects: ['ასტრონავიგაცია და ელექტრონული ნავიგაცია', 'ARPA და ECDIS სისტემები', 'ტვირთების გადაზიდვა და მდგრადობა', 'საზღვაო რადიოკავშირი (GMDSS)'] },
          { year: 4, subjects: ['სავახტო სამსახურის ორგანიზაცია (BRM)', 'საზღვაო სამართალი და MARPOL', 'ნაოსნობა რთულ პირობებში და მანევრირება', 'საბაკალავრო სადიპლომო პროექტი / პრაქტიკა'] },
        ],
      },
      {
        id: 'bsma-marine-eng',
        name: 'გემის მექანიკა (საზღვაო საინჟინრო)',
        degree: 'ბაკალავრიატი',
        places: 180,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა (ინგლისური)'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა', 'ქიმია'],
        notes: 'გემის ენერგეტიკული დანადგარები, ავტომატიკა და ძრავების ექსპლუატაცია.',
        curriculumYears: [
          { year: 1, subjects: ['საინჟინრო მათემატიკა', 'ფიზიკა და მასალათმცოდნეობა', 'ტექნიკური ხაზვა და CAD', 'საზღვაო ინგლისური'] },
          { year: 2, subjects: ['თერმოდინამიკა და ჰიდრავლიკა', 'მანქანათა ნაწილები', 'გემის დამხმარე მექანიზმები', 'ელექტროტექნიკა'] },
          { year: 3, subjects: ['გემის მთავარი დიზელის დანადგარები', 'გემის ქვაბები და სამაცივრო სისტემები', 'საზღვაო ავტომატიკა (ERM)', 'გარემოს დაცვა და MARPOL'] },
          { year: 4, subjects: ['ენერგეტიკული დანადგარების დიაგნოსტიკა და რემონტი', 'უსაფრთხოება და ხანძარსაწინააღმდეგო სისტემები', 'სანაოსნო პრაქტიკა', 'საბაკალავრო ნაშრომი'] },
        ],
      },
      {
        id: 'bsma-marine-elec',
        name: 'გემის ელექტრომექანიკა და ელექტროინჟინერია',
        degree: 'ბაკალავრიატი',
        places: 95,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა (ინგლისური)'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
        notes: 'ETO სერტიფიცირების საფუძველი, გემის ავტომატიზაცია და ელექტროსისტემები.',
        curriculumYears: [
          { year: 1, subjects: ['წრედების თეორია', 'უმაღლესი მათემატიკა', 'ფიზიკა (ელექტრომაგნეტიზმი)', 'ტექნიკური ინგლისური'] },
          { year: 2, subjects: ['ელექტრული მანქანები და ტრანსფორმატორები', 'ანალოგური და ციფრული ელექტრონიკა', 'მიკროკონტროლერები', 'საზღვაო უსაფრთხოება'] },
          { year: 3, subjects: ['გემის ელექტროენერგეტიკული სისტემები', 'საზღვაო ავტომატიზაცია და PLC', 'ნავიგაციისა და რადიოკავშირის აპარატურა', 'მაღალი ძაბვის სისტემები (HV)'] },
          { year: 4, subjects: ['ETO პრაქტიკული მოდული', 'გემის ავტომატური მართვის სისტემები', 'საზღვაო პრაქტიკა', 'საბაკალავრო პროექტი'] },
        ],
      },
      {
        id: 'bsma-port-management',
        name: 'ნავსადგურებისა და ტერმინალების ექსპლუატაცია / საინჟინრო მენეჯმენტი',
        degree: 'ბაკალავრიატი',
        places: 110,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა (ინგლისური)'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა', 'გეოგრაფია'],
      },
      {
        id: 'bsma-maritime-logistics',
        name: 'ბიზნესის ადმინისტრირება — საზღვაო გადაზიდვები და ლოგისტიკა',
        degree: 'ბაკალავრიატი',
        places: 160,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა (ინგლისური)'],
        electiveSubjects: ['მათემატიკა', 'ისტორია', 'გეოგრაფია', 'სამოქალაქო განათლება'],
      },
      {
        id: 'bsma-tourism-cruise',
        name: 'ტურიზმი და საკრუიზო მომსახურების მენეჯმენტი',
        degree: 'ბაკალავრიატი',
        places: 85,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა (ინგლისური)'],
        electiveSubjects: ['ისტორია', 'გეოგრაფია', 'მათემატიკა'],
      },
      {
        id: 'bsma-maritime-it',
        name: 'ინფორმაციული ტექნოლოგიები და საზღვაო კიბერუსაფრთხოება',
        degree: 'ბაკალავრიატი',
        places: 75,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა (ინგლისური)'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
    ],
  },
  {
    id: 'tsu',
    name: 'ივანე ჯავახიშვილის სახელობის თბილისის სახელმწიფო უნივერსიტეტი (თსუ)',
    shortName: 'თსუ / TSU',
    city: 'თბილისი',
    type: 'სახელმწიფო',
    naecCode: '001',
    website: 'https://tsu.ge',
    description: 'საქართველოს უძველესი კლასიკური კვლევითი უნივერსიტეტი 7 ფაკულტეტითა და ფართო საერთაშორისო გაცვლითი პროგრამებით.',
    faculties: [
      {
        id: 'tsu-law',
        name: 'იურიდიული ფაკულტეტი (სამართალმცოდნეობა)',
        degree: 'ბაკალავრიატი',
        places: 620,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'სამოქალაქო განათლება', 'მათემატიკა'],
      },
      {
        id: 'tsu-econ',
        name: 'ეკონომიკა და ბიზნესის ადმინისტრირება',
        degree: 'ბაკალავრიატი',
        places: 850,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ისტორია', 'გეოგრაფია'],
      },
      {
        id: 'tsu-cs',
        name: 'ზუსტ და საბუნებისმეტყველო მეცნიერებათა (კომპიუტერული მეცნიერება / მათემატიკა)',
        degree: 'ბაკალავრიატი',
        places: 580,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა', 'ქიმია', 'ბიოლოგია'],
      },
      {
        id: 'tsu-med',
        name: 'მედიცინის ფაკულტეტი',
        degree: 'ერთსაფეხურიანი',
        places: 240,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა', 'ბიოლოგია'],
        electiveSubjects: ['ქიმია', 'ფიზიკა', 'მათემატიკა'],
      },
      {
        id: 'tsu-socpol',
        name: 'სოციალურ და პოლიტიკურ მეცნიერებათა (საერთაშორისო ურთიერთობები / ფსიქოლოგია)',
        degree: 'ბაკალავრიატი',
        places: 640,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'გეოგრაფია', 'სამოქალაქო განათლება', 'მათემატიკა'],
      },
      {
        id: 'tsu-humanities',
        name: 'ჰუმანიტარულ მეცნიერებათა (ფილოლოგია, ისტორია, ფილოსოფია)',
        degree: 'ბაკალავრიატი',
        places: 780,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'ლიტერატურა'],
      },
    ],
  },
  {
    id: 'gtu',
    name: 'საქართველოს ტექნიკური უნივერსიტეტი (სტუ)',
    shortName: 'სტუ / GTU',
    city: 'თბილისი',
    type: 'სახელმწიფო',
    naecCode: '003',
    website: 'https://gtu.ge',
    description: 'საქართველოს უმსხვილესი საინჟინრო, არქიტექტურული და ინფორმატიკის უნივერსიტეტი.',
    faculties: [
      {
        id: 'gtu-informatics',
        name: 'ინფორმატიკა და მართვის სისტემები',
        degree: 'ბაკალავრიატი',
        places: 650,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
      {
        id: 'gtu-civil',
        name: 'სამშენებლო და არქიტექტურა',
        degree: 'ბაკალავრიატი',
        places: 520,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა', 'ხატვა (შემოქმედებითი ტური)'],
      },
      {
        id: 'gtu-energy',
        name: 'ენერგეტიკა და ტელეკომუნიკაცია',
        degree: 'ბაკალავრიატი',
        places: 380,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
      {
        id: 'gtu-transport',
        name: 'სატრანსპორტო სისტემები და მექანიკის ინჟინერია',
        degree: 'ბაკალავრიატი',
        places: 310,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
      {
        id: 'gtu-law-ir',
        name: 'სამართალი და საერთაშორისო ურთიერთობები',
        degree: 'ბაკალავრიატი',
        places: 410,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'სამოქალაქო განათლება', 'მათემატიკა'],
      },
    ],
  },
  {
    id: 'iliauni',
    name: 'ილიას სახელმწიფო უნივერსიტეტი (ილიაუნი)',
    shortName: 'ილიაუნი',
    city: 'თბილისი',
    type: 'სახელმწიფო',
    naecCode: '010',
    website: 'https://iliauni.edu.ge',
    description: 'ლიბერალური განათლებისა და ინტერდისციპლინური კვლევების უნივერსიტეტი.',
    faculties: [
      {
        id: 'ilia-arts-sci',
        name: 'მეცნიერებათა და ხელოვნების ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 1100,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'ლიტერატურა', 'სამოქალაქო განათლება', 'მათემატიკა'],
      },
      {
        id: 'ilia-tech',
        name: 'ბიზნესის, ტექნოლოგიისა და განათლების ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 920,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ისტორია', 'გეოგრაფია'],
      },
      {
        id: 'ilia-law',
        name: 'სამართლის სკოლა',
        degree: 'ბაკალავრიატი',
        places: 280,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'სამოქალაქო განათლება', 'მათემატიკა'],
      },
      {
        id: 'ilia-bio-eng',
        name: 'საბუნებისმეტყველო მეცნიერებები და მედიცინა / კომპიუტერული ინჟინერია',
        degree: 'ბაკალავრიატი',
        places: 430,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა', 'ბიოლოგია', 'ქიმია'],
      },
    ],
  },
  {
    id: 'bsu',
    name: 'ბათუმის შოთა რუსთაველის სახელმწიფო უნივერსიტეტი (ბსუ)',
    shortName: 'ბსუ / BSU',
    city: 'ბათუმი',
    type: 'სახელმწიფო',
    naecCode: '023',
    website: 'https://bsu.edu.ge',
    description: 'აჭარის რეგიონის მთავარი მრავალპროფილური სახელმწიფო უნივერსიტეტი.',
    faculties: [
      {
        id: 'bsu-exact-it',
        name: 'ზუსტ მეცნიერებათა და განათლების (კომპიუტერული მეცნიერებები / მათემატიკა)',
        degree: 'ბაკალავრიატი',
        places: 240,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
      {
        id: 'bsu-law-soc',
        name: 'იურიდიული და სოციალურ მეცნიერებათა ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 260,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'სამოქალაქო განათლება', 'გეოგრაფია'],
      },
      {
        id: 'bsu-econ-bus',
        name: 'ეკონომიკისა და ბიზნესის / ტურიზმის ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 340,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ისტორია', 'გეოგრაფია'],
      },
      {
        id: 'bsu-med',
        name: 'საბუნებისმეტყველო მეცნიერებათა და ჯანდაცვის (მედიცინა)',
        degree: 'ერთსაფეხურიანი',
        places: 140,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა', 'ბიოლოგია'],
        electiveSubjects: ['ქიმია', 'ფიზიკა', 'მათემატიკა'],
      },
    ],
  },
  {
    id: 'tsmu',
    name: 'თბილისის სახელმწიფო სამედიცინო უნივერსიტეტი (თსსუ)',
    shortName: 'თსსუ / TSMU',
    city: 'თბილისი',
    type: 'სახელმწიფო',
    naecCode: '002',
    website: 'https://tsmu.edu',
    description: 'სამედიცინო განათლების წამყვანი ცენტრი მედიცინის, სტომატოლოგიის, ფარმაციისა და რეაბილიტაციის პროგრამებით.',
    faculties: [
      {
        id: 'tsmu-medicine',
        name: 'მედიცინის ფაკულტეტი (დიპლომირებული მედიკოსი)',
        degree: 'ერთსაფეხურიანი',
        places: 480,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა', 'ბიოლოგია'],
        electiveSubjects: ['ქიმია', 'ფიზიკა', 'მათემატიკა'],
      },
      {
        id: 'tsmu-stomatology',
        name: 'სტომატოლოგიის ფაკულტეტი',
        degree: 'ერთსაფეხურიანი',
        places: 180,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა', 'ბიოლოგია'],
        electiveSubjects: ['ქიმია', 'ფიზიკა', 'მათემატიკა'],
      },
      {
        id: 'tsmu-pharmacy',
        name: 'ფარმაციის ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 160,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ქიმია', 'ბიოლოგია', 'მათემატიკა'],
      },
      {
        id: 'tsmu-public-health',
        name: 'საზოგადოებრივი ჯანდაცვა და ფიზიკური მედიცინა/რეაბილიტაცია',
        degree: 'ბაკალავრიატი',
        places: 190,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ბიოლოგია', 'ქიმია', 'მათემატიკა'],
      },
    ],
  },
  {
    id: 'atsu',
    name: 'აკაკი წერეთლის სახელმწიფო უნივერსიტეტი (აწსუ)',
    shortName: 'აწსუ / ATSU',
    city: 'ქუთაისი',
    type: 'სახელმწიფო',
    naecCode: '021',
    description: 'იმერეთის მთავარი მრავალპროფილური სახელმწიფო უნივერსიტეტი.',
    faculties: [
      {
        id: 'atsu-exact',
        name: 'ზუსტ და საბუნებისმეტყველო მეცნიერებათა (IT, მათემატიკა)',
        degree: 'ბაკალავრიატი',
        places: 290,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა', 'ქიმია', 'ბიოლოგია'],
      },
      {
        id: 'atsu-bus-law',
        name: 'ბიზნესის, სამართლისა და სოციალურ მეცნიერებათა',
        degree: 'ბაკალავრიატი',
        places: 380,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ისტორია', 'გეოგრაფია', 'სამოქალაქო განათლება'],
      },
      {
        id: 'atsu-med',
        name: 'მედიცინის ფაკულტეტი',
        degree: 'ერთსაფეხურიანი',
        places: 120,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა', 'ბიოლოგია'],
        electiveSubjects: ['ქიმია', 'ფიზიკა'],
      },
    ],
  },
  {
    id: 'kiu',
    name: 'ქუთაისის საერთაშორისო უნივერსიტეტი (KIU)',
    shortName: 'KIU',
    city: 'ქუთაისი',
    type: 'სახელმწიფო',
    naecCode: '198',
    website: 'https://kiu.edu.ge',
    description: 'ინგლისურენოვანი STEM და მენეჯმენტის პროგრამები მიუნხენის ტექნიკურ უნივერსიტეტთან (TUM) თანამშრომლობით.',
    faculties: [
      {
        id: 'kiu-cs',
        name: 'კომპიუტერული მეცნიერება (ინგლისურენოვანი)',
        degree: 'ბაკალავრიატი',
        places: 250,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა', 'მათემატიკა'],
        electiveSubjects: [],
      },
      {
        id: 'kiu-math',
        name: 'მათემატიკა და გამოყენებები (ინგლისურენოვანი)',
        degree: 'ბაკალავრიატი',
        places: 120,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა', 'მათემატიკა'],
        electiveSubjects: [],
      },
      {
        id: 'kiu-management',
        name: 'მენეჯმენტი (ინგლისურენოვანი)',
        degree: 'ბაკალავრიატი',
        places: 180,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა', 'მათემატიკა'],
        electiveSubjects: [],
      },
    ],
  },
  {
    id: 'freeuni',
    name: 'თბილისის თავისუფალი უნივერსიტეტი (FreeUni)',
    shortName: 'თავისუფალი / FreeUni',
    city: 'თბილისი',
    type: 'კერძო',
    naecCode: '036',
    website: 'https://freeuni.edu.ge',
    description: 'მაღალი კონკურსის მქონე კერძო უნივერსიტეტი MACS, ESM, სამართლისა და საერთაშორისო ურთიერთობების სკოლებით.',
    faculties: [
      {
        id: 'free-macs-cs',
        name: 'მათემატიკისა და კომპიუტერული მეცნიერებების სკოლა (MACS)',
        degree: 'ბაკალავრიატი',
        places: 200,
        tuitionGel: 8950,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
      {
        id: 'free-esm',
        name: 'ბიზნესის სკოლა (ESM)',
        degree: 'ბაკალავრიატი',
        places: 220,
        tuitionGel: 8950,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ისტორია'],
      },
      {
        id: 'free-law',
        name: 'სამართლის სკოლა',
        degree: 'ბაკალავრიატი',
        places: 120,
        tuitionGel: 7950,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'სამოქალაქო განათლება', 'მათემატიკა'],
      },
      {
        id: 'free-ir',
        name: 'საერთაშორისო ურთიერთობების სკოლა (აზია-აფრიკის ინსტიტუტი)',
        degree: 'ბაკალავრიატი',
        places: 110,
        tuitionGel: 7950,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'გეოგრაფია'],
      },
    ],
  },
  {
    id: 'agruni',
    name: 'საქართველოს აგრარული უნივერსიტეტი',
    shortName: 'აგრარული / AgrUni',
    city: 'თბილისი',
    type: 'კერძო',
    naecCode: '029',
    description: 'საბუნებისმეტყველო, სასურსათო ტექნოლოგიების, ბიოინჟინერიისა და აგრონომიის წამყვანი კვლევითი უნივერსიტეტი.',
    faculties: [
      {
        id: 'agruni-eng',
        name: 'საინჟინრო-ტექნოლოგიური და ინფორმატიკის სკოლა',
        degree: 'ბაკალავრიატი',
        places: 210,
        tuitionGel: 4950,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა', 'ქიმია'],
      },
      {
        id: 'agruni-bio',
        name: 'აგრარულ და საბუნებისმეტყველო მეცნიერებათა (ბიოლოგია / ვეტერინარია / მევენახეობა)',
        degree: 'ბაკალავრიატი',
        places: 240,
        tuitionGel: 3950,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ბიოლოგია', 'ქიმია', 'მათემატიკა'],
      },
    ],
  },
  {
    id: 'btu',
    name: 'ბიზნესისა და ტექნოლოგიების უნივერსიტეტი (BTU)',
    shortName: 'BTU',
    city: 'თბილისი',
    type: 'კერძო',
    naecCode: '195',
    website: 'https://btu.edu.ge',
    description: 'ტექნოლოგიებზე, მეწარმეობასა და ციფრულ ბიზნესზე ორიენტირებული ინოვაციური უნივერსიტეტი.',
    faculties: [
      {
        id: 'btu-it',
        name: 'ინფორმაციული ტექნოლოგიები და AI/კიბერუსაფრთხოება',
        degree: 'ბაკალავრიატი',
        places: 480,
        tuitionGel: 2950,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
      {
        id: 'btu-bus-mng',
        name: 'ბიზნესის ადმინისტრირება — მენეჯმენტი და ფინანსები',
        degree: 'ბაკალავრიატი',
        places: 420,
        tuitionGel: 2950,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['მათემატიკა', 'ისტორია'],
      },
      {
        id: 'btu-digital-mkt',
        name: 'ციფრული მარკეტინგი და ბიზნეს-ანალიტიკა',
        degree: 'ბაკალავრიატი',
        places: 240,
        tuitionGel: 2950,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['მათემატიკა', 'ისტორია', 'გეოგრაფია'],
      },
    ],
  },
  {
    id: 'cu',
    name: 'კავკასიის უნივერსიტეტი (CU)',
    shortName: 'კავკასიის / CU',
    city: 'თბილისი',
    type: 'კერძო',
    naecCode: '064',
    website: 'https://cu.edu.ge',
    description: 'მრავალსკოლიანი უნივერსიტეტი ბიზნესის, სამართლის, ტექნოლოგიების, მედიისა და მედიცინის პროგრამებით.',
    faculties: [
      {
        id: 'cu-csb',
        name: 'კავკასიის ბიზნესის სკოლა (CSB)',
        degree: 'ბაკალავრიატი',
        places: 380,
        tuitionGel: 6990,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['მათემატიკა', 'ისტორია'],
      },
      {
        id: 'cu-csl',
        name: 'კავკასიის სამართლის სკოლა (CSL)',
        degree: 'ბაკალავრიატი',
        places: 240,
        tuitionGel: 5990,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['ისტორია', 'სამოქალაქო განათლება'],
      },
      {
        id: 'cu-cst',
        name: 'კავკასიის ტექნოლოგიების სკოლა (კომპიუტერული მეცნიერება / არქიტექტურა)',
        degree: 'ბაკალავრიატი',
        places: 260,
        tuitionGel: 5990,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
      {
        id: 'cu-csg',
        name: 'სახელმწიფო მართვისა და მედიის სკოლა',
        degree: 'ბაკალავრიატი',
        places: 170,
        tuitionGel: 4990,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['ისტორია', 'გეოგრაფია', 'სამოქალაქო განათლება'],
      },
    ],
  },
  {
    id: 'ug',
    name: 'საქართველოს უნივერსიტეტი (UG)',
    shortName: 'UG',
    city: 'თბილისი',
    type: 'კერძო',
    naecCode: '032',
    website: 'https://ug.edu.ge',
    description: 'ფართოპროფილიანი კერძო უნივერსიტეტი 7 სკოლითა და ძლიერი IT, ბიზნესისა და სამართლის პროგრამებით.',
    faculties: [
      {
        id: 'ug-it',
        name: 'მეცნიერებისა და ტექნოლოგიების სკოლა (IT / ინჟინერია)',
        degree: 'ბაკალავრიატი',
        places: 410,
        tuitionGel: 3250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
      {
        id: 'ug-bus',
        name: 'ბიზნესისა და ადმინისტრაციულ მეცნიერებათა სკოლა',
        degree: 'ბაკალავრიატი',
        places: 430,
        tuitionGel: 3250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ისტორია', 'გეოგრაფია'],
      },
      {
        id: 'ug-law',
        name: 'სამართლის სკოლა',
        degree: 'ბაკალავრიატი',
        places: 310,
        tuitionGel: 3250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'სამოქალაქო განათლება'],
      },
      {
        id: 'ug-health',
        name: 'ჯანმრთელობის მეცნიერებათა სკოლა (მედიცინა / საექთნო)',
        degree: 'ბაკალავრიატი',
        places: 180,
        tuitionGel: 3500,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ბიოლოგია', 'ქიმია'],
      },
    ],
  },
  {
    id: 'gipa',
    name: 'საქართველოს საზოგადოებრივ საქმეთა ინსტიტუტი (GIPA)',
    shortName: 'GIPA',
    city: 'თბილისი',
    type: 'კერძო',
    naecCode: '066',
    description: 'საჯარო მმართველობის, ჟურნალისტიკის, საერთაშორისო პოლიტიკისა და ციფრული მედიის სპეციალიზებული უნივერსიტეტი.',
    faculties: [
      {
        id: 'gipa-ir-gov',
        name: 'საერთაშორისო ურთიერთობები და საჯარო მმართველობა',
        degree: 'ბაკალავრიატი',
        places: 140,
        tuitionGel: 4900,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['ისტორია', 'სამოქალაქო განათლება', 'გეოგრაფია'],
      },
      {
        id: 'gipa-media',
        name: 'ციფრული მედია, ჟურნალისტიკა და კომუნიკაცია',
        degree: 'ბაკალავრიატი',
        places: 130,
        tuitionGel: 4900,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['ისტორია', 'ლიტერატურა'],
      },
      {
        id: 'gipa-law-econ',
        name: 'სამართალი და ბიზნესის ადმინისტრირება',
        degree: 'ბაკალავრიატი',
        places: 150,
        tuitionGel: 4900,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['მათემატიკა', 'ისტორია', 'სამოქალაქო განათლება'],
      },
    ],
  },
  {
    id: 'ssu-aviation',
    name: 'საქართველოს საავიაციო უნივერსიტეტი',
    shortName: 'საავიაციო უნივერსიტეტი',
    city: 'თბილისი',
    type: 'კერძო',
    naecCode: '088',
    description: 'პილოტაჟის, საჰაერო ხომალდების ტექნიკური მომსახურებისა და საავიაციო მენეჯმენტის სპეციალიზებული უნივერსიტეტი.',
    faculties: [
      {
        id: 'av-pilot',
        name: 'საფრენოსნო ფაკულტეტი (კომერციული პილოტი)',
        degree: 'ბაკალავრიატი',
        places: 65,
        tuitionGel: 8500,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
      {
        id: 'av-eng',
        name: 'საინჟინრო ფაკულტეტი (საჰაერო ხომალდებისა და ავიონიკის ექსპლუატაცია)',
        degree: 'ბაკალავრიატი',
        places: 140,
        tuitionGel: 3500,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
      {
        id: 'av-bus',
        name: 'ბიზნესის ადმინისტრირება საჰაერო ტრანსპორტში',
        degree: 'ბაკალავრიატი',
        places: 95,
        tuitionGel: 2950,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'ინგლისური ენა'],
        electiveSubjects: ['მათემატიკა', 'გეოგრაფია', 'ისტორია'],
      },
    ],
  },
  {
    id: 'sokhumi',
    name: 'სოხუმის სახელმწიფო უნივერსიტეტი (სსუ)',
    shortName: 'სსუ / Sokhumi',
    city: 'თბილისი',
    type: 'სახელმწიფო',
    naecCode: '025',
    description: 'მრავალპროფილური სახელმწიფო უნივერსიტეტი თბილისში.',
    faculties: [
      {
        id: 'sokhumi-law',
        name: 'სამართლისა და დიპლომატიის ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 210,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'სამოქალაქო განათლება'],
      },
      {
        id: 'sokhumi-math-cs',
        name: 'მათემატიკისა და კომპიუტერულ მეცნიერებათა ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 150,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ფიზიკა'],
      },
      {
        id: 'sokhumi-bus',
        name: 'ბიზნესისა და სოციალურ მეცნიერებათა ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 220,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ისტორია', 'გეოგრაფია'],
      },
    ],
  },
  {
    id: 'tesau',
    name: 'იაკობ გოგებაშვილის სახელობის თელავის სახელმწიფო უნივერსიტეტი',
    shortName: 'თესაუ',
    city: 'თელავი',
    type: 'სახელმწიფო',
    naecCode: '022',
    description: 'კახეთის რეგიონის მთავარი სახელმწიფო უმაღლესი სასწავლებელი.',
    faculties: [
      {
        id: 'tesau-agr',
        name: 'აგრარულ, საბუნებისმეტყველო მეცნიერებათა და ტექნოლოგიების ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 160,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ბიოლოგია', 'ქიმია', 'მათემატიკა'],
      },
      {
        id: 'tesau-soc-law',
        name: 'სოციალურ მეცნიერებათა, ბიზნესისა და სამართლის ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 185,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'მათემატიკა', 'სამოქალაქო განათლება'],
      },
      {
        id: 'tesau-hum',
        name: 'ჰუმანიტარულ და განათლების მეცნიერებათა ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 175,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'ლიტერატურა'],
      },
    ],
  },
  {
    id: 'gorisu',
    name: 'გორის სახელმწიფო უნივერსიტეტი',
    shortName: 'გსუ',
    city: 'გორი',
    type: 'სახელმწიფო',
    naecCode: '026',
    description: 'შიდა ქართლის რეგიონული სახელმწიფო უნივერსიტეტი.',
    faculties: [
      {
        id: 'gorisu-soc',
        name: 'სოციალურ მეცნიერებათა, ბიზნესისა და სამართალმცოდნეობის ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 240,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'მათემატიკა', 'სამოქალაქო განათლება'],
      },
      {
        id: 'gorisu-edu',
        name: 'განათლების, ზუსტ და საბუნებისმეტყველო მეცნიერებათა ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 190,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ბიოლოგია', 'გეოგრაფია'],
      },
    ],
  },
  {
    id: 'sjsu',
    name: 'სამცხე-ჯავახეთის სახელმწიფო უნივერსიტეტი',
    shortName: 'სჯსუ',
    city: 'ახალციხე',
    type: 'სახელმწიფო',
    naecCode: '027',
    description: 'სამცხე-ჯავახეთის რეგიონული უნივერსიტეტი განათლების, ბიზნესის, აგრარული და სამართლის მიმართულებებით.',
    faculties: [
      {
        id: 'sjsu-bus-law',
        name: 'იურიდიული და ბიზნესის ადმინისტრირების ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 170,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['ისტორია', 'მათემატიკა', 'გეოგრაფია'],
      },
      {
        id: 'sjsu-eng-agr',
        name: 'ინჟინერიის, აგრარულ და საბუნებისმეტყველო მეცნიერებათა ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 140,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა'],
        electiveSubjects: ['მათემატიკა', 'ბიოლოგია', 'ქიმია'],
      },
    ],
  },
  {
    id: 'tssa',
    name: 'აპოლონ ქუთათელაძის სახელობის თბილისის სახელმწიფო სამხატვრო აკადემია',
    shortName: 'სამხატვრო აკადემია',
    city: 'თბილისი',
    type: 'სახელმწიფო',
    naecCode: '015',
    description: 'სახვითი ხელოვნების, დიზაინის, არქიტექტურისა და რესტავრაციის სახელმწიფო აკადემია.',
    faculties: [
      {
        id: 'tssa-design',
        name: 'დიზაინისა და მედიახელოვნების ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 160,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა', 'შემოქმედებითი ტური (ხატვა/კომპოზიცია)'],
        electiveSubjects: ['ისტორია', 'ლიტერატურა'],
      },
      {
        id: 'tssa-arch',
        name: 'არქიტექტურის ფაკულტეტი',
        degree: 'ბაკალავრიატი',
        places: 90,
        tuitionGel: 2250,
        mandatorySubjects: ['ქართული ენა და ლიტერატურა', 'უცხო ენა', 'შემოქმედებითი ტური (ხაზვა/ხატვა)'],
        electiveSubjects: ['მათემატიკა', 'ისტორია'],
      },
    ],
  },
];

export function buildDefaultCurriculumForFaculty(
  faculty: Pick<UniversityFaculty, 'name' | 'id' | 'mandatorySubjects' | 'electiveSubjects'>
): UniversityCurriculumYear[] {
  const n = `${faculty.name} ${faculty.id}`.toLowerCase();

  if (/ნავიგაც|გემთწამყვან|საზღვაო|მექანიკ|ელექტრო/.test(n)) {
    return [
      { year: 1, subjects: ['უმაღლესი მათემატიკა', 'გამოყენებითი ფიზიკა', 'საზღვაო ინგლისური I', 'საზღვაო უსაფრთხოება (STCW)'] },
      { year: 2, subjects: ['გემის კონსტრუქცია და მდგრადობა', 'სანავიგაციო/საინჟინრო სისტემები', 'მეტეოროლოგია', 'ტექნიკური ინგლისური II'] },
      { year: 3, subjects: ['ელექტრონული სისტემები და ავტომატიკა', 'მართვის პროფილური პრაქტიკა', 'საერთაშორისო კონვენციები (IMO)', 'სავახტო მომზადება'] },
      { year: 4, subjects: ['საზღვაო სამართალი და მენეჯმენტი', 'რესურსების მართვა (BRM/ERM)', 'გემზე საწარმოო პრაქტიკა', 'საბაკალავრო სადიპლომო პროექტი'] },
    ];
  }
  if (/კომპიუტერ|ინფორმატ|კიბერ|პროგრამ|მონაცემ|ტექნოლოგ|მათემატიკ/.test(n)) {
    return [
      { year: 1, subjects: ['დაპროგრამების საფუძვლები (C++/Python)', 'დისკრეტული მათემატიკა', 'კალკულუსი და წრფივი ალგებრა', 'კომპიუტერის არქიტექტურა'] },
      { year: 2, subjects: ['მონაცემთა სტრუქტურები და ალგორითმები', 'ობიექტზე ორიენტირებული პროგრამირება', 'მონაცემთა ბაზები (SQL)', 'ოპერაციული სისტემები'] },
      { year: 3, subjects: ['ვებ და მობილური აპლიკაციები', 'კომპიუტერული ქსელები და კიბერუსაფრთხოება', 'პროგრამული ინჟინერია', 'ხელოვნური ინტელექტის საფუძვლები'] },
      { year: 4, subjects: ['განაწილებული სისტემები და Cloud', 'IT პროექტების მართვა', 'საწარმოო სტაჟირება', 'საბაკალავრო კვლევითი პროექტი'] },
    ];
  }
  if (/მედიც|სტომატ|ფარმაც|ჯანდაც/.test(n)) {
    return [
      { year: 1, subjects: ['ადამიანის ანატომია', 'ჰისტოლოგია და ემბრიოლოგია', 'სამედიცინო ბიოლოგია და გენეტიკა', 'ბიოქიმია'] },
      { year: 2, subjects: ['ადამიანის ფიზიოლოგია', 'მიკრობიოლოგია და იმუნოლოგია', 'პათოლოგიური ანატომია', 'სამედიცინო ეთიკა'] },
      { year: 3, subjects: ['ფარმაკოლოგია', 'პროპედევტიკა და კლინიკური უნარები', 'შინაგანი დაავადებები I', 'ქირურგიის საფუძვლები'] },
      { year: 4, subjects: ['კლინიკური მედიცინა და დიაგნოსტიკა', 'პედიატრია და ნევროლოგია', 'გადაუდებელი დახმარება', 'კლინიკური პრაქტიკა / ინტერნატურა'] },
    ];
  }
  if (/სამართ|იურიდ/.test(n)) {
    return [
      { year: 1, subjects: ['სამართლის თეორია და სახელმწიფო', 'რომის სამართლის საფუძვლები', 'საქართველოს კონსტიტუციური სამართალი', 'აკადემიური წერა იურისტებისთვის'] },
      { year: 2, subjects: ['სამოქალაქო სამართალი (ზოგადი და სანივთო)', 'სისხლის სამართლის ზოგადი ნაწილი', 'ადმინისტრაციული სამართალი', 'ადამიანის უფლებათა სამართალი'] },
      { year: 3, subjects: ['ვალდებულებითი და საკორპორაციო სამართალი', 'სისხლის და სამოქალაქო პროცესი', 'შრომისა და საგადასახადო სამართალი', 'საერთაშორისო საჯარო სამართალი'] },
      { year: 4, subjects: ['კერძო საერთაშორისო და ევროპული სამართალი', 'იურიდიული კლინიკა და იმიტირებული პროცესები', 'სასამართლო პრაქტიკა', 'საბაკალავრო ნაშრომი'] },
    ];
  }
  if (/ბიზნეს|ეკონომ|მენეჯმენტ|ფინანს|ლოგისტიკ|ტურიზმ/.test(n)) {
    return [
      { year: 1, subjects: ['მიკროეკონომიკის პრინციპები', 'ბიზნესის საფუძვლები', 'უმაღლესი მათემატიკა ეკონომისტებისთვის', 'ბიზნეს კომუნიკაციები'] },
      { year: 2, subjects: ['მაკროეკონომიკა', 'ფინანსური აღრიცხვა და აუდიტი', 'მარკეტინგის მენეჯმენტი', 'ბიზნეს სტატისტიკა'] },
      { year: 3, subjects: ['კორპორაციული ფინანსები', 'ოპერაციებისა და მიწოდების ჯაჭვის მართვა', 'საერთაშორისო ბიზნესი', 'ბიზნეს სამართალი'] },
      { year: 4, subjects: ['სტრატეგიული მენეჯმენტი', 'მეწარმეობა და პროექტების შეფასება', 'კომპანიაში სტაჟირება', 'საბაკალავრო ბიზნეს გეგმა'] },
    ];
  }
  if (/არქიტექტ|დიზაინ|სამხატვრ|ინჟინ|მშენებ/.test(n)) {
    return [
      { year: 1, subjects: ['საინჟინრო/არქიტექტურული გრაფიკა', 'მასალათმცოდნეობა და კომპოზიცია', 'მათემატიკა და გეომეტრია', 'ხელოვნების ისტორია'] },
      { year: 2, subjects: ['კონსტრუქციების თეორია', 'AutoCAD / Revit / 3D მოდელირება', 'გამოყენებითი მექანიკა', 'პროექტირების საფუძვლები'] },
      { year: 3, subjects: ['არქიტექტურულ-საინჟინრო დაპროექტება', 'სამშენებლო ტექნოლოგიები და სტანდარტები', 'ეკოლოგიური და ურბანული დაგეგმარება', 'ციფრული პროტოტიპირება'] },
      { year: 4, subjects: ['კომპლექსური სადიპლომო პროექტირება', 'პროექტების მართვა და ხარჯთაღრიცხვა', 'სტუდიური/საწარმოო პრაქტიკა', 'საბაკალავრო პორტფოლიო'] },
    ];
  }

  // General Humanities / Social Sciences / Natural Sciences fallback
  const prof = [...faculty.mandatorySubjects, ...faculty.electiveSubjects].slice(0, 2).join(', ');
  return [
    { year: 1, subjects: ['დარგის შესავალი და აკადემიური წერა', 'უცხო ენა (პროფილური I)', `საბაზისო მოდული (${prof || 'პროფილური საგანი'})`, 'კვლევის საწყისები'] },
    { year: 2, subjects: ['თეორიული საფუძვლები I', 'ანალიტიკური მეთოდები და სტატისტიკა', 'უცხო ენა II', 'არჩევითი პროფილური სემინარი'] },
    { year: 3, subjects: ['სპეციალიზაციის კურსები II', 'კვლევის მეთოდოლოგია და პრაქტიკუმი', 'თანამედროვე ტენდენციები დარგში', 'სემინარული კვლევა'] },
    { year: 4, subjects: ['გაღრმავებული პროფილური მოდული', 'პროფესიული სტაჟირება / პრაქტიკა', 'აკადემიური კოლოკვიუმი', 'საბაკალავრო სადიპლომო ნაშრომი'] },
  ];
}

export function getFacultyCurriculumYears(faculty: UniversityFaculty): UniversityCurriculumYear[] {
  if (Array.isArray(faculty.curriculumYears) && faculty.curriculumYears.length > 0) {
    return ([1, 2, 3, 4] as const).map((y) => {
      const found = faculty.curriculumYears!.find((item) => item.year === y);
      return found ? found : { year: y, subjects: [] };
    });
  }
  return buildDefaultCurriculumForFaculty(faculty);
}

export function getEffectiveUniversities(catalog?: UniversityCatalogPatch | null): UniversityInfo[] {
  const deletedSet = new Set(catalog?.deletedIds || []);
  const overrides = catalog?.overrides || {};
  const custom = Array.isArray(catalog?.custom) ? catalog.custom : [];

  const mergedBuiltins = GEORGIAN_UNIVERSITIES.filter((u) => !deletedSet.has(u.id)).map(
    (u) => overrides[u.id] || u
  );
  const customFiltered = custom.filter((u) => !deletedSet.has(u.id));
  return [...mergedBuiltins, ...customFiltered];
}

export function findUniversityAndFaculty(
  universityId?: string,
  facultyId?: string,
  catalog?: UniversityCatalogPatch | null
): { university: UniversityInfo | null; faculty: UniversityFaculty | null } {
  if (!universityId) return { university: null, faculty: null };
  const all = getEffectiveUniversities(catalog);
  const uni = all.find((u) => u.id === universityId) || null;
  if (!uni) return { university: null, faculty: null };
  const fac = facultyId ? uni.faculties.find((f) => f.id === facultyId) || null : null;
  return { university: uni, faculty: fac };
}

export function getAllRequiredSubjectsList(catalog?: UniversityCatalogPatch | null): string[] {
  const set = new Set<string>();
  const all = getEffectiveUniversities(catalog);
  for (const u of all) {
    for (const f of u.faculties) {
      f.mandatorySubjects.forEach((s) => set.add(s));
      f.electiveSubjects.forEach((s) => set.add(s));
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'ka'));
}
