export type Language = 'si' | 'ta' | 'en';

export type ThemeMode = 'light' | 'dark';

export type ProjectStatus = 'Pending' | 'In Progress' | 'Completed' | 'On Hold';

export type AcquisitionStageCode =
  | '01_APPLICATION'
  | '02_MINISTRY_APPROVAL'
  | '03_SECTION_2'
  | '04_ADVANCE_TRACING'
  | '05_SECTION_4'
  | '06_OBJECTION_INQUIRY'
  | '07_SECTION_5'
  | '08_SECTION_6_SURVEY'
  | '09_SECTION_7'
  | '10_SECTION_8'
  | '11_SECTION_9'
  | '12_SECTION_10'
  | '13_VALUATION'
  | '14_SECTION_17_AWARD'
  | '15_COMPENSATION'
  | '16_SECTION_38'
  | '16A_SECTION_38A_PROVISO'
  | '17_HANDOVER';

export interface StageDefinition {
  code: AcquisitionStageCode;
  stepNo: string;
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  labelEn: string;
  labelSi: string;
  labelTa: string;
  responsibleEn: string;
  responsibleSi: string;
  responsibleTa: string;
  defaultAllowedDays: number;
  legalNoteEn: string;
  legalNoteSi: string;
  legalNoteTa: string;
}

export const ACQUISITION_STAGES: StageDefinition[] = [
  {
    code: '01_APPLICATION',
    stepNo: '01',
    phase: 1,
    labelEn: 'Acquisition Request (B1/B2/B3)',
    labelSi: 'අත්පත් කර ගැනීමේ ඉල්ලීම',
    labelTa: 'காணி சுவீகரிப்பு விண்ணப்பம் (B1/B2/B3)',
    responsibleEn: 'Requesting Institution',
    responsibleSi: 'ව්‍යාපෘති ආයතනය',
    responsibleTa: 'கோரும் நிறுவனம்',
    defaultAllowedDays: 14,
    legalNoteEn: 'Form B1 (Ministries/Depts), B2 (Corporations/Boards), or B3 (Local Authorities).',
    legalNoteSi: 'B1, B2 හෝ B3 ආකෘති මඟින් ඉල්ලීම ඉදිරිපත් කිරීම.',
    legalNoteTa: 'படிவம் B1 (அமைச்சுகள்), B2 (கூட்டுத்தாபனங்கள்) அல்லது B3 (உள்ளூராட்சி) மூலம் சமர்ப்பித்தல்.',
  },
  {
    code: '02_MINISTRY_APPROVAL',
    stepNo: '02',
    phase: 1,
    labelEn: 'Ministry Preliminary Approval',
    labelSi: 'අමාත්‍යාංශ මූලික අනුමැතිය',
    labelTa: 'அமைச்சின் ஆரம்ப அனுமதி',
    responsibleEn: 'Ministry of Lands',
    responsibleSi: 'ඉඩම් අමාත්‍යාංශය',
    responsibleTa: 'காணி அமைச்சு',
    defaultAllowedDays: 21,
    legalNoteEn: 'Initial review of public purpose and site necessity.',
    legalNoteSi: 'පොදු කාර්යයක් සඳහා අවශ්‍යතාව පරීක්ෂා කර අනුමත කිරීම.',
    legalNoteTa: 'பொது நோக்கம் மற்றும் காணித் தேவையை ஆரம்பத்தில் ஆய்வு செய்து அனுமதித்தல்.',
  },
  {
    code: '03_SECTION_2',
    stepNo: '03',
    phase: 2,
    labelEn: 'Section 2 Notice',
    labelSi: '2 වන වගන්තිය – මූලික පරීක්ෂණ',
    labelTa: 'பிரிவு 2 அறிவிப்பு – ஆரம்ப ஆய்வு',
    responsibleEn: 'Divisional Secretary',
    responsibleSi: 'ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'பிரதேச செயலாளர்',
    defaultAllowedDays: 14,
    legalNoteEn: 'Public notice authorizing entry for preliminary inspection and boundaries.',
    legalNoteSi: 'මූලික පරීක්ෂණ සඳහා ප්‍රසිද්ධ දැන්වීම් ප්‍රදර්ශනය කිරීම.',
    legalNoteTa: 'ஆரம்ப ஆய்வு மற்றும் எல்லை சரிபார்ப்புக்காக பொது அறிவிப்பு வெளியிடல்.',
  },
  {
    code: '04_ADVANCE_TRACING',
    stepNo: '04',
    phase: 2,
    labelEn: 'Advance Tracing',
    labelSi: 'ප්‍රගමන අනුරේඛනය (Advance Tracing)',
    labelTa: 'முன்னோடி வரைபடம் (Advance Tracing)',
    responsibleEn: 'Survey Department',
    responsibleSi: 'මිනින්දෝරු දෙපාර්තමේන්තුව',
    responsibleTa: 'நில அளவைத் திணைக்களம்',
    defaultAllowedDays: 30,
    legalNoteEn: 'Preliminary survey sketch identifying proposed land extent.',
    legalNoteSi: 'මූලික මිනුම් සටහන සකස් කිරීම.',
    legalNoteTa: 'சுவீகரிக்கப்படவுள்ள காணி அளவை அடையாளப்படுத்தும் ஆரம்ப அளவைப் படம்.',
  },
  {
    code: '05_SECTION_4',
    stepNo: '05',
    phase: 3,
    labelEn: 'Section 4 Notice (Objections)',
    labelSi: '4 වන වගන්තිය – විරෝධතා කැඳවීම',
    labelTa: 'பிரிவு 4 அறிவிப்பு – ஆட்சேபனைகள்',
    responsibleEn: 'Divisional Secretary / Ministry',
    responsibleSi: 'ප්‍රාදේශීය ලේකම් / අමාත්‍යාංශය',
    responsibleTa: 'பிரதேச செயலாளர் / அமைச்சு',
    defaultAllowedDays: 14,
    legalNoteEn: 'Trilingual notice allowing not less than 14 days for written objections.',
    legalNoteSi: 'දින 14කට නොඅඩු කාලසීමාවක් තුළ විරෝධතා ඉදිරිපත් කිරීමට දැන්වීම.',
    legalNoteTa: 'எழுத்துமூல ஆட்சேபனைகளுக்கு 14 நாட்களுக்குக் குறையாத கால அவகாசம் வழங்கும் மும்மொழி அறிவிப்பு.',
  },
  {
    code: '06_OBJECTION_INQUIRY',
    stepNo: '06',
    phase: 3,
    labelEn: 'Objection Inquiry',
    labelSi: 'විරෝධතා විභාග කිරීම',
    labelTa: 'ஆட்சேபனை விசாரணை',
    responsibleEn: 'Requesting Ministry Secretary',
    responsibleSi: 'අදාළ අමාත්‍යාංශය',
    responsibleTa: 'கோரும் அமைச்சின் செயலாளர்',
    defaultAllowedDays: 21,
    legalNoteEn: 'Hearing objectors and submitting recommendations to the Minister.',
    legalNoteSi: 'විරෝධතා විමර්ශනය කර නිර්දේශ ඉදිරිපත් කිරීම.',
    legalNoteTa: 'ஆட்சேபனையாளர்களை விசாரித்து அமைச்சருக்குப் பரிந்துரைகள் சமர்ப்பித்தல்.',
  },
  {
    code: '07_SECTION_5',
    stepNo: '07',
    phase: 4,
    labelEn: 'Section 5 Declaration',
    labelSi: '5 වන වගන්තිය – අත්පත් කර ගැනීමේ ප්‍රකාශය',
    labelTa: 'பிரிவு 5 பிரகடனம் (வர்த்தமானி)',
    responsibleEn: 'Minister of Lands',
    responsibleSi: 'ඉඩම් අමාත්‍යාංශය',
    responsibleTa: 'காணி அமைச்சர்',
    defaultAllowedDays: 21,
    legalNoteEn: 'Gazetted declaration confirming the land is needed for a public purpose.',
    legalNoteSi: 'ඉඩම අත්පත් කර ගැනීම නීත්‍යනුකූලව ගැසට් මඟින් ප්‍රකාශ කිරීම.',
    legalNoteTa: 'காணி பொதுத் தேவைக்காக அவசியம் என்பதை உறுதிப்படுத்தும் வர்த்தமானி பிரகடனம்.',
  },
  {
    code: '08_SECTION_6_SURVEY',
    stepNo: '08',
    phase: 4,
    labelEn: 'Section 6 Preliminary & Final Plan',
    labelSi: '6 වන වගන්තිය – මූලික හා අවසන් පිඹුර',
    labelTa: 'பிரிவு 6 ஆரம்ப மற்றும் இறுதி வரைபடம்',
    responsibleEn: 'Survey Department',
    responsibleSi: 'මිනින්දෝරු දෙපාර්තමේන්තුව',
    responsibleTa: 'நில அளவைத் திணைக்களம்',
    defaultAllowedDays: 45,
    legalNoteEn: 'Preparation of Preliminary Plan (PP) and Final Plan defining exact lot extents.',
    legalNoteSi: 'ඉඩමේ මායිම්, ගොඩනැගිලි හා අවසන් සැලැස්ම සකස් කිරීම.',
    legalNoteTa: 'துல்லியமான துண்டு அளவுகளைக் காட்டும் ஆரம்ப (PP) மற்றும் இறுதி அளவைப் படம் தயாரித்தல்.',
  },
  {
    code: '09_SECTION_7',
    stepNo: '09',
    phase: 5,
    labelEn: 'Section 7 Gazette & Claims',
    labelSi: '7 වන වගන්තිය – හිමිකම්කරුවන් කැඳවීම',
    labelTa: 'பிரிவு 7 வர்த்தமானி மற்றும் உரிமை கோரல்',
    responsibleEn: 'Acquiring Officer (DS)',
    responsibleSi: 'ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'சுவீகரிப்பு அலுவலர் (பி.செ)',
    defaultAllowedDays: 21,
    legalNoteEn: 'Gazette & newspaper notices summoning claimants; valuation anchor date.',
    legalNoteSi: 'ගැසට් හා පුවත්පත් දැන්වීම් මඟින් හිමිකම්කරුවන් කැඳවීම.',
    legalNoteTa: 'உரிமை கோருபவர்களை அழைக்கும் வர்த்தமானி மற்றும் பத்திரிகை அறிவிப்புகள்.',
  },
  {
    code: '10_SECTION_8',
    stepNo: '10',
    phase: 5,
    labelEn: 'Section 8 Statements',
    labelSi: '8 වන වගන්තිය – හිමිකම් තොරතුරු',
    labelTa: 'பிரிவு 8 உரிமை வாக்குமூலங்கள்',
    responsibleEn: 'Acquiring Officer (DS)',
    responsibleSi: 'ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'சுவீகரிப்பு அலுவலர் (பி.செ)',
    defaultAllowedDays: 14,
    legalNoteEn: 'Collecting statements of owners, co-owners, mortgagees, and occupants.',
    legalNoteSi: 'හිමිකරුවන්, උකස්කරුවන් හා භුක්තිකරුවන්ගේ ප්‍රකාශ ලබා ගැනීම.',
    legalNoteTa: 'உரிமையாளர்கள், இணை உரிமையாளர்கள், அடகுதாரர்களின் வாக்குமூலங்களைப் பெறுதல்.',
  },
  {
    code: '11_SECTION_9',
    stepNo: '11',
    phase: 5,
    labelEn: 'Section 9 Inquiry',
    labelSi: '9 වන වගන්තිය – හිමිකම් විමර්ශනය',
    labelTa: 'பிரிவு 9 உரிமை விசாரணை',
    responsibleEn: 'Acquiring Officer (DS)',
    responsibleSi: 'ඉඩම් අත්පත් කර ගැනීමේ නිලධාරියා',
    responsibleTa: 'சுவீகரிப்பு அலுவலர் (பி.செ)',
    defaultAllowedDays: 30,
    legalNoteEn: 'Examining deeds, plans, inheritance, buildings, crops, and market value claims.',
    legalNoteSi: 'ඔප්පු, පිඹුරු, උරුම ලේඛන හා වන්දි ඉල්ලීම් විභාග කිරීම.',
    legalNoteTa: 'உறுதிகள், வரைபடங்கள், வாரிசுரிமை, கட்டிடங்கள் மற்றும் பயிர் மதிப்புகளை விசாரித்தல்.',
  },
  {
    code: '12_SECTION_10',
    stepNo: '12',
    phase: 5,
    labelEn: 'Section 10 Decision',
    labelSi: '10 වන වගන්තිය – හිමිකම් තීරණය',
    labelTa: 'பிரிவு 10 உரிமைத் தீர்மானம்',
    responsibleEn: 'Acquiring Officer (DS)',
    responsibleSi: 'ඉඩම් අත්පත් කර ගැනීමේ නිලධාරියා',
    responsibleTa: 'சுவீகரிப்பு அலுவலர் (பி.செ)',
    defaultAllowedDays: 14,
    legalNoteEn: 'Title determination; 14-day window to request District Court reference if disputed.',
    legalNoteSi: 'හිමිකම් තීරණය දැනුම් දීම (දින 14ක් තුළ අධිකරණ යොමු කිරීමේ අයිතිය).',
    legalNoteTa: 'உரிமைத் தீர்மானம்; சர்ச்சை இருப்பின் 14 நாட்களுக்குள் மாவட்ட நீதிமன்றம் கோரும் உரிமை.',
  },
  {
    code: '13_VALUATION',
    stepNo: '13',
    phase: 5,
    labelEn: 'Valuation (Sec 45/46)',
    labelSi: 'තක්සේරු වාර්තාව (45/46 වගන්ති)',
    labelTa: 'மதிப்பீட்டு அறிக்கை (பிரிவு 45/46)',
    responsibleEn: 'Department of Valuation',
    responsibleSi: 'තක්සේරු දෙපාර්තමේන්තුව',
    responsibleTa: 'மதிப்பீட்டுத் திணைக்களம்',
    defaultAllowedDays: 45,
    legalNoteEn: 'Market value assessed as of Section 7 Gazette date plus buildings and crops.',
    legalNoteSi: '7 වන වගන්ති ගැසට් දිනයේ වෙළෙඳපොළ වටිනාකම අනුව තක්සේරු කිරීම.',
    legalNoteTa: 'பிரிவு 7 வர்த்தமானி திகதி சந்தை மதிப்பு, கட்டிடங்கள் மற்றும் பயிர்களின் மதிப்பீடு.',
  },
  {
    code: '14_SECTION_17_AWARD',
    stepNo: '14',
    phase: 5,
    labelEn: 'Section 17 Award',
    labelSi: '17 වන වගන්තිය – වන්දි තීරණය (Award)',
    labelTa: 'பிரிவு 17 நட்டஈட்டுத் தீர்மானம் (Award)',
    responsibleEn: 'Acquiring Officer (DS)',
    responsibleSi: 'ඉඩම් අත්පත් කර ගැනීමේ නිලධාරියා',
    responsibleTa: 'சுவீகரிப்பு அலுவலர் (பி.செ)',
    defaultAllowedDays: 14,
    legalNoteEn: 'Formal compensation award; Board of Review appeal option if dissatisfied.',
    legalNoteSi: 'නිල වන්දි තීරණය (Award) නිකුත් කිරීම.',
    legalNoteTa: 'அதிகாரபூர்வ நட்டஈட்டுத் தீர்மானம்; அதிருப்தி இருப்பின் மேன்முறையீட்டு சபை வாய்ப்பு.',
  },
  {
    code: '15_COMPENSATION',
    stepNo: '15',
    phase: 6,
    labelEn: 'Compensation & Interest Payment',
    labelSi: 'වන්දි හා පොලී මුදල් ගෙවීම',
    labelTa: 'நட்டஈடு மற்றும் வட்டி வழங்கல்',
    responsibleEn: 'Accounts / Land Division (DS)',
    responsibleSi: 'ගිණුම් / ඉඩම් අංශය (ප්‍රා.ලේ.)',
    responsibleTa: 'கணக்கு / காணிப் பிரிவு (பி.செ)',
    defaultAllowedDays: 30,
    legalNoteEn: 'Identity/bank verification and disbursement or statutory court deposit.',
    legalNoteSi: 'අනන්‍යතාව හා බැංකු ගිණුම් පරීක්ෂාවෙන් පසු වන්දි හා පොලී ගෙවීම.',
    legalNoteTa: 'அடையாள மற்றும் வங்கி சரிபார்ப்பின் பின்னர் நட்டஈடு மற்றும் வட்டி செலுத்தல்.',
  },
  {
    code: '16_SECTION_38',
    stepNo: '16',
    phase: 6,
    labelEn: 'Section 38 Vesting Order',
    labelSi: '38 වන වගන්තිය – රජයට පවරා ගැනීම',
    labelTa: 'பிரிவு 38 உரித்தாக்கல் கட்டளை',
    responsibleEn: 'Minister / Divisional Secretary',
    responsibleSi: 'අමාත්‍යවරයා / ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'அமைச்சர் / பிரதேச செயலாளர்',
    defaultAllowedDays: 21,
    legalNoteEn: 'Gazetted vesting order taking formal state possession.',
    legalNoteSi: 'ගැසට් නියෝගය මඟින් ඉඩමේ භුක්තිය රජයට ලබා ගැනීම.',
    legalNoteTa: 'காணியை அரச உடமையாக்கும் வர்த்தமானி உரித்தாக்கல் கட்டளை.',
  },
  {
    code: '16A_SECTION_38A_PROVISO',
    stepNo: '38(a)',
    phase: 6,
    labelEn: 'Section 38(a) Proviso (Urgent)',
    labelSi: '38 "අ" අතුරු විධාන (හදිසි භුක්තිය)',
    labelTa: 'பிரிவு 38(அ) அவசர சுவீகரிப்பு விதி',
    responsibleEn: 'Minister / Divisional Secretary',
    responsibleSi: 'අමාත්‍යවරයා / ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'அமைச்சர் / பிரதேச செயலாளர்',
    defaultAllowedDays: 14,
    legalNoteEn: 'Urgency proviso taking immediate possession prior to regular award.',
    legalNoteSi: 'හදිසි අවශ්‍යතා මත සාමාන්‍ය ක්‍රියාවලියට පෙර භුක්තිය ගැනීම.',
    legalNoteTa: 'அவசரத் தேவையின் அடிப்படையில் நட்டஈட்டுக்கு முன் உடனடி உடைமை பெறல்.',
  },
  {
    code: '17_HANDOVER',
    stepNo: '17',
    phase: 6,
    labelEn: 'Handover & State Registration',
    labelSi: 'ආයතනයට භාරදීම හා ලියාපදිංචිය',
    labelTa: 'நிறுவன ஒப்படைப்பு மற்றும் அரச பதிவு',
    responsibleEn: 'Divisional Secretary',
    responsibleSi: 'ප්‍රාදේශීය ලේකම්',
    responsibleTa: 'பிரதேச செயலாளர்',
    defaultAllowedDays: 14,
    legalNoteEn: 'Registering state title and issuing legal handover documents to project agency.',
    legalNoteSi: 'රජයේ ඉඩමක් ලෙස ලියාපදිංචි කර ව්‍යාපෘති ආයතනයට භාරදීම.',
    legalNoteTa: 'அரச காணியாகப் பதிவு செய்து திட்ட நிறுவனத்திடம் சட்ட ஆவணங்களை ஒப்படைத்தல்.',
  },
];

export type GazetteCategoryCode =
  | '38a_proviso'
  | 'sec_5_declaration'
  | 'sec_7_gazette'
  | 'sec_33_gazette'
  | 'sec_50_gazette'
  | 'awasathu_gazette'
  | 'prathyadishtta_gazette';

export const GAZETTE_CATEGORY_OPTIONS: Array<{
  code: GazetteCategoryCode;
  si: string;
  ta: string;
  en: string;
}> = [
  { code: '38a_proviso', si: '38(a) අතුරු විධානය', ta: '38(a) அவசர விதி', en: '38(a) Proviso' },
  { code: 'sec_5_declaration', si: '5 ප්‍රකාශය', ta: 'பிரிவு 5 பிரகடனம்', en: 'Section 5 Declaration' },
  { code: 'sec_7_gazette', si: '7 ගැසට්පත', ta: 'பிரிவு 7 வர்த்தமானி', en: 'Section 7 Gazette' },
  { code: 'sec_33_gazette', si: '33 ගැසට්පත', ta: 'பிரிவு 33 வர்த்தமானி', en: 'Section 33 Gazette' },
  { code: 'sec_50_gazette', si: '50 ගැසට්පත', ta: 'பிரிவு 50 வர்த்தமானி', en: 'Section 50 Gazette' },
  { code: 'awasathu_gazette', si: 'අවසතු කිරීම ගැසට්පත', ta: 'அவசத்து வர்த்தமானி', en: 'Awasathu Gazette' },
  { code: 'prathyadishtta_gazette', si: 'ප්‍රත්‍යාදිෂ්ට ගැසට්පත', ta: 'பிரத்தியாதிஷ்ட வர்த்தமானி', en: 'Prathyadishtta Gazette' },
];

export interface UploadedDocAttachment {
  id: string;
  name: string;
  url?: string;
  driveFileId?: string;
  previewDataUrl?: string;
  mimeType?: string;
  uploadedAt: string;
  uploadedBy: string;
  note?: string;
}

export interface ProjectGazetteFile {
  id: string;
  name: string;
  gazette_type?: GazetteCategoryCode | string;
  gazette_no?: string;
  gazette_date?: string;
  is_amended?: boolean;
  amendment_note?: string;
  amended_at?: string;
  amended_by?: string;
  url?: string;
  driveFileId?: string;
  previewDataUrl?: string;
  mimeType?: string;
  uploadedAt: string;
  uploadedBy: string;
  archivedToZipAt?: string;
  archiveZipName?: string;
  archivedDriveFileId?: string;
}

// Exact 14-table Google Sheets Schema from Google_sheets_column_names_5898408e.pdf
export interface LandProject {
  id: string;
  project_name: string;
  project_type: string; // B1, B2, B3 or Road / School / Hospital / Irrigation
  location: string;
  start_date: string;
  status: ProjectStatus;
  created_at: string;
  project_description: string;
  divisional_secretariat: string;
  gn_division: string;
  village_name?: string;
  funding_institution?: string;
  gazette_number: string;
  remarks: string;
  requesting_institution: string;
  ministry_reference_number: string;
  applicant_institution_ref: string;
  acquisition_ref: string;
  project_code: string;
  total_land_extent?: string;
  gazette_files?: ProjectGazetteFile[];
  assigned_officer?: string;
  is_archived_to_record_room?: boolean;
  record_room_no?: string;
  record_room_archived_date?: string;
  // Non-destructive app tracking metadata
  sheet_row?: number;
  data_entry_completed?: boolean;
  data_entry_verified_date?: string;
}

export interface LandParcel {
  id: string;
  parcel_id?: string;
  parcel_number: string;
  project_id: string;
  project_code?: string;
  lotNo: string;
  land_name?: string;
  block: string;
  surveyPlan: string;
  village: string;
  GnDivision: string;
  land_extent: string;
  location: string;
  acquisition_reference: string;
  current_status: AcquisitionStageCode;
  status_date: string;
  status_pause_reason?: string;
  created_at: string;
  gazette_reference_no: string;
  preliminary_plan_no: string;
  provisions_received_date?: string;
  ds_deposited_date?: string;
  receipt_number?: string;
  boundary_north?: string;
  boundary_east?: string;
  boundary_south?: string;
  boundary_west?: string;
  has_court_case?: boolean;
  court_case_no?: string;
  court_case_filing_method?: 'sec_33' | 'sec_10_1_b_ag' | 'other' | '';
  court_case_filing_other?: string;
  court_case_status?: string;
  court_case_closed?: boolean;
  court_case_closed_date?: string;
  court_case_reopened_date?: string;
  state_registration_form?: UploadedDocAttachment;
  sec44_institution_letter?: UploadedDocAttachment;
  state_land_handed_over?: boolean;
  state_land_handover_subject?: string;
  state_land_handover_date?: string;
  sub_status?: string;
  podu_status?: string;
  allowed_days?: number;
  period_label?: string;
  sheet_raw_status?: string;
  sheet_row?: number;
}

export interface LandPerson {
  id: string;
  personal_id?: string;
  person_id?: string;
  project_code?: string;
  project_name?: string;
  parcel_id: string;
  person_name: string;
  nic_number: string;
  address: string;
  contact_number: string;
  current_status: string;
  status_date: string;
  created_at: string;
  ownership_type: string;
  ownership_share: string;
  sheet_row?: number;
}

export interface LandCompensation {
  id: string;
  project_code?: string;
  project_name?: string;
  parcel_id: string;
  personal_id?: string;
  person_id: string;
  compensation_amount: number;
  current_status: string;
  status_date: string;
  voucher_number: string;
  payment_date: string;
  notes: string;
  created_at: string;
  valuation_date: string;
  land_value: number;
  building_value: number;
  crop_value: number;
  other_approved: number;
  statutory_compensation?: number;
  regulation_2008_allowance?: number;
  development_value?: number;
  rent_act_amount?: number;
  leasehold_right?: number;
  unclaimed_nominal_value?: number;
  complete_compensation?: number;
  sheet_row?: number;
}

export interface LandInterest {
  id: string;
  project_code?: string;
  project_name?: string;
  parcel_id: string;
  personal_id?: string;
  person_id: string;
  compensation_amount?: number;
  interest_period_from: string;
  interest_period_to: string;
  interest_rate: number;
  interest_amount: number;
  withholding_tax_rate?: number;
  withholding_tax_amount?: number;
  net_interest_amount?: number;
  current_status: string;
  status_date: string;
  voucher_number: string;
  payment_date: string;
  notes: string;
  created_at: string;
  valuation_date?: string;
  land_value?: number;
  building_value?: number;
  crop_value?: number;
  other_approved?: number;
  sheet_row?: number;
}

export interface LandPayment {
  id: string;
  payment_reference: string;
  parcel_id: string;
  person_id: string;
  payment_type: 'Compensation' | 'Interest' | 'Advance' | 'Court Deposit';
  payment_date: string;
  amount: number;
  payment_method: 'Bank Transfer' | 'Cheque' | 'Treasury Deposit';
  bank_reference: string;
  receipt_number: string;
  voucher_number: string;
  entered_by: string;
  status: 'Completed' | 'Pending' | 'Verified';
  notes: string;
  created_at: string;
}

export interface SheetUser {
  id: string;
  username: string;
  password_hash: string;
  full_name: string;
  role: string;
  nic_number?: string;
  ds_approved?: boolean;
  approval_ref?: string;
  linked_parcel_ids?: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationRecord {
  id: string;
  notification_type: string;
  record_id: string;
  status_id: string;
  status_occurrence_id: string;
  is_dismissed: boolean;
  dismissed_by: string;
  dismissed_at: string;
  created_at: string;
  updated_at: string;
}

export interface StatusWorkflowAlert {
  id: string;
  workflow_code: string;
  project_id: string;
  parcel_id: string;
  person_id: string;
  compensation_id: string;
  interest_id: string;
  latest_status: AcquisitionStageCode;
  next_status: AcquisitionStageCode;
  allowed_days: number;
  entered_date: string;
  due_date: string;
  is_completed: boolean;
  completed_by: string;
  completed_at: string;
  created_at: string;
  updated_at: string;
  sub_status?: string;
  podu_status?: string;
  period_label?: string;
  status_note?: string;
}

export interface LandStatusHistory {
  id: string;
  parcel_id: string;
  previous_status: string;
  new_status: string;
  status_date: string;
  action_note: string;
  created_at: string;
}

export interface LandParcelPersonStage {
  id: string;
  parcel_id: string;
  person_id: string;
  current_status: string;
  status_date: string;
  created_at: string;
  updated_at: string;
}

export interface LandInterestStatusHistory {
  id: string;
  interest_id: string;
  status_id: string;
  status_date: string;
  created_at: string;
}

export interface ParcelPersonDeadline {
  id: string;
  parcel_id: string;
  person_id: string;
  deadline_description: string;
  deadline_date: string;
  is_acknowledged: boolean;
  acknowledged_by: string;
  acknowledged_at: string;
  created_at: string;
  updated_at: string;
}

export interface AuditLogEntry {
  id: string;
  user_id: string;
  username: string;
  action: string;
  module: string;
  record_id: string;
  project_code?: string;
  parcel_id?: string;
  person_id?: string;
  previous_value: string;
  new_value: string;
  created_at: string;
}

export interface PaymentVerificationRecord {
  id: string;
  nic_number: string;
  person_id: string;
  person_name: string;
  project_code?: string;
  parcel_id?: string;
  total_compensation: number;
  total_interest: number;
  total_paid: number;
  balance_due: number;
  verification_status: 'Verified' | 'Pending Check' | 'Discrepancy Found';
  verification_note: string;
  verified_by: string;
  verified_at: string;
  record_stage?: 'officer_note' | 'ds_verified';
  verification_method?: 'digital' | 'physical' | '';
  physical_ref?: string;
  digital_signature_hash?: string;
  prepared_by?: string;
  prepared_by_role?: string;
  verified_by_role?: string;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface DriveMediaItem {
  id: string;
  name: string;
  category: 'survey_plan' | 'before_photo' | 'after_photo' | 'project_gazette';
  folderName: 'Survey_Plans' | 'Parcel_Before_After_Photos' | 'Project_Gazettes';
  driveFileId?: string;
  webViewLink?: string;
  previewDataUrl?: string;
  uploadedAt: string;
  uploadedBy: string;
  notes?: string;
  archivedToZipAt?: string;
  archiveZipName?: string;
  archivedDriveFileId?: string;
}

export interface ParcelGisMeta {
  parcel_id: string;
  centroid: LatLngPoint;
  polygon: LatLngPoint[];
  kmlSourceName?: string;
  areaSqMeters?: number;
  boundaries?: {
    north?: string;
    east?: string;
    south?: string;
    west?: string;
  };
  media: DriveMediaItem[];
}

export type CitizenSubmissionCategory = 'idea' | 'suggestion' | 'objection' | 'complaint' | 'request';

export type CitizenSubmissionStatus =
  | 'submitted'
  | 'officer_reviewed'
  | 'forwarded_to_ds'
  | 'ds_action_taken'
  | 'closed';

export interface CitizenSubmissionAttachment {
  id: string;
  name: string;
  mimeType: string;
  url?: string;
  driveFileId?: string;
  previewDataUrl?: string;
  uploadedAt: string;
}

export interface CitizenSubmission {
  id: string;
  category: CitizenSubmissionCategory;
  source: 'public' | 'landowner';
  submitter_name: string;
  submitter_nic: string;
  submitter_phone: string;
  submitter_email: string;
  submitter_address?: string;
  project_code?: string;
  project_name?: string;
  parcel_id?: string;
  parcel_number?: string;
  subject: string;
  description: string;
  attachments: CitizenSubmissionAttachment[];
  status: CitizenSubmissionStatus;
  officer_action_note?: string;
  officer_name?: string;
  officer_acted_at?: string;
  forwarded_to_ds_at?: string;
  ds_decision_note?: string;
  ds_action_steps?: string;
  ds_officer_name?: string;
  ds_acted_at?: string;
  email_sent_at?: string;
  email_sent_to?: string;
  letter_printed_at?: string;
  created_at: string;
  updated_at: string;
  sheet_row?: number;
}

export const SUBMISSION_CATEGORY_OPTIONS: Array<{
  value: CitizenSubmissionCategory;
  labelSi: string;
  labelTa: string;
  labelEn: string;
}> = [
  { value: 'idea', labelSi: 'අදහස්', labelTa: 'கருத்துகள்', labelEn: 'Ideas' },
  { value: 'suggestion', labelSi: 'යෝජනා', labelTa: 'பரிந்துரைகள்', labelEn: 'Suggestions' },
  { value: 'objection', labelSi: 'විරෝධතා', labelTa: 'ஆட்சேபனைகள்', labelEn: 'Objections' },
  { value: 'complaint', labelSi: 'පැමිණිලි', labelTa: 'முறைப்பாடுகள்', labelEn: 'Complaints' },
  { value: 'request', labelSi: 'ඉල්ලීම්', labelTa: 'கோரிக்கைகள்', labelEn: 'Requests' },
];

export interface IssuedDocumentRecord {
  id: string;
  doc_kind: 'letter' | 'notice';
  notice_section_code?: string;
  notice_section_label?: string;
  project_id: string;
  project_code: string;
  project_name: string;
  parcel_id: string;
  parcel_number: string;
  preliminary_plan_no: string;
  person_id?: string;
  person_name?: string;
  person_nic?: string;
  my_no: string;
  your_no?: string;
  letter_date: string;
  recipient_name: string;
  recipient_address: string;
  subject: string;
  body_content: string;
  signatory_title?: string;
  copies_note?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  signature_status?: 'none' | 'pending_ds_sign' | 'digitally_signed';
  signature_target_role?: 'divisional_secretary' | 'assistant_divisional_secretary' | 'either_ds_ads' | '';
  forwarded_for_sign_by?: string;
  forwarded_for_sign_at?: string;
  signed_by?: string;
  signed_role?: string;
  signed_at?: string;
  digital_signature_hash?: string;
  digital_signature_note?: string;
  revision_status?: 'active' | 'cancelled' | 'amended';
  revision_no?: number;
  supersedes_doc_id?: string;
  superseded_by_doc_id?: string;
  cancellation_reason?: string;
  cancelled_at?: string;
  cancelled_by?: string;
  sheet_row?: number;
}

export interface LandAcquisitionDataset {
  Land_projects: LandProject[];
  land_parcel: LandParcel[];
  Land_person: LandPerson[];
  land_compensation: LandCompensation[];
  land_interest: LandInterest[];
  land_payments: LandPayment[];
  Users: SheetUser[];
  notifications: NotificationRecord[];
  status_workflow_alerts: StatusWorkflowAlert[];
  land_status_history: LandStatusHistory[];
  land_parcel_person_stages: LandParcelPersonStage[];
  land_interest_status_history: LandInterestStatusHistory[];
  Parcels_persons_deadlines: ParcelPersonDeadline[];
  audit_log: AuditLogEntry[];
  payment_verifications?: PaymentVerificationRecord[];
  parcel_gis_media: Record<string, ParcelGisMeta>;
  citizen_submissions?: CitizenSubmission[];
  issued_documents?: IssuedDocumentRecord[];
  custom_gn_divisions?: string[];
  custom_statuses?: BI13StatusOption[];
  office_settings?: OfficeSettings;
}

export type OfficeLetterheadMode = 'default_matara' | 'custom_text_emblem' | 'custom_image';

export interface OfficeSettings {
  id: string;
  is_configured: boolean;
  office_name_si: string;
  office_name_ta: string;
  office_name_en: string;
  brand_title_si: string;
  brand_title_ta: string;
  brand_title_en: string;
  district_name: string;
  ds_division_code: string;
  office_address: string;
  phone: string;
  fax: string;
  email: string;
  website: string;
  signatory_default_title: string;
  drive_root_folder_name: string;
  map_center_lat: number;
  map_center_lng: number;
  gn_divisions: string[];
  letterhead_mode: OfficeLetterheadMode;
  letterhead_top_data_url?: string;
  letterhead_footer_data_url?: string;
  updated_at?: string;
  updated_by?: string;
  sheet_row?: number;
}

// ============================================================================
// Form බි - 13 Complete Sub-Status Catalog + Left Podu Status + Right SLA Period
// ============================================================================
export type PoduStatusCode =
  | '2'
  | '4'
  | '38'
  | '5'
  | '6'
  | '7'
  | '9'
  | '10'
  | '10(1)b'
  | '15'
  | '17'
  | '33'
  | '39'
  | '44'
  | 'රජයේ අයිතිය'
  | '50'
  | 'වන්දි'
  | 'පොලී'
  | '2 හෝ 6'
  | '42'
  | (string & {});

export const QUARTERLY_PODU_COLUMNS = [
  '2',
  '4',
  '38',
  '5',
  '6',
  '7',
  '9',
  '10',
  '10(1)b',
  '15',
  '17',
  '33',
  '39',
  '44',
  'රජයේ අයිතිය',
  '50',
  'වන්දි',
  'පොලී',
] as const;

export type QuarterlyPoduColumn = (typeof QUARTERLY_PODU_COLUMNS)[number];

export interface BI13StatusOption {
  id: string;
  poduStatus: PoduStatusCode;
  poduGroupLabel: string;
  subStatusSi: string;
  stageCode: AcquisitionStageCode;
  allowedDays: number;
  periodLabelSi: 'සති 02' | 'සති 03' | 'මාස 01' | (string & {});
  optionalNote?: string;
}

export const BI13_SUB_STATUSES: BI13StatusOption[] = [
  // Podu 2 (Page 1)
  { id: 'BI13-2-01', poduStatus: '2', poduGroupLabel: 'පොදු 2 · 2 වන වගන්තිය', subStatusSi: '2 නියමය ඉඩම් අමාත්‍යාංශයෙන් ලැබුණ', stageCode: '03_SECTION_2', allowedDays: 30, periodLabelSi: 'මාස 01' },
  { id: 'BI13-2-02', poduStatus: '2', poduGroupLabel: 'පොදු 2 · 2 වන වගන්තිය', subStatusSi: '2 දැන්වීම භාෂාත්‍රයෙන් පිළියෙල කළා', stageCode: '03_SECTION_2', allowedDays: 30, periodLabelSi: 'මාස 01' },
  { id: 'BI13-2-03', poduStatus: '2', poduGroupLabel: 'පොදු 2 · 2 වන වගන්තිය', subStatusSi: '2 දැන්වීම පළකිරීමට ග්‍රා. නි. ට යැව්වා', stageCode: '03_SECTION_2', allowedDays: 30, periodLabelSi: 'මාස 01' },
  { id: 'BI13-2-04', poduStatus: '2', poduGroupLabel: 'පොදු 2 · 2 වන වගන්තිය', subStatusSi: '2 දැන්වීම හිමිකම් කියන්නන්ට යැව්වා', stageCode: '03_SECTION_2', allowedDays: 30, periodLabelSi: 'මාස 01' },
  { id: 'BI13-2-05', poduStatus: '2', poduGroupLabel: 'පොදු 2 · 2 වන වගන්තිය', subStatusSi: 'මැනුම් නියෝගය නිකුත් කළා (2 දැන්වීම සමඟ)', stageCode: '03_SECTION_2', allowedDays: 30, periodLabelSi: 'මාස 01' },
  { id: 'BI13-2-06', poduStatus: '2', poduGroupLabel: 'පොදු 2 · 2 වන වගන්තිය', subStatusSi: 'ග්‍රා. නි. ගේ ප්‍රදර්ශන වාර්තාව ලැබුණා', stageCode: '03_SECTION_2', allowedDays: 30, periodLabelSi: 'මාස 01' },
  { id: 'BI13-2-07', poduStatus: '2', poduGroupLabel: 'පොදු 2 · 2 වන වගන්තිය', subStatusSi: '2 දැන්වීම් කට්ටලය, මැ. නියෝගය, හා ප්‍ර. වාර්තාව ඉඩම් අමා. යැව්වා', stageCode: '03_SECTION_2', allowedDays: 30, periodLabelSi: 'මාස 01' },
  { id: 'BI13-2-08', poduStatus: '2', poduGroupLabel: 'පොදු 2 · 2 වන වගන්තිය', subStatusSi: '2 දැන්වීම, කට්ටලය හා ප්‍රදර්ශන වාර්තාව ඉල්ලුම්අමාත්‍යාංශයට යැව්වා', stageCode: '03_SECTION_2', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-2-09', poduStatus: '2', poduGroupLabel: 'පොදු 2 · 2 වන වගන්තිය', subStatusSi: 'අමාත්‍යාංශයට යැව්වා ප්‍රගමන අනුරේඛනය ලැබුණා', stageCode: '04_ADVANCE_TRACING', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-2-10', poduStatus: '2', poduGroupLabel: 'පොදු 2 · 2 වන වගන්තිය', subStatusSi: 'ප්‍රගමන අනුරේඛනයේ පිටපතක් ඉඩම් අමාත්‍යාංශයට යැව්වා', stageCode: '04_ADVANCE_TRACING', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-2-11', poduStatus: '2', poduGroupLabel: 'පොදු 2 · 2 වන වගන්තිය', subStatusSi: 'ප්‍රගමන අනුරේඛනයේ පිටපතක් ඉල්ලුම් අමාත්‍යාංශයට යැව්වා', stageCode: '04_ADVANCE_TRACING', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 4 (Page 1)
  { id: 'BI13-4-01', poduStatus: '4', poduGroupLabel: 'පොදු 4 · 4 වන වගන්තිය', subStatusSi: '4 නියමය ඉඩම් අමාත්‍යාංශයෙන් ලැබුණ', stageCode: '05_SECTION_4', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-4-02', poduStatus: '4', poduGroupLabel: 'පොදු 4 · 4 වන වගන්තිය', subStatusSi: '4 දැන්වීම භාෂාත්‍රයෙන් පිළියෙල කළා', stageCode: '05_SECTION_4', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-4-03', poduStatus: '4', poduGroupLabel: 'පොදු 4 · 4 වන වගන්තිය', subStatusSi: '4 දැන්වීම පළ කිරීමට ග්‍රා. නි. යැව්වා', stageCode: '05_SECTION_4', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-4-04', poduStatus: '4', poduGroupLabel: 'පොදු 4 · 4 වන වගන්තිය', subStatusSi: '4 දැන්වීම හිමිකම් කියන්නන්ට යැව්වා', stageCode: '05_SECTION_4', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-4-05', poduStatus: '4', poduGroupLabel: 'පොදු 4 · 4 වන වගන්තිය', subStatusSi: 'ප්‍රදර්ශන වාර්තාව ග්‍රා. නි. ගෙන් ලැබුණ', stageCode: '05_SECTION_4', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-4-06', poduStatus: '4', poduGroupLabel: 'පොදු 4 · 4 වන වගන්තිය', subStatusSi: '4 දැන්වීම් කට්ටලය, ප්‍රදර්ශන වාර්තාව ඉඩම් අමාත්‍යාංශයට යැව්වා', stageCode: '05_SECTION_4', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-4-07', poduStatus: '4', poduGroupLabel: 'පොදු 4 · 4 වන වගන්තිය', subStatusSi: '4 දැන්වීම් කට්ටලය හා ප්‍රදර්ශන වාර්තාව ඉල්ලුම්අමාත්‍යාංශයට යැව්වා', stageCode: '05_SECTION_4', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 38 — Urgent 38(a) Proviso (Page 1-2)
  { id: 'BI13-38A-01', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) අතුරු විධාන (හදිසි)', subStatusSi: '38(අ) අතුරු විධාන ගැසට්පත් ඉඩම් අමාත්‍යාංශයෙන් ලැබුණ', stageCode: '16A_SECTION_38A_PROVISO', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38A-02', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) අතුරු විධාන (හදිසි)', subStatusSi: '38(අ) ගැසට් ප්‍රසිද්ධ කරන ලෙස ග්‍රා. නි. ට යැව්වා', stageCode: '16A_SECTION_38A_PROVISO', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38A-03', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) අතුරු විධාන (හදිසි)', subStatusSi: 'භුක්තිය භාර ගැනීම සඳහා දින නියම කර යැව්වා', stageCode: '16A_SECTION_38A_PROVISO', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38A-04', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) අතුරු විධාන (හදිසි)', subStatusSi: 'තක්සේරුකරුට දැනුම් දුන්නා (ගැසට් පිටපත සමඟ)', stageCode: '16A_SECTION_38A_PROVISO', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38A-05', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) අතුරු විධාන (හදිසි)', subStatusSi: 'අදාළ දෙපාර්තමේන්තුව / ආයතනය කැඳවීමේ ලිපි යැව්වා', stageCode: '16A_SECTION_38A_PROVISO', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38A-06', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) අතුරු විධාන (හදිසි)', subStatusSi: 'භුක්තිය භාරගෙන අදාළ ආයතනයට භාර දුන්නා', stageCode: '16A_SECTION_38A_PROVISO', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38A-07', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) අතුරු විධාන (හදිසි)', subStatusSi: 'ඉඩම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '16A_SECTION_38A_PROVISO', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38A-08', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) අතුරු විධාන (හදිසි)', subStatusSi: 'ඉල්ලුම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '16A_SECTION_38A_PROVISO', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 5 (Page 2)
  { id: 'BI13-5-01', poduStatus: '5', poduGroupLabel: 'පොදු 5 · 5 වන වගන්තිය', subStatusSi: '5 ප්‍රකාශය ඉඩම් අමාත්‍යාංශයෙන් ලැබුණ', stageCode: '07_SECTION_5', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-5-02', poduStatus: '5', poduGroupLabel: 'පොදු 5 · 5 වන වගන්තිය', subStatusSi: '5 ප්‍රකාශය භාෂාත්‍රයෙන් පිළියෙල කළා', stageCode: '07_SECTION_5', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-5-03', poduStatus: '5', poduGroupLabel: 'පොදු 5 · 5 වන වගන්තිය', subStatusSi: '5 ප්‍රකාශය මුද්‍රණය සඳහා භාර දුන්නා', stageCode: '07_SECTION_5', allowedDays: 21, periodLabelSi: 'සති 03' },
  { id: 'BI13-5-04', poduStatus: '5', poduGroupLabel: 'පොදු 5 · 5 වන වගන්තිය', subStatusSi: '5 ප්‍රකාශය ගැසට් පත් රජයේ මුද්‍රණාලයෙන් ලැබුණ', stageCode: '07_SECTION_5', allowedDays: 30, periodLabelSi: 'මාස 01' },
  { id: 'BI13-5-05', poduStatus: '5', poduGroupLabel: 'පොදු 5 · 5 වන වගන්තිය', subStatusSi: 'මූ. පි. සඳහා මැනුම් නියෝගයක් නිකුත් කළා (ගැසට් පිටපතක් සමඟ)', stageCode: '07_SECTION_5', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-5-06', poduStatus: '5', poduGroupLabel: 'පොදු 5 · 5 වන වගන්තිය', subStatusSi: 'ගැසට් ප්‍රදර්ශනය සඳහා ග්‍රා. නි. වෙත යැව්වා', stageCode: '07_SECTION_5', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-5-07', poduStatus: '5', poduGroupLabel: 'පොදු 5 · 5 වන වගන්තිය', subStatusSi: 'හිමිකම් කියන්නන්ට ගැසට්පත් තැපැල් කර යැව්වා', stageCode: '07_SECTION_5', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-5-08', poduStatus: '5', poduGroupLabel: 'පොදු 5 · 5 වන වගන්තිය', subStatusSi: 'ප්‍රදර්ශන වාර්තාව ග්‍රා. නි. ගෙන් ලැබුණ', stageCode: '07_SECTION_5', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-5-09', poduStatus: '5', poduGroupLabel: 'පොදු 5 · 5 වන වගන්තිය', subStatusSi: 'ගැසට් පිටපතක්, ප්‍ර. වාර්තාව, මැ. නි. පිටපත ඉඩම් අමා: යැව්වා', stageCode: '07_SECTION_5', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-5-10', poduStatus: '5', poduGroupLabel: 'පොදු 5 · 5 වන වගන්තිය', subStatusSi: 'ගැසට් පිටපත ඉල්ලුම් අමාත්‍යාංශයට යැව්වා', stageCode: '07_SECTION_5', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 6 (Page 2)
  { id: 'BI13-6-01', poduStatus: '6', poduGroupLabel: 'පොදු 6 · 6 වන වගන්තිය', subStatusSi: 'මූලික පිඹුර ලැබුණා', stageCode: '08_SECTION_6_SURVEY', allowedDays: 30, periodLabelSi: 'මාස 01' },
  { id: 'BI13-6-02', poduStatus: '6', poduGroupLabel: 'පොදු 6 · 6 වන වගන්තිය', subStatusSi: 'මූලික පිඹුර පිටපතක් ඉඩම් අමාත්‍යාංශයට යැව්වා', stageCode: '08_SECTION_6_SURVEY', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 7 (Page 2)
  { id: 'BI13-7-01', poduStatus: '7', poduGroupLabel: 'පොදු 7 · 7 වන වගන්තිය', subStatusSi: '7 ගැසට් දැන්වීම් හා පුවත්පත් දැන්වීම් පිළියෙල කළා', stageCode: '09_SECTION_7', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-7-02', poduStatus: '7', poduGroupLabel: 'පොදු 7 · 7 වන වගන්තිය', subStatusSi: 'දැන්වීම් රජයේ මුද්‍රණාලයට භාර දුන්නා', stageCode: '09_SECTION_7', allowedDays: 30, periodLabelSi: 'මාස 01' },
  { id: 'BI13-7-03', poduStatus: '7', poduGroupLabel: 'පොදු 7 · 7 වන වගන්තිය', subStatusSi: '7 ගැසට් පත් මුද්‍රණාලයෙන් ලැබුණ', stageCode: '09_SECTION_7', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-7-04', poduStatus: '7', poduGroupLabel: 'පොදු 7 · 7 වන වගන්තිය', subStatusSi: 'පුවත්පත් දැන්වීම් ලැබුණ, ගොනුකළා', stageCode: '09_SECTION_7', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-7-05', poduStatus: '7', poduGroupLabel: 'පොදු 7 · 7 වන වගන්තිය', subStatusSi: 'ගැසට්පත් ප්‍රදර්ශනයට ග්‍රා. නි. වෙත යැව්වා', stageCode: '09_SECTION_7', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-7-06', poduStatus: '7', poduGroupLabel: 'පොදු 7 · 7 වන වගන්තිය', subStatusSi: 'ගැසට් පිටපතක් ඉඩම් අමාත්‍යාංශයට යැව්වා', stageCode: '09_SECTION_7', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-7-07', poduStatus: '7', poduGroupLabel: 'පොදු 7 · 7 වන වගන්තිය', subStatusSi: 'ගැසට් පිටපතක් ඉල්ලුම් අමාත්‍යාංශයට යැව්වා', stageCode: '09_SECTION_7', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-7-08', poduStatus: '7', poduGroupLabel: 'පොදු 7 · 7 වන වගන්තිය', subStatusSi: 'හිමිකම් පරීක්ෂණ සඳහා කැඳවුම් ලිපි යැව්වා', stageCode: '09_SECTION_7', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-7-09', poduStatus: '7', poduGroupLabel: 'පොදු 7 · 7 වන වගන්තිය', subStatusSi: 'ගැසට් පත් ප්‍රදර්ශන වාර්තාව ග්‍රා. නි. ගෙන් ලැබුණ', stageCode: '09_SECTION_7', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-7-10', poduStatus: '7', poduGroupLabel: 'පොදු 7 · 7 වන වගන්තිය', subStatusSi: 'එක් එක් ඉඩම් කැබැල්ලක් සඳහා ලිපිගොනු විවෘත කළා', stageCode: '09_SECTION_7', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 9 (Page 2 & Page 4)
  { id: 'BI13-9-01', poduStatus: '9', poduGroupLabel: 'පොදු 9 · 9 වන වගන්තිය', subStatusSi: '9 වගන්තියේ පරීක්ෂණ ඇරඹුවා', stageCode: '11_SECTION_9', allowedDays: 21, periodLabelSi: 'සති 03' },
  { id: 'BI13-9-02', poduStatus: '9', poduGroupLabel: 'පොදු 9 · 9 පරීක්ෂණයේදී අයිතිය තීරණය කිරීම දුෂ්කර වීම', subStatusSi: 'අධිකරණයට යොමු කිරීම සඳහා නීතිපති උපදෙස් ඉල්ලුවා', stageCode: '11_SECTION_9', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-9-03', poduStatus: '9', poduGroupLabel: 'පොදු 9 · 9 පරීක්ෂණයේදී අයිතිය තීරණය කිරීම දුෂ්කර වීම', subStatusSi: 'නීතිපතිගේ උපදෙස් ලැබුණා', stageCode: '11_SECTION_9', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-9-04', poduStatus: '9', poduGroupLabel: 'පොදු 9 · 9 පරීක්ෂණයේදී අයිතිය තීරණය කිරීම දුෂ්කර වීම', subStatusSi: 'අධිකරණයට ඉදිරිපත් කළා', stageCode: '11_SECTION_9', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-9-05', poduStatus: '9', poduGroupLabel: 'පොදු 9 · 9 පරීක්ෂණයේදී අයිතිය තීරණය කිරීම දුෂ්කර වීම', subStatusSi: 'ඒ බව පාර්ශව කරුවන්ට දැනුම් දුන්නා', stageCode: '11_SECTION_9', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-9-06', poduStatus: '9', poduGroupLabel: 'පොදු 9 · 9 පරීක්ෂණයේදී අයිතිය තීරණය කිරීම දුෂ්කර වීම', subStatusSi: 'අධිකරණ තීරණය ලැබුණා', stageCode: '11_SECTION_9', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 10 (Page 2)
  { id: 'BI13-10-01', poduStatus: '10', poduGroupLabel: 'පොදු 10 · 10(1) වගන්තිය', subStatusSi: '10 (1) (අ) තීරණය නිකුත් කළා', stageCode: '12_SECTION_10', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-10-02', poduStatus: '10', poduGroupLabel: 'පොදු 10 · 10(1) හා තක්සේරු', subStatusSi: 'තක්සේරු වාර්තාව ඉල්ලා යැව්වා (සැ.මු. දින සිට)', stageCode: '13_VALUATION', allowedDays: 14, periodLabelSi: 'සති 02', optionalNote: 'සැ.මු. දින සිට' },
  { id: 'BI13-10-03', poduStatus: '10', poduGroupLabel: 'පොදු 10 · 10(1) හා තක්සේරු', subStatusSi: 'තක්සේරු වාර්තාව ලැබුණ', stageCode: '13_VALUATION', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 10(1)b (Page 4)
  { id: 'BI13-10B-01', poduStatus: '10(1)b', poduGroupLabel: 'පොදු 10(1)b · 10(1)(අ) අනැකතත්වය පලවීම', subStatusSi: 'අධිකරණයට යොමු කරන ලෙස ඉල්ලීමක් ලැබුණ', stageCode: '12_SECTION_10', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-10B-02', poduStatus: '10(1)b', poduGroupLabel: 'පොදු 10(1)b · 10(1)(අ) අනැකතත්වය පලවීම', subStatusSi: 'අධිකරණයට යොමු කළා', stageCode: '12_SECTION_10', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-10B-03', poduStatus: '10(1)b', poduGroupLabel: 'පොදු 10(1)b · 10(1)(අ) අනැකතත්වය පලවීම', subStatusSi: 'පාර්ශව කරුවන්ට ඒ බව දැනුම් දුන්නා', stageCode: '12_SECTION_10', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-10B-04', poduStatus: '10(1)b', poduGroupLabel: 'පොදු 10(1)b · 10(1)(අ) අනැකතත්වය පලවීම', subStatusSi: 'අධිකරණ තීරණය ලැබුණ', stageCode: '12_SECTION_10', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 17 (Page 2)
  { id: 'BI13-17-01', poduStatus: '17', poduGroupLabel: 'පොදු 17 · 17 වන වගන්තිය', subStatusSi: '17 වන්දි ප්‍රකාශ කළා', stageCode: '14_SECTION_17_AWARD', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-17-02', poduStatus: '17', poduGroupLabel: 'පොදු 17 · 17 වන වගන්තිය', subStatusSi: '17 වන්දි ප්‍රදානය නිකුත් කළා', stageCode: '14_SECTION_17_AWARD', allowedDays: 21, periodLabelSi: 'සති 03' },
  { id: 'BI13-17-03', poduStatus: '17', poduGroupLabel: 'පොදු 17 · 17 වන වගන්තිය', subStatusSi: 'අදාළ ආයතනයෙන් වන්දි මුදල සපයා ගත්තා', stageCode: '14_SECTION_17_AWARD', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 33
  { id: 'BI13-33-01', poduStatus: '33', poduGroupLabel: 'පොදු 33 · 33 වන වගන්තිය', subStatusSi: '33 වගන්තිය යටතේ ක්‍රියාමාර්ග ගත්තා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu වන්දි (Page 3 & Page 4)
  { id: 'BI13-CMP-01', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · වන්දි ගෙවීම', subStatusSi: 'වන්දි ප්‍රතිපාදන ඉඩම් අමාත්‍යාංශයෙන් ඉල්ලා යැව්වා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-02', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · වන්දි ගෙවීම', subStatusSi: 'මුදල් ප්‍රතිපාදන දිස්ත්‍රික් ලේකම් වෙතින් ලැබුණ', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-03', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · වන්දි ගෙවීම', subStatusSi: 'වන්දි ගෙවීමේ වවුචර් අත්සන් කරවා ගත්තා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-04', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · වන්දි ගෙවීම', subStatusSi: 'ගණකාධිකාරිට යොමු කළා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-05', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · වන්දි ගෙවීම', subStatusSi: 'වන්දි චෙක්පත ලැබුණ', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-06', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · වන්දි ගෙවීම', subStatusSi: 'වන්දි චෙක්පත නිකුත් කළා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-07', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · සමාලෝචන මණ්ඩලයට අභියාචනා', subStatusSi: 'සමාලෝචන මණ්ඩලය වාර්තාවක් ඉල්ලා එව්වා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-08', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · සමාලෝචන මණ්ඩලයට අභියාචනා', subStatusSi: 'වාර්තාව යැව්වා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-09', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · සමාලෝචන මණ්ඩලයට අභියාචනා', subStatusSi: 'අදාළ තොරතුරු තක්සේරුකරුට ලබා දුන්නා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-10', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · සමාලෝචන මණ්ඩලයට අභියාචනා', subStatusSi: 'සමාලෝචන මණ්ඩල තීරණය ලැබුණ', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-11', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · සමාලෝචන මණ්ඩලයට අභියාචනා', subStatusSi: 'තීරණයේ පිටපතක් ඇතිව ඉඩම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-12', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · උසාවියේ තැන්පත් කිරීම', subStatusSi: 'තැන්පත් සටහනක් අධිකරණයෙන් ඉල්ලා සිටියා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-13', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · උසාවියේ තැන්පත් කිරීම', subStatusSi: 'තැන්පත් සටහනක් ලැබුණ නඩු අංකය සමඟ', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-14', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · උසාවියේ තැන්පත් කිරීම', subStatusSi: 'නඩු අංකය යටතේ මුදල් තැන්පත් කළා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-15', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · උසාවියේ තැන්පත් කිරීම', subStatusSi: 'ඒ බව අධිකරණයට වාර්තා කළා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-16', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · උසාවියේ තැන්පත් කිරීම', subStatusSi: 'පුවත්පත්වල පල කරවූවා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-CMP-17', poduStatus: 'වන්දි', poduGroupLabel: 'පොදු වන්දි · උසාවියේ තැන්පත් කිරීම', subStatusSi: 'හිමිකම් / සම්බන්ධතාව දැන්වූ අයට දැනුම් දුන්නා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu පොලී (Page 3)
  { id: 'BI13-INT-01', poduStatus: 'පොලී', poduGroupLabel: 'පොදු පොලී · පොලී ගෙවීම', subStatusSi: 'පොලී ගණනය කළා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-INT-02', poduStatus: 'පොලී', poduGroupLabel: 'පොදු පොලී · පොලී ගෙවීම', subStatusSi: 'පොලී මුදල අදාළ ආයතනයෙන් ලබා ගත්තා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-INT-03', poduStatus: 'පොලී', poduGroupLabel: 'පොදු පොලී · පොලී ගෙවීම', subStatusSi: 'පොලී ප්‍රතිපාදන ඉඩම් අමාත්‍යාංශයෙන් ඉල්ලා යැව්වා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-INT-04', poduStatus: 'පොලී', poduGroupLabel: 'පොදු පොලී · පොලී ගෙවීම', subStatusSi: 'මුදල් ප්‍රතිපාදන දිස්ත්‍රික් ලේකම් වෙතින් ලැබුණ', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-INT-05', poduStatus: 'පොලී', poduGroupLabel: 'පොදු පොලී · පොලී ගෙවීම', subStatusSi: 'පොලී ගෙවීමේ වවුචර් අත්සන් කරවා ගත්තා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-INT-06', poduStatus: 'පොලී', poduGroupLabel: 'පොදු පොලී · පොලී ගෙවීම', subStatusSi: 'ගණකාධිකාරිට යොමු කළා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-INT-07', poduStatus: 'පොලී', poduGroupLabel: 'පොදු පොලී · පොලී ගෙවීම', subStatusSi: 'පොලී චෙක්පත ලැබුණ', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-INT-08', poduStatus: 'පොලී', poduGroupLabel: 'පොදු පොලී · පොලී ගෙවීම', subStatusSi: 'පොලී චෙක්පත නිකුත් කළා', stageCode: '15_COMPENSATION', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 38 Regular Vesting (Page 3)
  { id: 'BI13-38-01', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) ආඥාව', subStatusSi: '38 (අ) ආඥාව ඉඩම් අමාත්‍යාංශයෙන් ඉල්ලා යැව්වා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38-02', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) ආඥාව', subStatusSi: '38 (අ) ආඥාවේ ගැසට් පත ලැබුණ', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38-03', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) ආඥාව', subStatusSi: 'භුක්තිය භාර ගැනීම සඳහා දින නියම කර යැව්වා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38-04', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) ආඥාව', subStatusSi: 'භුක්තිය භාරගෙන අදාළ ආයතනයට භාරදුන්නා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38-05', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) ආඥාව', subStatusSi: 'භුක්තිය භාර ගැනීම ඉඩම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-38-06', poduStatus: '38', poduGroupLabel: 'පොදු 38 · 38(අ) ආඥාව', subStatusSi: 'භුක්තිය භාර ගැනීම ඉල්ලුම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu රජයේ අයිතිය (Page 3)
  { id: 'BI13-GOV-01', poduStatus: 'රජයේ අයිතිය', poduGroupLabel: 'පොදු රජයේ අයිතිය · රජයේ ඉඩම් ලියාපදිංචිය', subStatusSi: 'මායිම් සහතිකයක් මැනුම් අධිකාරිගෙන් ඉල්ලා යැව්වා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-GOV-02', poduStatus: 'රජයේ අයිතිය', poduGroupLabel: 'පොදු රජයේ අයිතිය · රජයේ ඉඩම් ලියාපදිංචිය', subStatusSi: 'මායිම් සහතිකය ලැබුණා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-GOV-03', poduStatus: 'රජයේ අයිතිය', poduGroupLabel: 'පොදු රජයේ අයිතිය · රජයේ ඉඩම් ලියාපදිංචිය', subStatusSi: 'ඉඩම ලි. ප. කිරීම සඳහා ඉඩම් රෙජිස්ට්‍රාර් වෙතින් ඉල්ලීමක් කළා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-GOV-04', poduStatus: 'රජයේ අයිතිය', poduGroupLabel: 'පොදු රජයේ අයිතිය · රජයේ ඉඩම් ලියාපදිංචිය', subStatusSi: 'ඉඩම ලියාපදිංචි කිරීමේ සහතිකය ලැබුණ', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-GOV-05', poduStatus: 'රජයේ අයිතිය', poduGroupLabel: 'පොදු රජයේ අයිතිය · රජයේ ඉඩම් ලියාපදිංචිය', subStatusSi: 'ලි. ප. කිරීමේ විස්තර ඉඩම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-GOV-06', poduStatus: 'රජයේ අයිතිය', poduGroupLabel: 'පොදු රජයේ අයිතිය · රජයේ ඉඩම් ලියාපදිංචිය', subStatusSi: 'ලි. ප. කිරීමේ විස්තර ඉල්ලුම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-GOV-07', poduStatus: 'රජයේ අයිතිය', poduGroupLabel: 'පොදු රජයේ අයිතිය · රජයේ ඉඩම් ලියාපදිංචිය', subStatusSi: 'ලිපිගොනුව වසා ලේඛණාගාරයට භාර දුන්නා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 2 හෝ 6 (Page 3 - maps to වෙනත්)
  { id: 'BI13-2OR6-01', poduStatus: '2 හෝ 6', poduGroupLabel: 'පොදු 2 හෝ 6 · මැනීමට අවහිර කිරීම', subStatusSi: 'මැනීමට අවහිර කිරීම', stageCode: '08_SECTION_6_SURVEY', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-2OR6-02', poduStatus: '2 හෝ 6', poduGroupLabel: 'පොදු 2 හෝ 6 · මැනීමට අවහිර කිරීම', subStatusSi: 'මැනීමට අවහිර කරන බවට මැනුම් අධිකාරියෙන් වාර්තා වුණා', stageCode: '08_SECTION_6_SURVEY', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-2OR6-03', poduStatus: '2 හෝ 6', poduGroupLabel: 'පොදු 2 හෝ 6 · මැනීමට අවහිර කිරීම', subStatusSi: 'මැනුම් කිරීමට ආරක්ෂාව සලසන ලෙස පොලිස් ස්ථානාධිපතිට දැනුම් දුන්නා', stageCode: '08_SECTION_6_SURVEY', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 15 (Page 3)
  { id: 'BI13-15-01', poduStatus: '15', poduGroupLabel: 'පොදු 15 · 15 වගන්තිය', subStatusSi: '7 දැන්වීම යටතේ හිමිකම් කියන්නෙකු ඉදිරිපත් නොවීම', stageCode: '11_SECTION_9', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-15-02', poduStatus: '15', poduGroupLabel: 'පොදු 15 · 15 වගන්තිය', subStatusSi: '15 වගන්තියේ දැන්වීම පිළියෙල කළා', stageCode: '11_SECTION_9', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-15-03', poduStatus: '15', poduGroupLabel: 'පොදු 15 · 15 වගන්තිය', subStatusSi: 'ග්‍රා. නි. ලවා ඉඩමේ ප්‍රසිද්ධ කරවූවා', stageCode: '11_SECTION_9', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-15-04', poduStatus: '15', poduGroupLabel: 'පොදු 15 · 15 වගන්තිය', subStatusSi: 'නැවත පරීක්ෂණ ආරම්භ කළා', stageCode: '11_SECTION_9', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 44 (Page 4-5)
  { id: 'BI13-44-01', poduStatus: '44', poduGroupLabel: 'පොදු 44 · 44 පැවරීම', subStatusSi: 'පැවරීම සඳහා ඉඩම් අමාත්‍යාංශයේ අනුමැතිය ඉල්ලුවා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-44-02', poduStatus: '44', poduGroupLabel: 'පොදු 44 · 44 පැවරීම', subStatusSi: 'අනුමැතිය ලැබුණ', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-44-03', poduStatus: '44', poduGroupLabel: 'පොදු 44 · 44 පැවරීම', subStatusSi: 'පැවරුම් සහතිකය පිළියෙල කළා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-44-04', poduStatus: '44', poduGroupLabel: 'පොදු 44 · 44 පැවරීම', subStatusSi: 'පැවරුම් සහතිකය මුද්‍රණය සඳහා භාර දුන්නා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-44-05', poduStatus: '44', poduGroupLabel: 'පොදු 44 · 44 පැවරීම', subStatusSi: 'මුද්‍රිත ගැසට් පත ලැබුණ', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-44-06', poduStatus: '44', poduGroupLabel: 'පොදු 44 · 44 පැවරීම', subStatusSi: 'අදාළ ආයතනයට දැනුම් දුන්නා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-44-07', poduStatus: '44', poduGroupLabel: 'පොදු 44 · 44 පැවරීම', subStatusSi: 'ඉඩම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-44-08', poduStatus: '44', poduGroupLabel: 'පොදු 44 · 44 පැවරීම', subStatusSi: 'ඉල්ලුම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 39 (Page 5: 39(1) & 39 අ (1))
  { id: 'BI13-39-01', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39(1) ප්‍රත්‍යාදිෂ්ට කිරීම', subStatusSi: 'නියෝගය සහිත ගැසට් පත අමාත්‍යාංශයෙන් ලැබුණ', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39-02', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39(1) ප්‍රත්‍යාදිෂ්ට කිරීම', subStatusSi: 'ඉඩම් හිමියන්ට දැනුම් දුන්නා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39-03', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39(1) ප්‍රත්‍යාදිෂ්ට කිරීම', subStatusSi: 'ග්‍රා. නි. ලවා ප්‍රසිද්ධ කරවූවා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39A-01', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39 අ (1) යටතේ අවසතු කිරීම', subStatusSi: 'ඉඩම් අමාත්‍යාංශයෙන් වාර්තාවක් කැඳවනු ලැබුවා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39A-02', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39 අ (1) යටතේ අවසතු කිරීම', subStatusSi: 'වාර්තාව සැපයුවා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39A-03', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39 අ (1) යටතේ අවසතු කිරීම', subStatusSi: 'අවසතු ආඥාව සහිත ගැසට්පත ලැබුණ', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39A-04', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39 අ (1) යටතේ අවසතු කිරීම', subStatusSi: 'ග්‍රා. නි. ලවා ප්‍රසිද්ධ කරවූවා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39A-05', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39 අ (1) යටතේ අවසතු කිරීම', subStatusSi: 'ආඥාව භාෂාත්‍රයෙන් පිළියෙල කළා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39A-06', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39 අ (1) යටතේ අවසතු කිරීම', subStatusSi: 'පුවත්පත්වල පල කළා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39A-07', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39 අ (1) යටතේ අවසතු කිරීම', subStatusSi: 'නියමය ඉඩමේද ප්‍රසිද්ධ කරවූවා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39A-08', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39 අ (1) යටතේ අවසතු කිරීම', subStatusSi: 'අයිතිකරුවන්ට ඉඩමේ භුක්තිය ලිඛිතව භාර දුන්නා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39A-09', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39 අ (1) යටතේ අවසතු කිරීම', subStatusSi: 'ඉඩම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-39A-10', poduStatus: '39', poduGroupLabel: 'පොදු 39 · 39 අ (1) යටතේ අවසතු කිරීම', subStatusSi: 'ඉල්ලුම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '16_SECTION_38', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 42 (Page 5 - maps to වෙනත්)
  { id: 'BI13-42-01', poduStatus: '42', poduGroupLabel: 'පොදු 42 · 42 ඉවත් කිරීම', subStatusSi: 'අදාළ ලියවිලි සහිත මෝසමක් පිළියෙල කළා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-42-02', poduStatus: '42', poduGroupLabel: 'පොදු 42 · 42 ඉවත් කිරීම', subStatusSi: 'මහේස්ත්‍රාත් උසාවියට ඉදිරිපත් කළා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-42-03', poduStatus: '42', poduGroupLabel: 'පොදු 42 · 42 ඉවත් කිරීම', subStatusSi: 'ඉවත් කිරීමේ උසාවි නියෝගය ලැබුණ', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-42-04', poduStatus: '42', poduGroupLabel: 'පොදු 42 · 42 ඉවත් කිරීම', subStatusSi: 'කැමැත්තෙන් ඉවත් වුණා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-42-05', poduStatus: '42', poduGroupLabel: 'පොදු 42 · 42 ඉවත් කිරීම', subStatusSi: 'පිස්කල් මඟින් නිරවුල් භුක්තිය බාරගත්තා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },

  // Podu 50 (Page 5)
  { id: 'BI13-50-01', poduStatus: '50', poduGroupLabel: 'පොදු 50 · 50 වගන්තිය', subStatusSi: 'ඉඩම් අමාත්‍යාංශයෙන් නියමය ලැබුණ', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-50-02', poduStatus: '50', poduGroupLabel: 'පොදු 50 · 50 වගන්තිය', subStatusSi: 'ඒ බව හිමිකම් කියන්නන්ට ලිඛිතව දැනුම් දුන්නා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
  { id: 'BI13-50-03', poduStatus: '50', poduGroupLabel: 'පොදු 50 · 50 වගන්තිය', subStatusSi: 'ඉඩම් අමාත්‍යාංශයට වාර්තා කළා', stageCode: '17_HANDOVER', allowedDays: 14, periodLabelSi: 'සති 02' },
];

export function stageToDefaultPodu(stageCode?: AcquisitionStageCode): PoduStatusCode {
  switch (stageCode) {
    case '03_SECTION_2':
    case '04_ADVANCE_TRACING':
    case '01_APPLICATION':
    case '02_MINISTRY_APPROVAL':
      return '2';
    case '05_SECTION_4':
    case '06_OBJECTION_INQUIRY':
      return '4';
    case '07_SECTION_5':
      return '5';
    case '08_SECTION_6_SURVEY':
      return '6';
    case '09_SECTION_7':
    case '10_SECTION_8':
      return '7';
    case '11_SECTION_9':
      return '9';
    case '12_SECTION_10':
    case '13_VALUATION':
      return '10';
    case '14_SECTION_17_AWARD':
      return '17';
    case '15_COMPENSATION':
      return 'වන්දි';
    case '16_SECTION_38':
    case '16A_SECTION_38A_PROVISO':
      return '38';
    case '17_HANDOVER':
      return 'රජයේ අයිතිය';
    default:
      return '2';
  }
}

export function resolveSubStatusDef(
  subStatusText?: string,
  fallbackStage?: AcquisitionStageCode,
  customStatuses: BI13StatusOption[] = []
): BI13StatusOption | undefined {
  const catalog = [...customStatuses, ...BI13_SUB_STATUSES];
  if (subStatusText) {
    const clean = subStatusText.trim();
    const byId = catalog.find((s) => s.id === clean);
    if (byId) return byId;
    const exact = catalog.find((s) => s.subStatusSi === clean);
    if (exact) return exact;
    const partial = catalog.find(
      (s) => clean.includes(s.subStatusSi) || s.subStatusSi.includes(clean)
    );
    if (partial) return partial;
  }
  if (fallbackStage) {
    return catalog.find((s) => s.stageCode === fallbackStage);
  }
  return undefined;
}

export function resolveParcelPoduStatus(
  parcel: Pick<LandParcel, 'podu_status' | 'sub_status' | 'current_status'>,
  customStatuses: BI13StatusOption[] = []
): PoduStatusCode {
  if (parcel.podu_status) {
    const found = [...customStatuses, ...BI13_SUB_STATUSES].find((s) => s.poduStatus === parcel.podu_status);
    if (found) return found.poduStatus;
    if ((QUARTERLY_PODU_COLUMNS as readonly string[]).includes(parcel.podu_status)) {
      return parcel.podu_status as PoduStatusCode;
    }
    if (parcel.podu_status === '2 හෝ 6' || parcel.podu_status === '42') {
      return parcel.podu_status;
    }
    return parcel.podu_status as PoduStatusCode;
  }
  if (parcel.sub_status) {
    const def = resolveSubStatusDef(parcel.sub_status, parcel.current_status, customStatuses);
    if (def) return def.poduStatus;
  }
  return stageToDefaultPodu(parcel.current_status);
}

export function resolveMatrixPoduColumn(podu: PoduStatusCode): QuarterlyPoduColumn | 'වෙනත්' {
  if (podu === '2 හෝ 6' || podu === '42') return 'වෙනත්';
  if ((QUARTERLY_PODU_COLUMNS as readonly string[]).includes(podu)) {
    return podu as QuarterlyPoduColumn;
  }
  return 'වෙනත්';
}

export function normalizeStageFromSheetStatus(rawStatus?: string): AcquisitionStageCode {
  const clean = String(rawStatus || '').trim();
  if (!clean) return '03_SECTION_2';
  const exact = ACQUISITION_STAGES.find((s) => s.code === clean);
  if (exact) return exact.code;
  const biMatch = resolveSubStatusDef(clean);
  if (biMatch) return biMatch.stageCode;

  const upper = clean.toUpperCase();
  if (upper.includes('HANDOVER') || upper.includes('REGISTRATION')) return '17_HANDOVER';
  if (upper.includes('38A') || upper.includes('PROVISO') || upper.includes('URGENT')) return '16A_SECTION_38A_PROVISO';
  if (upper.includes('38') || upper.includes('VEST')) return '16_SECTION_38';
  if (upper.includes('COMPENSATION_ISSUED') || upper.includes('PAID') || upper.includes('PAYMENT')) return '15_COMPENSATION';
  if (upper.includes('SECTION_17') || upper.includes('DECLARED') || upper.includes('AWARD')) return '14_SECTION_17_AWARD';
  if (upper.includes('VALUATION')) return '13_VALUATION';
  if (upper.includes('SECTION_10')) return '12_SECTION_10';
  if (upper.includes('SECTION_9')) return '11_SECTION_9';
  if (upper.includes('SECTION_8')) return '10_SECTION_8';
  if (upper.includes('SECTION_7')) return '09_SECTION_7';
  if (upper.includes('SECTION_6') || upper.includes('SURVEY')) return '08_SECTION_6_SURVEY';
  if (upper.includes('SECTION_5')) return '07_SECTION_5';
  if (upper.includes('OBJECTION')) return '06_OBJECTION_INQUIRY';
  if (upper.includes('SECTION_4')) return '05_SECTION_4';
  if (upper.includes('TRACING')) return '04_ADVANCE_TRACING';
  if (upper.includes('SECTION_2')) return '03_SECTION_2';
  if (upper.includes('MINISTRY')) return '02_MINISTRY_APPROVAL';
  return '03_SECTION_2';
}

export function generateNextParcelId(
  projectCode: string,
  existingParcels: LandParcel[],
  projectId?: string
): string {
  const cleanCode = projectCode.trim() || 'MTR-LA';
  const escapedCode = cleanCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const codePattern = new RegExp(`^${escapedCode}\\/L-(\\d+)$`, 'i');
  const genericSuffixPattern = /\/L-(\d+)$/i;

  let maxNum = 0;
  for (const pcl of existingParcels) {
    const candidates = [pcl.parcel_id, pcl.id, pcl.parcel_number].filter(Boolean) as string[];
    const belongsToProject =
      (pcl.project_code && pcl.project_code.trim().toLowerCase() === cleanCode.toLowerCase()) ||
      (projectId && pcl.project_id === projectId) ||
      candidates.some((c) => c.trim().toLowerCase().startsWith(`${cleanCode.toLowerCase()}/l-`));

    if (!belongsToProject) continue;

    for (const cand of candidates) {
      const trimmed = cand.trim();
      const exactMatch = trimmed.match(codePattern) || trimmed.match(genericSuffixPattern);
      if (exactMatch) {
        const n = Number(exactMatch[1]);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
  }

  return `${cleanCode}/L-${maxNum + 1}`;
}

export function generateNextPersonId(parcelId: string, existingPersons: LandPerson[]): string {
  const cleanParcel = parcelId.trim();
  if (!cleanParcel) return `PER-${String(Date.now()).slice(-6)}`;
  const escapedParcel = cleanParcel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parcelPattern = new RegExp(`^${escapedParcel}\\/P-(\\d+)$`, 'i');
  const genericSuffixPattern = /\/P-(\d+)$/i;

  let maxNum = 0;
  for (const per of existingPersons) {
    const candidates = [per.personal_id, per.person_id, per.id].filter(Boolean) as string[];
    const belongsToParcel =
      (per.parcel_id && per.parcel_id.trim().toLowerCase() === cleanParcel.toLowerCase()) ||
      candidates.some((c) => c.trim().toLowerCase().startsWith(`${cleanParcel.toLowerCase()}/p-`));

    if (!belongsToParcel) continue;

    for (const cand of candidates) {
      const trimmed = cand.trim();
      const exactMatch = trimmed.match(parcelPattern) || trimmed.match(genericSuffixPattern);
      if (exactMatch) {
        const n = Number(exactMatch[1]);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
  }

  return `${cleanParcel}/P-${maxNum + 1}`;
}

export interface ParsedGazetteRef {
  name: string;
  url: string;
  gazette_type?: GazetteCategoryCode;
  gazette_no?: string;
  gazette_date?: string;
  is_amended?: boolean;
  amendment_note?: string;
  amended_at?: string;
  amended_by?: string;
  archivedToZipAt?: string;
  archiveZipName?: string;
}

export function extractTotalExtentFromRemarks(remarks: string): {
  cleanRemarks: string;
  totalExtent: string;
  gazetteDriveUrls: ParsedGazetteRef[];
} {
  let clean = String(remarks || '');
  let totalExtent = '';
  const extentMatch = clean.match(/\[(?:Total Extent|මුළු භූමි ප්‍රමාණය)\s*:\s*([^\]]+)\]/i);
  if (extentMatch) {
    totalExtent = extentMatch[1].trim();
    clean = clean.replace(extentMatch[0], '').trim();
  }

  const gazetteDriveUrls: ParsedGazetteRef[] = [];
  const gazRegex = /\[GazetteFile\s*:\s*([^\]]+)\]/gi;
  let m: RegExpExecArray | null;
  while ((m = gazRegex.exec(clean)) !== null) {
    const segs = m[1].split('|').map((s) => s.trim());
    if (segs.length < 2) continue;
    const gName = segs[0];
    const gTarget = segs[1];
    const meta: Partial<ParsedGazetteRef> = {};
    for (let i = 2; i < segs.length; i++) {
      const seg = segs[i];
      const eq = seg.indexOf('=');
      if (eq === -1) continue;
      const k = seg.slice(0, eq).trim();
      const v = seg.slice(eq + 1).trim();
      try {
        const decoded = decodeURIComponent(v);
        if (k === 'type') meta.gazette_type = decoded as GazetteCategoryCode;
        else if (k === 'no') meta.gazette_no = decoded;
        else if (k === 'date') meta.gazette_date = decoded;
        else if (k === 'amended') meta.is_amended = decoded === '1' || decoded === 'true';
        else if (k === 'note') meta.amendment_note = decoded;
        else if (k === 'at') meta.amended_at = decoded;
        else if (k === 'by') meta.amended_by = decoded;
      } catch {
        if (k === 'type') meta.gazette_type = v as GazetteCategoryCode;
      }
    }
    if (gTarget.startsWith('ARCHIVED_ZIP:')) {
      const rest = gTarget.slice('ARCHIVED_ZIP:'.length);
      const parts = rest.split('::');
      gazetteDriveUrls.push({
        name: gName,
        url: '',
        archivedToZipAt: parts[0] || new Date().toISOString().slice(0, 10),
        archiveZipName: parts[1] || 'ZIP Backup',
        ...meta,
      });
    } else {
      gazetteDriveUrls.push({ name: gName, url: gTarget, ...meta });
    }
  }
  clean = clean.replace(/\[GazetteFile\s*:[^\]]+\]/gi, '').trim();

  return { cleanRemarks: clean, totalExtent, gazetteDriveUrls };
}

export function mergeTotalExtentIntoRemarks(
  remarks: string,
  totalExtent: string,
  gazetteFiles?: ProjectGazetteFile[]
): string {
  const { cleanRemarks } = extractTotalExtentFromRemarks(remarks);
  const parts: string[] = [];
  const ext = String(totalExtent || '').trim();
  if (ext) parts.push(`[මුළු භූමි ප්‍රමාණය: ${ext}]`);
  for (const gf of gazetteFiles || []) {
    const metaParts: string[] = [];
    if (gf.gazette_type) metaParts.push(`type=${encodeURIComponent(gf.gazette_type)}`);
    if (gf.gazette_no) metaParts.push(`no=${encodeURIComponent(gf.gazette_no)}`);
    if (gf.gazette_date) metaParts.push(`date=${encodeURIComponent(gf.gazette_date)}`);
    if (gf.is_amended) metaParts.push('amended=1');
    if (gf.amendment_note) metaParts.push(`note=${encodeURIComponent(gf.amendment_note)}`);
    if (gf.amended_at) metaParts.push(`at=${encodeURIComponent(gf.amended_at)}`);
    if (gf.amended_by) metaParts.push(`by=${encodeURIComponent(gf.amended_by)}`);
    const suffix = metaParts.length ? ` | ${metaParts.join(' | ')}` : '';
    const safeName = String(gf.name || 'gazette').replace(/[\[\]|]/g, ' ');
    if (gf.archivedToZipAt) {
      parts.push(`[GazetteFile: ${safeName} | ARCHIVED_ZIP:${gf.archivedToZipAt}::${gf.archiveZipName || 'ZIP Backup'}${suffix}]`);
    } else if (gf.url) {
      parts.push(`[GazetteFile: ${safeName} | ${gf.url}${suffix}]`);
    } else if (gf.gazette_type || gf.gazette_no) {
      parts.push(`[GazetteFile: ${safeName} | LOCAL_FILE${suffix}]`);
    }
  }
  if (cleanRemarks) parts.push(cleanRemarks);
  return parts.join(' ').trim();
}

export interface BilingualOption {
  code: string;
  si: string;
  ta: string;
  en: string;
}

export const OWNERSHIP_TYPE_OPTIONS: BilingualOption[] = [
  { code: 'Sole Owner', si: 'තනි හිමිකරු', ta: 'தனி உரிமையாளர்', en: 'Sole Owner' },
  { code: 'Co-Owner', si: 'සම හිමිකරු', ta: 'இணை உரிமையாளர்', en: 'Co-Owner' },
  { code: 'Heir', si: 'උරුමක්කරු', ta: 'வாரிசுதாரர்', en: 'Heir' },
  { code: 'Mortgagee', si: 'උකස්කරු', ta: 'அடகுதாரர்', en: 'Mortgagee' },
  { code: 'Lessee', si: 'බදුකරු', ta: 'குத்தகைதாரர்', en: 'Lessee' },
  { code: 'Tenant', si: 'පදිංචිකරු', ta: 'குடியிருப்பாளர்', en: 'Tenant' },
];

export const PERSON_STATUS_OPTIONS: BilingualOption[] = [
  {
    code: '9 වගන්තියේ පරීක්ෂණ ඇරඹුවා',
    si: '9 වගන්තියේ පරීක්ෂණ ඇරඹුවා',
    ta: 'பிரிவு 9 விசாரணை ஆரம்பம்',
    en: 'Section 9 Inquiry Started',
  },
  {
    code: 'අධිකරණය වෙත යොමු කර ඇත',
    si: 'අධිකරණය වෙත යොමු කර ඇත',
    ta: 'நீதிமன்றத்திற்கு அனுப்பப்பட்டது',
    en: 'Referred to Court',
  },
  {
    code: '10(1)(අ) තීරණය නිකුත් කළා',
    si: '10(1)(අ) තීරණය නිකුත් කළා',
    ta: '10(1)(அ) தீர்மானம் வெளியிடப்பட்டது',
    en: '10(1)(a) Decision Issued',
  },
  {
    code: 'තක්සේරු වාර්තාව ඉල්ලා යැව්වා',
    si: 'තක්සේරු වාර්තාව ඉල්ලා යැව්වා',
    ta: 'மதிப்பீட்டு அறிக்கை கோரப்பட்டது',
    en: 'Valuation Report Requested',
  },
  {
    code: 'තක්සේරු වාර්තාව ලැබුණා',
    si: 'තක්සේරු වාර්තාව ලැබුණා',
    ta: 'மதிப்பீட்டு அறிக்கை கிடைத்தது',
    en: 'Valuation Report Received',
  },
  {
    code: '17 වන්දි ප්‍රකාශ කළා',
    si: '17 වන්දි ප්‍රකාශ කළා',
    ta: 'பிரிவு 17 நட்டஈடு அறிவிக்கப்பட்டது',
    en: 'Section 17 Compensation Declared',
  },
  {
    code: '17 වන්දි නිකුත් කළා',
    si: '17 වන්දි නිකුත් කළා',
    ta: 'பிரிவு 17 நட்டஈடு வழங்கப்பட்டது',
    en: 'Section 17 Compensation Issued',
  },
];

export const COMPENSATION_STATUS_OPTIONS: BilingualOption[] = [
  {
    code: 'අදාළ ආයතනයෙන් වන්දි මුදල සපයා ගත්තා',
    si: 'අදාළ ආයතනයෙන් වන්දි මුදල සපයා ගත්තා',
    ta: 'தொடர்புடைய நிறுவனத்திலிருந்து நட்டஈடு பெறப்பட்டது',
    en: 'Compensation Amount Obtained from Institution',
  },
  {
    code: 'වන්දි ප්‍රතිපාදන ඉඩම් අමාත්‍යාංශයෙන් ඉල්ලා යැව්වා',
    si: 'වන්දි ප්‍රතිපාදන ඉඩම් අමාත්‍යාංශයෙන් ඉල්ලා යැව්වා',
    ta: 'காணி அமைச்சிடம் நட்டஈட்டு நிதி கோரப்பட்டது',
    en: 'Compensation Provisions Requested from Ministry of Lands',
  },
  {
    code: 'මුදල් ප්‍රතිපාදන දිස්ත්‍රික් ලේකම් වෙතින් ලැබුණා',
    si: 'මුදල් ප්‍රතිපාදන දිස්ත්‍රික් ලේකම් වෙතින් ලැබුණා',
    ta: 'மாவட்ட செயலாளரிடமிருந்து நிதி கிடைத்தது',
    en: 'Provisions Received from District Secretary',
  },
  {
    code: 'වන්දි ගෙවීමේ වවුචර් අත්සන් කරවා ගත්තා',
    si: 'වන්දි ගෙවීමේ වවුචර් අත්සන් කරවා ගත්තා',
    ta: 'நட்டஈடு கொடுப்பனவு வவுச்சர் கையொப்பமிடப்பட்டது',
    en: 'Compensation Payment Voucher Signed',
  },
  {
    code: 'ගිණුම් අංශයට යොමු කළා',
    si: 'ගිණුම් අංශයට යොමු කළා',
    ta: 'கணக்குப் பிரிவுக்கு அனுப்பப்பட்டது',
    en: 'Referred to Accounts Division',
  },
  {
    code: 'වන්දි චෙක්පත නිකුත් කළා',
    si: 'වන්දි චෙක්පත නිකුත් කළා',
    ta: 'நட்டஈடு காசோலை வழங்கப்பட்டது',
    en: 'Compensation Cheque Issued',
  },
];

export const INTEREST_STATUS_OPTIONS: BilingualOption[] = [
  {
    code: 'පොලී ගණනය කළා',
    si: 'පොලී ගණනය කළා',
    ta: 'வட்டி கணக்கிடப்பட்டது',
    en: 'Interest Calculated',
  },
  {
    code: 'පොලී මුදල අදාළ ආයතනයෙන් ලබා ගත්තා',
    si: 'පොලී මුදල අදාළ ආයතනයෙන් ලබා ගත්තා',
    ta: 'தொடர்புடைய நிறுவனத்திலிருந்து வட்டி பெறப்பட்டது',
    en: 'Interest Amount Obtained from Institution',
  },
  {
    code: 'පොලී මුදල දිස්ත්‍රික් ලේකම් වෙතින් ලැබුණා',
    si: 'පොලී මුදල දිස්ත්‍රික් ලේකම් වෙතින් ලැබුණා',
    ta: 'மாவட்ட செயலாளரிடமிருந்து வட்டி நிதி கிடைத்தது',
    en: 'Interest Amount Received from District Secretary',
  },
  {
    code: 'පොලී මුදල් වවුචර් අත්සන් කරවා ගත්තා',
    si: 'පොලී මුදල් වවුචර් අත්සන් කරවා ගත්තා',
    ta: 'வட்டி கொடுப்பனவு வவுச்சர் கையொப்பமிடப்பட்டது',
    en: 'Interest Payment Voucher Signed',
  },
  {
    code: 'ගිණුම් අංශයට යොමු කළා',
    si: 'ගිණුම් අංශයට යොමු කළා',
    ta: 'கணக்குப் பிரிவுக்கு அனுப்பப்பட்டது',
    en: 'Referred to Accounts Division',
  },
  {
    code: 'පොලී චෙක්පත නිකුත් කළා',
    si: 'පොලී චෙක්පත නිකුත් කළා',
    ta: 'வட்டி காசோலை வழங்கப்பட்டது',
    en: 'Interest Cheque Issued',
  },
  {
    code: 'අධිකරණයේ තැන්පත් කළා',
    si: 'අධිකරණයේ තැන්පත් කළා',
    ta: 'நீதிமன்றத்தில் வைப்பு செய்யப்பட்டது',
    en: 'Deposited in Court',
  },
];

export function formatOptionByLang(
  raw: string | undefined,
  options: BilingualOption[],
  lang: Language
): string {
  const clean = String(raw || '').trim();
  if (!clean) return '—';
  const low = clean.toLowerCase();
  const match = options.find(
    (o) =>
      o.code.toLowerCase() === low ||
      o.si.toLowerCase() === low ||
      o.en.toLowerCase() === low ||
      o.ta.toLowerCase() === low
  );
  if (!match) return clean;
  if (lang === 'si') return match.si;
  if (lang === 'ta') return match.ta;
  return match.en;
}

export function isPerson10_1aStatus(status?: string): boolean {
  const s = String(status || '').trim().toLowerCase();
  if (!s) return false;
  return (
    s.includes('10(1)(අ)') ||
    s.includes('10(1)(a)') ||
    s.includes('10 (1) (අ)') ||
    s.includes('12_section_10') ||
    s.includes('section 10')
  );
}

export function isRecordSettledStatus(status?: string): boolean {
  const s = String(status || '').trim().toLowerCase();
  if (!s) return false;
  return (
    s === 'paid' ||
    s === 'completed' ||
    s.includes('චෙක්පත නිකුත් කළා') ||
    s.includes('cheque issued') ||
    s.includes('අධිකරණයේ තැන්පත් කළා') ||
    s.includes('deposited in court') ||
    s.includes('compensation_issued') ||
    s.includes('17 වන්දි නිකුත් කළා')
  );
}

export function extractWhtFromNotes(notes?: string): {
  rate: number;
  taxAmount: number;
  netAmount: number | null;
} {
  const raw = String(notes || '');
  const m = raw.match(/\[WHT:\s*([\d.]+)%\s*\|\s*Tax:\s*([\d.,]+)\s*\|\s*Net:\s*([\d.,]+)\]/i);
  if (!m) return { rate: 0, taxAmount: 0, netAmount: null };
  return {
    rate: Number(m[1]) || 0,
    taxAmount: Number(m[2].replace(/,/g, '')) || 0,
    netAmount: Number(m[3].replace(/,/g, '')) || 0,
  };
}

export function mergeWhtIntoNotes(
  notes: string,
  rate: number,
  taxAmount: number,
  netAmount: number
): string {
  const clean = String(notes || '').replace(/\[WHT:[^\]]+\]/gi, '').trim();
  if (!rate && !taxAmount) return clean;
  const tag = `[WHT: ${rate}% | Tax: ${taxAmount} | Net: ${netAmount}]`;
  return clean ? `${tag} ${clean}` : tag;
}

export function parseFlexibleDateMs(dateStr?: string): number {
  const raw = String(dateStr || '').trim();
  if (!raw || raw === '-' || raw === '—') return NaN;

  // Handle ISO or dot/slash YYYY-MM-DD / YYYY.MM.DD / YYYY/MM/DD (with optional time)
  const ymdMatch = raw.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?:[T\s].*)?$/);
  if (ymdMatch) {
    const y = Number(ymdMatch[1]);
    const m = Number(ymdMatch[2]);
    const d = Number(ymdMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return Date.UTC(y, m - 1, d);
    }
  }

  // Handle DD/MM/YYYY or MM/DD/YYYY or DD.MM.YYYY (common in Excel/Google Sheets exports)
  const dmyMatch = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:[T\s].*)?$/);
  if (dmyMatch) {
    const p1 = Number(dmyMatch[1]);
    const p2 = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    // If first part > 12, it's definitely DD/MM/YYYY; otherwise prefer DD/MM/YYYY for Sri Lankan sheets unless second part > 12
    const day = p2 > 12 ? p2 : p1;
    const month = p2 > 12 ? p1 : p2;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return Date.UTC(y, month - 1, day);
    }
  }

  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : NaN;
}

export function normalizeIsoDate(dateStr?: string): string {
  const ms = parseFlexibleDateMs(dateStr);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms).toISOString().slice(0, 10);
}

export function computeSlaDueDate(enteredDate: string, allowedDays: number): string {
  const baseMs = parseFlexibleDateMs(enteredDate);
  const safeBase = Number.isFinite(baseMs) ? baseMs : Date.now();
  return new Date(safeBase + Math.max(1, allowedDays) * 86400000).toISOString().slice(0, 10);
}

export function deriveParcelWorkflowAlerts(
  dataset: Pick<LandAcquisitionDataset, 'land_parcel' | 'status_workflow_alerts' | 'custom_statuses'>
): StatusWorkflowAlert[] {
  const customStatuses = dataset.custom_statuses || [];
  const explicitAlerts = dataset.status_workflow_alerts || [];
  const coveredParcelKeys = new Set<string>();
  for (const alr of explicitAlerts) {
    if (alr.parcel_id) coveredParcelKeys.add(alr.parcel_id.trim().toLowerCase());
  }

  const derived: StatusWorkflowAlert[] = [...explicitAlerts];

  for (const pcl of dataset.land_parcel || []) {
    const key1 = pcl.id?.trim().toLowerCase();
    const key2 = pcl.parcel_id?.trim().toLowerCase();
    const key3 = pcl.parcel_number?.trim().toLowerCase();
    if (
      (key1 && coveredParcelKeys.has(key1)) ||
      (key2 && coveredParcelKeys.has(key2)) ||
      (key3 && coveredParcelKeys.has(key3))
    ) {
      continue;
    }

    const poduStatus = resolveParcelPoduStatus(pcl, customStatuses);
    if (poduStatus === 'රජයේ අයිතිය' || pcl.current_status === '17_HANDOVER') {
      continue;
    }

    const enteredIso = normalizeIsoDate(pcl.status_date) || normalizeIsoDate(pcl.created_at);
    if (!enteredIso) continue;

    const stageIdx = ACQUISITION_STAGES.findIndex((s) => s.code === pcl.current_status);
    const currentDef = stageIdx >= 0 ? ACQUISITION_STAGES[stageIdx] : ACQUISITION_STAGES[2];
    const nextStageDef =
      ACQUISITION_STAGES[Math.min(ACQUISITION_STAGES.length - 1, Math.max(0, stageIdx + 1))] ||
      currentDef;
    const subDef = resolveSubStatusDef(pcl.sub_status || pcl.sheet_raw_status, pcl.current_status, customStatuses);
    const allowedDays = pcl.allowed_days || subDef?.allowedDays || currentDef?.defaultAllowedDays || 14;
    const dueDate = computeSlaDueDate(enteredIso, allowedDays);
    const periodLabel =
      pcl.period_label ||
      subDef?.periodLabelSi ||
      (allowedDays >= 28 ? 'මාස 01' : allowedDays >= 21 ? 'සති 03' : 'සති 02');

    derived.push({
      id: `AUTO-ALR-${pcl.id}`,
      workflow_code: subDef ? `BI13-${poduStatus}` : `SLA-${pcl.current_status}`,
      project_id: pcl.project_id,
      parcel_id: pcl.id,
      person_id: '',
      compensation_id: '',
      interest_id: '',
      latest_status: pcl.current_status,
      next_status: nextStageDef.code,
      allowed_days: allowedDays,
      entered_date: enteredIso,
      due_date: dueDate,
      is_completed: false,
      completed_by: '',
      completed_at: '',
      created_at: pcl.created_at || enteredIso,
      updated_at: pcl.status_date || enteredIso,
      sub_status: pcl.sub_status || subDef?.subStatusSi || '',
      podu_status: poduStatus,
      period_label: periodLabel,
      status_note: subDef?.optionalNote,
    });
  }

  return derived;
}

export function parseExtentToHectares(extentStr: string | number | undefined | null): number {
  if (extentStr === undefined || extentStr === null) return 0;
  if (typeof extentStr === 'number') {
    return Number.isFinite(extentStr) && extentStr > 0 ? extentStr : 0;
  }
  const s = String(extentStr).trim();
  if (!s || s === '—' || s === '-') return 0;

  // Normalize comma decimal or thousand separators cautiously
  const cleanNum = (v: string) => Number(v.replace(/,/g, ''));

  // 1. Direct Hectare formats: suffix ("0.245 ha", "1.2 Hectares", "0.50 හෙක්", "0.25 හෙ.") or prefix ("Ha. 0.25", "හෙ. 0.25")
  const haSuffix = s.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:ha\.?|hec\.?|hectare|hectares|හෙක්ටයාර|හෙක්\.?|හෙ\.)(?:\s|$|\))/i);
  if (haSuffix) {
    const val = cleanNum(haSuffix[1]);
    return Number.isFinite(val) ? val : 0;
  }
  const haPrefix = s.match(/(?:^|\s|\()(?:ha\.?|hec\.?|hectare|hectares|හෙක්ටයාර|හෙක්\.?|හෙ\.)\s*[:\-]?\s*(\d[\d,]*(?:\.\d+)?)/i);
  if (haPrefix) {
    const val = cleanNum(haPrefix[1]);
    return Number.isFinite(val) ? val : 0;
  }

  // 2. Sri Lankan A-R-P format with letters (English or Sinhala), e.g., "0A-1R-14.5P", "0A.1R.14P", "0A1R14P", "අ 0 රූ 1 ප 14"
  const arpFull = s.match(
    /(\d+(?:\.\d+)?)\s*(?:A|අ\.?|අක්කර)[\s.\-,/]*(\d+(?:\.\d+)?)\s*(?:R|රූ\.?|රූඩ්)[\s.\-,/]*(\d+(?:\.\d+)?)\s*(?:P|ප\.?|පර්චස්)?/i
  );
  if (arpFull) {
    const acres = Number(arpFull[1] || 0);
    const roods = Number(arpFull[2] || 0);
    const perches = Number(arpFull[3] || 0);
    const totalPerches = acres * 160 + roods * 40 + perches;
    return Number((totalPerches * 0.002529285264).toFixed(4));
  }

  // Partial A-R (e.g., "1A-2R") or R-P (e.g., "2R-15P")
  const arOnly = s.match(/(\d+(?:\.\d+)?)\s*(?:A|අ\.?|අක්කර)[\s.\-,/]+(\d+(?:\.\d+)?)\s*(?:R|රූ\.?|රූඩ්)/i);
  if (arOnly) {
    const acres = Number(arOnly[1] || 0);
    const roods = Number(arOnly[2] || 0);
    return Number(((acres * 160 + roods * 40) * 0.002529285264).toFixed(4));
  }
  const rpOnly = s.match(/(\d+(?:\.\d+)?)\s*(?:R|රූ\.?|රූඩ්)[\s.\-,/]+(\d+(?:\.\d+)?)\s*(?:P|ප\.?|පර්චස්)/i);
  if (rpOnly) {
    const roods = Number(rpOnly[1] || 0);
    const perches = Number(rpOnly[2] || 0);
    return Number(((roods * 40 + perches) * 0.002529285264).toFixed(4));
  }

  // 3. Bare Sri Lankan A-R-P triple without letters: e.g., "0-1-12.5", "0/1/12", "0.1.12.5" (requires 2+ separators)
  const bareArp = s.match(/(?:^|\s)(\d+)\s*[-./]\s*(\d+)\s*[-./]\s*(\d+(?:\.\d+)?)(?:\s|$)/);
  if (bareArp) {
    const acres = Number(bareArp[1] || 0);
    const roods = Number(bareArp[2] || 0);
    const perches = Number(bareArp[3] || 0);
    if (roods < 4 && perches < 40) {
      const totalPerches = acres * 160 + roods * 40 + perches;
      return Number((totalPerches * 0.002529285264).toFixed(4));
    }
  }

  // 4. Square meters / sq.m / m2
  const sqmMatch = s.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:sq\.?\s*m|sqm|m2|m²|ව\.?මී\.?)/i);
  if (sqmMatch) {
    const sqm = cleanNum(sqmMatch[1]);
    return Number.isFinite(sqm) ? Number((sqm / 10000).toFixed(4)) : 0;
  }

  // 5. Acres only
  const acreMatch = s.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:acres?|ac\.?|අක්කර|අ\.?)(?:\s|$|\))/i);
  if (acreMatch) {
    const ac = cleanNum(acreMatch[1]);
    return Number.isFinite(ac) ? Number((ac * 0.40468564224).toFixed(4)) : 0;
  }

  // 6. Roods only
  const roodMatch = s.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:roods?|r\.?|රූඩ්|රූ\.?)(?:\s|$|\))/i);
  if (roodMatch) {
    const rd = cleanNum(roodMatch[1]);
    return Number.isFinite(rd) ? Number((rd * 0.10117141056).toFixed(4)) : 0;
  }

  // 7. Perches format: suffix ("18.5 Perches", "18.5 P", "18.5 ප.") or prefix ("ප. 18.5")
  const perchSuffix = s.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:perches?|p\.?|පර්චස්|ප\.)(?:\s|$|\))/i);
  if (perchSuffix) {
    const perches = cleanNum(perchSuffix[1]);
    return Number.isFinite(perches) ? Number((perches * 0.002529285264).toFixed(4)) : 0;
  }
  const perchPrefix = s.match(/(?:^|\s|\()(?:perches?|පර්චස්|ප\.)\s*[:\-]?\s*(\d[\d,]*(?:\.\d+)?)/i);
  if (perchPrefix) {
    const perches = cleanNum(perchPrefix[1]);
    return Number.isFinite(perches) ? Number((perches * 0.002529285264).toFixed(4)) : 0;
  }

  // 8. Pure numeric string (Google Sheet numeric extent column stored in Hectares)
  const bareNum = s.match(/^\d[\d,]*(?:\.\d+)?$/);
  if (bareNum) {
    const val = cleanNum(bareNum[0]);
    return Number.isFinite(val) && val > 0 ? Number(val.toFixed(4)) : 0;
  }

  return 0;
}

export function parseLatLngFromLocation(raw?: string): LatLngPoint | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  const match = s.match(/(-?\d{1,2}\.\d{3,})\s*[,\s;/|]+\s*(-?\d{1,3}\.\d{3,})/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

export function buildPolygonFromCentroid(centroid: LatLngPoint, delta = 0.00022): LatLngPoint[] {
  const lat = centroid.lat;
  const lng = centroid.lng;
  return [
    { lat: Number((lat - delta).toFixed(6)), lng: Number((lng - delta).toFixed(6)) },
    { lat: Number((lat - delta).toFixed(6)), lng: Number((lng + delta).toFixed(6)) },
    { lat: Number((lat + delta).toFixed(6)), lng: Number((lng + delta).toFixed(6)) },
    { lat: Number((lat + delta).toFixed(6)), lng: Number((lng - delta).toFixed(6)) },
  ];
}

export function createEmptyDataset(): LandAcquisitionDataset {
  return {
    Land_projects: [],
    land_parcel: [],
    Land_person: [],
    land_compensation: [],
    land_interest: [],
    land_payments: [],
    Users: [],
    notifications: [],
    status_workflow_alerts: [],
    land_status_history: [],
    land_parcel_person_stages: [],
    land_interest_status_history: [],
    Parcels_persons_deadlines: [],
    audit_log: [],
    payment_verifications: [],
    parcel_gis_media: {},
    citizen_submissions: [],
    issued_documents: [],
    custom_gn_divisions: [],
    custom_statuses: [],
    office_settings: createDefaultMataraOfficeSettings(),
  };
}

export function createDefaultMataraOfficeSettings(): OfficeSettings {
  return {
    id: 'default',
    is_configured: true,
    office_name_si: 'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය',
    office_name_ta: 'மாத்தறை பிரதேச செயலகம்',
    office_name_en: 'Matara Divisional Secretariat',
    brand_title_si: 'මාතර ප්‍රා.ලේ. ඉඩම් අත්පත් පද්ධතිය',
    brand_title_ta: 'மாத்தறை பி.செ. காணி சுவீகரிப்பு',
    brand_title_en: 'Matara DS Land Acquisition',
    district_name: 'Matara',
    ds_division_code: 'MTR',
    office_address: 'මාතර කඩවත්සතර ප්‍රාදේශීය ලේකම් කාර්යාලය, මාතර',
    phone: '041-2222238',
    fax: '041-2233208',
    email: 'mataradso@gmail.com',
    website: 'www.matara.ds.gov.lk',
    signatory_default_title: 'ප්‍රාදේශීය ලේකම් / ඉඩම් අත්පත් නිලධාරි,\nමාතර කඩවත්සතර.',
    drive_root_folder_name: 'Matara_LA_System',
    map_center_lat: 5.9485,
    map_center_lng: 80.5353,
    gn_divisions: [],
    letterhead_mode: 'default_matara',
    letterhead_top_data_url: '',
    letterhead_footer_data_url: '',
  };
}

export function createBlankOfficeSettings(): OfficeSettings {
  return {
    id: 'default',
    is_configured: false,
    office_name_si: '',
    office_name_ta: '',
    office_name_en: '',
    brand_title_si: 'ප්‍රා.ලේ. ඉඩම් අත්පත් පද්ධතිය',
    brand_title_ta: 'பிரதேச செயலக காணி சுவீகரிப்பு',
    brand_title_en: 'DS Land Acquisition System',
    district_name: '',
    ds_division_code: 'DS',
    office_address: '',
    phone: '',
    fax: '',
    email: '',
    website: '',
    signatory_default_title: 'ප්‍රාදේශීය ලේකම් / ඉඩම් අත්පත් නිලධාරි.',
    drive_root_folder_name: 'DS_LA_System',
    map_center_lat: 7.8731,
    map_center_lng: 80.7718,
    gn_divisions: [],
    letterhead_mode: 'custom_text_emblem',
    letterhead_top_data_url: '',
    letterhead_footer_data_url: '',
  };
}

export function resolveOfficeSettings(
  dataset?: Pick<LandAcquisitionDataset, 'office_settings'> | null
): OfficeSettings {
  const defaults = createDefaultMataraOfficeSettings();
  const s = dataset?.office_settings;
  if (!s) return defaults;
  return {
    ...defaults,
    ...s,
    office_name_si: s.office_name_si?.trim() || defaults.office_name_si,
    office_name_ta: s.office_name_ta?.trim() || s.office_name_en?.trim() || defaults.office_name_ta,
    office_name_en: s.office_name_en?.trim() || defaults.office_name_en,
    brand_title_si: s.brand_title_si?.trim() || (s.office_name_si?.trim() ? `${s.office_name_si.trim()} · ඉඩම් අත්පත්` : defaults.brand_title_si),
    brand_title_ta: s.brand_title_ta?.trim() || (s.office_name_ta?.trim() ? `${s.office_name_ta.trim()} · காணி` : defaults.brand_title_ta),
    brand_title_en: s.brand_title_en?.trim() || (s.office_name_en?.trim() ? `${s.office_name_en.trim()} · Land Acquisition` : defaults.brand_title_en),
    district_name: s.district_name?.trim() || defaults.district_name,
    ds_division_code: s.ds_division_code?.trim() || defaults.ds_division_code,
    office_address: s.office_address?.trim() || s.office_name_si?.trim() || defaults.office_address,
    signatory_default_title:
      s.signatory_default_title?.trim() ||
      (s.office_name_si?.trim()
        ? `ප්‍රාදේශීය ලේකම් / ඉඩම් අත්පත් නිලධාරි,\n${s.office_name_si.trim()}.`
        : defaults.signatory_default_title),
    drive_root_folder_name: s.drive_root_folder_name?.trim() || defaults.drive_root_folder_name,
    map_center_lat: Number.isFinite(Number(s.map_center_lat)) && Number(s.map_center_lat) !== 0 ? Number(s.map_center_lat) : defaults.map_center_lat,
    map_center_lng: Number.isFinite(Number(s.map_center_lng)) && Number(s.map_center_lng) !== 0 ? Number(s.map_center_lng) : defaults.map_center_lng,
    gn_divisions: Array.isArray(s.gn_divisions) ? s.gn_divisions : [],
    letterhead_mode: s.letterhead_mode || defaults.letterhead_mode,
  };
}



